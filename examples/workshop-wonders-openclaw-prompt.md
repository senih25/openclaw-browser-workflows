# Workshop Wonders — Demo Prompt

Audit the public repository at `https://github.com/senih25/openclaw-browser-workflows` and produce a verified technical review.

Use a 15-minute scoped session with only `github.com`, `api.github.com`, and `raw.githubusercontent.com`, and only the `repo-inspector` tab. Inspect the real public repository, then generate `Technical_Repository_Review.md` with Verified Facts, Reasoned Assessments, Risks, and Unknowns in separate sections. Re-read the file and verify its SHA-256 digest and byte count.

Next, use the configured OpenShell integration without changing its configuration. Confirm the gateway is mTLS-authenticated, the sandbox is Ready, and the effective policy is loaded. Run the supplied OpenShell probe from inside the sandbox once with `GET` and once with `POST`; read the OCSF logs and report the corresponding allow/deny events and reasons.

Finally, revoke the browser session and return the redacted application audit trail. Do not print credentials, use private repositories, change OpenShell policy, create/delete sandboxes, or claim that the host-side OpenClaw orchestrator itself is sandboxed. If any required tool or evidence is missing, state that clearly rather than inferring success.
