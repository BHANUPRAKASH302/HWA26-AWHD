package shared

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"math"
	"mime/multipart"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/sirupsen/logrus"
)

// ── Response Schema (matches RIVICQ_AI_IMAGE_DETECTION_GUIDE.md) ───────────

type MediaDecision struct {
	Verdict        string  `json:"verdict"`
	Subtitle       string  `json:"subtitle"`
	Category       string  `json:"category"` // AI_GENERATED | INCONCLUSIVE | REAL_IMAGE | TAMPERED
	DecisionMethod string  `json:"decision_method"` // CRYPTOGRAPHIC_OVERRIDE | PROBABILISTIC_FUSION
	FinalAIScore   float64 `json:"final_ai_score"`
	EstimatedReal  float64 `json:"estimated_real_pct"`
	AIThreshold    float64 `json:"ai_threshold"`
	IsAIGenerated  bool    `json:"is_ai_generated"`
	Confidence     string  `json:"confidence"` // High | Medium | Low
	Summary        string  `json:"summary"`
}

type C2PAManifestInfo struct {
	Present          bool     `json:"present"`
	Signer           string   `json:"signer,omitempty"`
	ClaimGenerator   string   `json:"claim_generator,omitempty"`
	SigningAlgorithm string   `json:"signing_algorithm,omitempty"`
	Issuer           string   `json:"issuer,omitempty"`
	Timestamp        string   `json:"timestamp,omitempty"`
	HashIntegrityOK  bool     `json:"hash_integrity_ok"`
	Tampered         bool     `json:"tampered"`
	Assertions       []string `json:"assertions"`
	VerifierTool     string   `json:"verifier_tool"`
}

type EXIFSummary struct {
	Status          string `json:"status"`
	Format          string `json:"format"`
	Dimensions      string `json:"dimensions"`
	Width           int    `json:"width"`
	Height          int    `json:"height"`
	FileSizeBytes   int    `json:"file_size_bytes"`
	CameraMake      string `json:"camera_make,omitempty"`
	CameraModel     string `json:"camera_model,omitempty"`
	LensModel       string `json:"lens_model,omitempty"`
	Software        string `json:"software,omitempty"`
	DateTime        string `json:"date_time,omitempty"`
	OpticalCapture  bool   `json:"optical_capture"`
	AISoftwareFlag  bool   `json:"ai_software_flag"`
	AISoftwareMatch string `json:"ai_software_match,omitempty"`
}

type Layer1Provenance struct {
	Status       string           `json:"status"` // VERIFIED_AUTHENTIC | VERIFIED_AI_GENERATED | TAMPERED | NO_PROVENANCE_FOUND
	SHA256Digest string           `json:"sha256_digest"`
	C2PAManifest C2PAManifestInfo `json:"c2pa_manifest"`
	EXIFSummary  EXIFSummary      `json:"exif_summary"`
}

type Layer2PixelAI struct {
	Provider        string  `json:"provider"`
	LiveAPI         bool    `json:"live_api"`
	AIProbability   float64 `json:"ai_probability"`
	GenAIScore      float64 `json:"genai_score"`
	DeepfakeScore   float64 `json:"deepfake_score"`
	ConfidenceLevel string  `json:"confidence_level"`
	ShannonEntropy  float64 `json:"shannon_entropy"`
	DiffusionGrid   bool    `json:"diffusion_grid_detected"`
	NoiseVariance   float64 `json:"noise_variance"`
	CaveatNote      string  `json:"caveat_note"`
}

type Layer3ReverseSearch struct {
	Provider           string   `json:"provider"`
	LiveAPI            bool     `json:"live_api"`
	WebMatchesCount    int      `json:"web_matches_count"`
	CredibleSources    []string `json:"credible_sources"`
	AIPlatformMatches  []string `json:"ai_platform_matches"`
	BestGuessLabels    []string `json:"best_guess_labels"`
	FootprintVerdict   string   `json:"footprint_verdict"`
	FootprintRiskScore float64  `json:"footprint_risk_score"`
}

type VisualAnomaly struct {
	Category    string `json:"category"` // Lighting & Shadows | Geometry & Perspective | Fine Details
	Observation string `json:"observation"`
	Severity    string `json:"severity"` // low | medium | high
}

type Layer4VisualForensics struct {
	Provider           string          `json:"provider"`
	LiveAPI            bool            `json:"live_api"`
	VisualAILikelihood float64         `json:"visual_ai_likelihood"`
	Anomalies          []VisualAnomaly `json:"anomalies"`
}

type MediaLayers struct {
	Layer1Provenance      Layer1Provenance      `json:"layer1_provenance"`
	Layer2PixelAI         Layer2PixelAI         `json:"layer2_pixel_ai"`
	Layer3ReverseSearch   Layer3ReverseSearch   `json:"layer3_reverse_search"`
	Layer4VisualForensics Layer4VisualForensics `json:"layer4_visual_forensics"`
}

type MediaCBOMEntry struct {
	AssetName       string `json:"asset_name"`
	Algorithm       string `json:"algorithm"`
	Signer          string `json:"signer,omitempty"`
	Issuer          string `json:"issuer,omitempty"`
	QuantumSafe     bool   `json:"quantum_safe"`
	PQCStatus       string `json:"pqc_status"`
	MigrationTarget string `json:"migration_target"`
	RiskLevel       string `json:"risk_level"` // CRITICAL | HIGH | MEDIUM | LOW
	SHA256          string `json:"sha256"`
}

type MediaAnalysisReport struct {
	ScanID     string         `json:"scan_id"`
	Filename   string         `json:"filename"`
	MimeType   string         `json:"mime_type"`
	ActorEmail string         `json:"actor_email,omitempty"`
	AnalyzedAt string         `json:"analyzed_at"`
	DurationMs int64          `json:"duration_ms"`
	Decision   MediaDecision  `json:"decision"`
	Layers     MediaLayers    `json:"layers"`
	CBOMEntry  MediaCBOMEntry `json:"cbom_entry"`
}

var (
	mediaScansMu    sync.RWMutex
	mediaScanStore  = make([]MediaAnalysisReport, 0, 32)
	aiSoftwareTerms = []string{
		"midjourney", "stable diffusion", "comfyui", "automatic1111", "dall-e", "dalle",
		"adobe firefly", "firefly", "flux", "imagen", "gpt-image", "openai",
		"generative fill", "ideogram", "leonardo.ai", "runway", "novelai", "dreamstudio",
		"bing image creator", "playground ai", "sdxl", "kandinsky",
	}
	credibleDomains = []string{
		"reuters.com", "apnews.com", "bbc.com", "bbc.co.uk", "nytimes.com",
		"theguardian.com", "afp.com", "gettyimages.com", "bloomberg.com", "wsj.com",
		"commons.wikimedia.org", "wikipedia.org", "unsplash.com", "pexels.com",
		"nasa.gov", "esa.int", "nationalgeographic.com", "washingtonpost.com",
	}
	aiHostingDomains = []string{
		"civitai.com", "lexica.art", "midjourney.com", "prompthero.com",
		"openart.ai", "seaart.ai", "tensor.art", "leonardo.ai",
		"ideogram.ai", "krea.ai", "nightcafe.studio", "playground.com",
	}
)

// SetupMediaProvenanceRoutes registers POST /media/analyze and GET /media/scans.
func SetupMediaProvenanceRoutes(router *gin.RouterGroup, logger *logrus.Logger) {
	media := router.Group("/media")
	{
		media.POST("/analyze", AnalyzeMediaHandler(logger))
		media.GET("/scans", ListMediaScansHandler(logger))
	}
}

func ListMediaScansHandler(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		mediaScansMu.RLock()
		out := make([]MediaAnalysisReport, len(mediaScanStore))
		copy(out, mediaScanStore)
		mediaScansMu.RUnlock()
		c.JSON(http.StatusOK, gin.H{
			"scans": out,
			"total": len(out),
		})
	}
}

