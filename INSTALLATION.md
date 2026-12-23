# Installation

## Prerequisites

- Node.js 20+ and npm 10+ (use a currently security-patched Node release; OpenClaw's current Windows runtime recommends Node 24.24.0+ on the 24.x line or Node 26.15.1+).
- OpenClaw with MCP stdio server support.
- Optional: NVIDIA OpenShell with a configured gateway and an existing sandbox. See [OPENSHELL.md](OPENSHELL.md).

## Install the project

```bash
git clone https://github.com/senih25/openclaw-browser-workflows.git
cd openclaw-browser-workflows
npm ci
npm run lint
npm test
npm run secret-scan
npm audit
```

The browser adapter defaults to `mock` mode for deterministic offline verification. Set `OPENCLAW_BROWSER_MODE=public` to inspect public GitHub repositories through the unauthenticated GitHub API.

## Register with OpenClaw

The following example uses the OpenClaw CLI. Replace the Node executable and repository paths with the absolute paths on your machine:

```powershell
$node = "C:\Path\To\node.exe"
$repo = "C:\Path\To\openclaw-browser-workflows"

openclaw mcp add openclaw-browser-workflows `
  --command $node `
  --arg "$repo\src\index.js" `
  --cwd $repo `
  --env "OPENCLAW_BROWSER_MODE=public" `
  --env "OPENCLAW_OUTPUT_DIR=./output" `
  --approval prompt `
  --include "workflow_*" `
  --no-probe

openclaw mcp reload
openclaw mcp status
openclaw mcp doctor openclaw-browser-workflows
```

When a Gateway is already running, use `--no-probe` during registration and let the Gateway reload the cached MCP runtime. An actual OpenClaw agent turn is the end-to-end connection test.

## Enable OpenShell tools

After preparing an OpenShell sandbox, add these environment variables to the MCP server configuration:

```text
OPENCLAW_OPENSHELL_ENABLED=true
OPENCLAW_OPENSHELL_SANDBOX_NAME=workshop-lab
OPENCLAW_OPENSHELL_WSL_DISTRO=Ubuntu
```

Add `openshell_*` to the server tool include filter, for example `--include "workflow_*,openshell_*"`. On non-Windows hosts, the adapter invokes `openshell` directly. On Windows, it uses WSL (`wsl.exe -d <distro> -- openshell`).

The agent can execute commands only in the configured sandbox. It can read policy and audit logs, but cannot change policy, create/delete sandboxes, or administer the gateway. Keep the OpenShell policy minimal and configure it outside the agent.
