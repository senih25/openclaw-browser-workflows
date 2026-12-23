# Security Policy

## Security Model
`openclaw-browser-workflows` is fail-closed by default:
- No browser or repository access is permitted without an active, time-bounded session (`workflow_start_session`).
- All URLs must use `https:` and match the explicit domain allowlist.
- All tabs must match the explicit tab allowlist.
- Report writing is disabled by default (`allowWriteReports: false`) and strictly confined to the designated output directory.
- Secrets (`Bearer`, `ghp_`, `sk-`, `Cookie`, `Authorization`) are redacted from returned excerpts, generated reports, and audit logs.

## Reporting a Vulnerability
Do not open a public issue for security vulnerabilities. Report them privately to the maintainer (`senih25`).
