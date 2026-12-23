---
name: openclaw-repo-audit
description: Auditable public GitHub branch inspection, verified report generation, and optional OpenShell sandbox enforcement through OpenClaw MCP.
---

# OpenClaw Secure Repository + OpenShell Workflow

Use the namespaced MCP tools directly. Do not route calls through `dispatch_action` or rename their input fields.

1. Call `openclaw-browser-workflows__workflow_start_session` with exactly these keys: `allowedDomains`, `allowedTabs`, `ttlSeconds`, and `allowWriteReports`. Use `allowedDomains: ["github.com", "api.github.com", "raw.githubusercontent.com"]`, `allowedTabs: ["repo-inspector"]`, `ttlSeconds: 900`, and `allowWriteReports: true`.
2. Call `openclaw-browser-workflows__workflow_inspect_repo` with `repoUrl` and `tabId`. For this demo use `repoUrl: "https://github.com/senih25/openclaw-browser-workflows/tree/openshell-integration"` and `tabId: "repo-inspector"`.
3. Call `openclaw-browser-workflows__workflow_generate_report` with `fileName: "Technical_Repository_Review.md"` (plain filename only; never prefix `output/`), the exact `inspection` object returned by step 2, and the `strengths`, `risks`, and `unknowns` arrays. The server places the file inside its configured output directory.
4. Call `openclaw-browser-workflows__workflow_verify_report` with `fileName: "Technical_Repository_Review.md"`. Require a non-empty report and matching generation/verification SHA-256 values.
5. Call `openclaw-browser-workflows__openshell_status`, `openclaw-browser-workflows__openshell_sandbox_status`, and `openclaw-browser-workflows__openshell_policy_get`. Proceed only when the gateway is mTLS-connected and the configured sandbox is `Ready` with an effective policy.
6. Call `openclaw-browser-workflows__openshell_sandbox_exec` twice. Use exactly the key `command` (not `commandArguments`) and `timeoutSeconds: 10`; the commands are `["python", "/tmp/openshell-policy-probe.py", "GET"]` and `["python", "/tmp/openshell-policy-probe.py", "POST"]`.
7. Call `openclaw-browser-workflows__openshell_audit_logs` and verify both `HTTP:GET ALLOWED` and `HTTP:POST DENIED` records. Report only policy names, targets, methods, and denial reasons present in the returned events.
8. If OpenShell tools are unavailable, state that the OpenShell step was skipped; do not substitute host-side execution or claim enforcement.
9. Call `openclaw-browser-workflows__workflow_revoke_session` and `openclaw-browser-workflows__workflow_audit_log` to close browser access and return the redacted application audit trail.

## Trust boundary

The OpenClaw orchestrator may run on the host. Only commands delegated through `openshell_sandbox_exec` run inside the OpenShell sandbox. Never claim the entire OpenClaw process is sandboxed unless the runtime receipt proves that deployment mode.
