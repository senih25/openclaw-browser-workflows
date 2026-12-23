# Workshop Wonders — Demo Prompt

Run the complete OpenClaw repository review and OpenShell enforcement workflow against the public branch:

`https://github.com/senih25/openclaw-browser-workflows/tree/openshell-integration`

Use the namespaced MCP tools from `openclaw-browser-workflows` directly. Do not call `dispatch_action`, and do not rename tool input keys.

1. Call `openclaw-browser-workflows__workflow_start_session` with exactly `allowedDomains: ["github.com", "api.github.com", "raw.githubusercontent.com"]`, `allowedTabs: ["repo-inspector"]`, `ttlSeconds: 900`, and `allowWriteReports: true`.
2. Call `openclaw-browser-workflows__workflow_inspect_repo` with `repoUrl` set to the branch URL above and `tabId: "repo-inspector"`.
3. Call `openclaw-browser-workflows__workflow_generate_report` with `fileName: "Technical_Repository_Review.md"` (plain filename only; no `output/` prefix), the exact `inspection` object from step 2, and separate `strengths`, `risks`, and `unknowns` arrays.
4. Call `openclaw-browser-workflows__workflow_verify_report` with `fileName: "Technical_Repository_Review.md"`; compare SHA-256 and byte count.
5. Call `openclaw-browser-workflows__openshell_status`, `openclaw-browser-workflows__openshell_sandbox_status`, and `openclaw-browser-workflows__openshell_policy_get`.
6. Call `openclaw-browser-workflows__openshell_sandbox_exec` twice, using the exact key `command` and `timeoutSeconds: 10`: `["python", "/tmp/openshell-policy-probe.py", "GET"]`, then `["python", "/tmp/openshell-policy-probe.py", "POST"]`.
7. Call `openclaw-browser-workflows__openshell_audit_logs` and confirm the GET allow and POST deny OCSF events.
8. Finally call `openclaw-browser-workflows__workflow_revoke_session` and `openclaw-browser-workflows__workflow_audit_log`.

Do not modify policy, create or delete a sandbox, pass credentials, access private repositories, or claim that the host-side OpenClaw orchestrator itself is sandboxed. Report only observed evidence and state any missing step explicitly.