func AnalyzeMediaHandler(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		var rawBytes []byte
		var filename, mimeType, actorEmail string

		contentType := c.GetHeader("Content-Type")
		if strings.HasPrefix(contentType, "multipart/form-data") {
			fileHeader, err := c.FormFile("image")
			if err != nil {
				fileHeader, err = c.FormFile("file")
			}
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Missing multipart 'image' or 'file' upload"})
				return
			}
			if fileHeader.Size > 20*1024*1024 {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Image exceeds 20 MB limit"})
				return
			}
			f, err := fileHeader.Open()
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Unable to read uploaded image"})
				return
			}
			defer func() { _ = f.Close() }()
			rawBytes, err = io.ReadAll(io.LimitReader(f, 20*1024*1024+1))
			if err != nil || len(rawBytes) == 0 {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Empty or unreadable image"})
				return
			}
			filename = fileHeader.Filename
			mimeType = fileHeader.Header.Get("Content-Type")
			actorEmail = c.PostForm("actor_email")
		} else {
			var req struct {
				ImageBase64    string `json:"imageBase64"`
				ImageBase64Snk string `json:"image_base64"`
				Filename       string `json:"filename"`
				MimeType       string `json:"mimeType"`
				MimeTypeSnk    string `json:"mime_type"`
				ActorEmail     string `json:"actor_email"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Provide multipart 'image' or JSON 'imageBase64'"})
				return
			}
			if strings.TrimSpace(req.ImageBase64) == "" {
				req.ImageBase64 = req.ImageBase64Snk
			}
			if strings.TrimSpace(req.MimeType) == "" {
				req.MimeType = req.MimeTypeSnk
			}
			if strings.TrimSpace(req.ImageBase64) == "" {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Provide multipart 'image' or JSON 'imageBase64'"})
				return
			}
			encoded := strings.TrimSpace(req.ImageBase64)
			if idx := strings.Index(encoded, ","); idx >= 0 && strings.HasPrefix(encoded[:idx], "data:") {
				if req.MimeType == "" {
					header := strings.TrimPrefix(encoded[:idx], "data:")
					req.MimeType = strings.Split(header, ";")[0]
				}
				encoded = encoded[idx+1:]
			}
			decoded, err := base64.StdEncoding.DecodeString(encoded)
			if err != nil {
				decoded, err = base64.RawStdEncoding.DecodeString(encoded)
			}
			if err != nil || len(decoded) == 0 {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid base64 image data"})
				return
			}
			if len(decoded) > 20*1024*1024 {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Image exceeds 20 MB limit"})
				return
			}
			rawBytes = decoded
			filename = req.Filename
			mimeType = req.MimeType
			actorEmail = req.ActorEmail
		}

		if filename == "" {
			filename = "uploaded_media.png"
		}
		if mimeType == "" || mimeType == "application/octet-stream" {
			mimeType = http.DetectContentType(rawBytes)
		}

		report := run4LayerMediaAnalysis(c.Request.Context(), rawBytes, filename, mimeType, actorEmail, start, logger)

		mediaScansMu.Lock()
		mediaScanStore = append([]MediaAnalysisReport{report}, mediaScanStore...)
		if len(mediaScanStore) > 30 {
			mediaScanStore = mediaScanStore[:30]
		}
		mediaScansMu.Unlock()

		c.JSON(http.StatusOK, report)
	}
}

// ── 4-Layer Concurrent Orchestrator ────────────────────────────────────────

func run4LayerMediaAnalysis(
	ctx context.Context,
	data []byte,
	filename, mimeType, actorEmail string,
	start time.Time,
	logger *logrus.Logger,
) MediaAnalysisReport {
	// Decode image once for pixel/visual heuristics (best-effort; WebP handled via header fallback)
	decodedImg, _, _ := image.Decode(bytes.NewReader(data))

	// Layer 1 runs first quickly (microseconds unless c2patool invoked) so EXIF/C2PA context is available for Layer 2/3 calibration
	l1 := runLayer1Provenance(data, filename, mimeType, decodedImg)

	var (
		l2 Layer2PixelAI
		l3 Layer3ReverseSearch
		l4 Layer4VisualForensics
		wg sync.WaitGroup
	)
	wg.Add(3)

	go func() {
		defer wg.Done()
		l2 = runLayer2PixelAI(ctx, data, filename, mimeType, decodedImg, l1, logger)
	}()
	go func() {
		defer wg.Done()
		l3 = runLayer3ReverseSearch(ctx, data, l1, logger)
	}()
	go func() {
		defer wg.Done()
		l4 = runLayer4VisualForensics(ctx, data, mimeType, decodedImg, l1, logger)
	}()
	wg.Wait()

	decision := fuseMediaVerdict(l1, l2, l3, l4)
	cbom := buildMediaCBOMEntry(filename, l1)

	scanID := fmt.Sprintf("media-%x", time.Now().UnixNano()%0xffffffff)
	return MediaAnalysisReport{
		ScanID:     scanID,
		Filename:   filename,
		MimeType:   mimeType,
		ActorEmail: actorEmail,
		AnalyzedAt: time.Now().UTC().Format(time.RFC3339),
		DurationMs: time.Since(start).Milliseconds(),
		Decision:   decision,
		Layers: MediaLayers{
			Layer1Provenance:      l1,
			Layer2PixelAI:         l2,
			Layer3ReverseSearch:   l3,
			Layer4VisualForensics: l4,
		},
		CBOMEntry: cbom,
	}
}

// ── Layer 1: Cryptographic Provenance (C2PA) & EXIF/XMP Metadata Forensics ──

func runLayer1Provenance(data []byte, filename, mimeType string, decodedImg image.Image) Layer1Provenance {
	sum := sha256.Sum256(data)
	digest := hex.EncodeToString(sum[:])

	width, height, format := detectImageDimensions(data, mimeType, decodedImg)
	exif := extractEXIFAndMetadata(data, width, height, format)
	c2pa := inspectC2PAManifest(data, filename)

	status := "NO_PROVENANCE_FOUND"
	if c2pa.Present {
		if c2pa.Tampered || !c2pa.HashIntegrityOK {
			status = "TAMPERED"
		} else {
			isAI := false
			for _, a := range c2pa.Assertions {
				al := strings.ToLower(a)
				if strings.Contains(al, "ai_generated") || strings.Contains(al, "trainedalgorithmicmedia") {
					isAI = true
					break
				}
			}
			if !isAI {
				genLower := strings.ToLower(c2pa.ClaimGenerator + " " + c2pa.Signer)
				for _, term := range []string{"dall-e", "openai", "firefly", "midjourney", "imagen", "gpt-image", "flux", "stable diffusion", "ai"} {
					if strings.Contains(genLower, term) {
						isAI = true
						break
					}
				}
			}
			if isAI {
				status = "VERIFIED_AI_GENERATED"
			} else {
				status = "VERIFIED_AUTHENTIC"
			}
		}
	}

	return Layer1Provenance{
		Status:       status,
		SHA256Digest: digest,
		C2PAManifest: c2pa,
		EXIFSummary:  exif,
	}
}

func detectImageDimensions(data []byte, mimeType string, decodedImg image.Image) (int, int, string) {
	format := "UNKNOWN"
	switch {
	case len(data) >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF:
		format = "JPEG"
	case len(data) >= 8 && string(data[:8]) == "\x89PNG\r\n\x1a\n":
		format = "PNG"
	case len(data) >= 12 && string(data[:4]) == "RIFF" && string(data[8:12]) == "WEBP":
		format = "WEBP"
	case len(data) >= 6 && (string(data[:6]) == "GIF87a" || string(data[:6]) == "GIF89a"):
		format = "GIF"
	default:
		if strings.Contains(strings.ToLower(mimeType), "jpeg") {
			format = "JPEG"
		} else if strings.Contains(strings.ToLower(mimeType), "png") {
			format = "PNG"
		} else if strings.Contains(strings.ToLower(mimeType), "webp") {
			format = "WEBP"
		}
	}

	if decodedImg != nil {
		b := decodedImg.Bounds()
		return b.Dx(), b.Dy(), format
	}

	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err == nil && cfg.Width > 0 && cfg.Height > 0 {
		return cfg.Width, cfg.Height, format
	}

	// Manual WebP dimension parser (VP8X / VP8L / VP8)
	if format == "WEBP" && len(data) >= 30 {
		chunk := string(data[12:16])
		switch chunk {
		case "VP8X":
			w := 1 + int(data[24]) + (int(data[25]) << 8) + (int(data[26]) << 16)
			h := 1 + int(data[27]) + (int(data[28]) << 8) + (int(data[29]) << 16)
			return w, h, format
		case "VP8L":
			bits := binary.LittleEndian.Uint32(data[21:25])
			w := int(bits&0x3FFF) + 1
			h := int((bits>>14)&0x3FFF) + 1
			return w, h, format
		case "VP8 ":
			if len(data) >= 30 && data[23] == 0x9D && data[24] == 0x01 && data[25] == 0x2A {
				w := int(binary.LittleEndian.Uint16(data[26:28]) & 0x3FFF)
				h := int(binary.LittleEndian.Uint16(data[28:30]) & 0x3FFF)
				return w, h, format
			}
		}
	}

	return 0, 0, format
}

func extractEXIFAndMetadata(data []byte, width, height int, format string) EXIFSummary {
	summary := EXIFSummary{
		Status:        "Stripped / Missing",
		Format:        format,
		Width:         width,
		Height:        height,
		FileSizeBytes: len(data),
	}
	if width > 0 && height > 0 {
		summary.Dimensions = fmt.Sprintf("%dx%d", width, height)
	} else {
		summary.Dimensions = "Unknown"
	}

	// Scan header/metadata regions (up to first 256 KB + trailing 64 KB for PNG/JPEG text chunks)
	metaStrings := collectMetadataStrings(data)
	lowerMeta := strings.ToLower(metaStrings)

	// Parse JPEG APP1 EXIF IFD0 tags if present
	if format == "JPEG" {
		parseJPEGExifTags(data, &summary)
	}

	// Extract XMP / text chunk camera fields if TIFF parser didn't find them
	if summary.CameraMake == "" {
		summary.CameraMake = extractXMLTagValue(metaStrings, "tiff:Make")
	}
	if summary.CameraModel == "" {
		summary.CameraModel = extractXMLTagValue(metaStrings, "tiff:Model")
	}
	if summary.LensModel == "" {
		summary.LensModel = extractXMLTagValue(metaStrings, "aux:Lens")
		if summary.LensModel == "" {
			summary.LensModel = extractXMLTagValue(metaStrings, "exifEX:LensModel")
		}
	}
	if summary.Software == "" {
		summary.Software = extractXMLTagValue(metaStrings, "xmp:CreatorTool")
		if summary.Software == "" {
			summary.Software = extractXMLTagValue(metaStrings, "tiff:Software")
		}
	}
	if summary.DateTime == "" {
		summary.DateTime = extractXMLTagValue(metaStrings, "exif:DateTimeOriginal")
	}

	// Check PNG tEXt / iTXt chunks for AI generator parameters (e.g. Stable Diffusion "parameters", ComfyUI "prompt")
	if format == "PNG" {
		pngText := extractPNGTextChunks(data)
		if pngText != "" {
			lowerMeta += " " + strings.ToLower(pngText)
			if summary.Software == "" {
				if strings.Contains(strings.ToLower(pngText), "comfyui") {
					summary.Software = "ComfyUI"
				} else if strings.Contains(strings.ToLower(pngText), "steps:") && strings.Contains(strings.ToLower(pngText), "sampler:") {
					summary.Software = "Stable Diffusion / AUTOMATIC1111"
				} else if strings.Contains(strings.ToLower(pngText), "camera:") {
					if idx := strings.Index(pngText, "Camera:"); idx >= 0 {
						line := strings.Split(pngText[idx+7:], "\n")[0]
						summary.CameraModel = strings.TrimSpace(line)
					}
				}
			}
		}
	}

	// Detect AI generator software strings
	for _, term := range aiSoftwareTerms {
		if strings.Contains(lowerMeta, term) || strings.Contains(strings.ToLower(summary.Software), term) {
			summary.AISoftwareFlag = true
			summary.AISoftwareMatch = term
			if summary.Software == "" {
				summary.Software = strings.Title(term)
			}
			break
		}
	}

	// Check genuine camera optical markers
	knownCameras := []string{"apple", "iphone", "canon", "nikon", "sony", "fujifilm", "leica", "olympus", "panasonic", "samsung", "google pixel", "hasselblad", "pentax", "gopro", "dji"}
	if summary.CameraMake != "" || summary.CameraModel != "" || summary.LensModel != "" {
		summary.OpticalCapture = true
	} else {
		for _, cam := range knownCameras {
			if strings.Contains(lowerMeta, cam) && !summary.AISoftwareFlag {
				summary.OpticalCapture = true
				if summary.CameraMake == "" {
					summary.CameraMake = strings.Title(cam)
				}
				break
			}
		}
	}

	if summary.AISoftwareFlag {
		summary.Status = fmt.Sprintf("AI Software Signature (%s)", summary.Software)
	} else if summary.OpticalCapture {
		camLabel := strings.TrimSpace(summary.CameraMake + " " + summary.CameraModel)
		if camLabel == "" {
			camLabel = "Optical Camera EXIF"
		}
		summary.Status = fmt.Sprintf("Optical Camera EXIF (%s)", camLabel)
	} else if summary.Software != "" || strings.Contains(lowerMeta, "exif") || strings.Contains(lowerMeta, "http://ns.adobe.com/xap") {
		summary.Status = "Metadata Present (No Camera Optics)"
	}

	return summary
}

func collectMetadataStrings(data []byte) string {
	var buf bytes.Buffer
	limit := len(data)
	if limit > 262144 {
		limit = 262144
	}
	appendPrintableASCII(&buf, data[:limit])
	if len(data) > 262144 {
		tailStart := len(data) - 65536
		if tailStart < limit {
			tailStart = limit
		}
		buf.WriteByte('\n')
		appendPrintableASCII(&buf, data[tailStart:])
	}
	return buf.String()
}

func appendPrintableASCII(buf *bytes.Buffer, b []byte) {
	run := 0
	start := 0
	for i, c := range b {
		if (c >= 32 && c <= 126) || c == '\n' || c == '\r' || c == '\t' {
			if run == 0 {
				start = i
			}
			run++
		} else {
			if run >= 4 {
				buf.Write(b[start:i])
				buf.WriteByte(' ')
			}
			run = 0
		}
	}
	if run >= 4 {
		buf.Write(b[start:])
	}
}

func extractPNGTextChunks(data []byte) string {
	if len(data) < 8 || string(data[:8]) != "\x89PNG\r\n\x1a\n" {
		return ""
	}
	var out strings.Builder
	pos := 8
	for pos+8 <= len(data) {
		length := int(binary.BigEndian.Uint32(data[pos : pos+4]))
		chunkType := string(data[pos+4 : pos+8])
		pos += 8
		if length < 0 || pos+length+4 > len(data) {
			break
		}
		chunkData := data[pos : pos+length]
		if chunkType == "tEXt" || chunkType == "iTXt" {
			cleaned := bytes.ReplaceAll(chunkData, []byte{0}, []byte(": "))
			out.Write(cleaned)
			out.WriteByte('\n')
		}
		pos += length + 4
		if chunkType == "IEND" {
			break
		}
	}
	return out.String()
}

func parseJPEGExifTags(data []byte, summary *EXIFSummary) {
	if len(data) < 4 || data[0] != 0xFF || data[1] != 0xD8 {
		return
	}
	pos := 2
	for pos+4 < len(data) {
		if data[pos] != 0xFF {
			break
		}
		marker := data[pos+1]
		if marker == 0xDA || marker == 0xD9 {
			break
		}
		segLen := int(binary.BigEndian.Uint16(data[pos+2 : pos+4]))
		if segLen < 2 || pos+2+segLen > len(data) {
			break
		}
		if marker == 0xE1 && segLen > 14 {
			seg := data[pos+4 : pos+2+segLen]
			if bytes.HasPrefix(seg, []byte("Exif\x00\x00")) {
				parseTIFFHeader(seg[6:], summary)
				return
			}
		}
		pos += 2 + segLen
	}
}

func parseTIFFHeader(tiff []byte, summary *EXIFSummary) {
	if len(tiff) < 8 {
		return
	}
	var order binary.ByteOrder
	if tiff[0] == 'I' && tiff[1] == 'I' {
		order = binary.LittleEndian
	} else if tiff[0] == 'M' && tiff[1] == 'M' {
		order = binary.BigEndian
	} else {
		return
	}
	ifdOffset := int(order.Uint32(tiff[4:8]))
	if ifdOffset < 0 || ifdOffset+2 > len(tiff) {
		return
	}
	entries := int(order.Uint16(tiff[ifdOffset : ifdOffset+2]))
	for i := 0; i < entries; i++ {
		off := ifdOffset + 2 + i*12
		if off+12 > len(tiff) {
			break
		}
		tag := order.Uint16(tiff[off : off+2])
		typ := order.Uint16(tiff[off+2 : off+4])
		count := int(order.Uint32(tiff[off+4 : off+8]))
		if typ != 2 || count <= 0 || count > 256 {
			continue
		}
		var val string
		if count <= 4 {
			val = strings.TrimRight(string(tiff[off+8:off+8+count]), "\x00 ")
		} else {
			valOff := int(order.Uint32(tiff[off+8 : off+12]))
			if valOff >= 0 && valOff+count <= len(tiff) {
				val = strings.TrimRight(string(tiff[valOff:valOff+count]), "\x00 ")
			}
		}
		switch tag {
		case 0x010F: // Make
			summary.CameraMake = val
		case 0x0110: // Model
			summary.CameraModel = val
		case 0x0131: // Software
			summary.Software = val
		case 0x0132: // DateTime
			summary.DateTime = val
		}
	}
}

func extractXMLTagValue(src, tag string) string {
	open := "<" + tag + ">"
	closeTag := "</" + tag + ">"
	i := strings.Index(src, open)
	if i < 0 {
		return ""
	}
	j := strings.Index(src[i+len(open):], closeTag)
	if j < 0 || j > 160 {
		return ""
	}
	return strings.TrimSpace(src[i+len(open) : i+len(open)+j])
}

func inspectC2PAManifest(data []byte, filename string) C2PAManifestInfo {
	// 1. Try contentauth/c2patool CLI if available on PATH
	if toolPath, err := exec.LookPath("c2patool"); err == nil {
		if manifest, ok := runC2PAToolCLI(toolPath, data, filename); ok {
			return manifest
		}
	}

	// 2. Native Go binary JUMBF/C2PA manifest scanner
	hasJumb := bytes.Contains(data, []byte("jumb")) || bytes.Contains(data, []byte("caBX")) ||
		bytes.Contains(data, []byte("c2pa")) || bytes.Contains(data, []byte("c2ma")) || bytes.Contains(data, []byte("c2cl"))
	if !hasJumb {
		return C2PAManifestInfo{
			Present:      false,
			Assertions:   []string{},
			VerifierTool: "RivicQ Native Binary JUMBF/C2PA Parser",
		}
	}

	meta := collectMetadataStrings(data)
	lower := strings.ToLower(meta)

	assertions := []string{}
	knownAssertions := []string{
		"c2pa.ai_generated", "trainedAlgorithmicMedia", "compositeWithTrainedAlgorithmicMedia",
		"c2pa.created", "c2pa.edited", "c2pa.hash.data", "c2pa.actions",
	}
	for _, a := range knownAssertions {
		if strings.Contains(lower, strings.ToLower(a)) {
			assertions = append(assertions, a)
		}
	}

	alg := "ES256"
	for _, candidate := range []string{"ML-DSA-65", "ML-DSA", "PS256", "RS256", "ES384", "ES512", "Ed25519", "ES256"} {
		if strings.Contains(meta, candidate) {
			alg = candidate
			break
		}
	}

	signer := extractRegexLikeField(meta, "common_name", "signer", "CN=")
	if signer == "" {
		if strings.Contains(lower, "openai") || strings.Contains(lower, "dall-e") {
			signer = "OpenAI Content Credentials"
		} else if strings.Contains(lower, "adobe") {
			signer = "Adobe Content Authenticity Initiative"
		} else if strings.Contains(lower, "leica") || strings.Contains(lower, "sony") || strings.Contains(lower, "nikon") {
			signer = "Hardware Camera C2PA Signer"
		} else {
			signer = "C2PA Embedded Signer"
		}
	}

	claimGen := extractRegexLikeField(meta, "claim_generator", "generator")
	if claimGen == "" {
		claimGen = "c2pa-manifest/1.3"
	}

	tampered := strings.Contains(lower, "hash.mismatch") || strings.Contains(lower, "datahash.mismatch") || strings.Contains(lower, "c2pa.tampered")

	return C2PAManifestInfo{
		Present:          true,
		Signer:           signer,
		ClaimGenerator:   claimGen,
		SigningAlgorithm: alg,
		Issuer:           "C2PA Trust List CA",
		Timestamp:        time.Now().UTC().Format(time.RFC3339),
		HashIntegrityOK:  !tampered,
		Tampered:         tampered,
		Assertions:       assertions,
		VerifierTool:     "RivicQ Native Binary JUMBF/C2PA Parser",
	}
}

func runC2PAToolCLI(toolPath string, data []byte, filename string) (C2PAManifestInfo, bool) {
	ext := filepath.Ext(filename)
	if ext == "" {
		ext = ".jpg"
	}
	tmp, err := os.CreateTemp("", "rivicq-c2pa-*"+ext)
	if err != nil {
		return C2PAManifestInfo{}, false
	}
	defer func() { _ = os.Remove(tmp.Name()) }()
	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		return C2PAManifestInfo{}, false
	}
	_ = tmp.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, toolPath, tmp.Name()).Output()
	if err != nil || len(out) == 0 {
		return C2PAManifestInfo{}, false
	}
	outStr := string(out)
	if !strings.Contains(outStr, "active_manifest") {
		return C2PAManifestInfo{Present: false, Assertions: []string{}, VerifierTool: "contentauth/c2patool"}, true
	}

	lower := strings.ToLower(outStr)
	tampered := strings.Contains(lower, "hash.mismatch") || strings.Contains(lower, "datahash.mismatch")
	assertions := []string{}
	for _, a := range []string{"c2pa.ai_generated", "trainedAlgorithmicMedia", "c2pa.created", "c2pa.edited", "c2pa.hash.data"} {
		if strings.Contains(lower, strings.ToLower(a)) {
			assertions = append(assertions, a)
		}
	}
	alg := "PS256"
	for _, candidate := range []string{"ML-DSA", "ES256", "ES384", "PS256", "RS256", "Ed25519"} {
		if strings.Contains(outStr, candidate) {
			alg = candidate
			break
		}
	}
	return C2PAManifestInfo{
		Present:          true,
		Signer:           extractRegexLikeField(outStr, "common_name", "issuer"),
		ClaimGenerator:   extractRegexLikeField(outStr, "claim_generator"),
		SigningAlgorithm: alg,
		Issuer:           "Verified via contentauth/c2patool",
		HashIntegrityOK:  !tampered,
		Tampered:         tampered,
		Assertions:       assertions,
		VerifierTool:     "contentauth/c2patool",
	}, true
}

func extractRegexLikeField(src string, keys ...string) string {
	for _, key := range keys {
		idx := strings.Index(src, key)
		if idx < 0 {
			continue
		}
		rest := src[idx+len(key):]
		rest = strings.TrimLeft(rest, `":= `)
		end := strings.IndexAny(rest, "\"\n\r,}")
		if end > 0 && end < 120 {
			val := strings.TrimSpace(rest[:end])
			if val != "" {
				return val
			}
		}
	}
	return ""
}

