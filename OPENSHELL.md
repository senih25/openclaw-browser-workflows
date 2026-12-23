# NVIDIA OpenShell Integration

This project can expose an optional, least-privilege OpenShell tool bridge to OpenClaw. OpenShell is responsible for enforcing the sandbox policy; this MCP server does not implement a substitute network sandbox.

## Security boundary

The verified demonstration uses this split:

- **OpenClaw orchestrator:** runs on the Windows host and plans the task.
- **MCP bridge:** exposes a fixed OpenShell sandbox name and a small read-only/control surface.
- **OpenShell:** runs the requested command in the sandbox and enforces its filesystem and network policy.

The OpenClaw process itself is not inside the OpenShell sandbox in this setup. Only the command execution delegated through `openshell_sandbox_exec` runs there. Do not claim the whole OpenClaw process is sandboxed.

When enabled, the MCP server exposes:

- `openshell_status` — gateway status and mTLS connection result.
- `openshell_sandbox_status` — sandbox readiness and loaded policy revision.
- `openshell_sandbox_exec` — execute a bounded argument-vector command in the configured sandbox (no host shell).
- `openshell_policy_get` — read the effective policy.
- `openshell_audit_logs` — read recent sandbox enforcement records.

It intentionally does **not** expose policy update/set/delete, gateway administration, or sandbox create/delete tools. Change policy as an operator outside the agent. Do not pass API keys, passwords, or tokens as command-line arguments; use OpenShell providers for credentials.

## Windows + WSL2 note

The local verification used Windows 11 Pro, Ubuntu 26.04 under WSL2, Docker Desktop 4.78.0, and OpenShell v0.1.10. Upstream classifies Windows + WSL2 + Docker Desktop as **experimental**, not a production-qualified platform. Use a supported Linux host for production. Newer OpenShell releases have changed their Linux packaging; the current installation documentation notes that newer releases may not publish Debian/RPM packages. Follow the official documentation for the version you install.

- [OpenShell installation](https://docs.nvidia.com/openshell/latest/about/installation)
- [OpenShell support matrix](https://docs.nvidia.com/openshell/latest/about/support-matrix)
- [Sandbox policy overview](https://docs.nvidia.com/openshell/latest/how-it-works/policies/overview)

## Gateway setup

Install OpenShell following the official instructions. For the Debian package path validated in this demo, OpenShell v0.1.10 was installed with a checksum-verified release package. Start its per-user gateway:

```bash
systemctl --user enable --now openshell-gateway
openshell gateway add https://127.0.0.1:17670 --local --name openshell
openshell status
```

The expected result is `Status: Connected` and `Authentication: Authenticated (mTLS transport)`.

For Docker Desktop/WSL2, the default Docker supervisor host-network mode could not reach the WSL loopback gateway in this environment. The verified configuration uses Docker bridge mode and the certificate-covered `host.docker.internal` name:

```bash
mkdir -p ~/.config/openshell
cp examples/openshell-gateway-bridge.toml ~/.config/openshell/gateway.toml
systemctl --user restart openshell-gateway
openshell status
```

Keep the gateway config and its TLS state private. The sandbox workload remains network-isolated; only the OpenShell supervisor uses the bridge path to reach the gateway.

## Create a default-deny sandbox

The test image contains Python and has no credentials. Create a persistent test sandbox:

```bash
openshell sandbox create \
  --name workshop-lab \
  --from python:3.12-slim \
  --no-auto-providers \
  --detach -- tail -f /dev/null

openshell sandbox get workshop-lab --output json
```

Wait for `phase: Ready` and `ConfigurationReady: True`. With no network rules, outbound access is denied by default.

Upload the policy probe script from the repository root (adjust its local path for your shell):

```bash
openshell sandbox upload workshop-lab examples/openshell-policy-probe.py /tmp/openshell-policy-probe.py
```

Find the real Python executable inside the image:

```bash
openshell sandbox exec workshop-lab -- which python
```

In this demo the process identity resolved to `/usr/local/bin/python3.12`. Use the actual path returned by your image when creating the policy.

## Apply a read-only GitHub policy

```bash
openshell policy update workshop-lab \
  --rule-name github_api \
  --binary /usr/local/bin/python3.12 \
  --add-endpoint api.github.com:443:read-only:rest:enforce \
  --wait

openshell policy list workshop-lab
openshell policy get workshop-lab --full
```

The `read-only` REST preset allows `GET`, `HEAD`, and `OPTIONS`, while blocking mutating methods. The policy command is an operator action; it is not exposed as an OpenClaw MCP tool.

## Verify enforcement

```bash
openshell sandbox exec workshop-lab -- python /tmp/openshell-policy-probe.py GET
openshell sandbox exec workshop-lab -- python /tmp/openshell-policy-probe.py POST
openshell logs workshop-lab --since 5m --source sandbox -n 60
```

Verified local results:

| Request | Result | OpenShell event |
| --- | --- | --- |
| `GET https://api.github.com/zen` | HTTP 200 | `HTTP:GET ALLOWED` |
| `POST https://api.github.com/repos/octocat/hello-world/issues` | HTTP 403 `policy_denied` | `HTTP:POST DENIED` |

The POST denial identifies policy `github_api`, layer `l7`, method `POST`, target path, and binary `/usr/local/bin/python3.12`. The probe sends no GitHub credentials; if the policy is misconfigured, the unauthenticated API cannot create an issue.

## Connect OpenClaw

Add the MCP server to OpenClaw. Use absolute paths and the Node executable installed on your host:

```powershell
openclaw mcp add openclaw-browser-workflows `
  --command "C:\Path\To\node.exe" `
  --arg "C:\Path\To\openclaw-browser-workflows\src\index.js" `
  --cwd "C:\Path\To\openclaw-browser-workflows" `
  --env "OPENCLAW_BROWSER_MODE=public" `
  --env "OPENCLAW_OPENSHELL_ENABLED=true" `
  --env "OPENCLAW_OPENSHELL_SANDBOX_NAME=workshop-lab" `
  --env "OPENCLAW_OPENSHELL_WSL_DISTRO=Ubuntu" `
  --approval prompt `
  --include "workflow_*,openshell_*" `
  --no-probe

openclaw mcp reload
openclaw mcp status
openclaw mcp doctor openclaw-browser-workflows
```

With the Gateway running, `--no-probe` avoids an offline-only config ownership check. Trigger an OpenClaw agent turn to exercise the MCP tools. For the demonstrated policy test, ask the agent to call `openshell_sandbox_exec` twice with `python /tmp/openshell-policy-probe.py GET` and `POST`, then call `openshell_audit_logs`.

## Cleanup

After the demonstration is complete, delete the test sandbox:

```bash
openshell sandbox delete workshop-lab
```

Do not remove the gateway or TLS state if other sandboxes or workflows depend on it.
