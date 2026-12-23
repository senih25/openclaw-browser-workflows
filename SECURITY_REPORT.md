# Security Report

## Controls Implemented
- **Fail-Closed Default:** All URL, tab, and report tools fail closed when no active session exists.
- **Explicit Allowlists:** Domain (`github.com`, `api.github.com`, `raw.githubusercontent.com`) and tab (`repo-inspector`) allowlists enforced on every call.
- **Least-Privilege Write Gate:** `allowWriteReports` defaults to `false`; even when enabled, path traversal (`..`), absolute paths, and directory escapes are blocked.
- **Credential Redaction:** `redactSecrets` strips `Bearer`, `ghp_`, `sk-`, `Cookie`, and `Authorization` headers before returning content or recording audit logs.
- **NVIDIA OpenShell Status:** `NOT APPLICABLE` on this Windows host (`openshell` binary not present); North Pole Security Award is not claimed.