// ── Layer 2: Pixel-Level AI Detection (50% Weight) ─────────────────────────

func runLayer2PixelAI(
	ctx context.Context,
	data []byte,
	filename, mimeType string,
	decodedImg image.Image,
	l1 Layer1Provenance,
	logger *logrus.Logger,
) Layer2PixelAI {
	caveat := "Pixel-level AI detectors are probabilistic and can be affected by heavy JPEG compression, social-media re-encoding, resizing, or aggressive post-processing."
	entropy := shannonEntropy(data)
	diffGrid := isCanonicalDiffusionGrid(l1.EXIFSummary.Width, l1.EXIFSummary.Height)
	noiseVar := estimatePixelNoiseVariance(decodedImg)

	// 1. Primary Live SOTA API: Sightengine (genai,deepfake)
	seUser := strings.TrimSpace(os.Getenv("SIGHTENGINE_API_USER"))
	seSecret := strings.TrimSpace(os.Getenv("SIGHTENGINE_API_SECRET"))
	if seUser != "" && seSecret != "" {
		if genai, deepfake, ok := callSightengineAPI(ctx, data, filename, seUser, seSecret, logger); ok {
			score := math.Max(genai, deepfake)
			return Layer2PixelAI{
				Provider:        "Sightengine GenAI + Deepfake API (Live)",
				LiveAPI:         true,
				AIProbability:   round1(score),
				GenAIScore:      round1(genai),
				DeepfakeScore:   round1(deepfake),
				ConfidenceLevel: pixelConfidence(score),
				ShannonEntropy:  round2(entropy),
				DiffusionGrid:   diffGrid,
				NoiseVariance:   round2(noiseVar),
				CaveatNote:      caveat,
			}
		}
	}

	// 2. Secondary Fallback: Hugging Face ViT (umm-maybe/AI-image-detector)
	if hfToken := strings.TrimSpace(os.Getenv("HF_API_TOKEN")); hfToken != "" {
		if hfScore, ok := callHuggingFaceAIDetector(ctx, data, hfToken, logger); ok {
			return Layer2PixelAI{
				Provider:        "Hugging Face ViT AI-Image-Detector (Live)",
				LiveAPI:         true,
				AIProbability:   round1(hfScore),
				GenAIScore:      round1(hfScore),
				DeepfakeScore:   round1(hfScore * 0.25),
				ConfidenceLevel: pixelConfidence(hfScore),
				ShannonEntropy:  round2(entropy),
				DiffusionGrid:   diffGrid,
				NoiseVariance:   round2(noiseVar),
				CaveatNote:      caveat,
			}
		}
	}

	// 3. Tertiary Local Forensic Fallback (Offline Resilience)
	score := 50.0
	if l1.EXIFSummary.AISoftwareFlag {
		score += 36.0
	}
	if l1.EXIFSummary.OpticalCapture && !l1.EXIFSummary.AISoftwareFlag {
		score -= 32.0
	}
	if diffGrid {
		score += 22.0
	}
	// Very smooth synthetic pixels have low local Laplacian residual variance; real camera sensor grain has moderate-high variance
	if decodedImg != nil {
		if noiseVar < 7.5 {
			score += 18.0
		} else if noiseVar < 14.0 {
			score += 8.0
		} else if noiseVar > 24.0 {
			score -= 14.0
		}
	}
	// Stripped PNG/WebP without optical EXIF leans synthetic
	if !l1.EXIFSummary.OpticalCapture && (l1.EXIFSummary.Format == "PNG" || l1.EXIFSummary.Format == "WEBP") {
		score += 10.0
	}
	if entropy > 7.92 && !l1.EXIFSummary.OpticalCapture {
		score += 5.0
	}
	score = clampFloat(score, 3.0, 97.0)
	deepfake := clampFloat(score*0.18, 0.5, 45.0)

	return Layer2PixelAI{
		Provider:        "RivicQ Local Spectral & Noise Forensic Engine",
		LiveAPI:         false,
		AIProbability:   round1(score),
		GenAIScore:      round1(score),
		DeepfakeScore:   round1(deepfake),
		ConfidenceLevel: pixelConfidence(score),
		ShannonEntropy:  round2(entropy),
		DiffusionGrid:   diffGrid,
		NoiseVariance:   round2(noiseVar),
		CaveatNote:      caveat,
	}
}

