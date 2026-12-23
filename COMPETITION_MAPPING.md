# Competition Mapping — OpenClaw Challenge: Round 2

- **Selected Main Track:** Workshop Wonders
- **Required Tag:** `#openclawchallenge`
- **OpenClaw role:** multi-step planning, MCP tool orchestration, artifact verification, and final synthesis.
- **NVIDIA OpenShell / North Pole Security:** live sandbox enforcement is demonstrated (GET allowed, POST denied, OCSF audit events verified). The optional feedback survey remains to be submitted; do not claim the sponsor award until that requirement is complete. Required survey: https://dev.to/survey/openshell-feedback-survey-9c7dbf60/.
- **Platform disclosure:** the local test used Windows 11 + Ubuntu WSL2 + Docker Desktop; upstream classifies this combination as experimental. The OpenClaw orchestrator remained host-side, while delegated commands ran in the OpenShell sandbox.
- **Model disclosure for the validated run:** Ollama, `qwen3.5:9b`.
- **Public review branch:** https://github.com/senih25/openclaw-browser-workflows/tree/openshell-integration (draft PR #2 targets `master`; not merged).
- **Originality & IP separation:** independently authored under Apache-2.0; no proprietary OpenRemote source code or private repository history is included.
