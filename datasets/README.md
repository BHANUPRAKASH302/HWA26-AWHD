# 📂 Datasets

## Overview

This directory contains curated datasets and reference samples used by the **RIVICQ Accuracy Harness** to evaluate cryptographic security detection, classification accuracy, and scanner reliability.

The datasets help validate whether RIVICQ can correctly identify cryptographic configurations, distinguish secure implementations from vulnerable ones, and maintain consistent detection results across different environments.

## 📁 Directory Structure

```text
datasets/
│
├── containers/
│   └── openssl-sample/
│
├── known-bad/
│
├── known-good/
│   └── self-scan/
│
└── README.md
```

### Dataset Categories

| Directory | Purpose |
|---|---|
| `containers/` | Container-based cryptographic test samples. |
| `known-bad/` | Reference samples containing weak or vulnerable cryptographic configurations. |
| `known-good/` | Reference samples representing expected secure configurations. |
| `known-good/self-scan/` | Self-scan reference samples used for validation. |

## 🎯 Purpose

The datasets support the following activities:

- **Accuracy Testing:** Measure the correctness of cryptographic security detection.
- **Vulnerability Detection:** Identify weak or outdated cryptographic configurations.
- **False Positive Analysis:** Evaluate whether secure configurations are incorrectly flagged.
- **Regression Testing:** Ensure new changes do not break existing detection capabilities.
- **Consistency:** Maintain identical scanner behavior across Community and Enterprise editions.

## ⚙️ Dataset Validation

Every dataset sample uses an `expected.json` file to define the expected detection results for the accuracy harness.

To analyze and validate the datasets, execute:

```bash
make analyze-datasets
```

This command runs the dataset analysis workflow defined by the project.

## 🔐 Security & Data Guidelines

To maintain dataset integrity and prevent accidental exposure of sensitive information:

1. **License:** Apache-2.0 applies unless a nested `LICENSE` file specifies otherwise.
2. **Sensitivity:** Every `expected.json` file must explicitly contain:

   ```json
   {
     "sensitive": false
   }
   ```

3. **No Sensitive Information:** Never commit production keys, authentication tokens, personally identifiable information (PII), or customer hostnames.
4. **Weak Cryptography:** Weak-cryptography test files must remain inside `../fixtures/` to maintain consistent Go module and CLI skip rules.
5. **Data Integrity:** Ensure expected results accurately represent each sample before submitting changes.

## 🤝 Contributing New Datasets

When adding a new dataset:

1. Identify the cryptographic configuration or scenario to be tested.
2. Place the sample in the appropriate dataset directory.
3. Add the corresponding `expected.json` reference file.
4. Ensure `"sensitive": false` is included.
5. Verify that no production secrets or sensitive information are present.
6. Run the dataset analysis command.
7. Review the results before committing your changes.

For detailed instructions on adding and validating samples, refer to **[DATASETS.md](../DATASETS.md)** at the repository root.

## 🛡️ Project Consistency

RIVICQ uses the same cryptographic scanner across both Community and Enterprise editions.

**Datasets measure the scanning engine's accuracy, not the product edition.**

This ensures consistent security analysis, reliable validation, and comparable detection results across environments.

---

**RIVICQ – Cryptographic Visibility. Security Intelligence. Confidence.**
