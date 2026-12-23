---
name: openclaw-repo-audit
description: Auditable public GitHub repository inspection, verified report generation, and optional OpenShell sandbox policy verification via OpenClaw MCP.
---

# OpenClaw Secure Repository + OpenShell Workflow

1. Call `workflow_start_session` with `allowedDomains: ["github.com", "api.github.com", "raw.githubusercontent.com"]`, `allowedTabs: ["repo-inspector"]`, `ttlSeconds: 900`, and `allowWriteReports: true`.
2. Call `workflow_inspect_repo` on the target public repository URL. Treat returned tree, README, languages, dependencies, tests, and CI data as observed facts only.
3. Call `workflow_generate_report` with `fileName: "Technical_Repository_Review.md"` (plain filename only; do not prefix `output/`). The server writes it inside the configured output directory. Keep Verified Facts, Reasoned Assessments, Risks, and Unknowns distinct.
4. Call `workflow_verify_report` and require a non-empty report plus a matching SHA-256 digest before reporting success.
5. If the `openshell_*` tools are available, call `openshell_status`, `openshell_sandbox_status`, and `openshell_policy_get`. Proceed only when the gateway is connected and the configured sandbox is `Ready` with an effective policy.
6. Run the policy probe inside the configured sandbox using `openshell_sandbox_exec` with the argument arrays `["python", "/tmp/openshell-policy-probe.py", "GET"]` and `["python", "/tmp/openshell-policy-probe.py", "POST"]`. Do not use a host shell, pass secrets, or modify policy.
7. Call `openshell_audit_logs` and verify both `HTTP:GET ALLOWED` and `HTTP:POST DENIED` records. Report the policy name, target, method, and denial reason only when present in tool output.
8. If OpenShell tools are unavailable, state that the OpenShell step was skipped; do not substitute host-side execution or claim enforcement.
9. Call `workflow_revoke_session` and `workflow_audit_log` to close browser access and return the redacted application audit trail.

## Trust boundary

The OpenClaw orchestrator may run on the host. Only the commands explicitly delegated through `openshell_sandbox_exec` run inside the OpenShell sandbox. Never claim the entire OpenClaw process is sandboxed unless the runtime receipt proves that deployment mode.
