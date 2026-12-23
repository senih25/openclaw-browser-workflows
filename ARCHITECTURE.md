# Architecture

```
┌───────────────────────────┐    MCP (stdio)     ┌──────────────────────────────────┐
│  OpenClaw Orchestrator    │ ◄────────────────► │  openclaw-browser-workflows      │
│  • Plans multi-step task  │                    │  • SecurityPolicy (fail-closed)  │
│  • Selects MCP tools      │                    │    - Domain & Tab allowlists     │
│  • Verifies artifacts     │                    │    - Session TTL & revocation    │
└───────────────────────────┘                    │    - Secret redaction & audit    │
                                                 │  • BrowserAdapter (mock/public)  │
                                                 │  • Report Writer & Verifier      │
                                                 └──────────────────────────────────┘
```

## Responsibility Split
- **OpenClaw:** Receives the user goal, plans steps, selects MCP tools, recovers from denied/disconnected states, and summarizes verified findings.
- **MCP Server (`src/mcp-server.js`):** Enforces `SecurityPolicy` before every action, executes `BrowserAdapter` reads, writes `Technical_Repository_Review.md` only inside `outputDir`, and records every `ALLOW`/`DENY` decision.
- **Browser Adapter (`src/browser-adapter.js`):** Reads public/mock repository data without exposing cookies, private profiles, or local secrets.
