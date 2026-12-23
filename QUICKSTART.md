# Quickstart

Run the local checks and deterministic workflow:

```bash
npm ci
npm run lint
npm test
npm run demo
npm run secret-scan
npm audit
```

To register the stdio server with OpenClaw, use the `openclaw mcp add` command in [INSTALLATION.md](INSTALLATION.md). The `examples/openclaw.mcp.json` file is a generic stdio MCP-client example, not a drop-in replacement for the current OpenClaw CLI's `mcp.servers` configuration.

To enable NVIDIA OpenShell command execution from OpenClaw, prepare the gateway, sandbox, and read-only policy first, then follow [OPENSHELL.md](OPENSHELL.md). OpenShell remains opt-in; the browser workflow works without it.
