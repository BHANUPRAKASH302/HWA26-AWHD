# RivicQ Mobile App — 4-Layer AI-Generated vs. Real Image Detection & Cryptographic Media Provenance Guide

## 1. Executive Summary & Application Overview

**RivicQ** is a cross-platform Flutter + Node.js/Express + MongoDB Atlas mobile security platform for **Cryptographic Security Posture Management (CSPM)**, **Cryptographic Bill of Materials (CBOM)** discovery, and **Post-Quantum Cryptography (PQC)** readiness.

Integrated directly inside the **CBOM & Security Scanner (`New Scan` tab)** beneath **Target Cryptographic Scan**, the **Media Provenance & AI-Authenticity Analyzer** determines whether any uploaded image (`PNG`, `JPG`, `WebP`) is **AI-Generated** or **Real**, reports an exact **AI Probability Percentage (`0.0% – 100.0%`)**, explains the evidence across **4 concurrent detection layers**, and links cryptographic media signatures into RivicQ's **CBOM & NIST PQC** inventory.

### Core Platform Stack
| Component | Technology | Purpose |
| :--- | :--- | :--- |
| **Mobile Frontend** | Flutter (Dart), Riverpod, GoRouter, `image_picker` | Responsive iOS/Android/iPhone Duo foldable UI with Light/Dark theme support |
| **Backend API** | Node.js, Express (`POST /api/v1/media/analyze`) | Concurrent 4-layer orchestrator (`Promise.all`), multipart/base64 ingestion |
| **Database** | MongoDB Atlas (`rivicq_db`) | Stores scan history (`rivicq_media_scans`), CBOM assets (`rivicq_assets`), and audit logs |
| **Modular Python Services** | Python 3 (`layer1`–`layer4` + `fusion_engine.py`) | Reference modular microservices & `c2pa-python` / Pillow / Gemini SDK pipeline |
| **Open-Source GitHub Tools** | `contentauth/c2patool` v0.29.1, `MikeKovarik/exifr` | Cryptographic C2PA verification and deep EXIF/XMP/IPTC metadata forensics |
| **Cloud AI & Vision APIs** | Sightengine (`genai,deepfake`), Google Cloud Vision (`WEB_DETECTION`), Google Gemini 2.5 Flash Vision | Commercial-grade pixel AI classification, reverse web lookup, and VLM forensic auditing |

---

## 2. End-to-End 4-Layer Architecture

When a user uploads an image from the **Photo Library**, **Camera**, or **Quick Test Samples**, all 4 detection layers run **concurrently** with graceful fallbacks if any external API key is absent or offline:

```mermaid
flowchart TD
    U["User Uploads Image (PNG / JPG / WebP)<br/>Flutter Mobile App (Gallery / Camera)"] --> API["POST /api/v1/media/analyze<br/>Multipart FormData or Base64 JSON"]

    API --> L1["Layer 1: Cryptographic Provenance & Metadata<br/>c2patool v0.29.1 + exifr + Binary Parser"]
    API --> L2["Layer 2: Pixel-Level AI Detection (50% weight)<br/>Sightengine GenAI + Deepfake / HF / Entropy"]
    API --> L3["Layer 3: Reverse Image & Web Footprint (20% weight)<br/>Google Cloud Vision WEB_DETECTION"]
    API --> L4["Layer 4: Visual Forensic VLM Audit (30% weight)<br/>Google Gemini 2.5 Flash Vision / Ollama Vision"]

    L1 --> FE["Deterministic Verdict Fusion Engine"]
    L2 --> FE
    L3 --> FE
    L4 --> FE

    FE -->|"Valid C2PA Present"| CO["Cryptographic Override<br/>AI GENERATED (99%) / REAL (2%) / TAMPERED (85%)"]
    FE -->|"No C2PA Present"| PF["Probabilistic Fusion<br/>0.50*L2 + 0.30*L4 + 0.20*L3"]

    CO --> UI["Flutter Final Verdict Banner + Percentage + 4-Layer Cards"]
    PF --> UI
    L1 --> CBOM["RivicQ CBOM & NIST PQC Readiness Panel<br/>(Migrate Classical C2PA to ML-DSA-65)"]
    FE --> DB["MongoDB Atlas (rivicq_db.rivicq_media_scans)"]
```

