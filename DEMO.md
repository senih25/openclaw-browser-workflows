# Demo Walkthrough

The primary demonstration is **OpenClaw-Orchestrated Repository Research with Enforced Sandbox Egress**. The review target is the public `openshell-integration` branch: [repository branch](https://github.com/senih25/openclaw-browser-workflows/tree/openshell-integration). Use `fileName: "Technical_Repository_Review.md"` (plain filename only); the server places it under `outputDir`.

## Browser/repository workflow

1. `workflow_start_session` enables only the approved public domains and `repo-inspector` tab for 900 seconds.
2. `workflow_inspect_repo` reads a public GitHub repository's README, directory tree, languages, dependencies, test files, and CI configuration.
3. `workflow_generate_report` writes `output/Technical_Repository_Review.md`, separating Verified Facts, Reasoned Assessments, Risks, and Unknowns.
4. `workflow_verify_report` re-reads the file and checks its byte size and SHA-256 digest.
5. `workflow_revoke_session` closes the browser-sharing session; `workflow_audit_log` shows the redacted decisions.

## OpenShell enforcement workflow

With `OPENCLAW_OPENSHELL_ENABLED=true` and a preconfigured sandbox, OpenClaw can call only the OpenShell tools that are registered by this project:

1. `openshell_status` confirms mTLS gateway connectivity.
2. `openshell_sandbox_status` confirms that the named sandbox is `Ready` and its policy is loaded.
3. `openshell_sandbox_exec` runs the example probe inside the sandbox. The host shell is never used for the command; arguments are passed directly to the OpenShell CLI.
4. `openshell_policy_get` and `openshell_audit_logs` read the effective policy and enforcement events.

The agent has no tool to change OpenShell policy or create/delete sandboxes.

## Verified live result

The validated local OpenShell v0.1.10 sandbox allowed `GET https://api.github.com/zen` (HTTP 200) and blocked `POST https://api.github.com/repos/octocat/hello-world/issues` (HTTP 403, `policy_denied`). The sandbox log contains the matching `HTTP:GET ALLOWED` and `HTTP:POST DENIED` OCSF events under policy `github_api`, enforcement layer `l7`.

The OpenClaw agent was run through the local Gateway using Ollama with model `qwen3.5:9b`. Its MCP execution receipt showed two `openshell_sandbox_exec` calls and one `openshell_audit_logs` call, with zero tool failures.

## Recording checklist

- Show the OpenClaw task and the MCP tool calls, not just a completion message.
- Show the generated `Technical_Repository_Review.md` and the successful SHA-256 verification.
- Show the `openshell_status`/`openshell_sandbox_status` results.
- Show the GET success, POST `policy_denied` response, and corresponding OCSF logs.
- Show session revocation and the redacted application audit trail.
- Use public repository data or mock data; do not display account identifiers, private tabs, tokens, credentials, or personal files.

For the complete environment preparation and commands, see [OPENSHELL.md](OPENSHELL.md).
