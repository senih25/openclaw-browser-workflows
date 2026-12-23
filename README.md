# OpenClaw Browser Workflows

**Secure, auditable OpenClaw browser automation workflows powered by MCP.**

Built for the [DEV.to OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16) (**Workshop Wonders** track).

## Problem & Solution
Giving an AI agent unrestricted access to a browser profile or filesystem risks data leaks, accidental writes, and unverified outputs. `openclaw-browser-workflows` wraps browser and public repository inspection behind a **fail-closed MCP policy server** with explicit domain/tab allowlists, time-bounded sessions, credential redaction, report integrity verification, and instant session revocation.

## Why OpenClaw Is Essential
OpenClaw orchestrates the full multi-step workflow:
1. Interprets the user's research objective.
2. Starts a scoped MCP session (`workflow_start_session`).
3. Inspects public/mock GitHub repositories (`workflow_inspect_repo`).
4. Generates `Technical_Repository_Review.md` (`workflow_generate_report`) and re-reads it to verify SHA-256 integrity (`workflow_verify_report`).
5. Revokes the session (`workflow_revoke_session`) and inspects the redacted audit trail (`workflow_audit_log`).

## Quickstart
```bash
npm install
npm run lint
npm test
npm run demo
npm run secret-scan
```

See [ARCHITECTURE.md](ARCHITECTURE.md), [INSTALLATION.md](INSTALLATION.md), [DEMO.md](DEMO.md), [TEST_REPORT.md](TEST_REPORT.md), and [SECURITY_REPORT.md](SECURITY_REPORT.md).

## Disclosures & License
- **License:** Apache-2.0 ([LICENSE](LICENSE))
- **Third-Party Dependencies:** [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) (`@modelcontextprotocol/sdk`, `zod` — MIT)
- **Known Limitations:** `OPENCLAW_BROWSER_MODE=mock` is used by default for deterministic offline verification; `OPENCLAW_BROWSER_MODE=public` requires network access to public GitHub APIs. NVIDIA OpenShell is not installed on this Windows host.
