# RivicQ CSPM & EaaS — Complete Mobile Application Replication Specification

> **Purpose of this Document:** This specification is a self-contained, zero-ambiguity blueprint of the **RivicQ Cryptographic Security Posture Management (CSPM) & Encryption-as-a-Service (EaaS)** platform. Handing this document to an engineering team or AI application builder provides every domain rule, edition entitlement, design token, navigation route, screen layout, interactive flow, scoring formula, offline/demo dataset behavior, data model, and API contract needed to build a **1:1 feature-complete Mobile App (iOS & Android)** replicating the RivicQ web application.

---

## 1. Product Vision, Architecture & Non-Negotiable Domain Rules

### 1.1 Product Identity
- **Product Name:** RivicQ — Cryptographic Security Posture Management (CSPM) & Encryption-as-a-Service (EaaS)
- **Vendor:** RivicQ GmbH (Berlin, Germany)
- **Core Pipeline:**
  ```text
  Cloud / Code / CI / Uploaded Files
          ↓
  Built-in Scanners (TLS, SSH, HTTP, SBOM, GitHub Content, AI File Inspector, Cloud/HSM Connectors)
          ↓
  Normalized Cryptographic & Posture Findings
          ↓
  Explainable Crypto Risk Score (0–100) + Policy Gate (BLOCK / WARN / ALLOW)
          ↓
  Command Center · CBOM / CycloneDX 1.6 · Quantum BOM (QBOM) · Compliance Mappings · Remediation
  ```
- **Primary User Journey:** `Discover → Analyze → Quantify → Remediate` (Connect/Scan → Inventory CBOM → Score Quantum & Posture Risk → Map Controls → Migrate to NIST PQC).

### 1.2 Mandatory Domain, Legal & Compliance Invariants
Every screen in the mobile app **must** preserve these exact domain rules from the web codebase:
1. **RSA-2048 Classification Rule:** Detection is not vulnerability. `RSA-2048` is **classified** as a classical quantum-vulnerable primitive with a BSI post-2025 sunset warning (`16 pts` risk weight) — it must **never** be labeled "broken" like `MD5`, `SHA-1`, `DES`, `3DES`, `RC4`, `DSA-1024`, or `RSA < 2048`.
2. **Compliance Mappings vs. Certifications:** Framework names (`ISO 27001`, `DORA`, `NIS2`, `BSI TR-02102`, `eIDAS 2.0`, `SOC 2`, `PCI DSS 4.0`, `HIPAA`, `GDPR`, `FedRAMP`, `CIS`, `NIST CSF 2.0`, `NIST 800-53`, `EU AI Act`, `EU CRA`, `NIST FIPS 203/204/205`) are **engineering control mappings for operators**, never a claim that RivicQ or the customer estate holds an audit certification.
3. **Trademark Notice (`TrademarkNotice` component):** Display on Auth, Sidebar/More footer, Quantum, and IBM Cloud screens:
   > *"IBM, IBM Plex, and Carbon are trademarks of IBM. RivicQ is not an IBM product. Control mappings are not certifications."*
   Optional IBM Cloud HPCS and IBM Quantum connectors are customer-credentialed interoperability hooks and are **never** hard runtime dependencies.
4. **Data Provenance Transparency (`ProvenanceChip`):** Every dashboard, feed, compliance view, and AI response must explicitly badge whether figures come from `LIVE` workspace telemetry or `DEMO ENVIRONMENT` sample/simulated data. Industry statistics must be labeled *"Industry benchmark (not RivicQ telemetry)"*.

---

## 2. Editions, Feature Entitlements & Runtime Operating Modes

### 2.1 Three Workspace Editions
Editions represent **feature entitlements**, powered by the same underlying cryptographic intelligence engine:
- `community` (normalized from `oss` or `community`; default backend port `:8080`, Apache-2.0)
- `professional` (normalized from `pro` or `professional`; unlocks CSPM, Conformance Packs, Multi-Cloud, CNCF, Terraform, Compliance, AWS HSM, and all 18 Security Modules)
- `enterprise` (normalized from `enterprise`; default backend port `:9090`, unlocks everything in Professional **plus** Quantum Readiness, Quantum Attestation, IBM Cloud HPCS, SAML/LDAP SSO, RBAC enforcement, API Keys, Webhooks, and Immutable Audit Logs)

Helper predicates:
- `isPaidEdition(edition)` → `edition === 'professional' || edition === 'enterprise'`
- `isEnterpriseEdition(edition)` → `edition === 'enterprise'`

### 2.2 Complete 31-Flag Edition Matrix

| Feature Flag | Community | Professional | Enterprise |
|---|:---:|:---:|:---:|
| `dashboard`, `assetInventory`, `scanner`, `analytics`, `settings` | Yes | Yes | Yes |
| `gitHubScanning`, `agenticSecurity`, `crosschainProtocol` | Yes | Yes | Yes |
| `cspm`, `qbom`, `eaas`, `recovery`, `integrations`, `enterprise` | No | Yes | Yes |
| `multiCloud`, `cncf`, `compliance`, `terraform`, `awsCloud` | No | Yes | Yes |
| `aiSecurity`, `identity`, `supplyChain`, `dspm`, `threatIntel`, `vulnerability`, `apiSecurity`, `incidentResponse` | No | Yes | Yes |
| `quantum`, `ibmCloud`, `quantumAttestation` | No | No | Yes |
| `pricing` | No | No | No |

### 2.3 Three Runtime Connectivity Modes (Offline-Capable Mobile Architecture)
The mobile app must seamlessly support all three execution modes implemented in the web app:
1. **Connected Self-Hosted / Cloud Backend Mode:** Connects to Go REST/SSE API (`/api/v1` on Community `:8080` or Enterprise `:9090`). Configurable Server URL in App Settings / Login screen (`api_base_url`), probing `GET /edition` on startup to verify reachability (`backendReachable = true`).
2. **Supabase Auth Fallback Mode:** When `backendReachable === false` and `SUPABASE_URL` + `SUPABASE_ANON_KEY` are configured, authentication runs against Supabase (`signInWithPassword`, `signUp` with `user_metadata: { name, edition }`, `signOut`) while workspace screens gracefully fall back to normalized client datasets.
3. **Isolated Client Demo Mode (`isDemo === true`):** Activated via **"Try Interactive Demo"** on Login or `/demo`.
   - If backend is reachable and `DEMO_MODE=true`, calls `GET /api/v1/auth/demo?edition=enterprise` to receive a demo JWT (`Demo CISO`, `demo-ciso@demo.rivicq.local`, role `admin`).
   - If backend is unreachable/offline, mints local isolated token `rivicq-demo-session` (never sent as `Authorization: Bearer` header) and populates deterministic, realistic client simulation data. **Result: 100% of screens work offline in Demo Mode on mobile.**

---

## 3. Design System & Visual Tokens

### 3.1 Color Palette (Light Default + Dark Mode)
- **Primary Brand Scale (`rivicq` Sky Blue):**
  - `50`: `#f0f9ff`, `100`: `#e0f2fe`, `200`: `#bae6fd`, `300`: `#7dd3fc`, `400`: `#38bdf8`
  - `500` (Primary Accent): `#0ea5e9`
  - `600` (Primary Main): `#0284c7`
  - `700`: `#0369a1`, `800`: `#075985`, `900`: `#0c4a6e`
- **Command Center & Dark Surfaces (`brand` / `proBlue`):**
  - `gulf`: `#082f49` (Dark background / Navigation drawer background)
  - `gulfDeep`: `#0c1929` (Deepest dark backdrop)
  - `surfaceLight` (Dark cards): `#082f49` / `#0c4a6e` / `#075985`
  - `surface` (Light backgrounds): `#f7fbff` (app canvas), `#ffffff` (cards), `#eef8ff` (hover/subtle)
  - `brandGradient`: `linear-gradient(180deg, #0369a1 0%, #0ea5e9 100%)`
- **Semantic Severity & Crypto Colors:**
  - `critical`: `#dc2626` (Error / Critical findings / Quantum-unsafe badges)
  - `high`: `#ea580c` (Warning / High risk)
  - `medium`: `#ca8a04` (Amber / Medium risk)
  - `low`: `#059669` (Success / Healthy / Quantum-safe)
  - `info`: `#0ea5e9`, `quantum`: `#0284c7`, `classic`: `#64748b`, `gold`: `#f59e0b`
- **Cloud Provider Brand Accents:**
  - `AWS`: `#FF9900`, `GCP`: `#4285F4`, `Azure`: `#0078D4`, `IBM Cloud`: `#052FAD`, `Kubernetes`: `#24a148`
- **Text & Borders:**
  - Light mode text: Primary `#0f172a`, Secondary `#475569`, Muted `#64748b`, Border `rgba(14,165,233,0.16)`
  - Dark mode text: Primary `#f8fafc`, Secondary `#e0f2fe`, Muted `#7dd3fc`, Border `rgba(186,230,253,0.22)`