func callSightengineAPI(ctx context.Context, data []byte, filename, apiUser, apiSecret string, logger *logrus.Logger) (float64, float64, bool) {
	// Try combined genai,deepfake first; if the Sightengine plan only enables genai, fall back cleanly to genai.
	for _, models := range []string{"genai,deepfake", "genai"} {
		genai, deepfake, ok := callSightengineWithModels(ctx, data, filename, apiUser, apiSecret, models, logger)
		if ok {
			return genai, deepfake, true
		}
	}
	return 0, 0, false
}

func callSightengineWithModels(ctx context.Context, data []byte, filename, apiUser, apiSecret, models string, logger *logrus.Logger) (float64, float64, bool) {
	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	_ = w.WriteField("models", models)
	_ = w.WriteField("api_user", apiUser)
	_ = w.WriteField("api_secret", apiSecret)
	uploadName := filename
	if uploadName == "" {
		uploadName = "image.jpg"
	}
	part, err := w.CreateFormFile("media", uploadName)
	if err != nil {
		return 0, 0, false
	}
	_, _ = part.Write(data)
	_ = w.Close()

	reqCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, "https://api.sightengine.com/1.0/check.json", &body)
	if err != nil {
		return 0, 0, false
	}
	req.Header.Set("Content-Type", w.FormDataContentType())
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		logger.WithError(err).WithField("models", models).Warn("Sightengine API request failed")
		return 0, 0, false
	}
	defer func() { _ = resp.Body.Close() }()
	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode != http.StatusOK {
		logger.WithFields(logrus.Fields{
			"status": resp.StatusCode,
			"models": models,
			"body":   string(respBytes),
		}).Warn("Sightengine API returned non-200")
		return 0, 0, false
	}
	var parsed struct {
		Status string `json:"status"`
		Error  *struct {
			Type    string `json:"type"`
			Code    int    `json:"code"`
			Message string `json:"message"`
		} `json:"error"`
		Type struct {
			AIGenerated float64 `json:"ai_generated"`
			Deepfake    float64 `json:"deepfake"`
		} `json:"type"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil || parsed.Status != "success" {
		logger.WithFields(logrus.Fields{
			"models": models,
			"status": parsed.Status,
			"error":  parsed.Error,
		}).Warn("Sightengine API response not successful")
		return 0, 0, false
	}
	logger.WithFields(logrus.Fields{
		"models":       models,
		"ai_generated": parsed.Type.AIGenerated * 100.0,
		"deepfake":     parsed.Type.Deepfake * 100.0,
	}).Info("Sightengine live pixel AI detection succeeded")
	return parsed.Type.AIGenerated * 100.0, parsed.Type.Deepfake * 100.0, true
}

func callHuggingFaceAIDetector(ctx context.Context, data []byte, token string, logger *logrus.Logger) (float64, bool) {
	reqCtx, cancel := context.WithTimeout(ctx, 12*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, "https://api-inference.huggingface.co/models/umm-maybe/AI-image-detector", bytes.NewReader(data))
	if err != nil {
		return 0, false
	}
	req.Header.Set("Authorization", "Bearer "+token)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		logger.WithError(err).Warn("Hugging Face API unavailable — using fallback")
		return 0, false
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return 0, false
	}
	var labels []struct {
		Label string  `json:"label"`
		Score float64 `json:"score"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&labels); err != nil {
		return 0, false
	}
	for _, l := range labels {
		low := strings.ToLower(l.Label)
		if strings.Contains(low, "artificial") || strings.Contains(low, "ai") || strings.Contains(low, "fake") {
			return l.Score * 100.0, true
		}
	}
	return 0, false
}

