package shared

import (
	"bytes"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"hash/crc32"
	"image"
	"image/color"
	"image/png"
	"math/rand"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/sirupsen/logrus"
)

func buildTestPNGWithText(width, height int, noisy bool, textChunks map[string]string) []byte {
	img := image.NewRGBA(image.Rect(0, 0, width, height))
	rng := rand.New(rand.NewSource(42))
	for y := 0; y < height; y++ {
		for x := 0; x < width; x++ {
			if noisy {
				r := uint8(80 + rng.Intn(140))
				g := uint8(70 + rng.Intn(145))
				b := uint8(60 + rng.Intn(150))
				img.SetRGBA(x, y, color.RGBA{R: r, G: g, B: b, A: 255})
			} else {
				// Smooth uniform gradient (low sensor noise variance)
				r := uint8(100 + (x*40)/width)
				g := uint8(110 + (y*40)/height)
				b := uint8(140)
				img.SetRGBA(x, y, color.RGBA{R: r, G: g, B: b, A: 255})
			}
		}
	}

	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	raw := buf.Bytes()

	if len(textChunks) == 0 || len(raw) < 12 {
		return raw
	}

	// Inject PNG tEXt chunks right before the final IEND chunk (last 12 bytes).
	head := raw[:len(raw)-12]
	iend := raw[len(raw)-12:]

	var out bytes.Buffer
	out.Write(head)
	for k, v := range textChunks {
		payload := append(append([]byte(k), 0), []byte(v)...)
		var lenBuf [4]byte
		binary.BigEndian.PutUint32(lenBuf[:], uint32(len(payload)))
		out.Write(lenBuf[:])
		chunkType := []byte("tEXt")
		out.Write(chunkType)
		out.Write(payload)
		crc := crc32.ChecksumIEEE(append(chunkType, payload...))
		var crcBuf [4]byte
		binary.BigEndian.PutUint32(crcBuf[:], crc)
		out.Write(crcBuf[:])
	}
	out.Write(iend)
	return out.Bytes()
}

func setupMediaTestRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	logger := logrus.New()
	logger.SetLevel(logrus.ErrorLevel)
	api := r.Group("/api/v1")
	SetupMediaProvenanceRoutes(api, logger)
	return r
}

func TestMediaProvenanceC2PAOverrideAI(t *testing.T) {
	r := setupMediaTestRouter()
	pngBytes := buildTestPNGWithText(512, 512, false, map[string]string{
		"c2pa":     "urn:c2pa:manifest jumb c2pa.actions trainedAlgorithmicMedia",
		"Software": "OpenAI DALL-E 3 / ChatGPT",
		"Issuer":   "OpenAI C2PA Root CA (ECDSA P-256 / SHA-256)",
	})

	payload, _ := json.Marshal(map[string]string{
		"filename":     "dalle_c2pa_sample.png",
		"image_base64": "data:image/png;base64," + base64.StdEncoding.EncodeToString(pngBytes),
	})

	req := httptest.NewRequest(http.MethodPost, "/api/v1/media/analyze", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d: %s", w.Code, w.Body.String())
	}

	var resp MediaAnalysisReport
	if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
		t.Fatalf("unmarshal response: %v", err)
	}

	if resp.Decision.Category != "AI_GENERATED" || !resp.Decision.IsAIGenerated {
		t.Fatalf("expected AI_GENERATED, got category=%s isAI=%v", resp.Decision.Category, resp.Decision.IsAIGenerated)
	}
	if resp.Decision.DecisionMethod != "CRYPTOGRAPHIC_OVERRIDE" {
		t.Fatalf("expected CRYPTOGRAPHIC_OVERRIDE, got %s", resp.Decision.DecisionMethod)
	}
	if resp.Decision.FinalAIScore < 95.0 {
		t.Fatalf("expected final_ai_score >= 95.0, got %v", resp.Decision.FinalAIScore)
	}
	if !resp.Layers.Layer1Provenance.C2PAManifest.Present || resp.Layers.Layer1Provenance.Status != "VERIFIED_AI_GENERATED" {
		t.Fatalf("expected Layer 1 C2PA VERIFIED_AI_GENERATED, got present=%v status=%s", resp.Layers.Layer1Provenance.C2PAManifest.Present, resp.Layers.Layer1Provenance.Status)
	}
	if resp.CBOMEntry.AssetName == "" || resp.CBOMEntry.MigrationTarget == "" {
		t.Fatalf("expected populated CBOM entry, got %+v", resp.CBOMEntry)
	}
}

