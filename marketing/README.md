
🌐 Live Environments

Automated deployments are handled via GitHub Actions (.github/workflows/pages.yml) to GitHub Pages:
• Product Landing Page: https://rivicq.github.io/RivicQ_CSPM_EaaS/marketing/
• Interactive Demo: https://rivicq.github.io/RivicQ_CSPM_EaaS/marketing/showcase.html
Note: The core React SaaS platform remains isolated under the /platform/* route.

📄 Site Architecture & Pages


Page	File	Overview
Product Overview
	index.html	Executive landing page featuring an interactive cryptographic network topology, dynamic posture scoring, compliance matrix, multi-cloud selector, and Post-Quantum Cryptography (PQC) migration roadmap.
Interactive Demo
	showcase.html	Simulated security posture command center equipped with a live Cryptographic Bill of Materials (CBOM) scanner, vulnerability findings table, algorithm distribution chart, and multi-cloud asset topology.


✨ Key Interactive Components


Landing Experience (index.html)

• Cryptographic Hero Topology: HTML5 Canvas network graph illustrating asset dependencies with real-time hover physics.
• Posture Score Gauge: Scroll-triggered SVG progress ring displaying real-time cryptographic readiness.
• Live Telemetry Counters: Simulated real-time KPI tickers highlighting scan metrics and risk reduction.
• Multi-Cloud Posture Selector: Interactive cloud provider toggles (AWS, Azure, GCP) that dynamically update security posture statistics.
• Compliance Matrix: Interactive framework cards highlighting regulatory alignment on hover.

Live Showcase (showcase.html)

• Simulated CBOM Scanner: Interactive scan trigger featuring a real-time progress indicator and live activity log feed.
• Cryptographic Distribution Chart: Animated donut chart breaking down active encryption algorithms (e.g., RSA, ECC, PQC-ready).
• Multi-Cloud Asset Topology: Visual zone mapping complete with animated data-flow particles across cloud environments.

🎨 Design System & Brand Tokens

The visual identity mirrors the core SaaS platform (web/src/theme/tokens.ts), utilizing a dark-mode enterprise aesthetic with glassmorphic UI surfaces:
• Primary Brand (RivicQ Indigo): #4f46e5
• Quantum Accent (Quantum Purple): #7c3aed
• Enterprise Highlight (Gold): #f59e0b
• Typography: Inter (UI & headings) paired with JetBrains Mono (telemetry, metrics, and code blocks)

📁 Directory Structure

Show Code
Download diagram SVG

🚀 Local Development

Because this module uses native web standards with no build step required, you can open the HTML files directly in any modern browser or serve the directory locally:
bash
# Navigate to the marketing directory
cd marketing

# Start a lightweight local HTTP server
python3 -m http.server 5500
Use code with caution.
Once running, access the pages at:
• Landing Page: http://localhost:5500/index.html
• Interactive Demo: http://localhost:5500/showcase.html
Local Environment Routing: When served on port 5500, all platform CTA links automatically resolve to http://localhost:3000/platform for seamless local full-stack testing.
