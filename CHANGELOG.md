# Changelog

## 1.1.0 — 2026-12-23

- Added optional NVIDIA OpenShell MCP adapter for gateway status, sandbox status, argument-vector command execution, policy inspection, and audit-log reading.
- Kept sandbox policy mutation, gateway administration, and sandbox lifecycle operations out of the agent-facing MCP surface.
- Added OpenShell gateway bridge configuration and a GET/POST policy verification example.
- Upgraded Zod to `^4.6.7` to clear `GHSA-mrhx-c7xc-m3w5`.
- Added tests for argument-vector execution, validation, and the read-only OpenShell tool surface.

## 1.0.0 — 2026-12-23

- Initial Workshop Wonders release with fail-closed `SecurityPolicy`, `BrowserAdapter` (mock + public GitHub), 8 MCP tools, positive E2E and 10 negative security cases, report verification, and secret scanning.