func TestMediaProvenanceRealOpticalCamera(t *testing.T) {
	r := setupMediaTestRouter()
	pngBytes := buildTestPNGWithText(640, 480, true, map[string]string{
		"Make":             "Nikon Corporation",
		"Model":            "Nikon Z8",
		"Lens":             "NIKKOR Z 24-70mm f/2.8 S",
		"ISO":              "ISO 1600",
		"ExposureTime":     "1/250s",
		"DateTimeOriginal": "2026:03:12 14:22:18",
	})

	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	fw, err := mw.CreateFormFile("file", "nikon_real_capture.png")
	if err != nil {
		t.Fatalf("create multipart form file: %v", err)
	}
	_, _ = fw.Write(pngBytes)
	_ = mw.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/v1/media/analyze", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d: %s", w.Code, w.Body.String())
	}

	var resp MediaAnalysisReport
	if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
		t.Fatalf("unmarshal response: %v", err)
	}

	if resp.Decision.Category != "REAL_IMAGE" || resp.Decision.IsAIGenerated {
		t.Fatalf("expected REAL_IMAGE for noisy Nikon camera PNG, got category=%s (score=%.3f)", resp.Decision.Category, resp.Decision.FinalAIScore)
	}
	if resp.Decision.FinalAIScore >= 68.7 {
		t.Fatalf("expected final_ai_score < 68.7, got %v", resp.Decision.FinalAIScore)
	}
	if !resp.Layers.Layer1Provenance.EXIFSummary.OpticalCapture {
		t.Fatalf("expected OpticalCapture=true")
	}

	// Verify scan history endpoint recorded the scan.
	listReq := httptest.NewRequest(http.MethodGet, "/api/v1/media/scans", nil)
	listW := httptest.NewRecorder()
	r.ServeHTTP(listW, listReq)
	if listW.Code != http.StatusOK {
		t.Fatalf("expected 200 OK from /media/scans, got %d", listW.Code)
	}
	if !strings.Contains(listW.Body.String(), "nikon_real_capture.png") {
		t.Fatalf("expected scan history to include nikon_real_capture.png")
	}
}

func TestMediaProvenanceStrippedDiffusionAI(t *testing.T) {
	r := setupMediaTestRouter()
	pngBytes := buildTestPNGWithText(1024, 1024, false, nil)

	payload, _ := json.Marshal(map[string]string{
		"filename":     "midjourney_stripped_1024.png",
		"image_base64": base64.StdEncoding.EncodeToString(pngBytes),
	})

	req := httptest.NewRequest(http.MethodPost, "/api/v1/media/analyze", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d: %s", w.Code, w.Body.String())
	}

	var resp MediaAnalysisReport
	if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
		t.Fatalf("unmarshal response: %v", err)
	}

	if resp.Decision.Category != "AI_GENERATED" || !resp.Decision.IsAIGenerated {
		t.Fatalf("expected AI_GENERATED for stripped smooth 1024x1024 PNG, got category=%s (score=%.3f)", resp.Decision.Category, resp.Decision.FinalAIScore)
	}
	if resp.Decision.AIThreshold != 68.7 {
		t.Fatalf("expected 68.7 threshold, got %v", resp.Decision.AIThreshold)
	}
}

func TestGoogleOAuthStatusAndLoginURL(t *testing.T) {
	t.Setenv("GOOGLE_OAUTH_CLIENT_ID", "247438951473-ohis6sjuisp0srmefgrjh4ocqgle1sag.apps.googleusercontent.com")
	t.Setenv("GOOGLE_OAUTH_CLIENT_SECRET", "test-secret-value")
	t.Setenv("GOOGLE_OAUTH_REDIRECT_URL", "http://localhost:3000/platform/oauth/callback")

	gin.SetMode(gin.TestMode)
	r := gin.New()
	logger := logrus.New()
	logger.SetLevel(logrus.ErrorLevel)
	r.GET("/api/v1/auth/google/status", GoogleOAuthStatusHandler(logger))
	r.GET("/api/v1/auth/google/login", GoogleLoginHandler(logger))

	// 1. Check status
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/auth/google/status", nil))
	if w.Code != http.StatusOK {
		t.Fatalf("status endpoint returned %d: %s", w.Code, w.Body.String())
	}
	var statusResp map[string]interface{}
	if err := json.Unmarshal(w.Body.Bytes(), &statusResp); err != nil {
		t.Fatalf("unmarshal status: %v", err)
	}
	if enabled, _ := statusResp["google_oauth_enabled"].(bool); !enabled {
		t.Fatalf("expected google_oauth_enabled=true, got %+v", statusResp)
	}

	// 2. Check login URL generation with edition=enterprise & intent=demo
	w2 := httptest.NewRecorder()
	r.ServeHTTP(w2, httptest.NewRequest(http.MethodGet, "/api/v1/auth/google/login?edition=enterprise&intent=demo", nil))
	if w2.Code != http.StatusOK {
		t.Fatalf("login endpoint returned %d: %s", w2.Code, w2.Body.String())
	}
	var loginResp map[string]string
	if err := json.Unmarshal(w2.Body.Bytes(), &loginResp); err != nil {
		t.Fatalf("unmarshal login: %v", err)
	}
	parsed, err := url.Parse(loginResp["auth_url"])
	if err != nil {
		t.Fatalf("invalid auth_url: %v", err)
	}
	q := parsed.Query()
	if q.Get("client_id") != "247438951473-ohis6sjuisp0srmefgrjh4ocqgle1sag.apps.googleusercontent.com" {
		t.Fatalf("unexpected client_id: %s", q.Get("client_id"))
	}
	if q.Get("redirect_uri") != "http://localhost:3000/platform/oauth/callback" {
		t.Fatalf("unexpected redirect_uri: %s", q.Get("redirect_uri"))
	}
	if !strings.Contains(q.Get("scope"), "openid") {
		t.Fatalf("expected openid scope, got %s", q.Get("scope"))
	}
	stateVal := q.Get("state")
	if stateVal == "" {
		t.Fatalf("expected non-empty state parameter")
	}
	entry, ok := consumeOAuthState(stateVal)
	if !ok || entry.Edition != "enterprise" || entry.Intent != "demo" {
		t.Fatalf("unexpected consumed state entry: ok=%v entry=%+v", ok, entry)
	}
	// Second consumption must fail (one-time use)
	if _, ok2 := consumeOAuthState(stateVal); ok2 {
		t.Fatalf("expected state to be single-use")
	}
}