### 3.2 Typography, Spacing & Component Primitives
- **Fonts:**
  - Headings & UI: `Outfit` (weights `400`, `500`, `600`, `700`, `800`, `900`, tight letter-spacing `-0.02em` on headings, uppercase `0.12em` tracking on section eyebrows).
  - Technical / Code / Metrics: `JetBrains Mono` (used for KPI numbers, posture scores, key bit-lengths, commit SHAs, CVEs, CLI commands, file paths, and remediation code blocks).
- **Spacing & Radii:** `8px` base unit (`spacing(n) = n * 8px`); radii `sm: 4`, `md: 6`, `lg: 8`, `xl: 10`, `pill: 9999`.
- **Reusable Mobile UI Primitives to Implement:**
  - `PageFrame`: Eyebrow label, bold title, subtitle, status/count `badge` chip, primary & secondary header action buttons.
  - `GlassCard` / `DashboardPanel`: Subtle 1px border, optional accent glow top/left border, header title + subtitle + right action slot.
  - `StatCard`: Icon avatar with `12%` alpha tint, uppercase label, `JetBrains Mono` metric value, delta/trend pill (`+` green / `-` red), hint text, optional tap handler for drilldowns.
  - `PostureRing`: Circular animated SVG progress ring (`0–100`) colored green (`>=80`), orange (`60–79`), or red (`<60`).
  - `ProvenanceChip`: Badge displaying `LIVE` (green) or `DEMO ENVIRONMENT` (amber/sky).
  - `DetailTabs`: Horizontally scrollable pill/underline tab bar for multi-tab screens.
  - `EmptyState`: Centered icon, title, explanatory text, and primary CTA button.

---

## 4. Mobile Navigation Architecture & Global Overlays

### 4.1 Route & Navigation Stack Mapping
Adapt the web router (`App.tsx` + `Layout.tsx`) into a native mobile navigation hierarchy:

1. **Unauthenticated / Onboarding Stack:**
   - `Welcome / Home` (`/`) — Marketing overview + Instant Unauthenticated Repo/Host Quick Scanner + Server URL config gear. (Auto-redirects to `/dashboard` when authenticated).
   - `DemoWelcome` (`/demo`) — Demo Trail overview + `Start Demo`, `Explore Dashboard`, and `Skip Tour` actions.
   - `EditionSwitcher` (`/switcher`) — Tier selector (`Community`, `Professional`, `Enterprise`).
   - `AuthScreen` (`/login`, `/register`) — Tabbed Sign In / Create Account + MFA Challenge view + OAuth triggers + Demo Login CTA.
   - `OAuthCallback` (`rivicq://oauth/callback` / `/oauth/callback`) — Deep-link handler exchanging OAuth code/tokens.

2. **Authenticated Main Tab Navigator (`RequireAuth`):**
   - **Tab 1 — Command Center** (`/dashboard`)
   - **Tab 2 — Scanner** (`/scanner`, supports deep-link query `?tab=github` and `?tab=ai-file`)
   - **Tab 3 — Assets** (`/assets`, pushes `AssetDetails` `/assets/:id` onto stack)
   - **Tab 4 — Analytics** (`/analytics`)
   - **Tab 5 — More / Platform Hub** (Full-screen categorized menu or slide-over Gulf-Navy Drawer with live search filter `"Search navigation…"`):
     - **Workspace Group:** `Demo Trail` (`/demo`), `Infrastructure Discovery` (`/infrastructure`), `DevSecOps Tools` (`/tools`), `RivicQ Ecosystem` (`/ecosystem`), `Settings` (`/settings`).
     - **Enterprise Group** (shows lock icon & routes to `/switcher` upgrade prompt if `!isPaidEdition(edition)`):
       - `Cloud Posture` (`/enterprise/cloud-posture`)
       - `Conformance Packs` (`/enterprise/conformance-packs`)
       - `Enterprise Inventory` (`/enterprise/inventory`)
       - `Compliance` (`/enterprise/compliance`)
       - `Quantum Readiness` (`/enterprise/quantum`)
       - `Quantum Attestation` (`/enterprise/quantum-attestation`)
       - `Multi-Cloud` (`/enterprise/multicloud`)
       - `AWS Cloud HSM` (`/enterprise/awscloud`)
       - `IBM Cloud HPCS` (`/enterprise/ibmcloud`)
       - `CNCF Tools` (`/enterprise/cncf`)
       - `Terraform IaC` (`/enterprise/terraform`)
       - `CSPM Topology` (`/enterprise/cspm`)
     - **Security Modules Group** (`isPaidEdition` gated):
       - `All Security Modules` (`/modules`)
       - Direct jump to all **18 Domain Modules** (`/modules/:moduleId`).

### 4.2 Persistent Top Header & Global Overlays
- **Top App Bar:** Current section eyebrow (`Workspace` / `Enterprise` / `Security Modules`) + Screen title, expandable Global Search bar (`"Search CSPM, GitHub, findings…"`), Light/Dark Theme Toggle, Refresh button, Notifications bell with unread badge, Edition chip, and User Avatar menu (`Profile`, `Account Settings`, `Logout`).
- **Demo Environment Banner (`DemoEnvironmentBanner`):** Sticky compact top bar whenever `isDemo === true`, reminding the user that sample data is displayed with an `"Exit Demo"` action.
- **Floating AI Assistant (`RivicQAssistant`):** Floating Action Button (bottom-right above tab bar) opening a 70%-height modal Bottom Sheet chat interface:
  - Automatically runs `useWorkspaceContext(edition)` (`Promise.allSettled` across inventory summary, assets, cloud resources, security events, compliance dashboards, CSPM overview, and analytics insights; falls back to labeled demo constants when offline).
  - Displays system pill: `"Workspace scanned · X assets · Y cloud resources"` (or `"Demo dataset loaded"`).
  - Quick-tap Suggested Prompts:
    1. `"Summarize my security posture"`
    2. `"What are my critical findings?"`
    3. `"How PQC-ready is my inventory?"`
    4. `"Show compliance status"`
    5. `"Which assets need attention?"`
  - Queries `POST /api/v1/ai/analyze` first; if unavailable/offline, executes deterministic local regex intent engine (`replyFromContext` covering `summary/posture`, `critical/finding/threat`, `pqc/quantum/algorithm`, `compliance/framework`, `asset/inventory`, `cloud/provider`, `scan/cbom`) with bold/italic Markdown rendering and manual Re-scan button.