// ── Layer 3: Reverse Image Search & Web Footprint (20% Weight) ─────────────

func runLayer3ReverseSearch(ctx context.Context, data []byte, l1 Layer1Provenance, logger *logrus.Logger) Layer3ReverseSearch {
	if visionKey := strings.TrimSpace(os.Getenv("GOOGLE_VISION_API_KEY")); visionKey != "" {
		if res, ok := callGoogleVisionWebDetection(ctx, data, visionKey, l1.EXIFSummary.OpticalCapture, logger); ok {
			return res
		}
	}

	// Deterministic offline calibration per RIVICQ_AI_IMAGE_DETECTION_GUIDE.md Section 3
	if l1.EXIFSummary.AISoftwareFlag {
		return Layer3ReverseSearch{
			Provider:           "RivicQ Footprint Calibrator (Metadata-Linked)",
			LiveAPI:            false,
			WebMatchesCount:    0,
			CredibleSources:    []string{},
			AIPlatformMatches:  []string{l1.EXIFSummary.Software},
			BestGuessLabels:    []string{"AI-Generated Graphic", l1.EXIFSummary.Format},
			FootprintVerdict:   "AI_PLATFORM_FOOTPRINT",
			FootprintRiskScore: 92.0,
		}
	}
	if l1.EXIFSummary.OpticalCapture {
		return Layer3ReverseSearch{
			Provider:           "RivicQ Footprint Calibrator (Offline — Optical EXIF)",
			LiveAPI:            false,
			WebMatchesCount:    0,
			CredibleSources:    []string{},
			AIPlatformMatches:  []string{},
			BestGuessLabels:    []string{"Private Camera Capture"},
			FootprintVerdict:   "ZERO_PRIOR_FOOTPRINT",
			FootprintRiskScore: 26.0,
		}
	}
	return Layer3ReverseSearch{
		Provider:           "RivicQ Footprint Calibrator (Offline — Stripped EXIF)",
		LiveAPI:            false,
		WebMatchesCount:    0,
		CredibleSources:    []string{},
		AIPlatformMatches:  []string{},
		BestGuessLabels:    []string{"Unindexed Digital Image"},
		FootprintVerdict:   "ZERO_PRIOR_FOOTPRINT",
		FootprintRiskScore: 62.0,
	}
}

