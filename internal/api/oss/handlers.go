package oss

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/rivic-q/cryptobom-saas/internal/api/shared"
	"github.com/rivic-q/cryptobom-saas/internal/config"
	"github.com/rivic-q/cryptobom-saas/internal/core"
	"github.com/rivic-q/cryptobom-saas/internal/database"
	"github.com/sirupsen/logrus"
)

// SetupRoutes configures OSS API routes (Open Source edition)
func SetupRoutes(router *gin.RouterGroup, db *database.DB, logger *logrus.Logger, cfg *config.OSSConfig) {
	shared.SetupStandardAuth(router, db, logger)

	// Core CBOM Management (OSS Features)
	cbom := router.Group("/cbom")
	{
		cbom.GET("", shared.ListCBOMReports(db, logger))
		cbom.POST("", shared.CreateCBOMReport(db, logger))
		cbom.GET("/:id", shared.GetCBOMReport(db, logger))
		cbom.PUT("/:id", shared.UpdateCBOMReport(db, logger))
		cbom.DELETE("/:id", shared.DeleteCBOMReport(db, logger))
		cbom.POST("/:id/scan", shared.ScanCBOMReport(db, logger, cfg))
		cbom.POST("/:id/attest", attestCBOMReportOSS(db, logger))
	}

	// Crypto Assets (Basic Discovery)
	assetsGroup := router.Group("/assets")
	{
		assetsGroup.GET("", shared.ListCryptoAssets(db, logger))
		assetsGroup.GET("/:id", shared.GetCryptoAsset(db, logger))
		assetsGroup.PUT("/:id", shared.UpdateCryptoAsset(db, logger))
		assetsGroup.GET("/:id/bom", shared.GetAssetBOM(db, logger))
	}

	// Scan Flow (headleap entry point)
	scansGroup := router.Group("/scans")
	{
		scansGroup.GET("", shared.ListCBOMScans(db, logger))
		scansGroup.GET("/findings", shared.ScanFindingsHandler(logger))
		scansGroup.POST("", shared.TriggerCBOMScan(db, logger))
		scansGroup.GET("/:id", shared.GetCBOMScanStatus(db, logger))
		scansGroup.GET("/:id/report", shared.GetCBOMScanReport(db, logger))
		scansGroup.GET("/:id/qbom", shared.GetScanQBOM(db, logger))
	}

	// Basic Security Monitoring
	securityGroup := router.Group("/security")
	{
		securityGroup.GET("/events", shared.ListSecurityEvents(db, logger))
		securityGroup.POST("/events", shared.CreateSecurityEvent(db, logger))
		securityGroup.PUT("/events/:id/resolve", shared.ResolveSecurityEvent(db, logger))
		securityGroup.GET("/threats", getThreatIntelligenceOSS(db, logger))
		securityGroup.POST("/ml-scan", performMLSecurityScanOSS(db, logger))
	}

	// Dashboard & Analytics (OSS Version)
	dashboardGroup := router.Group("/dashboard")
	{
		dashboardGroup.GET("/overview", shared.GetDashboardOverview(db, logger))
		dashboardGroup.GET("/metrics", shared.GetMetrics(db, logger))
		dashboardGroup.GET("/compliance", shared.GetComplianceStatus(db, logger))
	}

	// Kubernetes Integration (Basic)
	k8sGroup := router.Group("/kubernetes")
	{
		k8sGroup.GET("/clusters", shared.ListKubernetesClusters(db, logger))
		k8sGroup.POST("/clusters", shared.AddKubernetesCluster(db, logger))
		k8sGroup.GET("/clusters/:id/status", shared.GetClusterStatus(db, logger))
		k8sGroup.POST("/clusters/:id/scan", shared.ScanCluster(db, logger, cfg))
	}

	// Monitoring Tools Integration (Basic)
	monitoringGroup := router.Group("/monitoring")
	{
		monitoringGroup.GET("/integrations", shared.GetMonitoringIntegrations(db, logger))
		monitoringGroup.POST("/prometheus", shared.CreatePrometheusIntegration(db, logger))
		monitoringGroup.POST("/grafana", shared.CreateGrafanaDashboard(db, logger))
		monitoringGroup.GET("/jaeger", shared.GetJaegerTracing(db, logger))
	}

	// Cilium Integration (Basic)
	ciliumGroup := router.Group("/cilium")
	{
		ciliumGroup.GET("/flows", shared.GetCiliumCryptoFlows(db, logger))
		ciliumGroup.GET("/policies", shared.GetCiliumNetworkPolicies(db, logger))
		ciliumGroup.POST("/policies", shared.CreateCiliumNetworkPolicy(db, logger))
		ciliumGroup.GET("/metrics", shared.GetCiliumMetrics(db, logger))
	}

	// Metrics Overview for OSS Dashboard
	router.GET("/metrics/overview", shared.GetMetricsOverview(db, logger))

	// CSPM (Cryptographic Security Posture Management) - available in both editions
	router.GET("/cspm/overview", getCSPMOverviewOSS(logger))

	// GitHub Scanning (OSS edition — repository crypto scanning)
	shared.SetupGitHubScanningRoutes(router, logger)

	// 4-Layer Media Provenance & AI-Generated Image Detection
	shared.SetupMediaProvenanceRoutes(router, logger)

	// Benchmarks (edition-agnostic)
	router.GET("/benchmarks", getBenchmarksSummaryOSS(db, logger))

	// Demo scan, ecosystem, core
	RegisterSupplementalRoutes(router, logger)

	// Dashboard demo routes — inventory, cloud, compliance, analytics for OSS UI
	shared.SetupDashboardDemoRoutes(router, logger)
}

// RegisterSupplementalRoutes exposes scanner-adjacent OSS routes for enterprise reuse.
func RegisterSupplementalRoutes(router *gin.RouterGroup, logger *logrus.Logger) {
	router.GET("/demo/scan", getDemoScanResults(logger))

	ecosystemGroup := router.Group("/ecosystem")
	{
		ecosystemGroup.GET("/tools", getEcosystemTools(logger))
		ecosystemGroup.GET("/tools/:id", getEcosystemTool(logger))
		ecosystemGroup.GET("/categories", getEcosystemCategories(logger))
	}

	coreGroup := router.Group("/core")
	{
		coreGroup.GET("/status", getCoreStatus(logger))
		coreGroup.GET("/services", getCoreServices(logger))
		coreGroup.GET("/integrations/:name", getCoreIntegrationCheck(logger))
	}

	shared.SetupIntelligenceRoutes(router, logger)
}

func attestCBOMReportOSS(db *database.DB, logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		id := c.Param("id")
		logger.WithField("id", id).Info("Creating attestation for CBOM (OSS edition)")
		c.JSON(http.StatusAccepted, gin.H{
			"id":                 id,
			"attestation_status": "pending",
			"message":            "Attestation queued for processing",
		})
	}
}

func getThreatIntelligenceOSS(db *database.DB, logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		logger.Info("Getting threat intelligence (OSS edition)")
		c.JSON(http.StatusOK, gin.H{
			"threats": []gin.H{
				{
					"type":       "vulnerability",
					"severity":   "medium",
					"confidence": 0.85,
				},
			},
		})
	}
}

func performMLSecurityScanOSS(db *database.DB, logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		logger.Info("Performing security scan (OSS edition)")
		c.JSON(http.StatusOK, gin.H{
			"scan_results": gin.H{
				"threats_detected": 2,
				"quantum_risks":    1,
			},
		})
	}
}

