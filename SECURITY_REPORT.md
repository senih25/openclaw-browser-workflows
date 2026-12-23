# Security Report

## Application controls

- **Fail-closed default:** browser and repository actions require an active, time-bounded session.
- **Explicit allowlists:** HTTPS-only URLs, domain allowlists, and tab allowlists are checked before every browser action.
- **Least-privilege writes:** report writing defaults to disabled; the MCP schema accepts plain Markdown filenames only, and the path policy confines writes to the designated output directory.
- **Credential redaction:** `Bearer`, GitHub token prefixes, `sk-` tokens, cookies, and authorization headers are redacted from tool results, generated reports, and audit entries.
- **Integrity verification:** generated reports are re-read and checked using SHA-256 and byte count.
- **Revocation:** the active session can be explicitly revoked; subsequent browser actions fail closed.

## OpenShell controls

- **Optional / opt-in:** OpenShell tools are registered only when `OPENCLAW_OPENSHELL_ENABLED=true`.
- **Fixed sandbox target:** the adapter requires a valid `OPENCLAW_OPENSHELL_SANDBOX_NAME`; the agent cannot choose a host path or another sandbox per call.
- **No host shell:** sandbox commands are passed as an argument array to the OpenShell CLI with `shell: false`.
- **Bounded execution:** command argument count and length, execution timeout, and returned output size are capped.
- **Redacted output:** CLI stdout/stderr and audit output pass through the project's secret redactor.
- **No self-escalation:** the MCP interface does not expose `policy set`, `policy update`, gateway administration, or sandbox create/delete tools. An operator must change policy outside the agent.
- **Observed enforcement:** local OpenShell v0.1.10 tests confirmed default-deny network behavior, GET allowed, POST denied with `policy_denied`, and the matching OCSF `HTTP:GET ALLOWED` / `HTTP:POST DENIED` audit events.

## Environment limitations

The verified demo used Windows 11 + Ubuntu WSL2 + Docker Desktop. NVIDIA classifies this platform combination as experimental. The OpenClaw orchestrator stayed on the host; only delegated sandbox commands were isolated. Use a supported Linux platform and qualify its isolation backend before production use.
