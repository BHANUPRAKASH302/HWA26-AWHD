# 🎬 CryptoBOM SaaS – Demo Media

<p align="center">
  <b>Demonstrating Cryptographic Bill of Materials (CBOM) Scanning and Analysis</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Project-CryptoBOM-blue?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Focus-Cryptographic%20Security-green?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Quantum-Safe%20Cryptography-purple?style=for-the-badge" />
</p>

---

## 📌 Overview

This directory contains demonstration videos and animated GIFs showcasing the capabilities and workflows of **CryptoBOM SaaS**.

CryptoBOM helps organizations discover, analyze, and monitor cryptographic assets across their infrastructure. It provides visibility into cryptographic algorithms, identifies potential security weaknesses, and supports compliance and quantum-readiness assessments.

The demonstrations illustrate the platform's scanning workflow, dashboard functionality, compliance analysis, and quantum-safe cryptography integration.

## 🎥 Available Demonstrations

| Demo File | Description |
|---|---|
| `demo-cbom-scan-30s.mp4` | 30-second demonstration of the complete CBOM scanning workflow |
| `demo-dashboard.gif` | Dashboard interface and functionality walkthrough |
| `demo-quickstart.gif` | Quick-start guide demonstrating initial usage |
| `demo-compliance.gif` | Cryptographic compliance scanning demonstration |
| `demo-quantum.mp4` | Quantum integration demonstration (Enterprise) |

## 🚀 30-Second CBOM Scan Demonstration

The main demonstration showcases the following workflow:

| Timeline | Activity | Description |
|---|---|---|
| 0–5 sec | Asset Discovery | Start the scanner and initiate cryptographic asset discovery. |
| 5–12 sec | Infrastructure Scanning | Discover TLS certificates and database encryption configurations. |
| 12–18 sec | Algorithm Analysis | Identify cryptographic algorithms and potential quantum vulnerabilities. |
| 18–24 sec | Compliance Assessment | Perform NIST compliance analysis and display assessment results. |
| 24–30 sec | Report Generation | Generate a CBOM report with security findings and recommendations. |

### ▶️ Run the Demonstration

```bash
python examples/scan.py
```

## 🛠️ Creating Demonstration Videos

### 1. Using FFmpeg

Install FFmpeg and execute the following commands.

**Record a 30-second screen capture:**

```bash
ffmpeg -f x11grab -t 30 -r 30 -s 1920x1080 -i :0.0 demo-cbom-scan-30s.mp4
```

**Convert video into an optimized GIF:**

```bash
ffmpeg -i demo-cbom-scan-30s.mp4 -vf "fps=15,scale=800:-1" -t 30 demo-cbom-scan-30s.gif
```

**Compress the video for web sharing:**

```bash
ffmpeg -i input.mp4 -c:v libx264 -crf 28 -preset fast demo-optimized.mp4
```

### 2. Using OBS Studio

1. Install [OBS Studio](https://obsproject.com).
2. Configure Window Capture to record the terminal or application.
3. Set the recording duration to approximately 30 seconds.
4. Start recording and execute:

   ```bash
   python examples/scan.py
   ```

5. Save the recording as `demo-cbom-scan-30s.mp4`.

## 🔧 Recommended Tools

| Tool | Purpose | Website |
|---|---|---|
| OBS Studio | Screen recording | https://obsproject.com |
| LICEcap | GIF screen capture | https://licecap.en.softonic.com |
| Asciinema | Terminal recording | https://asciinema.org |
| FFmpeg | Video processing and compression | https://ffmpeg.org |

## 📤 Sharing and Distribution

The demonstration media can be shared through the following platforms:

- **GitHub Releases:** Distribute project demonstration videos and updates.
- **Project Documentation:** Provide technical documentation and usage instructions.
- **YouTube:** Publish demonstrations and project walkthroughs.

## 🔗 Project Resources

| Resource | Link |
|---|---|
| 🌐 Live Demo | https://demo.rivicq.com |
| 📚 Documentation | https://docs.rivicq.com |
| 💻 GitHub Repository | https://github.com/RivicQ/RivicQ_CSPM_EaaS |
| ▶️ YouTube Channel | https://youtube.com/@rivicq |

## 🔐 Key Demonstration Highlights

- Cryptographic asset discovery and visibility.
- Cryptographic algorithm identification and analysis.
- Detection of potentially weak and quantum-vulnerable algorithms.
- NIST compliance assessment.
- CBOM report generation.
- Quantum-safe cryptography integration.

## 📄 License and Copyright

**© 2026 RivicQ GmbH. All Rights Reserved.**

*German Engineering Excellence in Quantum-Safe Cryptography.*

---

<p align="center">
  <b>CryptoBOM SaaS – Bringing Visibility, Security, and Quantum Readiness to Cryptographic Infrastructure.</b>
</p>