---

## 3. Detailed Breakdown of All 4 Detection Layers & Techniques

Every uploaded image is visibly shown passing through all 4 scanners so the user knows the exact techniques verifying their image:

### Layer 1: Cryptographic Provenance & Metadata Analysis
> **Role:** Ground-truth cryptographic verification (takes precedence over probabilistic guesses when a valid C2PA signature exists).

- **Techniques Used:**
  1. **C2PA Content Credentials Verification (`contentauth/c2patool` v0.29.1 & `c2pa-python`):**
     - Extracts embedded JUMBF (`jumb`, `caBX`, `c2ma`, `c2cl`) cryptographic manifests.
     - Reads signer identity (`common_name`, `claim_generator`), certificate issuer, timestamp, and signing algorithm (`ES256`, `ES384`, `PS256`, `RS256`, `Ed25519`, `ML-DSA`).
     - Inspects C2PA assertions: `c2pa.ai_generated`, `trainedAlgorithmicMedia`, `compositeWithTrainedAlgorithmicMedia`, `c2pa.created`, `c2pa.edited`, and `c2pa.hash.data`.
  2. **Pixel Hash Tamper Detection:**
     - Checks `assertion.dataHash.match` / `validation_results.activeManifest.failure` for `hash.mismatch` or `assertion.dataHash.mismatch` to detect post-signing manipulation.
  3. **Deep EXIF / XMP / IPTC Metadata Forensics (`MikeKovarik/exifr` + Binary Header Parser):**
     - Inspects TIFF/EXIF/XMP/IPTC/ICC/JFIF and PNG `IHDR`/`tEXt`/`iTXt`/`eXIf` chunks.
     - Detects genuine camera optical capture parameters (`Make`, `Model`, `LensModel`, `ISO`, `FNumber`, `ExposureTime`, `FocalLength`, `DateTimeOriginal`).
     - Detects AI generator software footprints (`Midjourney`, `Stable Diffusion`, `ComfyUI`, `AUTOMATIC1111`, `DALL-E`, `Adobe Firefly`, `Flux`, `Imagen`, `GPT-Image`, `OpenAI`, `Generative Fill`, `Ideogram`, `Leonardo.ai`, `Runway`).
     - Flags `"Stripped / Missing"` metadata when EXIF/XMP headers have been scrubbed.
  4. **SHA-256 Asset Fingerprinting & CBOM/PQC Mapping:**
     - Computes full SHA-256 digest of the image bytes and generates a structured RivicQ CBOM record.
- **Output Signals:**
  - `status`: `"VERIFIED_AUTHENTIC"` | `"VERIFIED_AI_GENERATED"` | `"TAMPERED"` | `"NO_PROVENANCE_FOUND"`
  - `c2pa_manifest`: signer identity, algorithm, X.509 issuer/expiry, hash integrity boolean, assertions list.
  - `exif_summary`: camera make/model/lens, optical capture boolean, dimensions, format, file size, AI software flag.
  - `cbom_entry`: flags classical RSA/ECDSA C2PA signatures as `"Quantum-Vulnerable Provenance (Migrate to ML-DSA)"`.

---

### Layer 2: Pixel-Level AI Detection (Probabilistic — 50% Weight)
> **Role:** Detects microscopic synthetic pixel patterns left by modern diffusion and GAN models even when metadata is completely stripped.