type ecosystemTool struct {
	ID                  string   `json:"id"`
	Name                string   `json:"name"`
	Category            string   `json:"category"` // pqc | cbom | devsecops | cloud | runtime | observability
	Description         string   `json:"description"`
	Edition             string   `json:"edition"` // oss | enterprise | both
	Status              string   `json:"status"`  // available | enterprise_only
	Type                string   `json:"type"`
	Maintainer          string   `json:"maintainer"`
	Language            string   `json:"language"`
	License             string   `json:"license"`
	GitHubStars         int      `json:"github_stars,omitempty"`
	DocsURL             string   `json:"docs_url,omitempty"`
	RepoURL             string   `json:"repo_url,omitempty"`
	InstallCmd          string   `json:"install_cmd,omitempty"`
	SecurityDomains     []string `json:"security_domains,omitempty"`
	ComplianceStandards []string `json:"compliance_standards,omitempty"`
	IntegrationGuide    string   `json:"integration_guide,omitempty"`
	IntegrationSnippet  string   `json:"integration_snippet,omitempty"`
}

var ecosystemTools = []ecosystemTool{
	// ── PQC & Cryptography ────────────────────────────────────────────────
	{
		ID: "pqc-liboqs", Name: "Open Quantum Safe (liboqs)", Category: "pqc", Type: "sdk",
		Description: "Open-source C library prototyping quantum-resistant cryptographic algorithms including NIST-standardized ML-KEM (FIPS 203), ML-DSA (FIPS 204), and SLH-DSA (FIPS 205).",
		Edition: "both", Status: "available", Maintainer: "Open Quantum Safe / Linux Foundation PQCA", Language: "C", License: "MIT", GitHubStars: 3261,
		DocsURL: "https://openquantumsafe.org/liboqs/", RepoURL: "https://github.com/open-quantum-safe/liboqs",
		InstallCmd: "brew install liboqs", SecurityDomains: []string{"FIPS 203 ML-KEM", "FIPS 204 ML-DSA", "FIPS 205 SLH-DSA", "PQC"},
		ComplianceStandards: []string{"NIST FIPS 203", "NIST FIPS 204", "NIST FIPS 205", "CNSA 2.0"},
		IntegrationGuide:    "Benchmark and validate post-quantum key encapsulation and signature replacements recommended by RivicQ's PQC migration roadmap.",
		IntegrationSnippet:  "cmake -GNinja -DCMAKE_INSTALL_PREFIX=/usr/local .. && ninja && sudo ninja install",
	},
	{
		ID: "pqc-oqs-provider", Name: "OQS OpenSSL 3 Provider", Category: "pqc", Type: "plugin",
		Description: "OpenSSL 3 provider enabling hybrid and pure post-quantum TLS 1.3 key exchange (X25519MLKEM768) and X.509 certificate signing with ML-DSA.",
		Edition: "both", Status: "available", Maintainer: "Open Quantum Safe", Language: "C", License: "MIT", GitHubStars: 549,
		DocsURL: "https://openquantumsafe.org/applications/tls.html", RepoURL: "https://github.com/open-quantum-safe/oqs-provider",
		InstallCmd: "docker pull openquantumsafe/curl", SecurityDomains: []string{"Hybrid TLS 1.3", "X25519MLKEM768", "PQC X.509"},
		ComplianceStandards: []string{"NIST FIPS 203", "BSI TR-02102-2", "IETF TLS 1.3 Hybrid"},
		IntegrationGuide:    "Deploy hybrid PQC TLS termination on ingress gateways and verify quantum-safe handshake compliance in RivicQ Infrastructure Discovery.",
		IntegrationSnippet:  "openssl s_client -connect api.example.com:443 -groups X25519MLKEM768 -provider oqsprovider -provider default",
	},
	{
		ID: "pqc-circl", Name: "Cloudflare CIRCL", Category: "pqc", Type: "sdk",
		Description: "Cloudflare Interoperable Reusable Cryptographic Library in Go implementing ML-KEM, ML-DSA, SLH-DSA, hybrid HPKE, and modern elliptic-curve primitives.",
		Edition: "both", Status: "available", Maintainer: "Cloudflare", Language: "Go", License: "BSD-3-Clause", GitHubStars: 1779,
		DocsURL: "https://pkg.go.dev/github.com/cloudflare/circl", RepoURL: "https://github.com/cloudflare/circl",
		InstallCmd: "go get github.com/cloudflare/circl@latest", SecurityDomains: []string{"Go PQC SDK", "ML-KEM-768", "HPKE", "Zero-Knowledge"},
		ComplianceStandards: []string{"NIST FIPS 203", "NIST FIPS 204", "RFC 9180"},
		IntegrationGuide:    "Drop-in Go cryptographic primitives for migrating Go microservices flagged with RSA-2048/ECDSA in RivicQ GitHub scans.",
		IntegrationSnippet:  "import \"github.com/cloudflare/circl/kem/mlkem/mlkem768\"\npk, sk, _ := mlkem768.GenerateKeyPair(rand.Reader)",
	},
	{
		ID: "pqc-pyca", Name: "PyCA Cryptography", Category: "pqc", Type: "sdk",
		Description: "Industry-standard Python cryptographic library backed by Rust & OpenSSL providing high-level recipes (Fernet, AES-GCM, Ed25519) and X.509 certificate inspection.",
		Edition: "both", Status: "available", Maintainer: "Python Cryptographic Authority (PyCA)", Language: "Python", License: "Apache-2.0 / BSD", GitHubStars: 7886,
		DocsURL: "https://cryptography.io/en/latest/", RepoURL: "https://github.com/pyca/cryptography",
		InstallCmd: "pip install cryptography", SecurityDomains: []string{"X.509 Inspection", "AES-256-GCM", "Ed25519", "Python AppSec"},
		ComplianceStandards: []string{"NIST SP 800-57", "FIPS 140-3", "OWASP ASVS"},
		IntegrationGuide:    "Replace deprecated PyCrypto / MD5 / SHA-1 calls detected by RivicQ repository scans with audited PyCA primitives.",
		IntegrationSnippet:  "from cryptography.hazmat.primitives.ciphers.aead import AESGCM\nkey = AESGCM.generate_key(bit_length=256)",
	},
	{
		ID: "pqc-nist-csrc", Name: "NIST Post-Quantum Standards (CSRC)", Category: "pqc", Type: "service",
		Description: "Official NIST Computer Security Resource Center hub publishing FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA), and IR 8547 transition timelines.",
		Edition: "both", Status: "available", Maintainer: "NIST CSRC", Language: "Standard", License: "Public Domain",
		DocsURL: "https://csrc.nist.gov/projects/post-quantum-cryptography", RepoURL: "https://github.com/usnistgov",
		SecurityDomains: []string{"FIPS 203", "FIPS 204", "FIPS 205", "NIST IR 8547"},
		ComplianceStandards: []string{"NIST FIPS 203/204/205", "CNSA 2.0", "OMB M-23-02"},
		IntegrationGuide:    "RivicQ maps every discovered algorithm, key length, and certificate directly to NIST deprecation milestones (2030 deprecation, 2035 disallowance).",
		IntegrationSnippet:  "# RivicQ Quantum Readiness Policy: target ML-KEM-768 (FIPS 203) + ML-DSA-65 (FIPS 204)",
	},

	// ── CBOM, SBOM & Media Provenance ─────────────────────────────────────
	{
		ID: "cbom-rivicq", Name: "RivicQ CSPM & CryptoBOM Platform", Category: "cbom", Type: "cli",
		Description: "Unified Cryptographic Security Posture Management, automated CBOM generation, multi-cloud HSM inventory, and 4-layer AI media provenance verification.",
		Edition: "both", Status: "available", Maintainer: "RivicQ Security", Language: "Go / TypeScript", License: "Apache-2.0", GitHubStars: 3,
		DocsURL: "https://github.com/rivicq/RivicQ_CSPM_EaaS#readme", RepoURL: "https://github.com/rivicq/RivicQ_CSPM_EaaS",
		InstallCmd: "./scripts/dev-stack.sh enterprise", SecurityDomains: []string{"CBOM", "CSPM", "PQC Readiness", "C2PA Media Forensics"},
		ComplianceStandards: []string{"DORA", "NIS2", "NIST CSF 2.0", "BSI TR-02102"},
		IntegrationGuide:    "Run OSS (port 8080) or Enterprise (port 9090) servers to scan repositories, TLS/SSH endpoints, cloud KMS, and AI media provenance.",
		IntegrationSnippet:  "make build-enterprise && ./bin/cryptobom-enterprise",
	},
	{
		ID: "cbom-cyclonedx", Name: "OWASP CycloneDX CBOM Spec", Category: "cbom", Type: "sdk",
		Description: "ECMA-424 full-stack Bill of Materials standard with native Cryptography Bill of Materials (CBOM) schema (v1.6) describing algorithms, keys, certificates, and protocols.",
		Edition: "both", Status: "available", Maintainer: "OWASP Foundation", Language: "JSON / XML Schema", License: "Apache-2.0", GitHubStars: 595,
		DocsURL: "https://cyclonedx.org/capabilities/cbom/", RepoURL: "https://github.com/CycloneDX/specification",
		InstallCmd: "npm install -g @cyclonedx/cyclonedx-npm", SecurityDomains: []string{"CBOM v1.6", "SBOM", "ECMA-424", "Crypto Assets"},
		ComplianceStandards: []string{"ECMA-424", "EU CRA", "EO 14028", "NTIA SBOM"},
		IntegrationGuide:    "Export and import CycloneDX 1.6 CBOM JSON documents directly in RivicQ Scanner and Inventory for audit-ready cryptographic lineage.",
		IntegrationSnippet:  "curl -s http://localhost:9090/api/v1/inventory/export?format=cyclonedx-cbom > cbom.json",
	},
	{
		ID: "cbom-cbomkit", Name: "PQCA CBOMkit", Category: "cbom", Type: "cli",
		Description: "Linux Foundation Post-Quantum Cryptography Alliance open-source scanner that inspects Git repositories and emits CycloneDX Cryptography Bills of Materials.",
		Edition: "both", Status: "available", Maintainer: "Post-Quantum Cryptography Alliance (LF)", Language: "Java", License: "Apache-2.0", GitHubStars: 201,
		DocsURL: "https://github.com/PQCA/cbomkit#readme", RepoURL: "https://github.com/PQCA/cbomkit",
		InstallCmd: "docker compose up -d # from PQCA/cbomkit", SecurityDomains: []string{"Java/Python CBOM", "Source Crypto Discovery", "CycloneDX"},
		ComplianceStandards: []string{"CycloneDX 1.6", "NIST PQC", "DORA Art. 9"},
		IntegrationGuide:    "Ingest CBOMkit repository scans into RivicQ Inventory to enrich source-level crypto findings with runtime cloud posture and PQC scoring.",
		IntegrationSnippet:  "git clone https://github.com/PQCA/cbomkit.git && cd cbomkit && docker compose up",
	},
	{
		ID: "cbom-c2patool", Name: "Content Authenticity c2patool", Category: "cbom", Type: "cli",
		Description: "Official Coalition for Content Provenance and Authenticity (C2PA) Rust CLI for inspecting, verifying, and cryptographically signing Content Credentials manifests in media.",
		Edition: "both", Status: "available", Maintainer: "Content Authenticity Initiative (C2PA)", Language: "Rust", License: "Apache-2.0", GitHubStars: 185,
		DocsURL: "https://opensource.contentauthenticity.org/docs/c2patool/", RepoURL: "https://github.com/contentauth/c2patool",
		InstallCmd: "cargo install c2patool", SecurityDomains: []string{"C2PA JUMBF", "AI Provenance", "COSE Signatures", "Anti-Deepfake"},
		ComplianceStandards: []string{"C2PA Spec v2.1", "EU AI Act Art. 50", "NIST AI RMF"},
		IntegrationGuide:    "Powers Layer 1 of RivicQ's 4-Layer Media Provenance & AI-Authenticity Analyzer, extracting COSE signing keys directly into your CBOM.",
		IntegrationSnippet:  "c2patool uploaded_image.png --detailed",
	},
	{
		ID: "cbom-syft", Name: "Anchore Syft", Category: "cbom", Type: "cli",
		Description: "Fast CLI tool and Go library for generating accurate Software Bills of Materials (CycloneDX & SPDX) from container images, filesystems, and archives.",
		Edition: "oss", Status: "available", Maintainer: "Anchore", Language: "Go", License: "Apache-2.0", GitHubStars: 10094,
		DocsURL: "https://github.com/anchore/syft#readme", RepoURL: "https://github.com/anchore/syft",
		InstallCmd: "brew install syft", SecurityDomains: []string{"SBOM", "Container Security", "Supply Chain", "CycloneDX"},
		ComplianceStandards: []string{"NTIA SBOM", "EU CRA", "SLSA"},
		IntegrationGuide:    "Generate container SBOMs in CI/CD and feed cryptographic library packages (OpenSSL, BouncyCastle, BoringSSL) into RivicQ CBOM analysis.",
		IntegrationSnippet:  "syft alpine:latest -o cyclonedx-json=sbom.cdx.json",
	},

	// ── DevSecOps, SAST, Secrets & IaC CSPM ───────────────────────────────
	{
		ID: "devsecops-trivy", Name: "Aqua Trivy", Category: "devsecops", Type: "cli",
		Description: "All-in-one open-source security scanner finding CVEs, IaC misconfigurations, secrets, SBOM components, and Kubernetes cluster posture issues.",
		Edition: "oss", Status: "available", Maintainer: "Aqua Security", Language: "Go", License: "Apache-2.0", GitHubStars: 41121,
		DocsURL: "https://trivy.dev/docs/latest/guide/", RepoURL: "https://github.com/aquasecurity/trivy",
		InstallCmd: "brew install trivy", SecurityDomains: []string{"CVE Scanning", "IaC Misconfig", "Container SBOM", "K8s Posture"},
		ComplianceStandards: []string{"CIS Benchmarks", "NSA K8s Hardening", "PCI DSS"},
		IntegrationGuide:    "Run Trivy alongside RivicQ in GitHub Actions to pair CVE findings with RivicQ's quantum-vulnerable cryptography inventory.",
		IntegrationSnippet:  "trivy fs --scanners vuln,secret,misconfig --format json -o trivy-report.json .",
	},
	{
		ID: "devsecops-gitleaks", Name: "Gitleaks", Category: "devsecops", Type: "cli",
		Description: "High-speed secret scanner protecting Git repositories against leaked private keys (RSA/ECDSA PEM), API tokens, cloud credentials, and certificates.",
		Edition: "both", Status: "available", Maintainer: "Gitleaks", Language: "Go", License: "MIT", GitHubStars: 31931,
		DocsURL: "https://github.com/gitleaks/gitleaks#readme", RepoURL: "https://github.com/gitleaks/gitleaks",
		InstallCmd: "brew install gitleaks", SecurityDomains: []string{"Secret Scanning", "Private Key Leaks", "Pre-Commit", "Git History"},
		ComplianceStandards: []string{"SOC 2 CC6.1", "ISO 27001 A.8.24", "PCI DSS Req 3"},
		IntegrationGuide:    "Prevent private cryptographic keys and KMS tokens from entering Git history, complementing RivicQ's GitHub Repository Intelligence scanner.",
		IntegrationSnippet:  "gitleaks detect --source . --report-format sarif --report-path gitleaks.sarif",
	},
	{
		ID: "devsecops-semgrep", Name: "Semgrep OSS", Category: "devsecops", Type: "cli",
		Description: "Fast, lightweight static analysis engine detecting insecure cryptography (MD5, SHA-1, ECB mode, weak RNG), OWASP Top 10 flaws, and supply-chain bugs across 30+ languages.",
		Edition: "both", Status: "available", Maintainer: "Semgrep Inc.", Language: "OCaml / Python", License: "LGPL-2.1", GitHubStars: 18384,
		DocsURL: "https://docs.semgrep.dev/", RepoURL: "https://github.com/semgrep/semgrep",
		InstallCmd: "brew install semgrep", SecurityDomains: []string{"SAST", "Crypto Misuse", "OWASP Top 10", "Custom Rules"},
		ComplianceStandards: []string{"OWASP ASVS", "CWE-327", "NIST SSDF"},
		IntegrationGuide:    "Enforce custom PQC and cipher-hygiene rules in PR pipelines and stream SARIF findings directly into RivicQ DevSecOps.",
		IntegrationSnippet:  "semgrep scan --config p/security-audit --config p/secrets --sarif -o semgrep.sarif",
	},
	{
		ID: "devsecops-codeql", Name: "GitHub CodeQL", Category: "devsecops", Type: "integration",
		Description: "Semantic code analysis engine treating code as data to uncover deep cryptographic misuse, tainted key flows, and zero-day vulnerability patterns.",
		Edition: "both", Status: "available", Maintainer: "GitHub Security Lab", Language: "CodeQL", License: "MIT", GitHubStars: 10534,
		DocsURL: "https://codeql.github.com/docs/", RepoURL: "https://github.com/github/codeql",
		InstallCmd: "gh extension install github/gh-codeql", SecurityDomains: []string{"Semantic SAST", "Dataflow Analysis", "CWE-327/328"},
		ComplianceStandards: []string{"NIST SSDF", "OWASP SAMM", "ISO 27001"},
		IntegrationGuide:    "Combine CodeQL SARIF alerts with RivicQ GitHub Crypto Scanning to trace weak cryptographic primitives across call graphs.",
		IntegrationSnippet:  "codeql database analyze codeql-db security-extended --format=sarif-latest --output=results.sarif",
	},
	{
		ID: "devsecops-checkov", Name: "Checkov IaC CSPM", Category: "devsecops", Type: "cli",
		Description: "Policy-as-code static analyzer scanning Terraform, CloudFormation, Kubernetes, Helm, and Dockerfiles for cloud encryption and KMS misconfigurations.",
		Edition: "both", Status: "available", Maintainer: "Bridgecrew / Prisma Cloud", Language: "Python", License: "Apache-2.0", GitHubStars: 9232,
		DocsURL: "https://www.checkov.io/1.Welcome/What%20is%20Checkov.html", RepoURL: "https://github.com/bridgecrewio/checkov",
		InstallCmd: "pip install checkov", SecurityDomains: []string{"Terraform CSPM", "IaC Security", "KMS Rotation", "TLS Policies"},
		ComplianceStandards: []string{"CIS AWS/GCP/Azure", "SOC 2", "HIPAA"},
		IntegrationGuide:    "Scan Terraform modules before apply to enforce customer-managed KMS keys and TLS 1.3 policies tracked in RivicQ Terraform & CSPM.",
		IntegrationSnippet:  "checkov -d ./terraform --framework terraform --output json",
	},

	// ── Cloud KMS, HSM & Quantum Services ─────────────────────────────────
	{
		ID: "cloud-aws", Name: "AWS KMS & CloudHSM", Category: "cloud", Type: "service",
		Description: "FIPS 140-3 Level 3 validated hardware security modules and AWS KMS key inventory with hybrid post-quantum TLS support and CloudTrail key-usage auditing.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "Amazon Web Services", Language: "Go SDK v2", License: "Apache-2.0", GitHubStars: 3700,
		DocsURL: "https://docs.aws.amazon.com/kms/latest/developerguide/overview.html", RepoURL: "https://github.com/aws/aws-sdk-go-v2",
		InstallCmd: "go get github.com/aws/aws-sdk-go-v2/service/kms", SecurityDomains: []string{"AWS KMS", "CloudHSM", "FIPS 140-3", "CloudTrail"},
		ComplianceStandards: []string{"FIPS 140-3", "FedRAMP High", "PCI DSS", "SOC 2"},
		IntegrationGuide:    "Connect read-only IAM roles to inventory AWS KMS key specs (RSA/ECC/AES), rotation policies, and ACM certificates in RivicQ Multi-Cloud.",
		IntegrationSnippet:  "aws kms list-keys --query 'Keys[*].KeyId' --output table",
	},
	{
		ID: "cloud-gcp", Name: "Google Cloud KMS & HSM", Category: "cloud", Type: "service",
		Description: "Cloud-hosted key management with FIPS 140-2/3 HSM protection, External Key Manager (EKM), and NIST post-quantum signing/KEM previews.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "Google Cloud", Language: "Go SDK", License: "Apache-2.0", GitHubStars: 4559,
		DocsURL: "https://docs.cloud.google.com/kms/docs", RepoURL: "https://github.com/googleapis/google-cloud-go",
		InstallCmd: "go get cloud.google.com/go/kms/apiv1", SecurityDomains: []string{"Cloud KMS", "Cloud HSM", "EKM", "GKE Crypto"},
		ComplianceStandards: []string{"ISO 27001", "SOC 2", "HIPAA", "GDPR"},
		IntegrationGuide:    "Discover GCP key rings, asymmetric signing algorithms, and GKE workload TLS certificates automatically inside RivicQ Cloud Posture.",
		IntegrationSnippet:  "gcloud kms keyrings list --location=global",
	},
	{
		ID: "cloud-azure", Name: "Azure Key Vault & Managed HSM", Category: "cloud", Type: "service",
		Description: "Single-tenant FIPS 140-3 Level 3 Managed HSM and Azure Key Vault safeguarding cryptographic keys, X.509 certificates, and secrets across Azure workloads.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "Microsoft Azure", Language: "Go SDK", License: "MIT", GitHubStars: 1859,
		DocsURL: "https://learn.microsoft.com/en-us/azure/key-vault/general/overview", RepoURL: "https://github.com/Azure/azure-sdk-for-go",
		InstallCmd: "go get github.com/Azure/azure-sdk-for-go/sdk/security/keyvault/azkeys", SecurityDomains: []string{"Key Vault", "Managed HSM", "X.509 Certs", "RBAC"},
		ComplianceStandards: []string{"FIPS 140-3", "ISO 27001", "DORA", "FedRAMP"},
		IntegrationGuide:    "Audit Azure Key Vault expiration dates, RSA key lengths, and soft-delete / purge-protection compliance directly from RivicQ.",
		IntegrationSnippet:  "az keyvault key list --vault-name <vault-name> --output table",
	},
	{
		ID: "cloud-ibm", Name: "IBM Cloud Hyper Protect Crypto", Category: "cloud", Type: "service",
		Description: "Dedicated FIPS 140-2 Level 4 HSM service built on LinuxONE with Keep Your Own Key (KYOK) control and quantum-safe cryptographic readiness.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "IBM Cloud", Language: "Cloud HSM", License: "Commercial",
		DocsURL: "https://cloud.ibm.com/docs/hs-crypto", RepoURL: "https://github.com/IBM/keyprotect-go-client",
		SecurityDomains: []string{"FIPS 140-2 Level 4", "KYOK HSM", "Root Keys", "PQC HSM"},
		ComplianceStandards: []string{"FIPS 140-2 Level 4", "DORA", "FINMA", "PCI DSS"},
		IntegrationGuide:    "Bind IBM HPCS instances in RivicQ Enterprise for hardware-backed key lifecycle governance and CBOM attestation.",
		IntegrationSnippet:  "ibmcloud kp keys --instance-id <hpcs-instance-guid>",
	},
	{
		ID: "quantum-ibm", Name: "IBM Quantum & Qiskit", Category: "cloud", Type: "service",
		Description: "Open-source quantum computing SDK and IBM Quantum platform used to benchmark quantum-threat timelines and validate post-quantum cryptographic resilience.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "IBM Quantum", Language: "Python", License: "Apache-2.0", GitHubStars: 8066,
		DocsURL: "https://quantum.cloud.ibm.com/docs/en/guides", RepoURL: "https://github.com/Qiskit/qiskit",
		InstallCmd: "pip install qiskit qiskit-ibm-runtime", SecurityDomains: []string{"Quantum Attestation", "PQC Risk Modeling", "Shor/Grover Analysis"},
		ComplianceStandards: []string{"NIST IR 8547", "CNSA 2.0", "ETSI QSC"},
		IntegrationGuide:    "Powers RivicQ Enterprise Quantum Attestation workflows and Harvest-Now-Decrypt-Later (HNDL) exposure simulations.",
		IntegrationSnippet:  "from qiskit_ibm_runtime import QiskitRuntimeService\nservice = QiskitRuntimeService()",
	},

	// ── Kubernetes, eBPF & Runtime Security ───────────────────────────────
	{
		ID: "runtime-cilium", Name: "Cilium / eBPF", Category: "runtime", Type: "integration",
		Description: "CNCF Graduated eBPF-based networking, observability (Hubble), and zero-trust security enforcing transparent WireGuard/IPsec encryption and L7 crypto flow visibility.",
		Edition: "both", Status: "available", Maintainer: "CNCF Graduated / Isovalent", Language: "Go / eBPF C", License: "Apache-2.0", GitHubStars: 26029,
		DocsURL: "https://docs.cilium.io/en/stable/", RepoURL: "https://github.com/cilium/cilium",
		InstallCmd: "brew install cilium-cli && cilium install", SecurityDomains: []string{"eBPF Security", "Zero Trust", "mTLS", "WireGuard"},
		ComplianceStandards: []string{"NIST SP 800-207 Zero Trust", "PCI DSS", "DORA"},
		IntegrationGuide:    "Stream live eBPF TLS/SSH handshake telemetry from Cilium Hubble into RivicQ Infrastructure Discovery to catch deprecated ciphers in transit.",
		IntegrationSnippet:  "hubble observe --verdict FORWARDED --protocol tcp --port 443",
	},
	{
		ID: "runtime-argocd", Name: "Argo CD", Category: "runtime", Type: "integration",
		Description: "CNCF Graduated declarative GitOps continuous delivery controller enabling automated pre-sync CBOM and cryptographic policy gates on Kubernetes deployments.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "CNCF Graduated / Argo Project", Language: "Go", License: "Apache-2.0", GitHubStars: 24847,
		DocsURL: "https://argo-cd.readthedocs.io/en/stable/", RepoURL: "https://github.com/argoproj/argo-cd",
		InstallCmd: "brew install argocd", SecurityDomains: []string{"GitOps CD", "Admission Gates", "Signed Manifests"},
		ComplianceStandards: []string{"SLSA", "SOC 2", "ISO 27001"},
		IntegrationGuide:    "Block Kubernetes rollouts containing weak TLS Ingress configs or non-compliant container images using RivicQ PreSync hooks.",
		IntegrationSnippet:  "argocd app sync rivicq-production --prune",
	},
	{
		ID: "runtime-opa", Name: "Open Policy Agent (OPA)", Category: "runtime", Type: "plugin",
		Description: "CNCF Graduated general-purpose policy engine (Rego) enforcing unified cryptographic posture, TLS minimum versions, and PQC admission policies across K8s and CI/CD.",
		Edition: "both", Status: "available", Maintainer: "CNCF Graduated / Styra", Language: "Go / Rego", License: "Apache-2.0", GitHubStars: 12603,
		DocsURL: "https://www.openpolicyagent.org/docs", RepoURL: "https://github.com/open-policy-agent/opa",
		InstallCmd: "brew install opa", SecurityDomains: []string{"Policy-as-Code", "Rego", "K8s Gatekeeper", "Crypto Guardrails"},
		ComplianceStandards: []string{"NIST 800-53", "BSI TR-02102", "DORA"},
		IntegrationGuide:    "Evaluate RivicQ CBOM JSON reports against custom Rego policies to reject RSA-1024, SHA-1, or TLS 1.0/1.1 automatically.",
		IntegrationSnippet:  "opa eval -i cbom.json -d policy/pqc_policy.rego 'data.rivicq.deny'",
	},
	{
		ID: "runtime-falco", Name: "Falco Runtime Security", Category: "runtime", Type: "integration",
		Description: "CNCF Graduated cloud-native runtime security engine using eBPF syscalls to detect anomalous private key reads, certificate tampering, and container breakouts in real time.",
		Edition: "both", Status: "available", Maintainer: "CNCF Graduated / Sysdig", Language: "C++ / eBPF", License: "Apache-2.0", GitHubStars: 9719,
		DocsURL: "https://falco.org/docs/", RepoURL: "https://github.com/falcosecurity/falco",
		InstallCmd: "helm install falco falcosecurity/falco --namespace falco --create-namespace", SecurityDomains: []string{"Runtime Threat Detection", "Key Access Alerts", "eBPF"},
		ComplianceStandards: []string{"PCI DSS Req 10", "SOC 2", "MITRE ATT&CK"},
		IntegrationGuide:    "Trigger real-time alerts in RivicQ Security Pulse whenever an unexpected process reads `/etc/ssl/private` or HSM credential mounts.",
		IntegrationSnippet:  "helm repo add falcosecurity https://falcosecurity.github.io/charts && helm repo update",
	},
	{
		ID: "runtime-flux", Name: "Flux CD", Category: "runtime", Type: "integration",
		Description: "CNCF Graduated GitOps toolkit for continuous Kubernetes reconciliation with GPG/Cosign signature verification and automated cryptographic drift control.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "CNCF Graduated / Flux", Language: "Go", License: "Apache-2.0", GitHubStars: 8817,
		DocsURL: "https://fluxcd.io/flux/", RepoURL: "https://github.com/fluxcd/flux2",
		InstallCmd: "brew install fluxcd/tap/flux", SecurityDomains: []string{"GitOps", "Cosign Verification", "Cluster Drift"},
		ComplianceStandards: []string{"SLSA Level 3", "NIST SSDF", "DORA"},
		IntegrationGuide:    "Continuously verify OCI artifact signatures and trigger RivicQ cluster re-scans on every Flux Kustomization reconciliation.",
		IntegrationSnippet:  "flux check --pre && flux get kustomizations -A",
	},
	{
		ID: "runtime-headlamp", Name: "Kubernetes Headlamp", Category: "runtime", Type: "plugin",
		Description: "Official Kubernetes SIG-UI extensible web dashboard supporting custom CBOM, TLS certificate, and post-quantum risk visualization plugins inside cluster views.",
		Edition: "both", Status: "available", Maintainer: "Kubernetes SIG-UI", Language: "TypeScript / Go", License: "Apache-2.0", GitHubStars: 7790,
		DocsURL: "https://headlamp.dev/docs/latest/", RepoURL: "https://github.com/kubernetes-sigs/headlamp",
		InstallCmd: "helm install headlamp headlamp/headlamp --namespace kube-system", SecurityDomains: []string{"Kubernetes UI", "Cluster CBOM", "Ingress TLS"},
		ComplianceStandards: []string{"CIS Kubernetes Benchmark", "NSA K8s"},
		IntegrationGuide:    "Embed RivicQ cryptographic posture panels directly inside Headlamp namespaces to inspect pod secrets and Ingress TLS suites.",
		IntegrationSnippet:  "helm repo add headlamp https://kubernetes-sigs.github.io/headlamp/",
	},
	{
		ID: "runtime-operator-sdk", Name: "Operator SDK (Kubernetes)", Category: "runtime", Type: "plugin",
		Description: "CNCF Operator Framework toolkit for building Kubernetes Operators that automate continuous CBOM discovery across pods, cert-manager issuers, and TLS secrets.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "CNCF / Operator Framework", Language: "Go", License: "Apache-2.0", GitHubStars: 7699,
		DocsURL: "https://sdk.operatorframework.io/docs/", RepoURL: "https://github.com/operator-framework/operator-sdk",
		InstallCmd: "brew install operator-sdk", SecurityDomains: []string{"K8s Operator", "CRD Automation", "Secret Discovery"},
		ComplianceStandards: []string{"CIS K8s", "SOC 2", "ISO 27001"},
		IntegrationGuide:    "Deploy RivicQ's Kubernetes Operator CRDs (`CryptoScan`, `CBOMPolicy`) to continuously audit cluster secrets and certificates.",
		IntegrationSnippet:  "kubectl apply -f deploy/enterprise/k8s/ && kubectl get crd | grep cryptobom",
	},

	// ── Observability, SIEM & GRC Compliance ──────────────────────────────
	{
		ID: "obs-grafana", Name: "Grafana", Category: "observability", Type: "integration",
		Description: "Open-source operational analytics and dashboarding suite visualizing RivicQ CBOM posture trends, DORA/NIS2 compliance readiness, and PQC migration velocity.",
		Edition: "both", Status: "available", Maintainer: "Grafana Labs", Language: "Go / TypeScript", License: "AGPL-3.0", GitHubStars: 78608,
		DocsURL: "https://grafana.com/docs/grafana/latest/", RepoURL: "https://github.com/grafana/grafana",
		InstallCmd: "docker run -d -p 3001:3000 grafana/grafana-oss", SecurityDomains: []string{"Security Dashboards", "Alerting", "Compliance KPIs"},
		ComplianceStandards: []string{"DORA", "NIS2", "SOC 2", "ISO 27001"},
		IntegrationGuide:    "Connect Grafana to Prometheus metrics exposed by RivicQ for executive cryptographic risk dashboards and SLA alerting.",
		IntegrationSnippet:  "# Import RivicQ Prometheus datasource -> http://localhost:9090/metrics",
	},
	{
		ID: "obs-prometheus", Name: "Prometheus", Category: "observability", Type: "integration",
		Description: "CNCF Graduated time-series monitoring and alerting toolkit scraping RivicQ cryptographic risk scores, expiring TLS certs, and weak-cipher counters.",
		Edition: "both", Status: "available", Maintainer: "CNCF Graduated", Language: "Go", License: "Apache-2.0", GitHubStars: 68423,
		DocsURL: "https://prometheus.io/docs/introduction/overview/", RepoURL: "https://github.com/prometheus/prometheus",
		InstallCmd: "brew install prometheus", SecurityDomains: []string{"Metrics Telemetry", "Cert Expiry Alerts", "PromQL"},
		ComplianceStandards: []string{"DORA ICT Monitoring", "NIS2", "ISO 27001"},
		IntegrationGuide:    "Configure a Prometheus scrape job targeting RivicQ `/metrics` to alert on certificate expirations and critical PQC posture drops.",
		IntegrationSnippet:  "scrape_configs:\n  - job_name: 'rivicq-cspm'\n    static_configs: [{ targets: ['localhost:9090'] }]",
	},
	{
		ID: "obs-datadog", Name: "Datadog Cloud SIEM & Security", Category: "observability", Type: "integration",
		Description: "Unified cloud security monitoring, SIEM threat detection, and OpenTelemetry agent forwarding RivicQ cryptographic findings alongside cloud infrastructure telemetry.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "Datadog", Language: "Go", License: "Apache-2.0", GitHubStars: 3787,
		DocsURL: "https://docs.datadoghq.com/security/", RepoURL: "https://github.com/DataDog/datadog-agent",
		InstallCmd: "helm install datadog-agent datadog/datadog", SecurityDomains: []string{"Cloud SIEM", "CSPM Telemetry", "OTel Security"},
		ComplianceStandards: []string{"SOC 2", "PCI DSS", "HIPAA", "ISO 27001"},
		IntegrationGuide:    "Export RivicQ audit trails and critical weak-crypto findings to Datadog Cloud SIEM via OpenTelemetry or webhook log pipelines.",
		IntegrationSnippet:  "OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp.datadoghq.com ./bin/cryptobom-enterprise",
	},
	{
		ID: "obs-splunk", Name: "Splunk OpenTelemetry & SIEM", Category: "observability", Type: "integration",
		Description: "Enterprise SIEM log analytics and OpenTelemetry collector ingesting RivicQ cryptographic audit events, C2PA tamper detections, and PQC risk posture metrics.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "Splunk / Cisco", Language: "Go", License: "Apache-2.0", GitHubStars: 248,
		DocsURL: "https://help.splunk.com/en", RepoURL: "https://github.com/signalfx/splunk-otel-collector",
		InstallCmd: "helm install splunk-otel-collector splunk-otel-collector-chart/splunk-otel-collector", SecurityDomains: []string{"Enterprise SIEM", "SOAR", "Audit Correlation"},
		ComplianceStandards: []string{"PCI DSS", "HIPAA", "DORA", "NIST 800-53"},
		IntegrationGuide:    "Forward structured RivicQ JSON audit logs and HTTP Event Collector (HEC) security alerts directly into Splunk Enterprise Security.",
		IntegrationSnippet:  "curl -k https://splunk-hec:8088/services/collector -H 'Authorization: Splunk <HEC_TOKEN>' -d '{\"event\":\"rivicq_cbom_scan\"}'",
	},
	{
		ID: "grc-delve", Name: "Delve Automated Compliance", Category: "observability", Type: "integration",
		Description: "AI-native compliance automation platform streamlining continuous evidence collection for SOC 2, ISO 27001, HIPAA, GDPR, and EU cybersecurity frameworks.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "Delve", Language: "SaaS GRC", License: "Commercial",
		DocsURL: "https://delve.co/", SecurityDomains: []string{"Compliance Automation", "Evidence Collection", "Audit Readiness"},
		ComplianceStandards: []string{"SOC 2", "ISO 27001", "HIPAA", "GDPR"},
		IntegrationGuide:    "Sync RivicQ cryptographic control mappings and PQC readiness attestations as verifiable evidence artifacts into compliance audits.",
		IntegrationSnippet:  "# Export RivicQ Compliance Control Evidence JSON from /enterprise/compliance",
	},
	{
		ID: "grc-kertos", Name: "Kertos Privacy & GRC", Category: "observability", Type: "integration",
		Description: "Automated Governance, Risk, and Compliance (GRC) and privacy operations platform supporting ISO 27001, DORA, NIS2, TISAX, and GDPR audits.",
		Edition: "enterprise", Status: "enterprise_only", Maintainer: "Kertos", Language: "SaaS GRC", License: "Commercial",
		DocsURL: "https://www.kertos.io/", SecurityDomains: []string{"GRC", "EU Privacy", "TISAX", "Risk Register"},
		ComplianceStandards: []string{"ISO 27001", "DORA", "NIS2", "GDPR", "TISAX"},
		IntegrationGuide:    "Map RivicQ cryptographic risk findings and remediation tasks to Kertos GRC risk registers for European regulatory reporting.",
		IntegrationSnippet:  "# Map RivicQ DORA Art. 9 & NIS2 cryptographic controls to Kertos GRC",
	},
}

