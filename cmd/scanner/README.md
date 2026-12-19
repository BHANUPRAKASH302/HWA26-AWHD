# CBOM Scanner Client

A minimal reference worker designed to submit Cryptographic Bill of Materials (CBOM) scan requests to a **RivicQ Community** (`:8080`) or **Enterprise** (`:9090`) API. 

> **Note:** This utility is a lightweight scaffold intended for developers building custom scanner integrations or background workers. For standard day-to-day scanning, use the officially supported CLI instead:
> ```bash
> make build-rivicq
> ./bin/rivicq scan .
> ```

---

## Prerequisites

* **Go** (1.21 or higher recommended)
* A running instance of the **RivicQ API** (Community or Enterprise)

---

## Quick Start

### 1. Build the Worker
Navigate to the scanner directory and compile the binary:

```bash
cd cmd/scanner
go build -o scanner .
```

### 2. Run a Scan
Execute the binary by specifying the API endpoint and the target host:

```bash
SCANNER_API_BASE=http://localhost:8080/api/v1 ./scanner -target=localhost
```

---

## Configuration

The worker is configured using a combination of environment variables and command-line flags.

### Environment Variables

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `SCANNER_API_BASE` | **Yes** | `http://localhost:8080/api/v1` | Base URL for the RivicQ API. Use port `:8080` for Community or `:9090` for Enterprise. |

### CLI Flags

| Flag | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `-target` | **Yes** | `localhost` | The target hostname, IP address, or endpoint to be scanned. |

---

## Examples

**Scan against a local Community instance:**
```bash
SCANNER_API_BASE=http://localhost:8080/api/v1 ./scanner -target=192.168.1.50
```

**Scan against an Enterprise instance:**
```bash
SCANNER_API_BASE=https://rivicq-enterprise.internal ./scanner -target=https://example.com
```

---

## License

This project is licensed under the **Apache-2.0 License**, consistent with the rest of the RivicQ Community repository. See [LEGAL.md](../../LEGAL.md) for full details.