- **Techniques Used:**
  1. **Primary (Live SOTA API) — Sightengine Dual-Model Classifier (`genai,deepfake`):**
     - Sends raw multipart image bytes to `https://api.sightengine.com/1.0/check.json` with `models=genai,deepfake`.
     - Evaluates both **Generative AI** (`type.ai_generated`, covering Midjourney, Flux, Stable Diffusion XL/3, DALL-E 3, GPT-Image, Imagen, Firefly, etc.) and **Deepfake Face Manipulation** (`type.deepfake`).
     - Computes combined pixel score:
       $$\text{Layer 2 Score} = \max(\text{GenAI \%},\ \text{Deepfake \%})$$
  2. **Secondary Fallback — Hugging Face ViT Classifier:**
     - Queries `umm-maybe/AI-image-detector` via Hugging Face Inference API if `HF_API_TOKEN` is configured.
  3. **Tertiary Local Forensic Fallback (Offline Resilience):**
     - **Shannon Spectral Byte Entropy** (bits/byte distribution across image payload).
     - **Canonical Diffusion Grid Resolution Detection** (`512×512`, `768×768`, `1024×1024`, `1024×1792`, `1792×1024`, `896×1152`, `1344×768`).
     - Header/EXIF optical-vs-synthetic consistency heuristics.
- **Output Signals:**
  - `ai_probability`: `0.0` to `100.0` (%)
  - `genai_score` & `deepfake_score`: exact per-model percentages
  - `confidence_level`: `"High"` (`|p - 50| >= 28`), `"Medium"` (`>= 14`), `"Low"` (`< 14`)
  - `caveat_note`: explicit transparency notice that pixel detectors are probabilistic and sensitive to heavy compression or re-encoding.

---

### Layer 3: Reverse Image Search & Web Footprint (20% Weight)
> **Role:** Verifies whether the image has an established real-world origin on credible news/wire/photography sites, appears on AI-art platforms, or has zero prior online footprint.

- **Techniques Used:**
  1. **Google Cloud Vision API (`WEB_DETECTION`):**
     - Submits base64 image content to `https://vision.googleapis.com/v1/images:annotate` with `type: "WEB_DETECTION"` (`maxResults: 15`).
     - Collects `pagesWithMatchingImages`, `fullMatchingImages`, `partialMatchingImages`, `bestGuessLabels`, and `webEntities`.
  2. **Credible Source Allowlist Classification:**
     - Checks matched URLs against trusted news, wire, stock, and scientific agencies (`reuters.com`, `apnews.com`, `bbc.com`, `nytimes.com`, `theguardian.com`, `afp.com`, `gettyimages.com`, `bloomberg.com`, `wsj.com`, `commons.wikimedia.org`, `unsplash.com`, `pexels.com`, `nasa.gov`, `esa.int`, etc.).
  3. **AI-Hosting Platform Detection:**
     - Checks matched URLs against known AI image repositories (`civitai.com`, `lexica.art`, `midjourney.com`, `prompthero.com`, `openart.ai`, `seaart.ai`, `tensor.art`, `leonardo.ai`, `ideogram.ai`, `krea.ai`, `nightcafe.studio`, etc.).
  4. **Zero-Prior-Footprint Calibration:**
     - Differentiates an unshared private camera photo (verified optical EXIF present → lower risk `26%`) from a metadata-stripped image with zero prior web footprint (heightened skepticism → `62%`).
- **Output Signals & Risk Score Mapping:**

| Footprint Verdict | Condition | Footprint Risk Score (`L3`) |
| :--- | :--- | :---: |
| `AI_PLATFORM_FOOTPRINT` | Matched on known AI-art hosting domain | **92.0%** |
| `ZERO_PRIOR_FOOTPRINT` (No Camera EXIF) | 0 exact web matches & no optical camera EXIF | **62.0%** |
| `UNVERIFIED_MATCHES` | Exact web matches found on general domains | **38.0%** |
| `ZERO_PRIOR_FOOTPRINT` (Optical Camera EXIF) | 0 web matches, verified hardware camera EXIF | **26.0%** |
| `VERIFIED_WEB_ORIGIN` | Matched on credible news/wire/stock allowlist | **8.0%** |

---

### Layer 4: Visual Forensic Sanity Check — VLM Audit (30% Weight)
> **Role:** Performs human-expert-level visual inspection for physical, anatomical, optical, and geometric artifacts that generative models still get wrong.