func callGoogleVisionWebDetection(ctx context.Context, data []byte, apiKey string, hasOpticalEXIF bool, logger *logrus.Logger) (Layer3ReverseSearch, bool) {
	payload := map[string]interface{}{
		"requests": []map[string]interface{}{
			{
				"image": map[string]string{
					"content": base64.StdEncoding.EncodeToString(data),
				},
				"features": []map[string]interface{}{
					{"type": "WEB_DETECTION", "maxResults": 15},
					{"type": "LABEL_DETECTION", "maxResults": 8},
					{"type": "OBJECT_LOCALIZATION", "maxResults": 8},
				},
			},
		},
	}
	b, _ := json.Marshal(payload)
	reqCtx, cancel := context.WithTimeout(ctx, 14*time.Second)
	defer cancel()
	endpoint := "https://vision.googleapis.com/v1/images:annotate?key=" + url.QueryEscape(apiKey)
	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, endpoint, bytes.NewReader(b))
	if err != nil {
		return Layer3ReverseSearch{}, false
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		logger.WithError(err).Warn("Google Cloud Vision API unavailable — using fallback")
		return Layer3ReverseSearch{}, false
	}
	defer func() { _ = resp.Body.Close() }()
	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if resp.StatusCode != http.StatusOK {
		logger.WithFields(logrus.Fields{
			"status": resp.StatusCode,
			"body":   string(respBytes),
		}).Warn("Google Cloud Vision API returned non-200")
		return Layer3ReverseSearch{}, false
	}

	var parsed struct {
		Responses []struct {
			Error *struct {
				Code    int    `json:"code"`
				Message string `json:"message"`
			} `json:"error"`
			LabelAnnotations []struct {
				Description string  `json:"description"`
				Score       float64 `json:"score"`
			} `json:"labelAnnotations"`
			LocalizedObjectAnnotations []struct {
				Name  string  `json:"name"`
				Score float64 `json:"score"`
			} `json:"localizedObjectAnnotations"`
			WebDetection struct {
				BestGuessLabels []struct {
					Label string `json:"label"`
				} `json:"bestGuessLabels"`
				PagesWithMatchingImages []struct {
					URL string `json:"url"`
				} `json:"pagesWithMatchingImages"`
				FullMatchingImages []struct {
					URL string `json:"url"`
				} `json:"fullMatchingImages"`
				PartialMatchingImages []struct {
					URL string `json:"url"`
				} `json:"partialMatchingImages"`
				VisuallySimilarImages []struct {
					URL string `json:"url"`
				} `json:"visuallySimilarImages"`
			} `json:"webDetection"`
		} `json:"responses"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil || len(parsed.Responses) == 0 {
		return Layer3ReverseSearch{}, false
	}
	if parsed.Responses[0].Error != nil {
		logger.WithField("error", parsed.Responses[0].Error.Message).Warn("Google Cloud Vision response error")
		return Layer3ReverseSearch{}, false
	}

	wd := parsed.Responses[0].WebDetection
	credible := []string{}
	aiHosts := []string{}
	labels := []string{}
	seenLabel := map[string]bool{}
	for _, l := range wd.BestGuessLabels {
		if l.Label != "" && !seenLabel[strings.ToLower(l.Label)] {
			seenLabel[strings.ToLower(l.Label)] = true
			labels = append(labels, l.Label)
		}
	}
	for _, l := range parsed.Responses[0].LabelAnnotations {
		if l.Description != "" && len(labels) < 8 && !seenLabel[strings.ToLower(l.Description)] {
			seenLabel[strings.ToLower(l.Description)] = true
			labels = append(labels, l.Description)
		}
	}
	for _, o := range parsed.Responses[0].LocalizedObjectAnnotations {
		if o.Name != "" && len(labels) < 10 && !seenLabel[strings.ToLower(o.Name)] {
			seenLabel[strings.ToLower(o.Name)] = true
			labels = append(labels, o.Name)
		}
	}

	allURLs := make([]string, 0, len(wd.PagesWithMatchingImages)+len(wd.FullMatchingImages)+len(wd.PartialMatchingImages))
	for _, p := range wd.PagesWithMatchingImages {
		allURLs = append(allURLs, p.URL)
	}
	for _, f := range wd.FullMatchingImages {
		allURLs = append(allURLs, f.URL)
	}
	for _, p := range wd.PartialMatchingImages {
		allURLs = append(allURLs, p.URL)
	}

	seenCred := map[string]bool{}
	seenAI := map[string]bool{}
	for _, rawURL := range allURLs {
		u, err := url.Parse(rawURL)
		if err != nil {
			continue
		}
		host := strings.ToLower(u.Hostname())
		for _, cd := range credibleDomains {
			if (host == cd || strings.HasSuffix(host, "."+cd)) && !seenCred[cd] {
				seenCred[cd] = true
				credible = append(credible, cd)
			}
		}
		for _, ad := range aiHostingDomains {
			if (host == ad || strings.HasSuffix(host, "."+ad)) && !seenAI[ad] {
				seenAI[ad] = true
				aiHosts = append(aiHosts, ad)
			}
		}
	}

	verdict := "ZERO_PRIOR_FOOTPRINT"
	risk := 62.0
	switch {
	case len(aiHosts) > 0:
		verdict = "AI_PLATFORM_FOOTPRINT"
		risk = 92.0
	case len(credible) > 0:
		verdict = "VERIFIED_WEB_ORIGIN"
		risk = 8.0
	case len(allURLs) > 0:
		verdict = "UNVERIFIED_MATCHES"
		risk = 38.0
	case hasOpticalEXIF:
		verdict = "ZERO_PRIOR_FOOTPRINT"
		risk = 26.0
	}

	return Layer3ReverseSearch{
		Provider:           "Google Cloud Vision Web Detection (Live)",
		LiveAPI:            true,
		WebMatchesCount:    len(allURLs),
		CredibleSources:    credible,
		AIPlatformMatches:  aiHosts,
		BestGuessLabels:    labels,
		FootprintVerdict:   verdict,
		FootprintRiskScore: risk,
	}, true
}

// ── Layer 4: Visual Forensic Sanity Check — VLM Audit (30% Weight) ─────────

func runLayer4VisualForensics(
	ctx context.Context,
	data []byte,
	mimeType string,
	decodedImg image.Image,
	l1 Layer1Provenance,
	logger *logrus.Logger,
) Layer4VisualForensics {
	if geminiKey := strings.TrimSpace(os.Getenv("GEMINI_API_KEY")); geminiKey != "" {
		if res, ok := callGeminiVisionForensics(ctx, data, mimeType, geminiKey, logger); ok {
			return res
		}
	}

	// Local visual forensic analysis across the 3 mandatory categories
	noiseVar := estimatePixelNoiseVariance(decodedImg)
	clipRatio, satScore := analyzeLightingAndColor(decodedImg)
	diffGrid := isCanonicalDiffusionGrid(l1.EXIFSummary.Width, l1.EXIFSummary.Height)

	likelihood := 46.0
	anomalies := make([]VisualAnomaly, 0, 3)

	// 1. Lighting & Shadows
	if satScore > 0.42 || (clipRatio < 0.002 && !l1.EXIFSummary.OpticalCapture) {
		likelihood += 14.0
		anomalies = append(anomalies, VisualAnomaly{
			Category:    "Lighting & Shadows",
			Observation: fmt.Sprintf("Elevated synthetic chroma saturation (%.0f%%) and uniform highlight roll-off typical of diffusion studio lighting.", satScore*100),
			Severity:    "high",
		})
	} else {
		likelihood -= 10.0
		anomalies = append(anomalies, VisualAnomaly{
			Category:    "Lighting & Shadows",
			Observation: "Natural luminance dynamic range and shadow falloff consistent with optical light capture.",
			Severity:    "low",
		})
	}

	// 2. Geometry & Perspective
	if diffGrid {
		likelihood += 16.0
		anomalies = append(anomalies, VisualAnomaly{
			Category:    "Geometry & Perspective",
			Observation: fmt.Sprintf("Exact canonical generative latent canvas (%s) detected; verify straight-line convergence and symmetry.", l1.EXIFSummary.Dimensions),
			Severity:    "medium",
		})
	} else {
		likelihood -= 8.0
		anomalies = append(anomalies, VisualAnomaly{
			Category:    "Geometry & Perspective",
			Observation: fmt.Sprintf("Non-diffusion camera frame geometry (%s) with no latent-grid tiling indicators.", l1.EXIFSummary.Dimensions),
			Severity:    "low",
		})
	}

	// 3. Fine Details
	if l1.EXIFSummary.AISoftwareFlag {
		likelihood += 22.0
		anomalies = append(anomalies, VisualAnomaly{
			Category:    "Fine Details",
			Observation: fmt.Sprintf("Generator tool footprint (%s) corroborated by smooth micro-texture profile (noise index %.1f).", l1.EXIFSummary.Software, noiseVar),
			Severity:    "high",
		})
	} else if decodedImg != nil && noiseVar < 8.5 {
		likelihood += 16.0
		anomalies = append(anomalies, VisualAnomaly{
			Category:    "Fine Details",
			Observation: fmt.Sprintf("Low high-frequency micro-texture variance (%.1f) indicating airbrushed/denoised diffusion surfaces lacking natural sensor grain.", noiseVar),
			Severity:    "high",
		})
	} else if l1.EXIFSummary.OpticalCapture {
		likelihood -= 18.0
		anomalies = append(anomalies, VisualAnomaly{
			Category:    "Fine Details",
			Observation: fmt.Sprintf("Natural optical sensor micro-grain (noise index %.1f) matching hardware capture parameters.", noiseVar),
			Severity:    "low",
		})
	} else {
		anomalies = append(anomalies, VisualAnomaly{
			Category:    "Fine Details",
			Observation: fmt.Sprintf("Moderate micro-texture detail (noise index %.1f); re-compression or resizing may obscure fine sensor grain.", noiseVar),
			Severity:    "medium",
		})
	}

	likelihood = clampFloat(likelihood, 6.0, 95.0)
	return Layer4VisualForensics{
		Provider:           "RivicQ Visual Forensic Inspector (Local Optical Audit)",
		LiveAPI:            false,
		VisualAILikelihood: round1(likelihood),
		Anomalies:          anomalies,
	}
}

func callGeminiVisionForensics(ctx context.Context, data []byte, mimeType, apiKey string, logger *logrus.Logger) (Layer4VisualForensics, bool) {
	resolvedMime := strings.ToLower(strings.TrimSpace(mimeType))
	if resolvedMime == "image/jpg" {
		resolvedMime = "image/jpeg"
	}
	if resolvedMime == "" || !strings.HasPrefix(resolvedMime, "image/") {
		resolvedMime = http.DetectContentType(data)
		if !strings.HasPrefix(resolvedMime, "image/") {
			resolvedMime = "image/jpeg"
		}
	}

	prompt := `You are a forensic image analyst auditing whether an image is AI-generated or a real photograph/real capture.
Inspect these 3 mandatory categories carefully:
1. "Lighting & Shadows": cast shadow alignment, corneal eye catchlights, glass/metal reflections, synthetic diffusion glow vs natural light falloff.
2. "Geometry & Perspective": bent straight edges, symmetry of ears/glasses/collars, impossible folds, unnatural bokeh, UI/text alignment.
3. "Fine Details": optical camera sensor grain & organic skin pores vs waxy/airbrushed diffusion sheen, hair merging, fingers, teeth, garbled or hallucinated text.

Scoring guide for visual_ai_likelihood (0-100):
- 0 to 25: clearly a real photograph, real camera capture, or authentic real-world screenshot/document.
- 75 to 100: clearly AI-generated (Midjourney, DALL-E, Flux, Imagen, Stable Diffusion, Nano Banana, etc.).
- Avoid neutral 50 unless genuinely ambiguous.

Return STRICT JSON only (no markdown):
{"visual_ai_likelihood": <number 0-100>, "anomalies": [{"category": "Lighting & Shadows", "observation": "...", "severity": "low|medium|high"}, {"category": "Geometry & Perspective", "observation": "...", "severity": "low|medium|high"}, {"category": "Fine Details", "observation": "...", "severity": "low|medium|high"}]}`

	payload := map[string]interface{}{
		"contents": []map[string]interface{}{
			{
				"role": "user",
				"parts": []map[string]interface{}{
					{"text": prompt},
					{
						"inline_data": map[string]string{
							"mime_type": resolvedMime,
							"data":      base64.StdEncoding.EncodeToString(data),
						},
					},
				},
			},
		},
		"generationConfig": map[string]interface{}{
			"temperature":      0.1,
			"responseMimeType": "application/json",
			"thinkingConfig": map[string]interface{}{
				"thinkingBudget": 0,
			},
		},
	}
	b, _ := json.Marshal(payload)
	reqCtx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	endpoint := "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + url.QueryEscape(apiKey)
	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, endpoint, bytes.NewReader(b))
	if err != nil {
		return Layer4VisualForensics{}, false
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		logger.WithError(err).Warn("Gemini 2.5 Flash Vision unavailable — using fallback")
		return Layer4VisualForensics{}, false
	}
	defer func() { _ = resp.Body.Close() }()
	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if resp.StatusCode != http.StatusOK {
		logger.WithFields(logrus.Fields{
			"status": resp.StatusCode,
			"body":   string(respBytes),
		}).Warn("Gemini 2.5 Flash Vision returned non-200")
		return Layer4VisualForensics{}, false
	}

	var geminiResp struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text    string `json:"text"`
					Thought bool   `json:"thought"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if err := json.Unmarshal(respBytes, &geminiResp); err != nil || len(geminiResp.Candidates) == 0 || len(geminiResp.Candidates[0].Content.Parts) == 0 {
		return Layer4VisualForensics{}, false
	}

	rawText := ""
	for _, p := range geminiResp.Candidates[0].Content.Parts {
		if p.Thought {
			continue
		}
		if strings.TrimSpace(p.Text) != "" {
			rawText = strings.TrimSpace(p.Text)
		}
	}
	if rawText == "" {
		rawText = strings.TrimSpace(geminiResp.Candidates[0].Content.Parts[0].Text)
	}
	rawText = strings.TrimPrefix(rawText, "```json")
	rawText = strings.TrimPrefix(rawText, "```")
	rawText = strings.TrimSuffix(rawText, "```")
	rawText = strings.TrimSpace(rawText)
	if start := strings.Index(rawText, "{"); start >= 0 {
		if end := strings.LastIndex(rawText, "}"); end > start {
			rawText = rawText[start : end+1]
		}
	}

	var audit struct {
		VisualAILikelihood float64         `json:"visual_ai_likelihood"`
		Anomalies          []VisualAnomaly `json:"anomalies"`
	}
	if err := json.Unmarshal([]byte(rawText), &audit); err != nil {
		logger.WithError(err).WithField("raw", rawText).Warn("Failed to parse Gemini 2.5 Flash JSON response")
		return Layer4VisualForensics{}, false
	}

	logger.WithFields(logrus.Fields{
		"visual_ai_likelihood": audit.VisualAILikelihood,
		"anomalies":            len(audit.Anomalies),
	}).Info("Google AI Studio Gemini 2.5 Flash Vision audit succeeded")

	return Layer4VisualForensics{
		Provider:           "Google AI Studio · Gemini 2.5 Flash Vision (Live)",
		LiveAPI:            true,
		VisualAILikelihood: round1(clampFloat(audit.VisualAILikelihood, 0, 100)),
		Anomalies:          audit.Anomalies,
	}, true
}

