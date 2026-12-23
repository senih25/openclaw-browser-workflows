---
name: openclaw-repo-audit
description: Auditable multi-step public GitHub repository inspection and verified report generation via openclaw-browser-workflows MCP.
---

# OpenClaw Secure Repository Audit Workflow

1. Call `workflow_start_session` with `allowedDomains: ["github.com", "api.github.com", "raw.githubusercontent.com"]`, `allowedTabs: ["repo-inspector"]`, `ttlSeconds: 900`, and `allowWriteReports: true`.
2. Call `workflow_inspect_repo` on the target public repository URL.
3. Call `workflow_generate_report` to write `Technical_Repository_Review.md` separating Verified Facts, Reasoned Assessments, and Unknowns.
4. Call `workflow_verify_report` to confirm byte size and SHA-256 integrity.
5. Call `workflow_revoke_session` and `workflow_audit_log` to close the session and return evidence.