func getEcosystemTools(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		logger.Info("Serving verified RivicQ cybersecurity ecosystem tools list")
		c.JSON(http.StatusOK, gin.H{"tools": ecosystemTools})
	}
}

func getEcosystemTool(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		id := c.Param("id")
		for _, tool := range ecosystemTools {
			if tool.ID == id {
				c.JSON(http.StatusOK, gin.H{"tool": tool})
				return
			}
		}
		c.JSON(http.StatusNotFound, gin.H{"error": "Tool not found"})
	}
}

func getEcosystemCategories(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		counts := map[string]int{}
		for _, t := range ecosystemTools {
			counts[t.Category]++
		}
		categories := []gin.H{
			{"id": "pqc", "name": "PQC & Cryptography", "count": counts["pqc"]},
			{"id": "cbom", "name": "CBOM & Provenance", "count": counts["cbom"]},
			{"id": "devsecops", "name": "DevSecOps & AppSec", "count": counts["devsecops"]},
			{"id": "cloud", "name": "Cloud KMS & Quantum", "count": counts["cloud"]},
			{"id": "runtime", "name": "Kubernetes & Runtime", "count": counts["runtime"]},
			{"id": "observability", "name": "SIEM, Metrics & GRC", "count": counts["observability"]},
		}
		c.JSON(http.StatusOK, gin.H{"categories": categories})
	}
}

