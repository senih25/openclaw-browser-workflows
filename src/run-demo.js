import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { SecurityPolicy } from "./policy.js";
import { BrowserAdapter } from "./browser-adapter.js";
import { createWorkflowServer } from "./mcp-server.js";

async function runDemo() {
  const outputDir = path.resolve(process.env.OPENCLAW_OUTPUT_DIR || "output");
  const policy = new SecurityPolicy({ outputDir });
  const adapter = new BrowserAdapter({ mode: "mock" });
  const { server } = createWorkflowServer({ policy, adapter });

  const client = new Client({ name: "openclaw-orchestrator", version: "1.1.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  try {
    console.log("1. Starting scoped session...");
    await client.callTool({
      name: "workflow_start_session",
      arguments: {
        allowedDomains: ["github.com"],
        allowedTabs: ["repo-inspector"],
        ttlSeconds: 900,
        allowWriteReports: true,
      },
    });

    console.log("2. Inspecting public/mock GitHub repository...");
    const inspectRes = await client.callTool({
      name: "workflow_inspect_repo",
      arguments: { repoUrl: "https://github.com/openclaw/openclaw-sample", tabId: "repo-inspector" },
    });
    const inspection = JSON.parse(inspectRes.content[0].text);

    console.log("3. Generating Technical_Repository_Review.md...");
    const genRes = await client.callTool({
      name: "workflow_generate_report",
      arguments: {
        fileName: "Technical_Repository_Review.md",
        inspection,
        strengths: ["Clear separation of policy engine and browser adapter", "GitHub Actions CI configured"],
        risks: ["Mock-mode inspection does not execute target repo tests"],
        unknowns: ["Production runtime load characteristics"],
      },
    });
    console.log("Generated:", genRes.content[0].text);

    console.log("4. Verifying saved report...");
    const verRes = await client.callTool({
      name: "workflow_verify_report",
      arguments: { fileName: "Technical_Repository_Review.md" },
    });
    console.log("Verified:", verRes.content[0].text);

    console.log("5. Revoking session...");
    await client.callTool({ name: "workflow_revoke_session", arguments: {} });
    const auditRes = await client.callTool({ name: "workflow_audit_log", arguments: {} });
    console.log("Audit log entries:", JSON.parse(auditRes.content[0].text).count);
  } finally {
    await client.close();
    await server.close();
  }
}

runDemo().catch((err) => {
  console.error(err);
  process.exit(1);
});
