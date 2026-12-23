# OpenClaw Browser Workflows

**Secure, auditable OpenClaw browser and repository workflows powered by MCP.**

Built for the [DEV.to OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16), **Workshop Wonders** track.

## Problem & Solution

Giving an AI agent unrestricted access to a browser profile or filesystem risks data leaks, accidental writes, and unverified outputs. This project wraps browser and public repository inspection behind a fail-closed MCP policy server with explicit domain/tab allowlists, time-bounded sessions, credential redaction, report integrity verification, and session revocation.

An optional NVIDIA OpenShell adapter routes selected command execution through a named sandbox. The agent can inspect the active policy and audit logs, but it cannot create/delete sandboxes or change policy.

## Why OpenClaw Is Essential

OpenClaw orchestrates the multi-step workflow:
1. Interprets the user's research objective.
2. Starts a scoped MCP session (`workflow_start_session`).
3. Inspects a public GitHub repository or an explicit `/tree/<branch>` URL (`workflow_inspect_repo`).
4. Generates `Technical_Repository_Review.md` and verifies its SHA-256 integrity (`workflow_generate_report`, `workflow_verify_report`).
5. Revokes browser access and reads the redacted application audit trail (`workflow_revoke_session`, `workflow_audit_log`).
6. When OpenShell is enabled, executes a command in the preconfigured sandbox and reads its policy/enforcement logs (`openshell_sandbox_exec`, `openshell_policy_get`, `openshell_audit_logs`).

## OpenShell Integration

OpenShell integration is opt-in. Set `OPENCLAW_OPENSHELL_ENABLED=true` and configure `OPENCLAW_OPENSHELL_SANDBOX_NAME`. The MCP server exposes only gateway/sandbox status, sandbox command execution, policy reads, and audit-log reads. It deliberately does **not** expose policy mutation, gateway administration, or sandbox lifecycle tools.

The adapter passes an argument array to the OpenShell CLI (`shell: false`); on Windows it uses `wsl.exe -d <distro> -- openshell`. OpenShell, not this MCP application, enforces sandbox filesystem and network policy. See [OPENSHELL.md](OPENSHELL.md) for the tested configuration and policy walkthrough.

**Platform note:** NVIDIA currently classifies Windows + WSL2 + Docker Desktop as experimental. This repository's local enforcement test used that configuration; use a supported Linux host for production deployment. The OpenClaw orchestrator in this demo runs on the Windows host; command execution is delegated to OpenShell's sandbox. Do not describe the entire OpenClaw process as sandboxed.

## Quickstart

```bash
npm ci
npm run lint
npm test
npm run demo
npm run secret-scan
npm audit
```

See [INSTALLATION.md](INSTALLATION.md), [OPENSHELL.md](OPENSHELL.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DEMO.md](DEMO.md), [TEST_REPORT.md](TEST_REPORT.md), and [SECURITY_REPORT.md](SECURITY_REPORT.md).

## Disclosures & License

- **License:** Apache-2.0 ([LICENSE](LICENSE)).
- **Third-party dependencies:** [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk) and [`zod`](https://github.com/colinhacks/zod), both MIT; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- **Validated demo model:** Ollama, `qwen3.5:9b` (local inference in the recorded OpenClaw run).
- **Browser mode:** `mock` is deterministic/offline by default; `public` reads public GitHub APIs and requires network access.
- **Commercial/IP separation:** the public competition repository was authored independently; no proprietary OpenRemote source code or private repository history is included.
