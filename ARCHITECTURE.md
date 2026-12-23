# Architecture

```text
┌───────────────────────────┐       MCP (stdio)       ┌──────────────────────────────────┐
│ OpenClaw Orchestrator     │ ◄─────────────────────► │ openclaw-browser-workflows       │
│ - plans the workflow      │                         │ - SecurityPolicy (fail-closed)   │
│ - selects MCP tools       │                         │ - BrowserAdapter (mock/public)   │
│ - verifies report         │                         │ - Report Writer & Verifier       │
│ - summarizes evidence     │                         │ - OpenShellAdapter (optional)    │
└───────────────────────────┘                         └──────────────────┬───────────────┘
                                                                         │
                                                   WSL CLI / argument vector (Windows)
                                                                         │
                                                       ┌─────────────────▼──────────────┐
                                                       │ NVIDIA OpenShell Gateway       │
                                                       │ - mTLS authenticated control   │
                                                       │ - policy revisions / audit     │
                                                       │ - Docker compute driver        │
                                                       └─────────────────┬──────────────┘
                                                                         │
                                                       ┌─────────────────▼──────────────┐
                                                       │ OpenShell Supervisor + Sandbox │
                                                       │ - isolated workload container  │
                                                       │ - OPA / L7 network enforcement  │
                                                       │ - Landlock / seccomp controls  │
                                                       └────────────────────────────────┘
```

## Responsibility split

- **OpenClaw:** receives the user goal, plans the multi-step workflow, selects MCP tools, verifies artifacts, and summarizes evidence.
- **MCP server (`src/mcp-server.js`):** enforces application-level browser/session policy, calls the selected adapter, writes reports only inside `outputDir`, and records `ALLOW`/`DENY` decisions.
- **Browser adapter (`src/browser-adapter.js`):** reads mock or public GitHub data; it does not expose cookies, a personal browser profile, or local secrets.
- **OpenShell adapter (`src/openshell-adapter.js`):** starts the local OpenShell CLI with a structured argument vector (`shell: false`), a bounded timeout, capped output, and secret redaction. It is pinned to one configured sandbox.
- **OpenShell:** enforces sandbox policy and emits enforcement/audit events. Policy changes and sandbox lifecycle administration remain operator-only.

## Trust boundary

The OpenClaw orchestrator remains on the host in this demonstration. Only commands delegated through `openshell_sandbox_exec` run inside the OpenShell sandbox. This is not a claim that the entire OpenClaw process or model runtime is sandboxed.
