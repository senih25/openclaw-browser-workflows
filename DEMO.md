# Demo Walkthrough

The primary demonstration executes **Public GitHub Repository Technical Research and Report Generation** (`npm run demo`):

1. **Start Scoped Session:** `workflow_start_session` enables `github.com` on tab `repo-inspector` with a 900s TTL and report writing enabled.
2. **Inspect Repository:** `workflow_inspect_repo` reads README, directory tree, languages, dependencies, tests, and CI config.
3. **Generate Artifact:** `workflow_generate_report` writes `output/Technical_Repository_Review.md` separating Verified Facts, Reasoned Assessments, and Unknowns.
4. **Verify Integrity:** `workflow_verify_report` re-reads the file and confirms byte size (`847` bytes) and SHA-256 hash.
5. **Revoke & Audit:** `workflow_revoke_session` terminates access and `workflow_audit_log` outputs the redacted audit trail.
