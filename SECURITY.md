# Security Policy

## Application security model

`openclaw-browser-workflows` is fail-closed by default:

- No browser or repository access is permitted without an active, time-bounded session (`workflow_start_session`).
- All URLs must use `https:` and match the explicit domain allowlist.
- All tabs must match the explicit tab allowlist.
- Report writing is disabled by default (`allowWriteReports: false`) and strictly confined to the designated output directory.
- Secrets (`Bearer`, GitHub token prefixes, `sk-`, `Cookie`, and `Authorization`) are redacted from returned excerpts, generated reports, and audit logs.

## OpenShell security boundary

- OpenShell integration is opt-in and bound to one configured sandbox name.
- The adapter passes an argument vector to the CLI and does not invoke a host shell.
- The agent-facing MCP tools do not include policy mutation, gateway administration, or sandbox lifecycle operations.
- Do not pass credentials as command arguments. Configure provider credentials in OpenShell's provider store.
- The OpenClaw orchestrator is host-side in the demonstrated setup; only delegated commands run within OpenShell.

## Reporting a vulnerability

Do not open a public issue for security vulnerabilities. Report them privately to the maintainer (`senih25`).
