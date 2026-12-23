# Test Report

## Automated project checks

| Check | Command | Result |
| --- | --- | --- |
| Syntax / lint | `npm run lint` | PASS |
| Public branch URL inspection | `npm test` | PASS (`/tree/<branch>`) |
| Positive browser/repository workflow | `npm test` | PASS |
| Negative security cases | `npm test` | PASS (10 cases) |
| OpenShell adapter argument handling | `npm test` | PASS |
| MCP tool exposure / no policy mutation | `npm test` | PASS |
| Report filename schema / path rejection | `npm test` | PASS (path rejected before handler) |
| Dependency audit | `npm audit` | PASS (0 vulnerabilities) |
| Secret scan | `npm run secret-scan` | PASS (0 findings) |

The current test suite contains six passing tests (including branch-ref inspection, OpenShell adapter/security tests, the original positive E2E, and ten negative security cases). The deterministic `npm run demo` also passed with an 847-byte, 31-line report and matching SHA-256.

## Live OpenShell verification

| Check | Evidence | Result |
| --- | --- | --- |
| CLI installed | `openshell --version` | `0.1.10` |
| Gateway | `openshell status` | Connected, mTLS authenticated |
| Docker compute | Gateway log | Docker driver connected |
| Sandbox | `openshell sandbox get workshop-lab --output json` | `Ready`; configuration accepted |
| Default-deny | Sandbox OCSF log | Python egress to `api.github.com:443` denied before policy was added |
| Read-only policy | `openshell policy list workshop-lab` | Revision 2 `Loaded` |
| Allowed request | OpenClaw `openshell_sandbox_exec` | GET returned HTTP 200 |
| Denied request | OpenClaw `openshell_sandbox_exec` | POST returned HTTP 403 `policy_denied` |
| Audit | OpenClaw `openshell_audit_logs` | `HTTP:GET ALLOWED` and `HTTP:POST DENIED` present |

The live agent run used OpenClaw through its local Gateway with Ollama `qwen3.5:9b`. The execution receipt recorded two sandbox-exec calls and one audit-log call with zero tool failures.

## Scope caveat

The OpenClaw orchestrator itself ran on the host. The tests establish that delegated commands ran inside an OpenShell sandbox and that OpenShell enforced their network policy; they do not establish that the entire OpenClaw process was sandboxed.