- **Interactive Demo Trail Coach (`DemoTrailCoach`):** Persistent bottom floating card when the 8-step Demo Trail is active (`Step X of 8`, title, body explanation, hint, `Back`, `Next` which navigates to the step's real screen route, and `Exit Demo`).

---

## 5. Screen-by-Screen Functional Specification

### 5.1 Public Welcome & Instant Scanner (`Home`)
- **Hero Section:** Animated qubit/encryption visual backdrop, headline introducing RivicQ EaaS & CSPM, primary CTAs (`Sign In`, `Try Interactive Demo`, `Choose Edition`).
- **Instant Unauthenticated Quick Scan Widget:**
  - Text input accepting either a GitHub repo (`owner/repo` or `https://github.com/owner/repo`) or a hostname/URL.
  - If GitHub spec matches: calls `POST /api/v1/github/scan` (`scan_type: 'full'`) and polls `GET /api/v1/github/scans/:id` every `1500ms`.
  - Otherwise: calls `POST /api/v1/scans` (`scan_type: 'cbom'`) and polls `GET /api/v1/scans/:id` + `GET /api/v1/scans/:id/report`.
  - Renders inline `HomeScanReport`: Security/PQC Score, Critical/High/Medium/Low counts, Quantum Risk %, and top 12 discovered algorithms with quantum-safe badges.
- **Informational Sections:** 6 Platform Feature cards, 4 EaaS Capability cards (`Encrypt/Decrypt API`, `Key lifecycle`, `PQC-hybrid channels`, `Attestation & evidence`), 3-step Onboarding flow (`01 Connect`, `02 Assess`, `03 Protect`), 10 Regulatory Standards chips, and Documentation external links.

### 5.2 Authentication, Registration, MFA & OAuth (`AuthPage` + `OAuthCallback`)
- **Edition Selector:** Toggle between `Community` (`CLI, CBOM scan, dashboard, GitHub Action`) and `Enterprise` (`SSO, RBAC, multi-cloud, compliance reports`) prior to login/registration, persisted immediately.
- **One-Tap Demo Card:** `"Want to explore first? Try Interactive Demo"` → logs in as Enterprise Demo CISO and starts the 8-step `DemoTrail`.
- **Sign In Tab:**
  - Fields: `Work Email` (regex validated), `Password` (min 8 chars, visibility toggle).
  - Submits `POST /api/v1/auth/login` with `{ email, password, edition }`.
  - If response contains `{ mfa_required: true, mfa_session }`, transitions to **MFA Verification View**: 6-digit TOTP code input → `POST /api/v1/auth/mfa/verify` with `{ email, mfa_code, mfa_session, edition }`.
- **Create Account (Register) Tab:**
  - Fields: `First Name`, `Last Name`, `Work Email`, `Password` + **Live 4-Bar Password Strength Meter** (`Weak` / `Fair` / `Good` / `Strong`: +1 for `>=8` chars, +1 for `>=12` chars, +1 for mixed case, +1 for digit + symbol), `Confirm Password`, `Organisation`, `Job Title`, `Country`, `Industry`, `Organisation Size`, and mandatory `Accept Terms & Privacy` checkbox.
  - Submits `POST /api/v1/auth/register`. Handles email-confirmation-required state if using Supabase.
- **Social OAuth Buttons (Google & GitHub):**
  - Checks `GET /api/v1/auth/{google|github}/status` first; if enabled, fetches `auth_url` from `GET /api/v1/auth/{google|github}/login?edition=...` and opens system secure browser (`ASWebAuthenticationSession` / Chrome Custom Tabs) redirecting back to `rivicq://oauth/callback`.
  - `OAuthCallback` exchanges `{ code, state }` via `POST /api/v1/auth/google/exchange` (or reads token query params + `GET /api/v1/auth/me`), stores tokens in secure storage, and navigates to `/dashboard`.

### 5.3 Interactive Demo Welcome & 8-Step Guided Trail (`DemoWelcome`)
Displays overview cards and launches the 8-step real-route guided tour:
1. `welcome` (`/demo`) — *"Welcome to RivicQ"* (Labeled DEMO DATA notice)
2. `overview` (`/dashboard`) — *"Security overview"* (Posture, critical risks, LIVE vs DEMO badges)
3. `cspm` (`/enterprise/cspm`) — *"Cloud security posture"* (Health score & at-risk algorithms)
4. `cbom` (`/assets`) — *"CryptoBOM inventory"* (Assets, key sizes, RSA-2048 classification rule)
5. `vuln` (`/scanner`) — *"Vulnerability & dependency scanning"* (SAST, SCA, secrets, SBOM, CBOM, IaC → policy gate)
6. `devsecops` (`/tools`) — *"DevSecOps integration"* (`rivicq scan .` CI pipeline flow)
7. `compliance` (`/enterprise/compliance`) — *"Compliance mapping"* (ISO 27001, NIS2, DORA, GDPR, BSI controls)
8. `remediation` (`/dashboard`) — *"Risk & remediation"* (Drill-down evidence & Exit Demo)

### 5.4 Security Command Center (`Dashboard`)
- **Data Aggregation:** Parallel queries (`inventory/summary`, `cspm/overview`, `inventory/assets`, `cloud/resources/summary`, `security/events`, `compliance/dashboard`, `analytics/insights`, `benchmarks`) transformed through `buildDashboardViewModel`.
- **Community Clean-Slate State:** If `!isPaidEdition(edition) && !isDemo && model.dataMode === 'demo'`, renders Community onboarding hero (`Run CBOM scan` + `Try labeled demo`) and empty state instead of mixing simulated enterprise data.
- **Full Command Center Layout:**
  1. **Hero Banner:** `PostureRing` (`0–100`), domain tags (`CSPM`, `CBOM`, `PQC`, `GitHub`, `AWS`, `Azure`, `GCP`, `K8s`), `ProvenanceChip`, live scan metrics ticker, CTAs (`Cloud Posture` or `Run CBOM Scan`, plus `Scan GitHub`).
  2. **CSPM Capability Strip & Quick Actions Grid:** Horizontal quick-launch chips/cards filtered by edition.
  3. **4 Primary KPI Cards (Tap any card to open `DashboardDrilldown` Bottom Sheet):**
     - `Posture Score` (0–100, trend delta, gradient progress bar → drills into score contributors & formula)
     - `Cloud Resources` (total count, accounts & clusters → drills into cloud accounts)
     - `Open Findings` (critical/high/remediated counts → drills into open findings list)
     - `At-Risk Objects` (internet-exposed count + compliance avg → drills into exposed assets)
  4. **Posture Score Trend (`7D` / `30D` toggle):** Area/line chart with baseline `80` reference line and interactive touch scrubber tooltip.
  5. **Cloud Resources by Provider:** Breakdown bars (`AWS`, `Azure`, `GCP`, `IBM Cloud`) — tapping a provider opens provider-specific findings drilldown.
  6. **Risk Heatmap (`7D` / `30D` toggle):** Touch-interactive calendar/density grid (`7` columns for 7D, `10` columns for 30D) — tapping a cell opens findings for that period.
  7. **Algorithm Distribution (CBOM):** Bar chart of discovered cryptographic primitives (`RSA-2048`, `AES-256-GCM`, `ECDSA`, `TLS 1.3`, `3DES`, `ML-KEM`, etc.) with tap-to-highlight.
  8. **Risk Distribution Donut Chart:** Center total asset count + 4 severity count tiles (`Critical`, `High`, `Medium`, `Low`) — tapping slice opens risk drilldown.
  9. **Security Feed:** Scrollable event list with severity badge & timestamp — tapping an item extracts any `CVE-YYYY-NNNN` to open CVE detail drilldown or finding detail.
  10. **PQC Migration Readiness Panel:** Quantum-safe vs. vulnerable/legacy progress visualization.
  11. **Compliance Frameworks Grid:** Up to 8 framework score cards — tapping opens passed/failed/partial control breakdown.
  12. **Priority Findings & Scan Activity Timeline:** Top 6 critical/high findings + recent CBOM/infra scan timeline.
  13. **Findings by Severity Bar & Threat Intelligence Strip:** Horizontal stacked severity bar + CISA KEV / exposure counters + explicitly labeled **Industry Benchmarks** card.
  14. **`DashboardDrilldown` Bottom Sheet:** Unified modal sheet supporting 11 drilldown modes: `posture`, `resources`, `findings`, `exposed`, `provider`, `risk`, `cve`, `feed`, `compliance`, `scans`, `severity`.

### 5.5 CBOM Scanner, GitHub Repo Scanner & AI File Inspector (`Scanner`)
- **Top Metrics Row:** `Completed scans`, `Findings`, `Coverage (%)`, `Scan time (s)`.
- **Cross-Screen Event Sync:** Whenever any target scan or AI file scan completes, persist `{ timestamp, target, findingsCount, status, message }` to `rivicq_latest_scan_event` and emit an in-app event (`rivicq_scan_completed`) so `CloudPosture` prepends it to the live posture feed in real time.
- **7 Detail Tabs:**
  1. **New Scan:**
     - Target input (`URL`, `hostname`, `./path`, or GitHub URL) + Scan Type toggle (`CBOM`, `Quick`, `Full`, `Compliance`) with contextual description.
     - Starts scan via `POST /api/v1/scans`, shows determinate progress bar (`0–100%`), polls `GET /api/v1/scans/:id` every `1.5s` (or streams SSE `/api/v1/scans/:id/stream`), with automatic 2-second offline demo fallback if API is unreachable.
     - Upon completion, displays inline **and** in a full-screen modal (`View Comprehensive Audit Report`) the **4-Part Diagnostic Audit Report** with native JSON file export (`RivicQ_Security_Audit_Report_<scanId>.json`):
       - **Section 1 — Scanning Details:** Target URL, Engine Version, Duration, Assets Discovered, Ciphers Audited.
       - **Section 2 — Detected Bugs & Vulnerabilities:** Severity-coded cards (`BUG-*`, title, file/cert location, CVE/NIST ID).
       - **Section 3 — What Are The Fixes? (Actionable Remediations):** Step-by-step numbered instructions + syntax-highlighted monospace code fix snippet (with Copy button on mobile).
       - **Section 4 — Reasons For The Errors (Root Cause Analysis):** Cryptographic root cause, security impact (e.g., Sweet32, Shor's Algorithm HNDL, POODLE/BEAST), and NIST/RFC standard reference.
  2. **History:** Chronological list of scan jobs (`type`, `target`, `status` chip, `findings` count, running progress bar, timestamp).
  3. **Findings:** Policy Gate alert banner (`ALLOW` / `WARN` / `BLOCK` + primary reason) + list of discovered cryptographic findings with severity border, asset label, and remediation text.
  4. **Schedules:** Recurring cron scan list (`name`, `cron`, `target`, `type`, `active/paused` chip, `nextRun`, and `Pause`/`Enable` toggle button).
  5. **Benchmarks:** 4 performance cards (`Throughput req/s`, `P95 latency ms`, `Scan duration s`, `Coverage %`).
  6. **GitHub (`GitHubRepoScanPanel`):**
     - Organisation input + `Discover repos` (`GET /api/v1/github/repos?org=...`) rendering selectable repo chips.
     - `owner/repo` input (default `rivicq/demo-vulnerable-app`) + `Scan repository` (`POST /api/v1/github/scan` with `{ repos: [target], scan_type: 'crypto', deep_scan: true }`, polling `GET /api/v1/github/scans/:id` every `1s` until terminal state).
     - **Analyzer Pipeline Stepper:** Visual step progress across SAST, SCA, SBOM, CBOM, Secrets, IaC, and PQC stages.
     - **Results View:** 5 metric tiles (`Findings`, `Critical`, `High`, `PQC %`, `Files`), branch/commit SHA/languages metadata, discovered SBOM packages & CBOM algorithms summary, and per-finding cards showing severity, `finding_type`, `CVE`, `file_path:line_number`, `tool`, `OWASP`, `CWE`, compliance control tags, monospace `Evidence` snippet, and `remediation`.
  7. **AI File Scan & Analysis:**
     - Native mobile Document Picker button supporting `.pem`, `.crt`, `.key`, `.pub`, `.py`, `.go`, `.java`, `.js`, `.ts`, `.json`, `.yaml`, `.yml`, `.tf`, `.toml`, `.txt`.
     - **3 Instant Sample Files** for one-tap testing: `server_certificate.pem` (TLS X.509 RSA-2048 + CBC), `quantum_hybrid_config.yaml` (ML-KEM-768 + ML-DSA-65), and `payment_crypto_service.py` (3DES ECB + MD5).
     - **Inspection Engine Rules:** Parses file content (case-insensitive):
       - Contains `des3` / `3des` / `md5` → `Score: 42/100`, `PQC: 15%`, `Risk: CRITICAL` (flags 3DES-168 & MD5; recommends AES-256-GCM + SHA-256/Argon2id with Python snippet).
       - Contains `rsa-2048` / `rsa` / `sha256withrsa` → `Score: 68/100`, `PQC: 45%`, `Risk: HIGH` (flags RSA-2048 & CBC cipher; recommends hybrid `X25519MLKEM768` + TLS 1.3 AEAD nginx snippet).
       - Contains `ml-kem` / `kyber` / `ml-dsa` → `Score: 98/100`, `PQC: 99%`, `Risk: SECURE` (verifies NIST FIPS 203 & 204 compliance).
       - Otherwise → `Score: 82/100`, `PQC: 60%`, `Risk: MEDIUM` (flags standard AES-256 + ECDSA as `Deprecating Soon`).
     - Renders Summary Banner (`Posture Score`, `PQC Readiness %`, `Risk` badge), Detected Cryptographic Assets list/cards, AI Security Recommendations checklist, and copyable Remediation Code Snippet.

### 5.6 Crypto Assets & Asset Details (`Assets` + `AssetDetails`)
- **Crypto Assets Screen (`/assets`):**
  - 4 KPI StatCards: `Total`, `Quantum Safe`, `At Risk`, `Compliance %`.
  - **5 Tabs:**
    1. `All Assets`: Search bar (name or algorithm), Sort selector (`Risk` [CRITICAL→LOW], `Name`, `Algorithm`), Multi-select checkboxes, **Export JSON + PDF** action (generates `rivicq-inventory.json` + formatted HTML/PDF report via mobile native Share/Print sheet), paginated asset cards/rows (`25` per page) with `Name`, `Algorithm`, `Key Size`, `Cloud`, `Owner`, `Risk` chip, `PQC` chip (`Ready` vs `Migrate`), and tap-to-view details.
    2. `Categories`: Cards for `cryptographic`, `ai`, `hardware`, `software`, `infrastructure` with count, description, and share progress bar.
    3. `Cloud`: Provider-grouped asset lists (`AWS`, `GCP`, `Azure`, `IBM Cloud`).
    4. `PQC Migration`: Prioritized queue (`#1`, `#2`, …) of all `!quantum_safe` assets showing `Target: ML-KEM / ML-DSA` and `View plan` button → navigates to `/assets/:id`.
    5. `Risk Queue`: Top `CRITICAL` and `HIGH` risk assets with `Remediate` button → navigates to `/assets/:id`.
- **Asset Details Screen (`/assets/:id`):**
  - Fetches `GET /api/v1/inventory/assets/:id`.
  - Header with Asset Name, `Algorithm · Key Size bits`, `Risk Level` badge, `Quantum Safe` / `Quantum Vulnerable` badge, and Back button.
  - **Crypto Details Card:** Algorithm, Key Size, Cloud Provider, Category.
  - **Risk Assessment Card:** Compliance Score progress bar (`%`) + dynamic **Remediation Steps**:
    - If `!quantumSafe`: *"Migrate to post-quantum algorithm (CRYSTALS-Kyber or Dilithium)"*
    - If `RSA` and `keySize < 3072`: *"Upgrade RSA key size to at least 3072 bits"*
    - Always: *"Review key rotation policy"*
  - **Metadata Grid:** Dynamic key-value pairs from `asset.metadata`.

### 5.7 Infrastructure Discovery (`InfraDiscovery`)
- Fetches `GET /api/v1/demo/scan` (with live re-scan button and embedded 12-finding seed fallback across 6 endpoints: `NGINX TLS 1.0 :4431`, `NGINX TLS 1.2 :4432`, `NGINX TLS 1.3 :4433`, `SSH Weak KEX :2222`, `MD5 Hash API :5001`, `Java Legacy HTTPS :8443`).
- **Scan Summary Bar:** `Targets Scanned`, `CRITICAL Findings`, `HIGH Findings`, `Quantum-Unsafe Assets`.
- **Target Status Grid:** 6 endpoint cards colored by worst finding severity with protocol badge (`TLS`, `SSH`, `HTTP`), port, and finding count.
- **Filterable Findings List:**
  - Filters: `Severity` (`All`, `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`), `Protocol` (`All`, `TLS`, `SSH`, `HTTP`), and `Quantum Unsafe Only` toggle switch.
  - Tap any finding card/row to expand: full `Description`, monospace `Evidence` (e.g., negotiated cipher or SSH host key), `Remediation` guidance, and regulatory reference pills (`BSI TR-02102`, `DORA Art.9`, `eIDAS 2.0`).

### 5.8 Analytics & Cryptographic Insights (`Analytics`)
- 4 KPI StatCards: `Total Assets Audited`, `PQC Readiness %`, `Vulnerable Assets`, `Compliance Score %`.
- **5 Tabs:**
  1. `Overview`: Discovery by Category vertical bar chart + Cloud Distribution horizontal percentage bars.
  2. `Executive Trends`: 4 executive tiles (`MTTR: 2.4 Days`, `Cryptographic Risk Index: 14.2/100`, `PQC Migration Pace: +12.8%/mo`, `Discovery Velocity: 1,240 req/s`) + **30-Day Multi-Metric Area & Line Chart** (`Posture Score`, `Risk Index`, `Open Vulnerabilities`).
  3. `ML Intelligence`: RivicQ ML Cryptographic Anomaly Engine banner (`Accuracy 99.4%`, `Latency 14ms`) + Horizontal Bar Chart of anomaly types (`Key Reuse`, `Expired TLS Certs`, `Deprecated SHA-1`, `3DES Cipher Legacy`, `Weak Entropy`) + ML Insight cards with confidence score.
  4. `Compliance Reports`: Regulatory Framework Compliance Matrix (`NIST PQC 2024`, `DORA`, `BSI TR-02102`, `ISO/IEC 27001:2022`, `SOC 2 Type II`, `eIDAS 2.0` with score bar & passed/total controls) + Downloadable Audit Reports list (`PDF`, `CSV`, `CycloneDX 1.6`).
  5. `PQC Forecasts`: **10-Year (2024–2030) Post-Quantum Forecast Line Chart** (`PQC Hybrid Share %`, `Legacy RSA/ECC Share %`, `CRQC Quantum Threat %`) + 6 milestone year cards with CRQC threat progress bars.

### 5.9 DevSecOps Tools & RivicQ Ecosystem (`DevSecOpsTools` + `RivicQEcosystem`)
- **DevSecOps Tools (`/tools`):**
  - 9 Toolchain reference cards (`GitHub Actions`, `Terraform`, `Kubernetes`, `Prometheus`, `Grafana`, `Trivy`, `CodeQL`, `Syft`, `DevSecOps Benchmarks`) with category chip and external docs button.
  - 8-stage **Guided DevSecOps Flow** (`01 Developer` → `02 Git Repository` → `03 CI/CD` → `04 RivicQ Security Scan (rivicq scan .)` → `05 CSPM + SCA + CryptoBOM` → `06 Risk Analysis` → `07 Remediation` → `08 Secure Deployment`).
  - OSS vs. Enterprise comparison card + contextual AI assistant card.
- **RivicQ Ecosystem (`/ecosystem`):**
  - Fetches `GET /api/v1/ecosystem/tools` (28+ tools fallback).
  - Search input + 6 scrollable category tabs (`All Tools`, `SDKs & Libraries`, `CLI & Scanner`, `Plugins`, `Cloud Services`, `Integrations`).
  - Tool cards displaying `name`, `type` badge (`SDK`/`CLI`/`PLUGIN`/`SERVICE`/`INTEGRATION`), availability status (`OSS`/`Enterprise`/`beta`), copyable monospace `install_cmd` (e.g., `pip install cryptobom-core`), `Docs` & `Repo` links, plus an 8-row **Edition Coverage** comparison table.

### 5.10 Settings (`Settings` + Enterprise Admin Extensions)
- **Profile Card:** User Avatar, Display Name & Work Email inputs, Edition & Role chips, `Save Changes` button.
- **Security & Access Card:**
  - `Multi-factor authentication` switch (connects to `POST /api/v1/auth/mfa/setup` showing TOTP secret + QR provisioning URI → `POST /api/v1/auth/mfa/confirm` with 6-digit code, or `POST /api/v1/auth/mfa/disable`).
  - `Email sign-in alerts` switch & `Auto session timeout (30 min)` switch.
- **Cloud & HSM Integrations Card:** Status badges for `AWS Connected`, `GCP Connected`, `IBM HPCS (HSM)`, and `PQC attestation ready`.
- **Notifications Card:** Toggles for `Security alerts`, `Compliance updates`, and `Quantum readiness alerts` + `Upgrade to Enterprise` button when on Community.
- **Embedded GitHub Repository Scanner:** Full `GitHubRepoScanPanel` instance.
- **Enterprise Admin Sub-Screens (for `operator` / `admin` roles on Enterprise):**
  - **API Keys (`/api-keys`):** List keys, Create key (`admin`, displays prefix & one-time secret), Update/Revoke key (`admin`).
  - **Webhooks (`/webhooks`):** List webhooks & delivery logs (`/webhooks/deliveries`), Create/Update/Test webhook (`operator+`), Delete webhook (`admin`).
  - **Audit Log Viewer (`/audit/events`):** Immutable tenant-scoped audit trail (`event_type`, `actor_id`, `method`, `path`, `status`, `ip`, `latency_ms`, `created_at`) + summary & JSON/CSV export (`POST /audit/events/export`).
  - **SSO Configuration (`/sso/providers`):** Configure SAML (`idp_metadata`, `entity_id`, `acs_url`, `enabled`) and LDAP (`server_url`, `bind_dn`, `base_dn`, `enabled`) (`admin` role required).

### 5.11 Enterprise Suite Screens (`RequireEnterprise`)
When `isPaidEdition(edition)` is false, navigating to any route below displays an upgrade prompt linking to `/switcher`:

1. **Cloud Posture (`/enterprise/cloud-posture`):**
   - `Sync Now` action, 4 KPI cards (`Posture Score /100` with ring gauge, `Cloud Resources`, `Security Findings`, `Accounts Monitored`).
   - `Resources by Provider` bar chart + `Findings by Severity` pie chart.
   - `Monitored Cloud Accounts` grid (`name`, `account_id`, `Healthy`/`Attention` chip, posture progress bar, resources & findings chips).
   - `Security Controls Audit` table + **Live Posture Event Stream** (30s auto-polling + real-time listener for `rivicq_scan_completed`).
2. **CSPM Topology & Algorithm Breakdown (`/enterprise/cspm`):**
   - Fetches `GET /api/v1/cspm/overview` (or `buildDemoCspmOverview()`).
   - 4 KPI cards (`Health Score`, `Active Crypto Assets`, `Outdated Algorithms`, `At-Risk Data Objects`).
   - **Network Topology Map:** PostureRing + encrypted flow links (`AWS KMS → S3`, `Azure Key Vault → Blob`, `GCP KMS → GCS`, `K8s Pod → Pod`).
   - **Algorithm Risk Breakdown:** List/table (`Algorithm`, `Usage`, `Risk`, `Quantum-Safe`, and action button `Migrate` / `Plan` / `Monitored`).
   - **Misconfigurations & Findings + Remediation Bottom Sheet:** Tapping any finding or `Migrate` opens a structured breakdown: `What happened`, `Why it matters`, `Severity`, `Business impact`, `Technical impact`, `Affected asset`, and `Recommended remediation`.
3. **Conformance Packs (`/enterprise/conformance-packs`):**
   - `Run all assessments` CTA + 6 Pack cards (`CIS AWS Foundations v1.5`, `NIST SP 800-53 Rev 5`, `SOC 2 Type II`, `PCI DSS 4.0`, `CIS Azure v2.0`, `ISO 27001:2022`) with score, passed/failed/pending chips, and per-pack `Run assessment` button + `Failed Controls` table.
4. **Enterprise Asset Inventory (`/enterprise/inventory`):**
   - `Add Asset` modal (`Asset Name`, `Category`: `cryptographic|ai|hardware|software|infrastructure`, `Cloud Provider`: `aws|gcp|ibm_cloud|azure`, `Region` → `POST /api/v1/inventory/assets`).
   - 4 KPI cards, `Assets by Category` bar chart, `Cloud Distribution` pie chart, 6 category tabs, search + category filter, and Edit/Delete row actions (`PUT` / `DELETE /api/v1/inventory/assets/:id`).
5. **Compliance Dashboard (`/enterprise/compliance`):**
   - `Run Compliance Scan` modal (pick framework → `POST /api/v1/compliance/frameworks/:id/scan`), `Refresh` button, `Delve` & `Kertos` GRC status chips.
   - `Compliance by Framework` bar chart + **Compliance Radar Chart** across 9 frameworks (`ISO 27001`, `NIS2`, `DORA`, `GDPR`, `BSI TR-02102`, `EU AI Act`, `SOC 2`, `NIST`, `PQC`).
   - Interactive Framework Cards → tap opens **Framework Controls Modal** showing each control's `id`, `title`, `status`, `critical` tag, `evidence`, and remediation hint.
   - `Risk Assessment` list/table (`Risk ID`, `Category`, `Severity`, `Affected Assets`, `Status`, and `Mitigate` action → `POST /api/v1/compliance/risks/:id/mitigate`).
6. **Quantum Readiness (`/enterprise/quantum`) & Quantum Attestation (`/enterprise/quantum-attestation`):**
   - `Quantum Readiness`: 4 KPIs (`Overall Readiness %`, `Quantum Safe %`, `At Risk %`, `Migration Progress %`), Quantum-era exposure warning banner, Migration Progress line chart + Category readiness pie chart, NIST PQC Algorithms list (`ML-KEM FIPS 203`, `ML-DSA FIPS 204`, `SLH-DSA FIPS 205`), Quantum Networks cards (`Qubits`, `Error Rate %`, `Fidelity %`, `Region`), Recommendations list, and **Migrate Algorithm Modal** (`Source`: `RSA-2048`, `RSA-4096`, `ECDSA P-256`, `ECDSA P-384` → `Target`: `CRYSTALS-Kyber`, `CRYSTALS-Dilithium`, `FALCON`, `SPHINCS+` via `POST /api/v1/quantum/algorithms/migrate`).
   - `Quantum Attestation`: `Quantum Risk Score`, `PQC Readiness %`, `Assets at Risk`, Recommended PQC Algorithms, 4-Phase Migration Roadmap (`Inventory 100%`, `Assessment 60%`, `Migration 20%`, `Validation 0%`), `Start PQC Scan (All Assets)` (`POST /api/v1/enterprise/quantum/scan`), and `Export Quantum BOM` (`GET /api/v1/enterprise/quantum/bom/:assetId/export`).
7. **Multi-Cloud, AWS Cloud HSM & IBM Cloud HPCS:**
   - `MultiCloud` (`/enterprise/multicloud`): `Add Cloud Account` modal (`provider`, `account_id`, `account_name` → `POST /api/v1/cloud/accounts`), 4 KPIs, Provider & Service bar charts, `AWS` / `GCP` / `IBM Cloud` resource breakdown tabs, and Compliance Status cards.
   - `AWSCloud` (`/enterprise/awscloud`): `HSM Clusters` count, `KMS Keys` list (`KeyId`, `Alias/Description`, `Enabled` chip), and `CloudTrail Audit` crypto events list.
   - `IBMCloud` (`/enterprise/ibmcloud`): `HPCS Status`, `Managed Keys` list (`name`, `state`, `algorithm` + key attestation trigger), and `COS Buckets` list (`name`, `region`, `Encrypted`/`Unencrypted` badge) + `TrademarkNotice`.
8. **CNCF Tools (`/enterprise/cncf`):**
   - 4 KPIs (`Total Tools`, `Healthy`, `Unhealthy`, `Network Policies`), categorized tool chips (`monitoring`, `gitops`, `service_mesh`, `networking`, `kubernetes`), 8-tool status list (`Prometheus`, `Grafana`, `ArgoCD`, `Flux`, `Istio`, `Linkerd`, `Cilium`, `K3s`) with per-tool Health Check button (`POST /api/v1/cncf/tools/:id/health`), and Observability triad (`Metrics`, `Tracing`, `Logging`).
9. **Terraform IaC Security (`/enterprise/terraform`):**
   - `Run Security Scan` (`POST /api/v1/terraform/resources/scan`), critical/high alert banner, 4 KPIs (`Total Resources`, `Security Findings`, `Compliance Violations`, `Drifted Resources`), Severity bar chart, `Workspaces` status list (`production`, `staging`, `development`), `Security Findings` (`AVD-*` rules) and `Compliance Violations` lists.
10. **Security Modules Catalog (`/modules`) & Module Detail (`/modules/:moduleId`):**
    - Catalog groups **18 Security Modules** across **18 Categories**:
      - **12 Flagship Umbrella Modules:** `ai-security` (*AI Security*), `identity` (*Identity Security*), `supply-chain` (*Supply Chain Security*), `dspm` (*Data Security / DSPM*), `threat-intel` (*Threat Intelligence*), `vulnerability` (*Vulnerability Management*), `api-security` (*API Security*), `incident-response` (*Incident Response*), `quantum-security` (*Quantum Security*), `appsec` (*Application Security*), `compliance` (*Compliance*), `analytics` (*Enterprise Analytics*).
      - **6 Domain Seed Modules:** `cloud-security` (*Cloud Security*), `runtime-security` (*Runtime Security*), `network-security` (*Network Security*), `detection-engineering` (*Detection Engineering*), `digital-forensics` (*Digital Forensics*), `red-team` (*Red Team*).
    - Every Module Detail screen (`/modules/:moduleId`) renders: `Run assessment` CTA, 4 domain-specific KPI cards (with weekly deltas), Live vs. Seeded connector status banner, Module Overview + `Capabilities` chips + `Frameworks & standards` chips, `Coverage score` progress bar + `Integrations` chips, and a domain `Findings` list (`Finding`, `Reference`, `Severity`, `Status` [`open|investigating|monitoring|mitigated`], `Scope`).

---

## 6. Exact Scoring Formulas & Policy Gate Engine

Replicate these exact deterministic formulas on the client/backend so mobile risk numbers match the web app identically:

### 6.1 Estate Posture Score (`calculatePostureScore`)
$$\text{Posture Score} = \text{clamp}_{[0, 100]}\!\left(\text{round}_{0.1}\!\left(100 - \sum \text{Penalties}\right)\right)$$
Where `perThousand = assets > 0 ? 1000 / assets : 0`, and each penalty is rounded to 1 decimal place and capped:
- **Open critical findings:** $\min(18,\; \text{openCritical} \times 0.14)$
- **Open high findings:** $\min(12,\; \text{openHigh} \times 0.014)$
- **Internet-exposed assets:** $\min(10,\; \text{exposed} \times \text{perThousand} \times 0.22)$
- **Open CISA KEV vulnerabilities:** $\min(8,\; \text{kevOpen} \times 0.45)$
- **Failed critical compliance controls:** $\min(10,\; \text{failedCriticalControls} \times 0.7)$
- **Quantum-unsafe crypto share (`0.0–1.0`):** $\min(8,\; \text{quantumUnsafeShare} \times 8)$

### 6.2 Asset Risk Score (`calculateAssetRisk`)
Sum applicable boolean risk contributors (capped at `100`):
- `criticalCve`: `+30`, `internetExposed`: `+20`, `privilegedIam`: `+18`, `misconfig`: `+13`, `kev`: `+10`, `quantumUnsafe`: `+8`.
- **Severity Band Thresholds:** `score >= 70` → `CRITICAL`, `score >= 45` → `HIGH`, `score >= 25` → `MEDIUM`, else `LOW`.

### 6.3 Explainable Cryptographic Finding Risk (`ScoreCrypto`)
Sum applicable points from `algorithm + evidence + location` (capped at `100`):
- **Primitive Weight (first match):**
  - `MD5` / `SHA-1` / `SHA1`: `+28` (*"Broken or legacy hash"*)
  - `3DES` / `RC4` / `DES`: `+30` (*"Broken or legacy cipher"*)
  - `DSA` (excluding `ECDSA` and `ML-DSA`): `+24` (*"Legacy DSA"*)
  - `RSA`: if `bits < 2048` → `+32`; if `bits == 2048` → `+16` (*"RSA-2048 (classical, BSI sunset for new systems)"*); else → `+12` (*"RSA (quantum-vulnerable primitive)"*)
  - `ECDSA` / `ECDH` / `P-256`: `+14` (*"Elliptic-curve primitive (quantum-vulnerable)"*)
  - `TLS 1.0` / `TLS 1.1`: `+26` (*"TLS below 1.2"*)
- **Contextual Modifiers (additive):**
  - Usage `transport authentication` | `remote access` | `signature verification`: `+12`; `credential material`: `+18`
  - Exposure (`0.0.0.0` or `public` in evidence/location): `+16`
  - CISA KEV (`kev == true`): `+20`; Known `CVE != ""`: `+10`
  - `!quantum_safe` on `RSA` or `EC*`: `+8` (*"Quantum migration risk"*)
  - Mapped compliance controls (`controls.length > 0`): `+6`
- **Thresholds:** `>=70` `CRITICAL`, `>=45` `HIGH`, `>=25` `MEDIUM`, else `LOW`.

### 6.4 Default Policy Gate Rules (`Evaluate`)
Excludes fixture paths (`testdata`, `fixtures`, `node_modules`, `vendor`, `.git`, `dist`). Evaluates 8 rules:
1. `crypto-rsa-min-2048` (`BLOCK`): RSA key length `< 2048` bits.
2. `crypto-legacy-hash` (`BLOCK`): `MD5` or `SHA-1` used.
3. `crypto-tls-min-1.2` (`BLOCK`): `TLS 1.0` or `TLS 1.1` detected.
4. `crypto-3des-rc4` (`BLOCK`): `3DES` or `RC4` cipher detected.
5. `vuln-kev-critical` (`BLOCK`): `KEV == true` and `CVE != ""`.
6. `pqc-warn-auth` (`WARN`): `!quantum_safe` RSA/ECDSA/ECDH used for auth/signature/transport.
7. `secrets-material` (`BLOCK`): High-confidence secrets (`aws_access`, `github_token`, `private_key`, `AKIA`, `BEGIN ... PRIVATE`).
8. `secrets-generic` (`WARN`): Generic secret or credential material.
- Gate `decision` is `BLOCK` if any `BLOCK` policy hits (`passed = false`), else `WARN` if any `WARN` hits (`passed = true`), else `ALLOW`.

---

## 7. Complete Backend REST & Streaming API Contract

Base path: `/api/v1` (Health/System routes sit at root `/`). Authenticated endpoints take `Authorization: Bearer <access_token>`. RBAC hierarchy: `viewer (1) < analyst (2) < operator (3) < admin (4)`.

### 7.1 Root System & Health Endpoints
| Method | Path | Description & Key Response Fields |
|---|---|---|
| `GET` | `/healthz` | `{ status, service, edition, database, demo_mode, ibmq_connected?, timestamp }` |
| `GET` | `/readyz` | `{ status: "ready"\|"degraded", database: bool, service }` |
| `GET` | `/edition` | `{ edition: "oss"\|"enterprise", features: {...} }` |
| `GET` | `/openapi.json` | OpenAPI 3.0.3 specification document |

### 7.2 Authentication, OAuth, MFA & Demo (`/api/v1/auth`)
| Method | Path | Auth | Payload / Query | Response |
|---|---|---|---|---|
| `POST` | `/auth/login` | Public | `{ email, password, edition }` | `{ access_token, refresh_token, user, edition }` or `{ mfa_required: true, mfa_session }` |
| `POST` | `/auth/register` | Public | `{ name, first_name, last_name, email, password, edition, organisation, job_title, country, industry, organisation_size, accept_terms }` | `201 { access_token, refresh_token, user, edition }` |
| `POST` | `/auth/refresh` | Public | `{ refresh_token }` | `{ access_token, refresh_token }` |
| `POST` | `/auth/logout` | JWT | — | Revokes bearer token |
| `GET` | `/auth/me` | JWT | — | `{ user_id, tenant_id, email, role, edition, permissions }` |
| `POST` | `/auth/mfa/verify` | Public | `{ email, mfa_code, mfa_session, edition }` | `{ access_token, refresh_token, mfa_verified: true, user, edition }` |
| `POST` | `/auth/mfa/setup` | JWT | — | `{ secret, provisioning_uri, issuer, account }` |
| `POST` | `/auth/mfa/confirm` | JWT | `{ mfa_code }` | Enables TOTP MFA for current user |
| `POST` | `/auth/mfa/disable` | JWT | `{ mfa_code }` | Disables TOTP MFA |
| `GET` | `/auth/editions` | Public | — | `{ editions: ["community","professional","enterprise"], work_domains }` |
| `GET` | `/auth/providers` | Public | — | `{ password, demo, mfa, google_oauth_enabled, github_oauth_enabled }` |
| `GET` | `/auth/demo` | Public | `?edition=oss\|enterprise` | `{ access_token, refresh_token, user, edition, demo_mode: true }` |
| `GET` | `/auth/google/status` | Public | — | `{ google_oauth_enabled, redirect_uri }` |
| `GET` | `/auth/google/login` | Public | `?edition=...` | `{ auth_url, state }` |
| `POST` | `/auth/google/exchange`| Public | `{ code, state }` | `{ access_token, refresh_token, user, edition }` |
| `GET` | `/auth/github/status` | Public | — | `{ github_oauth_enabled }` |
| `GET` | `/auth/github/login` | Public | `?edition=...` | `{ auth_url, state }` |

### 7.3 CBOM, Scans, SSE Stream, GitHub & Intelligence (`/api/v1`)
| Method | Path | Description |
|---|---|---|
| `GET / POST` | `/cbom` | List (`{ reports, total }`) or create (`{ name, version, cyclonedx_bom, metadata }`) CBOM reports |
| `GET / PUT / DELETE` | `/cbom/:id` | Read, update (`{ name, version, status }`), or delete a CBOM report |
| `POST` | `/cbom/:id/scan` | Trigger scan for report (`{ target }` → `202 { id, scan_id, asset_id, result_url }`) |
| `POST` | `/cbom/:id/attest` | Queue OSS or IBM Quantum attestation for CBOM report |
| `GET` | `/assets` | List crypto assets (`?cbom_report_id=...` → `{ data, total }`) |
| `GET / PUT` | `/assets/:id` | Get or update crypto asset (`{ algorithm, key_size, vulnerability_score, quantum_safe }`) |
| `GET` | `/assets/:id/bom` | Export CycloneDX BOM for asset |
| `POST` | `/assets/:id/quantum-verify` | *(Enterprise)* Verify asset quantum safety (`{ quantum_verification }`) |
| `GET` | `/scans` | List all recent CBOM scans (`{ scans }`) |
| `POST` | `/scans` | Trigger scan (`{ target, scan_type }` → `202 { scan_id, asset_id, status, result_url }`) |
| `GET` | `/scans/findings` | Aggregate findings across completed scans |
| `GET` | `/scans/:id` | Poll scan status (`{ scan_id, status, progress, findings, finding_items, summary, components, targets }`) |
| `GET` | `/scans/:id/stream` | **Server-Sent Events (`text/event-stream`):** emits `event: progress` (`{ scan_id, status, progress, findings, message, timestamp }`) and `event: done` |
| `GET` | `/scans/:id/report` | Detailed scan report |
| `GET` | `/scans/:id/qbom` | Quantum Bill of Materials (QBOM) for scan |
| `GET` | `/scans/:id/intelligence` | Normalized findings + explainable risk scores + policy gate evaluation |
| `GET` | `/scans/:id/cyclonedx` | CycloneDX 1.6 JSON export for scan |
| `GET` | `/findings`, `/policies` | List normalized findings and active intelligence policies |
| `POST` | `/policies/evaluate` | Evaluate findings payload against policy gate (`GateResult`) |
| `POST` | `/github/scan` | Trigger GitHub repo content scan (`{ repos: ["owner/repo"], scan_type, deep_scan }`) |
| `GET` | `/github/repos` | List accessible GitHub repositories (`?org=...`) |
| `GET` | `/github/scans`, `/github/scans/:id` | List GitHub scans or poll multi-stage repo scan status |
| `GET` | `/github/scans/:id/compare` | Compare two GitHub scans (`?against=<scanId>`) |
| `GET` | `/demo/scan` | Infrastructure discovery endpoint findings (TLS, SSH, HTTP) |
| `GET` | `/benchmarks` | Scanner throughput, latency, coverage & compliance benchmark summary |
| `GET` | `/ecosystem/tools`, `/ecosystem/categories` | SDKs, CLIs, plugins, cloud services, and integrations catalog |
| `GET` | `/core/status`, `/core/services`, `/core/integrations/:name` | Core engine health & integration availability |

### 7.4 Dashboard, Security, CSPM, Cloud, Compliance, Quantum, IaC & Admin (`/api/v1`)
| Domain | Endpoints |
|---|---|
| **Dashboard & Analytics** | `GET /dashboard/overview`, `GET /dashboard/metrics`, `GET /dashboard/compliance`, `GET /dashboard/quantum` *(Ent)*, `GET /metrics/overview`, `GET /analytics/reports`, `POST /analytics/insights`, `GET /analytics/forecasts` |
| **Security & AI** | `GET /security/events`, `POST /security/events`, `PUT /security/events/:id/resolve`, `GET /security/threats`, `POST /security/ml-scan`, `POST /ai/analyze` (`{ context, target_id?, query }`), `GET /ai/status` |
| **CSPM & Cloud** | `GET /cspm/overview`, `GET /cloud/providers`, `POST /cloud/{aws\|gcp\|azure}` *(Admin)*, `GET/POST /cloud/accounts`, `PUT/DELETE /cloud/accounts/:id`, `POST /cloud/accounts/:id/sync`, `GET /cloud/accounts/:id/resources`, `GET/POST /cloud/{aws\|gcp\|ibm\|azure}/{inventory\|scan}`, `GET /cloud/resources/summary` |
| **Enterprise Inventory** | `GET/POST /inventory/assets`, `GET/PUT/DELETE /inventory/assets/:id`, `GET /inventory/assets/category/:category`, `GET /inventory/assets/cloud/:provider`, `GET /inventory/crypto`, `POST /inventory/crypto/scan`, `GET /inventory/ai`, `POST /inventory/ai/models`, `GET /inventory/hardware`, `POST /inventory/hardware/discover`, `GET /inventory/software`, `POST /inventory/software/sbom`, `GET /inventory/infrastructure`, `POST /inventory/infrastructure/sync`, `GET /inventory/summary`, `GET /inventory/export` |
| **Compliance & GRC** | `GET/POST /compliance/frameworks`, `GET/PUT /compliance/frameworks/:id`, `GET /compliance/frameworks/:id/{controls\|dashboard}`, `POST /compliance/frameworks/:id/{scan\|remediate}`, `GET /compliance/dashboard`, `GET /compliance/reports`, `POST /compliance/reports/generate`, `POST/GET /compliance/{delve\|kertos}/{connect\|status\|sync}`, `GET/POST /compliance/risks`, `PUT /compliance/risks/:id`, `POST /compliance/risks/:id/mitigate` |
| **Quantum & Cloud HSM** | `GET/POST /quantum/attestations`, `GET /quantum/attestations/:id`, `POST /quantum/attestations/:id/{verify\|refresh}`, `GET /quantum/{networks\|providers\|readiness\|migration\|algorithms}`, `POST /quantum/algorithms/migrate`, `GET /enterprise/ibm/hpcs/{status\|keys}`, `POST /enterprise/ibm/hpcs/keys/:keyId/attest`, `GET /enterprise/ibm/cos/buckets`, `GET /enterprise/aws/{cloudhsm/status\|kms/keys\|cloudtrail/crypto-events}`, `GET /enterprise/gcp/{kms/keys\|gke/workloads\|hsm/keyrings}`, `GET /enterprise/quantum/{assessment\|migration-roadmap}`, `POST /enterprise/quantum/scan`, `GET /enterprise/quantum/attest/:assetId`, `GET /enterprise/quantum/bom/:assetId/export` |
| **K8s, CNCF & Terraform**| `GET/POST /kubernetes/clusters`, `GET /kubernetes/clusters/:id/status`, `POST /kubernetes/clusters/:id/{scan\|quantum-scan}`, `GET/POST /cilium/{flows\|policies\|metrics}`, `GET/POST/PUT/DELETE /cncf/tools(/:id)`, `POST /cncf/tools/:id/health`, `GET /cncf/{dashboard\|prometheus\|grafana\|argocd\|flux\|istio\|linkerd\|cilium\|k3s}`, `GET /terraform/{resources\|workspaces\|security-findings\|compliance-violations\|modules\|drift\|plan-history}`, `POST /terraform/{resources/scan\|workspaces\|modules/scan}` |
| **Enterprise Governance**| `GET /sso/providers`, `POST /sso/{saml\|ldap}` *(Admin)*, `GET/POST/PUT/DELETE /api-keys(/:id)` *(Admin write)*, `GET/POST/PUT/DELETE /webhooks(/:id)` + `POST /webhooks/:id/test` + `GET /webhooks/deliveries` *(Operator/Admin)*, `GET /audit/events`, `GET /audit/events/:id`, `GET /audit/events/summary`, `POST /audit/events/export` *(JWT tenant-isolated)* |

---

## 8. Data Models & Mobile Local Storage Map

### 8.1 Core Backend Entities (PostgreSQL Reference)
- **Tenancy & Auth:** `tenants` (`id`, `name`, `domain`, `plan`), `users` (`id`, `tenant_id`, `email`, `name`, `role`, `password`, `mfa_enabled`, `mfa_secret`), `sso_configs`, `api_keys`.
- **CBOM & Discovery:** `cbom_reports` (`id`, `tenant_id`, `name`, `version`, `cyclonedx_bom`, `metadata`, `status`), `crypto_assets` (`id`, `cbom_report_id`, `algorithm`, `key_size`, `usage`, `location`, `vulnerability_score`, `quantum_safe`, `metadata`), `scan_jobs`.
- **Enterprise Unified Inventory:** `inventory_assets` (`id`, `tenant_id`, `asset_id`, `name`, `category` [`cryptographic|ai|hardware|software|infrastructure`], `cloud_provider` [`aws|gcp|ibm_cloud|azure|on_premise`], `region`, `account_id`, `metadata`, `tags`) joined 1:1 with extension tables `cryptographic_assets`, `ai_assets`, `hardware_assets`, `software_assets`, and `infrastructure_assets`.
- **Posture, Compliance & Quantum:** `cloud_accounts`, `hsm_keys`, `compliance_frameworks`, `compliance_controls`, `compliance_reports`, `risk_assessments` (`risk_score = likelihood * impact`), `quantum_attestations`, `quantum_scans`, `terraform_assets`, `cncf_tools`, `kubernetes_clusters`, `security_events`, `webhooks`, `webhook_deliveries`, `audit_events`.

### 8.2 Mobile Secure & Local Persistence Keys
Replace browser `localStorage` / `sessionStorage` with platform-appropriate storage:
- **Encrypted Keychain / Keystore (`SecureStore`):**
  - `auth_token` — JWT access token (or `"rivicq-demo-session"` in isolated demo mode)
  - `refresh_token` — JWT refresh token
- **Fast Key-Value Store (`MMKV` / `AsyncStorage`):**
  - `auth_user` — Serialized `AuthUser` JSON (`{ id, name, email, role, edition, demo }`)
  - `app_edition` — `"community"` | `"professional"` | `"enterprise"`
  - `api_base_url` — Custom backend endpoint URL (e.g., `https://api.customer.com/api/v1`)
  - `theme_mode` — `"light"` | `"dark"` (default `"light"`)
  - `rivicq.demo` — `"1"` when in Demo Mode
  - `rivicq.demo.trail.active` — `"1"` when 8-step Demo Trail coach is active
  - `rivicq.demo.trail.step` — Current Demo Trail index (`"0"`–`"7"`)
  - `rivicq_latest_scan_event` — Latest scan broadcast payload shared between `Scanner` and `CloudPosture`

---

## 9. Mobile-Specific UX & Engineering Blueprint

To ensure the mobile application feels native while delivering 100% feature parity with the web platform:

1. **Recommended Stack:**
   - **React Native (Expo SDK 52+ / TypeScript)** — allows direct reuse of pure TypeScript modules from `web/src/config/{editions,modules}.ts`, `web/src/data/enterprise/{scoring,simulation,adapter,frameworks,cves}.ts`, `web/src/demo/{trail,demoViews}.ts`, and `web/src/services/{api,aiAssistant}.ts` (~95% business-logic code reuse), paired with `Expo Router`, `@tanstack/react-query`, `Victory Native XL` (Skia charts), `expo-secure-store`, `expo-document-picker`, `expo-print` + `expo-sharing`, and `expo-web-browser`.
   - *(Alternative)* **Flutter (Dart)** — using `Riverpod`, `GoRouter`, `Dio`, `fl_chart`, `flutter_secure_storage`, `file_picker`, and `printing`/`share_plus`, implementing the exact REST contracts and formulas in Sections 5–7.
2. **Responsive Data Table Adaptation:**
   - Wide desktop tables (`Assets`, `InfraDiscovery`, `Compliance`, `Terraform`, `SecurityModule`) must render on phone viewports (`<600dp`) as **Interactive Summary Cards** showing primary title, severity/PQC chips, algorithm/provider metadata, and tap-to-expand / bottom-sheet details, while preserving multi-select checkboxes and filter/sort bars at the top of the list.
3. **Native Mobile Capabilities Integration:**
   - **Biometric App Unlock:** Optional FaceID / TouchID / Android BiometricPrompt gate when `security.sessionTimeout` (30-min inactivity lock) or `security.mfa` is enabled in `Settings`.
   - **Native File Inspection & Export:** Wire `Scanner → AI File Scan` to the OS Document Picker & Share Extension ("Open in RivicQ" for `.pem`, `.crt`, `.json`, `.yaml` files), and wire `Assets → Export JSON + PDF`, `Scanner → Download Report`, and `Quantum → Export Quantum BOM` to native PDF generation + OS Share Sheet.
   - **Deep Linking & OAuth:** Register custom URL scheme `rivicq://` and Universal/App Links (`https://<domain>/platform/oauth/callback`) for Google/GitHub OAuth and direct deep links into `/scanner?tab=github`, `/assets/:id`, and `/modules/:moduleId`.
   - **SSE & Background Resilience:** Use an `EventSource`/streaming client for `GET /api/v1/scans/:id/stream` while foregrounded, falling back automatically to 1.5s `GET /api/v1/scans/:id` polling if the app backgrounds/resumes mid-scan.

---

## 10. Parity Verification Checklist (Acceptance Criteria)

Before shipping the mobile app, verify every item below:
- [ ] **Auth & Onboarding:** Login, Registration (with 4-bar password strength), TOTP MFA setup/verify/disable, Google & GitHub OAuth deep-link callback, Edition Switcher (`Community`, `Professional`, `Enterprise`), and 1-tap Offline-capable `Interactive Demo` + 8-step `DemoTrailCoach`.
- [ ] **Command Center:** `PostureRing`, `Live` vs `Demo` `ProvenanceChip`, Community clean-slate state, 4 KPI cards, `7D`/`30D` `PostureTrendChart`, `CloudProviderBreakdown`, touchable `RiskHeatmap`, `AlgorithmDistributionChart`, `RiskDistribution` donut, `SecurityFeed`, `PQCReadinessPanel`, `ComplianceScoreGrid`, `TopFindingsList`, `ScanActivityTimeline`, `FindingsSeverityBar`, `ThreatIntelStrip` + labeled Industry Benchmarks, and all 11 `DashboardDrilldown` views.
- [ ] **Scanner Suite (All 7 Tabs):** Target CBOM scan + 4-part Diagnostic Audit Report + JSON export, History, Policy Gate + Findings, Schedules, Benchmarks, GitHub Repository multi-stage scanner, and AI File Inspector (Document Picker + 3 sample files + remediation snippets) broadcasting `rivicq_scan_completed` to `CloudPosture`.
- [ ] **Inventory & Infra Discovery:** `Assets` (5 tabs, search/sort/select, JSON + PDF export), `AssetDetails` (`/assets/:id`), and `InfraDiscovery` (TLS/SSH/HTTP target status grid + severity/protocol/quantum-unsafe filters + BSI/DORA/eIDAS pills).
- [ ] **Analytics, DevSecOps, Ecosystem & Settings:** `Analytics` (5 tabs incl. 30-day multi-metric chart, ML anomaly chart, compliance matrix, and 2024–2030 PQC forecast), `DevSecOpsTools` (9 tools + 8-step pipeline), `RivicQEcosystem` (28+ searchable tools across 6 tabs), and `Settings` (Profile, MFA/Security toggles, Cloud/HSM chips, Notifications, GitHub scanner).
- [ ] **Enterprise & 18 Security Modules:** `CloudPosture`, `CSPM` (topology + remediation sheet), `ConformancePacks` (6 packs), `Enterprise Inventory` (CRUD + 6 category tabs), `Compliance` (bar + radar charts + 9 frameworks + GRC status + risk mitigation), `Quantum` & `QuantumAttestation` (PQC migration modal + roadmap + QBOM export), `MultiCloud`, `AWSCloud`, `IBMCloud`, `CNCF`, `Terraform`, `PlatformModules` + all **18 `SecurityModule` detail views**, and `RivicQAssistant` floating AI chat sheet.