- **Techniques Used:**
  1. **Google Gemini 2.5 Flash Vision (Primary Live VLM, with `gemini-3-flash-preview` & Local Ollama Vision fallbacks):**
     - Calls `generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` with `temperature: 0.1` and strict structured JSON output (`responseMimeType: "application/json"`).
  2. **Three Mandatory Visual Forensic Audit Categories:**
     - **Lighting & Shadows:** Cast shadow alignment with key/fill light sources; left/right corneal eye catchlights; glass, metal, and jewelry reflections; synthetic volumetric orange/teal diffusion studio glow.
     - **Geometry & Perspective:** Straight edges (buildings, tiles, fences, frames) bending or failing to converge; ear, collar, glasses, and jewelry symmetry; impossible fabric folds; unnatural bokeh transitions.
     - **Fine Details:** Skin micro-texture (genuine camera sensor grain & organic pores vs. hyper-smooth airbrushed/waxy diffusion sheen); hair strand merging/floating; fingers/hands; teeth/lips; clothing seams; garbled background text or logos.
- **Output Signals:**
  - `visual_ai_likelihood`: `0.0` to `100.0` (%)
  - `anomalies`: array of `{ category, observation, severity ("low" | "medium" | "high") }`

---

## 4. Percentage Scoring & Verdict Fusion Engine

RivicQ uses a **deterministic 2-stage Decision Engine** to calculate the final **AI Probability Percentage** and classify the image as **AI GENERATED IMAGE**, **Inconclusive / Suspicious**, or **REAL IMAGE**.

### Stage 1: Cryptographic Override (Layer 1 Precedence)
When a valid C2PA cryptographic manifest exists, cryptographic proof overrides probabilistic guesses:

| Layer 1 C2PA Status | Decision Method | Final AI Score | Final Verdict Displayed |
| :--- | :--- | :---: | :--- |
| `VERIFIED_AI_GENERATED` | `CRYPTOGRAPHIC_OVERRIDE` | **99.0%** | **AI GENERATED IMAGE** *(Cryptographically Signed)* |
| `VERIFIED_AUTHENTIC` | `CRYPTOGRAPHIC_OVERRIDE` | **2.0%** | **REAL IMAGE** *(Cryptographically Verified)* |
| `TAMPERED` | `CRYPTOGRAPHIC_OVERRIDE` | **85.0%** | **TAMPERED / MANIPULATED ASSET** |

### Stage 2: Probabilistic Weighted Fusion (When C2PA Is Missing / Stripped)
When no valid C2PA signature is embedded, RivicQ computes the weighted percentage across Layers 2, 3, and 4:

$$\text{Final AI Score (\%)} = (0.50 \times L_2) + (0.30 \times L_4) + (0.20 \times L_3)$$

Where:
- $L_2$ = Layer 2 Pixel-Level AI Probability (`0–100%`) — **50% weight**
- $L_4$ = Layer 4 Visual Forensic VLM Likelihood (`0–100%`) — **30% weight**
- $L_3$ = Layer 3 Reverse Image Web Footprint Risk (`0–100%`) — **20% weight**

#### High-Confidence Live Consensus Calibration
When live Sightengine SOTA pixel detection and live Gemini Vision strongly agree directionally, RivicQ applies consensus calibration (`0.60×L2 + 0.30×L4 + 0.10×L3`) so a neutral zero-web-footprint score cannot dilute an overwhelming verdict:
- **Strong AI Consensus:** Live Sightengine `>= 90.0%` AND Gemini VLM `>= 60.0%` → boosts score if `0.60×L2 + 0.30×L4 + 0.10×L3` is higher.
- **Strong Real Consensus:** Live Sightengine `<= 8.0%` AND Gemini VLM `<= 25.0%` → lowers score if `0.60×L2 + 0.30×L4 + 0.10×L3` is lower.

### Final Percentage-to-Verdict Thresholds (`68.7%` Cutoff)