func getDemoScanResults(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		logger.Info("Serving demo infrastructure scan results")

		type Finding struct {
			ID          string `json:"id"`
			TargetID    string `json:"target_id"`
			TargetLabel string `json:"target_label"`
			Host        string `json:"host"`
			Port        int    `json:"port"`
			Protocol    string `json:"protocol"`
			FindingType string `json:"finding_type"`
			Title       string `json:"title"`
			Description string `json:"description"`
			Evidence    string `json:"evidence"`
			Severity    string `json:"severity"`
			Algorithm   string `json:"algorithm"`
			KeyLength   int    `json:"key_length"`
			Remediation string `json:"remediation"`
			BSIRef      string `json:"bsi_ref"`
			DORARef     string `json:"dora_ref"`
			EIDASRef    string `json:"eidas_ref"`
			QuantumSafe bool   `json:"quantum_safe"`
			ScannedAt   string `json:"scanned_at"`
		}

		now := time.Now().UTC().Format(time.RFC3339)
		findings := []Finding{
			{ID: "f-001", TargetID: "tls-1", TargetLabel: "NGINX TLS 1.0 (RC4, RSA-1024, SHA-1)", Host: "localhost", Port: 4431, Protocol: "tls", FindingType: "WEAK_TLS_VERSION", Title: "TLS 1.0 Detected", Description: "TLS 1.0 is deprecated and contains known vulnerabilities (BEAST, POODLE). Prohibited by BSI TR-02102-2 and eIDAS 2.0.", Evidence: "TLS version: TLS 1.0 (0x0301)", Severity: "CRITICAL", Algorithm: "TLS 1.0", KeyLength: 0, Remediation: "Upgrade to TLS 1.2 (minimum) or TLS 1.3. Disable TLS 1.0 and 1.1 in server config.", BSIRef: "BSI TR-02102-2, Section 3.2", DORARef: "DORA Art. 9(2)", EIDASRef: "eIDAS 2.0 ETSI TS 119 312", QuantumSafe: false, ScannedAt: now},
			{ID: "f-002", TargetID: "tls-1", TargetLabel: "NGINX TLS 1.0 (RC4, RSA-1024, SHA-1)", Host: "localhost", Port: 4431, Protocol: "tls", FindingType: "WEAK_CIPHER_RC4", Title: "RC4 Cipher Suite Detected", Description: "RC4 is a broken stream cipher.", Evidence: "Negotiated cipher: TLS_RSA_WITH_RC4_128_SHA", Severity: "CRITICAL", Algorithm: "RC4", KeyLength: 128, Remediation: "Disable RC4 cipher suites.", BSIRef: "BSI TR-02102-2, Section 3.3.1", DORARef: "DORA Art. 9(2)", EIDASRef: "eIDAS 2.0 ETSI TS 119 312", QuantumSafe: false, ScannedAt: now},
			{ID: "f-003", TargetID: "tls-4", TargetLabel: "Java Legacy HTTPS (RSA-512, MD5withRSA)", Host: "localhost", Port: 8443, Protocol: "tls", FindingType: "WEAK_KEY_RSA", Title: "RSA Key Too Short (512 bits)", Description: "RSA-512 is cryptographically weak.", Evidence: "Certificate public key: RSA-512", Severity: "CRITICAL", Algorithm: "RSA", KeyLength: 512, Remediation: "Replace certificate with RSA-3072 or higher.", BSIRef: "BSI TR-02102-1, Section 3.5", DORARef: "DORA Art. 9(4)(b)", EIDASRef: "eIDAS 2.0 Annex IV", QuantumSafe: false, ScannedAt: now},
			{ID: "f-004", TargetID: "tls-1", TargetLabel: "NGINX TLS 1.0 (RC4, RSA-1024, SHA-1)", Host: "localhost", Port: 4431, Protocol: "tls", FindingType: "WEAK_SIG_SHA1", Title: "SHA-1 Certificate Signature", Description: "SHA-1 is deprecated for certificate signing.", Evidence: "Certificate signature algorithm: SHA1withRSA", Severity: "HIGH", Algorithm: "SHA1withRSA", KeyLength: 0, Remediation: "Re-issue certificate using SHA-256 or SHA-384 signature algorithm.", BSIRef: "BSI TR-02102-1, Section 3.3", DORARef: "DORA Art. 9(2)", EIDASRef: "eIDAS 2.0 ETSI TS 119 312", QuantumSafe: false, ScannedAt: now},
			{ID: "f-005", TargetID: "ssh-1", TargetLabel: "SSH Weak KEX + DSA Host Key", Host: "localhost", Port: 2222, Protocol: "ssh", FindingType: "WEAK_SSH_KEX", Title: "Oakley Group 1 (768-bit DH) KEX Detected", Description: "diffie-hellman-group1-sha1 uses 768-bit DH.", Evidence: "SSH KEX algorithm: diffie-hellman-group1-sha1", Severity: "HIGH", Algorithm: "diffie-hellman-group1-sha1", KeyLength: 768, Remediation: "Remove weak KEX algorithms.", BSIRef: "BSI TR-02102-4, Section 3.2", DORARef: "DORA Art. 9(2)", EIDASRef: "eIDAS 2.0 ETSI TS 119 312", QuantumSafe: false, ScannedAt: now},
			{ID: "f-006", TargetID: "tls-2", TargetLabel: "NGINX TLS 1.2 (No Forward Secrecy)", Host: "localhost", Port: 4432, Protocol: "tls", FindingType: "NO_FORWARD_SECRECY", Title: "TLS 1.2 Without Forward Secrecy", Description: "TLS 1.2 cipher suite does not provide forward secrecy.", Evidence: "TLS 1.2 with cipher: TLS_RSA_WITH_AES_128_CBC_SHA", Severity: "HIGH", Algorithm: "TLS_RSA_WITH_AES_128_CBC_SHA", KeyLength: 0, Remediation: "Require ECDHE or DHE key exchange.", BSIRef: "BSI TR-02102-2, Section 3.3", DORARef: "DORA Art. 9(2)", EIDASRef: "eIDAS 2.0 ETSI TS 119 312", QuantumSafe: false, ScannedAt: now},
			{ID: "f-007", TargetID: "ssh-1", TargetLabel: "SSH Weak KEX + DSA Host Key", Host: "localhost", Port: 2222, Protocol: "ssh", FindingType: "WEAK_HOST_KEY_DSA", Title: "DSA Host Key Detected", Description: "DSA is limited to 1024-bit keys.", Evidence: "SSH host key algorithm: ssh-dss", Severity: "CRITICAL", Algorithm: "DSA", KeyLength: 1024, Remediation: "Replace DSA host keys with Ed25519 or ECDSA P-256.", BSIRef: "BSI TR-02102-4, Section 3.4", DORARef: "DORA Art. 9(2)", EIDASRef: "eIDAS 2.0 ETSI TS 119 312", QuantumSafe: false, ScannedAt: now},
			{ID: "f-008", TargetID: "http-1", TargetLabel: "Legacy MD5 Hash API", Host: "localhost", Port: 5001, Protocol: "http", FindingType: "MISSING_HSTS", Title: "Missing HTTP Strict-Transport-Security Header", Description: "Absent HSTS header allows potential protocol downgrade attacks.", Evidence: "HTTP response missing 'Strict-Transport-Security' header", Severity: "MEDIUM", Algorithm: "", KeyLength: 0, Remediation: "Add 'Strict-Transport-Security: max-age=63072000; includeSubDomains; preload'.", BSIRef: "BSI TR-02102-2, Section 3.6", DORARef: "DORA Art. 9(2)", EIDASRef: "", QuantumSafe: false, ScannedAt: now},
		}

		c.JSON(http.StatusOK, gin.H{
			"scan_id":      "demo-scan-live",
			"started_at":   now,
			"completed_at": now,
			"findings":     findings,
			"summary": gin.H{
				"total_targets":   4,
				"scanned_targets": 4,
				"total_findings":  len(findings),
				"critical":        4,
				"high":            3,
				"medium":          1,
				"low":             0,
				"quantum_unsafe":  len(findings),
				"bsi_compliant":   0,
			},
		})
	}
}