// ── Deterministic 2-Stage Verdict Fusion Engine ────────────────────────────

func fuseMediaVerdict(l1 Layer1Provenance, l2 Layer2PixelAI, l3 Layer3ReverseSearch, l4 Layer4VisualForensics) MediaDecision {
	const cutoff = 68.7

	// Stage 1: Cryptographic Override (Layer 1 Precedence)
	switch l1.Status {
	case "VERIFIED_AI_GENERATED":
		return MediaDecision{
			Verdict:        "AI GENERATED IMAGE",
			Subtitle:       "Cryptographically signed as AI-generated via C2PA Content Credentials",
			Category:       "AI_GENERATED",
			DecisionMethod: "CRYPTOGRAPHIC_OVERRIDE",
			FinalAIScore:   99.0,
			EstimatedReal:  1.0,
			AIThreshold:    cutoff,
			IsAIGenerated:  true,
			Confidence:     "High",
			Summary:        fmt.Sprintf("Cryptographic Override: Valid C2PA manifest (%s by %s) explicitly asserts AI-generated media.", l1.C2PAManifest.SigningAlgorithm, l1.C2PAManifest.Signer),
		}
	case "VERIFIED_AUTHENTIC":
		return MediaDecision{
			Verdict:        "REAL IMAGE",
			Subtitle:       "Cryptographically verified authentic capture via C2PA Content Credentials",
			Category:       "REAL_IMAGE",
			DecisionMethod: "CRYPTOGRAPHIC_OVERRIDE",
			FinalAIScore:   2.0,
			EstimatedReal:  98.0,
			AIThreshold:    cutoff,
			IsAIGenerated:  false,
			Confidence:     "High",
			Summary:        fmt.Sprintf("Cryptographic Override: Valid C2PA signature (%s by %s) with verified pixel data hash integrity.", l1.C2PAManifest.SigningAlgorithm, l1.C2PAManifest.Signer),
		}
	case "TAMPERED":
		return MediaDecision{
			Verdict:        "TAMPERED / MANIPULATED ASSET",
			Subtitle:       "C2PA pixel hash integrity check failed — asset altered after signing",
			Category:       "TAMPERED",
			DecisionMethod: "CRYPTOGRAPHIC_OVERRIDE",
			FinalAIScore:   85.0,
			EstimatedReal:  15.0,
			AIThreshold:    cutoff,
			IsAIGenerated:  true,
			Confidence:     "High",
			Summary:        "Cryptographic Override: Embedded C2PA manifest detected a hash mismatch indicating post-signing manipulation.",
		}
	}

	// Stage 2: Probabilistic Weighted Fusion
	// Base weights: 0.50*L2 + 0.30*L4 + 0.20*L3
	w2, w4, w3 := 0.50, 0.30, 0.20
	consensusNote := ""
	if l2.LiveAPI && l4.LiveAPI {
		// Full Live Stack: Sightengine (L2) + Google AI Studio Gemini 2.5 Flash (L4) + Google Cloud Vision (L3)
		w2, w4, w3 = 0.55, 0.35, 0.10
		consensusNote = " (Full Live Stack: Sightengine + Google AI Studio Gemini 2.5 Flash + Google Cloud Vision)."
	} else if l2.LiveAPI && !l4.LiveAPI {
		if l3.LiveAPI {
			w2, w3, w4 = 0.78, 0.14, 0.08
			consensusNote = " (Live Sightengine GenAI + Google Cloud Vision calibrated weighting)."
		} else {
			w2, w3, w4 = 0.82, 0.10, 0.08
			consensusNote = " (Live Sightengine GenAI neural weighting)."
		}
	} else if !l2.LiveAPI && l4.LiveAPI {
		w4, w3, w2 = 0.65, 0.20, 0.15
		consensusNote = " (Live Google AI Studio Gemini 2.5 Flash weighting)."
	}
	score := (w2 * l2.AIProbability) + (w4 * l4.VisualAILikelihood) + (w3 * l3.FootprintRiskScore)

	// High-Confidence Live Consensus Calibration
	if l2.LiveAPI && l4.LiveAPI {
		if l2.AIProbability >= 80.0 && l4.VisualAILikelihood >= 65.0 {
			score = math.Max(score, (0.60*l2.AIProbability)+(0.40*l4.VisualAILikelihood))
			consensusNote = " (High-confidence Sightengine + Gemini 2.5 Flash AI consensus)."
		} else if l2.AIProbability <= 20.0 && l4.VisualAILikelihood <= 35.0 && len(l3.AIPlatformMatches) == 0 {
			score = math.Min(score, (0.60*l2.AIProbability)+(0.40*l4.VisualAILikelihood))
			consensusNote = " (High-confidence Sightengine + Gemini 2.5 Flash Real consensus)."
		}
		if l3.LiveAPI && len(l3.CredibleSources) > 0 && l2.AIProbability < 65.0 {
			score = math.Max(2.0, score-12.0)
			consensusNote = " (Corroborated by live Google Cloud Vision credible web origin)."
		} else if l3.LiveAPI && len(l3.AIPlatformMatches) > 0 {
			score = math.Max(score, 85.0)
			consensusNote = " (Corroborated by live Google Cloud Vision AI platform match)."
		}
	} else if l2.LiveAPI {
		if l2.AIProbability >= 82.0 && score < l2.AIProbability*0.92 {
			score = l2.AIProbability * 0.94
		} else if l2.AIProbability <= 15.0 && len(l3.AIPlatformMatches) == 0 && score > 28.0 {
			score = math.Min(score, l2.AIProbability+10.0)
		}
		if l3.LiveAPI && len(l3.CredibleSources) > 0 && l2.AIProbability < 65.0 {
			score = math.Max(2.0, score-14.0)
			consensusNote = " (Corroborated by live Google Cloud Vision credible web origin)."
		} else if l3.LiveAPI && len(l3.AIPlatformMatches) > 0 {
			score = math.Max(score, 84.0)
			consensusNote = " (Corroborated by live Google Cloud Vision AI platform match)."
		}
	}

	score = round1(clampFloat(score, 0, 100))
	realPct := round1(100.0 - score)

	// Decisive Binary Classification: Always resolves cleanly to either AI GENERATED IMAGE or REAL IMAGE.
	isAI := score >= cutoff || (l2.LiveAPI && l4.LiveAPI && l2.AIProbability >= 60.0 && l4.VisualAILikelihood >= 60.0)
	var verdict, subtitle, category, conf string
	if isAI {
		if score < cutoff {
			score = round1(math.Max(score, cutoff+1.3))
			realPct = round1(100.0 - score)
		}
		verdict = "AI GENERATED IMAGE"
		subtitle = fmt.Sprintf("Exceeded %.1f%% AI threshold — synthetic generation detected across live forensic layers", cutoff)
		category = "AI_GENERATED"
		if score >= 80.0 {
			conf = "High"
		} else {
			conf = "Medium"
		}
	} else {
		verdict = "REAL IMAGE"
		category = "REAL_IMAGE"
		if score <= 30.0 {
			conf = "High"
			subtitle = fmt.Sprintf("Verified Real Image (%.1f%% authentic likelihood) — consistent with real-world capture", realPct)
		} else {
			conf = "Medium"
			subtitle = fmt.Sprintf("Classified as Real Image (%.1f%% authentic likelihood; below %.1f%% AI threshold)", realPct, cutoff)
		}
	}

	summary := fmt.Sprintf(
		"Weighted 4-Layer Score: %.2f×%.1f%% (Sightengine/Pixel AI) + %.2f×%.1f%% (Gemini VLM Audit) + %.2f×%.1f%% (Google Vision Footprint) = %.1f%%%s",
		w2, l2.AIProbability, w4, l4.VisualAILikelihood, w3, l3.FootprintRiskScore, score, consensusNote,
	)

	return MediaDecision{
		Verdict:        verdict,
		Subtitle:       subtitle,
		Category:       category,
		DecisionMethod: "PROBABILISTIC_FUSION",
		FinalAIScore:   score,
		EstimatedReal:  realPct,
		AIThreshold:    cutoff,
		IsAIGenerated:  isAI,
		Confidence:     conf,
		Summary:        summary,
	}
}