| Final AI Score Range | Estimated Real % | Final Classification Banner | Color Code | Confidence Rule |
| :---: | :---: | :--- | :---: | :--- |
| **> 68.7%** *(68.8% – 100.0%)* | `< 31.3%` | **`AI GENERATED IMAGE`** | Red | `High` (`>= 80%`) / `Medium` (`68.8–79.9%`) |
| **35.1% – 68.7%** | `31.3% – 64.9%` | **`Inconclusive / Suspicious`** | Amber | `Medium` (manual review advised) |
| **0.0% – 35.0%** | `>= 65.0%` | **`REAL IMAGE`** | Green | `High` (`<= 20%`) / `Medium` (`20.1–35.0%`) |

### Verified Live Benchmark Examples

| Test Image | L1 (C2PA / EXIF) | L2 (Sightengine) | L3 (Google Vision) | L4 (Gemini 2.5 Flash) | Final AI Score | Final Verdict |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **C2PA Signed Sample (`C.jpg`)** | `VERIFIED_AUTHENTIC` (`PS256` via `c2patool`) | `0.1%` | 20 matches (`38%`) | `10.0%` | **2.0%** *(Override)* | **`REAL IMAGE`** |
| **Real Camera Photo (`sample/image.jpg`)** | Optical Camera EXIF (`exifr`) | `0.1%` | 19 matches (`38%`) | `10.0%` | **6.9%** *(Fusion)* | **`REAL IMAGE`** |
| **AI-Generated Graphic (`rivicq_logo.jpg`)** | `NO_PROVENANCE_FOUND` (Stripped) | `96.0%` | 0 matches (`62%`) | `92.0%` | **91.4%** *(Fusion)* | **`AI GENERATED IMAGE`** |

---

## 5. RivicQ CBOM & Post-Quantum Cryptography (PQC) Integration