func getCoreServices(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		services := core.GetServices()
		logger.Info("Serving core services health")
		c.JSON(http.StatusOK, gin.H{"services": services})
	}
}

func getCoreStatus(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		edition := c.DefaultQuery("edition", "oss")
		status := core.GetStatus(edition)
		logger.WithField("edition", edition).Info("Serving core status")
		c.JSON(http.StatusOK, gin.H{"core": status})
	}
}

func getCoreIntegrationCheck(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		name := c.Param("name")
		enabled, description := core.CheckIntegration(name)
		c.JSON(http.StatusOK, gin.H{
			"integration": name,
			"enabled":     enabled,
			"description": description,
		})
	}
}

func getBenchmarksSummaryOSS(db *database.DB, logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		logger.Info("Getting benchmark summary (OSS edition)")
		c.JSON(http.StatusOK, gin.H{
			"benchmarks": []gin.H{
				{"name": "NIST SP 800-56A", "status": "compliant", "score": 92.5, "findings": 2},
				{"name": "BSI TR-02102", "status": "compliant", "score": 88.0, "findings": 3},
			},
			"overall_score": 90.2,
		})
	}
}

// CSPM handler for OSS edition - returns demo CSPM overview data
func getCSPMOverviewOSS(logger *logrus.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		logger.Info("Serving CSPM overview (OSS edition)")

		type algorithmRisk struct {
			Name        string `json:"name"`
			Usage       int    `json:"usage"`
			RiskLevel   string `json:"risk_level"`
			QuantumSafe bool   `json:"quantum_safe"`
			Migration   string `json:"migration"`
		}
		type topologyLink struct {
			From      string `json:"from"`
			To        string `json:"to"`
			Encrypted bool   `json:"encrypted"`
			Provider  string `json:"provider"`
		}

		c.JSON(http.StatusOK, gin.H{
			"health_score":        74,
			"total_assets":        1427,
			"outdated_algorithms": 23,
			"at_risk_data":        847,
			"quantum_safe_pct":    62.5,
			"generated":           time.Now().UTC().Format(time.RFC3339),
			"risk_breakdown": []algorithmRisk{
				{Name: "AES-256-GCM", Usage: 142, RiskLevel: "low", QuantumSafe: true, Migration: "monitored"},
				{Name: "RSA-2048", Usage: 89, RiskLevel: "high", QuantumSafe: false, Migration: "migrate"},
				{Name: "Triple DES", Usage: 23, RiskLevel: "critical", QuantumSafe: false, Migration: "migrate"},
				{Name: "ChaCha20-Poly1305", Usage: 56, RiskLevel: "low", QuantumSafe: true, Migration: "monitored"},
				{Name: "ECDSA P-384", Usage: 34, RiskLevel: "medium", QuantumSafe: false, Migration: "plan"},
				{Name: "ML-KEM-768", Usage: 12, RiskLevel: "low", QuantumSafe: true, Migration: "monitored"},
			},
			"topology": []topologyLink{
				{From: "AWS KMS", To: "S3", Encrypted: true, Provider: "aws"},
				{From: "Azure Key Vault", To: "Blob", Encrypted: true, Provider: "azure"},
				{From: "GCP KMS", To: "GCS", Encrypted: true, Provider: "gcp"},
				{From: "K8s Pod", To: "Pod", Encrypted: true, Provider: "kubernetes"},
			},
		})
	}
}