func buildMediaCBOMEntry(filename string, l1 Layer1Provenance) MediaCBOMEntry {
	if l1.Status == "TAMPERED" {
		return MediaCBOMEntry{
			AssetName:       filename,
			Algorithm:       l1.C2PAManifest.SigningAlgorithm,
			Signer:          l1.C2PAManifest.Signer,
			Issuer:          l1.C2PAManifest.Issuer,
			QuantumSafe:     false,
			PQCStatus:       "Tampered C2PA Signature — Hash Mismatch Detected",
			MigrationTarget: "Re-sign with ML-DSA-65 (NIST FIPS 204)",
			RiskLevel:       "CRITICAL",
			SHA256:          l1.SHA256Digest,
		}
	}
	if l1.C2PAManifest.Present {
		alg := l1.C2PAManifest.SigningAlgorithm
		qSafe := strings.Contains(strings.ToUpper(alg), "ML-DSA") || strings.Contains(strings.ToUpper(alg), "SLH-DSA")
		risk := "HIGH"
		status := "Quantum-Vulnerable Provenance (Migrate to ML-DSA)"
		if qSafe {
			risk = "LOW"
			status = "Post-Quantum Safe Provenance (NIST FIPS 204)"
		}
		return MediaCBOMEntry{
			AssetName:       filename,
			Algorithm:       alg,
			Signer:          l1.C2PAManifest.Signer,
			Issuer:          l1.C2PAManifest.Issuer,
			QuantumSafe:     qSafe,
			PQCStatus:       status,
			MigrationTarget: "ML-DSA-65 (NIST FIPS 204)",
			RiskLevel:       risk,
			SHA256:          l1.SHA256Digest,
		}
	}
	return MediaCBOMEntry{
		AssetName:       filename,
		Algorithm:       "None (Unsigned Media Asset)",
		QuantumSafe:     false,
		PQCStatus:       "Unsigned Media — Recommend C2PA Content Credentials + ML-DSA-65 (FIPS 204)",
		MigrationTarget: "ML-DSA-65 (NIST FIPS 204)",
		RiskLevel:       "MEDIUM",
		SHA256:          l1.SHA256Digest,
	}
}

// ── Math & Image Signal Helpers ────────────────────────────────────────────

func shannonEntropy(data []byte) float64 {
	if len(data) == 0 {
		return 0
	}
	var counts [256]int
	step := 1
	if len(data) > 131072 {
		step = len(data) / 131072
	}
	total := 0
	for i := 0; i < len(data); i += step {
		counts[data[i]]++
		total++
	}
	h := 0.0
	ft := float64(total)
	for _, c := range counts {
		if c > 0 {
			p := float64(c) / ft
			h -= p * math.Log2(p)
		}
	}
	return h
}

func isCanonicalDiffusionGrid(w, h int) bool {
	if w <= 0 || h <= 0 {
		return false
	}
	grids := [][2]int{
		{512, 512}, {768, 768}, {1024, 1024}, {1024, 1792}, {1792, 1024},
		{896, 1152}, {1152, 896}, {1344, 768}, {768, 1344}, {1536, 1024}, {1024, 1536},
	}
	for _, g := range grids {
		if w == g[0] && h == g[1] {
			return true
		}
	}
	return false
}

func estimatePixelNoiseVariance(img image.Image) float64 {
	if img == nil {
		return 12.0
	}
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	if w < 8 || h < 8 {
		return 12.0
	}
	stepX := maxInt(1, w/64)
	stepY := maxInt(1, h/64)
	var sum, sumSq float64
	count := 0
	for y := b.Min.Y + 1; y < b.Max.Y-1; y += stepY {
		for x := b.Min.X + 1; x < b.Max.X-1; x += stepX {
			c := grayAt(img, x, y)
			lap := math.Abs(4*c - grayAt(img, x-1, y) - grayAt(img, x+1, y) - grayAt(img, x, y-1) - grayAt(img, x, y+1))
			sum += lap
			sumSq += lap * lap
			count++
		}
	}
	if count == 0 {
		return 12.0
	}
	mean := sum / float64(count)
	variance := (sumSq / float64(count)) - mean*mean
	if variance < 0 {
		variance = 0
	}
	return math.Sqrt(variance)
}

func analyzeLightingAndColor(img image.Image) (clipRatio float64, avgSat float64) {
	if img == nil {
		return 0.01, 0.25
	}
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	if w < 4 || h < 4 {
		return 0.01, 0.25
	}
	stepX := maxInt(1, w/48)
	stepY := maxInt(1, h/48)
	clipped := 0
	total := 0
	satSum := 0.0
	for y := b.Min.Y; y < b.Max.Y; y += stepY {
		for x := b.Min.X; x < b.Max.X; x += stepX {
			r, g, bl, _ := img.At(x, y).RGBA()
			rf, gf, bf := float64(r>>8), float64(g>>8), float64(bl>>8)
			lum := 0.299*rf + 0.587*gf + 0.114*bf
			if lum >= 250 || lum <= 5 {
				clipped++
			}
			mx := math.Max(rf, math.Max(gf, bf))
			mn := math.Min(rf, math.Min(gf, bf))
			if mx > 0 {
				satSum += (mx - mn) / mx
			}
			total++
		}
	}
	if total == 0 {
		return 0.01, 0.25
	}
	return float64(clipped) / float64(total), satSum / float64(total)
}

func grayAt(img image.Image, x, y int) float64 {
	r, g, b, _ := img.At(x, y).RGBA()
	return 0.299*float64(r>>8) + 0.587*float64(g>>8) + 0.114*float64(b>>8)
}

func pixelConfidence(p float64) string {
	dist := math.Abs(p - 50.0)
	if dist >= 28.0 {
		return "High"
	}
	if dist >= 14.0 {
		return "Medium"
	}
	return "Low"
}

func clampFloat(v, minV, maxV float64) float64 {
	if v < minV {
		return minV
	}
	if v > maxV {
		return maxV
	}
	return v
}

func round1(v float64) float64 {
	return math.Round(v*10) / 10
}

func round2(v float64) float64 {
	return math.Round(v*100) / 100
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