Because classical digital signatures used in C2PA Content Credentials (`ES256`, `ES384`, `PS256`, `RS256`, `Ed25519`) are vulnerable to future cryptographically relevant quantum computers (Shor's algorithm), RivicQ links media provenance directly to its **CBOM & PQC Readiness** platform:

- **Classical C2PA Signature Detected** (`ES256` / `PS256` / `RS256`):
  - Flagged as **`HIGH` Risk** — `"Quantum-Vulnerable Provenance (Migrate to ML-DSA)"`.
  - Migration target: **`ML-DSA-65 (NIST FIPS 204)`**.
- **Tampered C2PA Asset** (Hash Mismatch):
  - Flagged as **`CRITICAL` Risk**.
- **Unsigned Media Asset** (`NO_PROVENANCE_FOUND`):
  - Flagged as **`MEDIUM` Risk** — recommends adopting C2PA Content Credentials with `ML-DSA-65 (NIST FIPS 204)`.
- **One-Tap Inventory Sync:** Users can tap **"Sync Asset to RivicQ CBOM Inventory"** to push the analyzed media file into RivicQ's live `CryptoAsset` inventory (`POST /api/v1/assets` + Riverpod workspace state).

---

## 6. Mobile UI & User Experience Flow

Located in **Scan Tab → New Scan** directly below **Target Cryptographic Scan**:

1. **Upfront 4-Layer Scanner Blueprint:** Displays all 4 detection layers with their exact techniques and live status pills (`READY` → `SCANNING…` → live layer score/status), responsive as a 1-column stack on folded phones and a 2×2 grid on iPhone Duo unfolded displays, synced to the Light/Dark theme toggle.
2. **Upload Zone & Live Preview:**
   - **Choose Photo** (Photo Library — PNG, JPG, WebP)
   - **Camera** (Live capture)
   - **Quick Test Samples** (`Sample AI (C2PA)` and `Sample Real Photo`) for instant testing on simulators.
   - Live image thumbnail, filename, size in KB, and **"Analyze Image (Real vs AI-Generated)"** button.
3. **Top Classification Banner (Directly Above Final 4-Layer Verdict):**
   - Immediately highlights **`AI GENERATED IMAGE`** (red, when `score > 68.7%`), **`REAL IMAGE`** (green), or **`Inconclusive / Suspicious`** (amber) with the exact percentage explanation.
4. **Final 4-Layer Verdict Card:**
   - Displays `AI SCORE: XX.X%`, `CONFIDENCE`, `PROBABILISTIC FUSION (50/30/20)` or `CRYPTOGRAPHIC OVERRIDE`, visual progress bar, and weighted calculation formula summary (clean UI without internal database status labels).
5. **Detailed 4-Layer Breakdown Cards:** Individual cards for Layer 1 (C2PA/EXIF/SHA-256), Layer 2 (Sightengine GenAI/Deepfake % + caveat), Layer 3 (Web matches + credible/AI domains), and Layer 4 (VLM % + Lighting/Geometry/Fine Details severity badges).
6. **RivicQ CBOM & PQC Readiness Panel:** Algorithm, signer, issuer, NIST FIPS 204 ML-DSA migration target, and **Sync to CBOM Inventory** CTA.

---

## 7. Backend REST API & MongoDB Schema

### Endpoints
- **`POST /api/v1/media/analyze`** — Accepts `multipart/form-data` (field `image`) OR JSON (`{ imageBase64, filename, mimeType, actor_email }`). Runs all 4 layers concurrently and returns the full report JSON.
- **`GET /api/v1/media/scans`** — Returns the 30 most recent media provenance scans from MongoDB Atlas (`rivicq_db.rivicq_media_scans`).

### Example JSON Response
```json
{
  "scan_id": "media-m5x9a2k1",
  "filename": "portrait_upload.jpg",
  "mime_type": "image/jpeg",
  "analyzed_at": "2026-12-12T02:05:14.112Z",
  "duration_ms": 2840,
  "decision": {
    "verdict": "AI GENERATED IMAGE",
    "subtitle": "Exceeded 68.7% AI detection threshold",
    "category": "AI_GENERATED",
    "decision_method": "PROBABILISTIC_FUSION",
    "final_ai_score": 91.4,
    "ai_threshold": 68.7,
    "is_ai_generated": true,
    "confidence": "High",
    "summary": "Weighted 4-Layer Score: 0.50×96.0% (Pixel AI) + 0.30×92.0% (Visual VLM) + 0.20×62.0% (Web Footprint Risk) = 91.4% (High-confidence Sightengine + Gemini VLM AI consensus applied)."
  },
  "layers": {
    "layer1_provenance": {
      "status": "NO_PROVENANCE_FOUND",
      "sha256_digest": "a3f9c2...",
      "c2pa_manifest": { "present": false, "signing_algorithm": null },
      "exif_summary": { "status": "Stripped / Missing", "format": "JPEG", "dimensions": "1024x1024" }
    },
    "layer2_pixel_ai": {
      "provider": "Sightengine GenAI + Deepfake API (Live)",
      "ai_probability": 96.0,
      "genai_score": 96.0,
      "deepfake_score": 0.1,
      "confidence_level": "High",
      "caveat_note": "Pixel-level AI detectors are probabilistic and can be affected by heavy JPEG compression, social-media re-encoding, resizing, or aggressive post-processing."
    },
    "layer3_reverse_search": {
      "provider": "Google Cloud Vision Web Detection (Live)",
      "web_matches_count": 0,
      "credible_sources": [],
      "footprint_verdict": "ZERO_PRIOR_FOOTPRINT",
      "footprint_risk_score": 62.0
    },
    "layer4_visual_forensics": {
      "provider": "Google Gemini 2.5 Flash Vision (Live)",
      "visual_ai_likelihood": 92.0,
      "anomalies": [
        { "category": "Lighting & Shadows", "observation": "Synthetic volumetric glow inconsistent with background shadow direction.", "severity": "high" },
        { "category": "Geometry & Perspective", "observation": "Collar and facial symmetry exhibit subtle diffusion warping.", "severity": "medium" },
        { "category": "Fine Details", "observation": "Over-smoothed airbrushed skin lacking natural optical sensor noise.", "severity": "high" }
      ]
    }
  },
  "cbom_entry": {
    "asset_name": "portrait_upload.jpg",
    "algorithm": "None (Unsigned Media Asset)",
    "quantum_safe": false,
    "pqc_status": "Unsigned Media — Recommend C2PA Content Credentials + ML-DSA-65 (FIPS 204)",
    "migration_target": "ML-DSA-65 (NIST FIPS 204)",
    "risk_level": "MEDIUM"
  }
}
```

### MongoDB Collection (`rivicq_db.rivicq_media_scans`)
Each scan silently persists: `scanId`, `filename`, `mimeType`, `sha256Digest`, `verdict`, `category`, `decisionMethod`, `finalAiScore`, `c2paStatus`, `signingAlgorithm`, `actorEmail`, `report`, and `timestamps` (`createdAt`, `updatedAt`), alongside an immutable entry in `rivicq_audit_events`.

---

## 8. Configuration & Environment Variables

Configure these keys in `backend/.env` (never commit real secrets to public repositories):

```env
# Server & Database
PORT=3001
MONGO_URI_ATLAS=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/rivicq_db?retryWrites=true&w=majority
USER_DB_NAME=rivicq_db

# Layer 2 — Sightengine GenAI + Deepfake Pixel Detection (or Hugging Face fallback)
SIGHTENGINE_API_USER=<YOUR_SIGHTENGINE_API_USER>
SIGHTENGINE_API_SECRET=<YOUR_SIGHTENGINE_API_SECRET>
HF_API_TOKEN=<OPTIONAL_HUGGINGFACE_TOKEN>

# Layer 3 — Reverse Image Search & Web Footprint
GOOGLE_VISION_API_KEY=<YOUR_GOOGLE_VISION_API_KEY>
SERPAPI_KEY=<OPTIONAL_SERPAPI_KEY>

# Layer 4 — Visual Forensic Sanity Check (VLM Audit)
GEMINI_API_KEY=<YOUR_GEMINI_API_KEY>
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2
```

### Open-Source GitHub Dependencies
1. **C2PA Official Verifier:** [`contentauth/c2patool`](https://github.com/contentauth/c2patool) (`v0.29.1` universal macOS binary or `c2pa-python` for Python microservices)
2. **EXIF / XMP / IPTC Forensic Parser:** [`MikeKovarik/exifr`](https://github.com/MikeKovarik/exifr) (pure JavaScript full metadata parser)
3. **Python Modular Reference Dependencies (`requirements.txt`):** `c2pa-python>=0.8.0`, `pillow>=10.4.0`, `exifread>=3.0.0`, `httpx>=0.27.0`, `google-genai>=1.0.0`, `python-dotenv>=1.0.1`

---

## 9. Project File Map & Run Commands

### Key Files
- **Flutter UI:**
  - `flutter_app/lib/rivicq/widgets/media_provenance_scanner_section.dart` — 4-layer Media Provenance & AI-Authenticity widget
  - `flutter_app/lib/rivicq/screens/scanner_screen.dart` — CBOM & Security Scanner (`New Scan` tab)
  - `flutter_app/ios/Runner/Info.plist` — `NSPhotoLibraryUsageDescription` & `NSCameraUsageDescription`
- **Node.js Backend:**
  - `backend/services/mediaAnalyzer.js` — Concurrent 4-layer analyzer + Verdict Fusion Engine
  - `backend/routes/rivicq.js` — `POST /api/v1/media/analyze` & `GET /api/v1/media/scans`
  - `backend/models/RivicQModels.js` — `RivicQMediaScan` MongoDB schema
- **Python Reference Modules:**
  - `backend/services/media_provenance/layer1_provenance.py`
  - `backend/services/media_provenance/layer2_pixel_ai.py`
  - `backend/services/media_provenance/layer3_reverse_search.py`
  - `backend/services/media_provenance/layer4_visual_forensics.py`
  - `backend/services/media_provenance/fusion_engine.py`

### Run Commands
```bash
# Terminal 1 — Start RivicQ Node.js Backend
cd /Users/bhanu/Documents/Rivicq_Mobile_App/backend && npm start

# Terminal 2 — Launch Flutter App on iPhone Duo Simulator
cd /Users/bhanu/Documents/Rivicq_Mobile_App/flutter_app && flutter run -d 361E8EF1-1854-4ADC-BF00-1ED2828D59B4
```
