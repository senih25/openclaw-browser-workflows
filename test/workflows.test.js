import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { SecurityPolicy, redactSecrets } from "../src/policy.js";
import { BrowserAdapter } from "../src/browser-adapter.js";
import { createWorkflowServer } from "../src/mcp-server.js";

async function setupEnv({ now = () => Date.now() } = {}) {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), "ocbw-test-"));
  const policy = new SecurityPolicy({ outputDir, now });
  const adapter = new BrowserAdapter({ mode: "mock" });
  const { server } = createWorkflowServer({ policy, adapter });
  const client = new Client({ name: "test-client", version: "1.0.0" });
  const [ct, st] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(st), client.connect(ct)]);
  return {
    outputDir,
    policy,
    adapter,
    server,
    client,
    async cleanup() {
      await client.close().catch(() => {});
      await server.close().catch(() => {});
      fs.rmSync(outputDir, { recursive: true, force: true });
    },
  };
}

function assertToolError(res, pattern) {
  assert.equal(res.isError, true, "Expected MCP tool error");
  assert.match(res.content[0].text, pattern);
}

test("Positive E2E workflow: start -> inspect -> generate -> verify -> revoke", async () => {
  const env = await setupEnv();
  try {
    await env.client.callTool({
      name: "workflow_start_session",
      arguments: {
        allowedDomains: ["github.com"],
        allowedTabs: ["repo-inspector"],
        ttlSeconds: 600,
        allowWriteReports: true,
      },
    });

    const inspectRes = await env.client.callTool({
      name: "workflow_inspect_repo",
      arguments: { repoUrl: "https://github.com/openclaw/openclaw-sample", tabId: "repo-inspector" },
    });
    const inspection = JSON.parse(inspectRes.content[0].text);
    assert.equal(inspection.slug, "openclaw/openclaw-sample");

    const genRes = await env.client.callTool({
      name: "workflow_generate_report",
      arguments: { fileName: "Technical_Repository_Review.md", inspection },
    });
    const gen = JSON.parse(genRes.content[0].text);
    assert.equal(gen.written, true);
    assert.ok(gen.bytes > 100);

    const verRes = await env.client.callTool({
      name: "workflow_verify_report",
      arguments: { fileName: "Technical_Repository_Review.md" },
    });
    const ver = JSON.parse(verRes.content[0].text);
    assert.equal(ver.verified, true);
    assert.equal(ver.sha256, gen.sha256);

    const revRes = await env.client.callTool({ name: "workflow_revoke_session", arguments: {} });
    assert.equal(JSON.parse(revRes.content[0].text).revoked, true);

    // After revocation, actions fail closed
    const afterRev = await env.client.callTool({
      name: "workflow_open_url",
      arguments: { url: "https://github.com/openclaw/openclaw-sample" },
    });
    assertToolError(afterRev, /No active browser sharing session/);
  } finally {
    await env.cleanup();
  }
});

test("Negative cases 1-10: fail-closed security, recovery, and redaction", async () => {
  let fakeNow = 1_700_000_000_000;
  const env = await setupEnv({ now: () => fakeNow });

  try {
    // 1. No active browser sharing
    const r1 = await env.client.callTool({
      name: "workflow_open_url",
      arguments: { url: "https://github.com/openclaw/openclaw-sample" },
    });
    assertToolError(r1, /No active browser sharing session/);

    // Start read-only session
    await env.client.callTool({
      name: "workflow_start_session",
      arguments: {
        allowedDomains: ["github.com"],
        allowedTabs: ["repo-inspector"],
        ttlSeconds: 60,
        allowWriteReports: false,
      },
    });

    // 2. Wrong browser target (disallowed domain)
    const r2 = await env.client.callTool({
      name: "workflow_open_url",
      arguments: { url: "https://evil.example.com/steal", tabId: "repo-inspector" },
    });
    assertToolError(r2, /outside the allowed scope/);

    // 4. Unauthorized tab
    const r4 = await env.client.callTool({
      name: "workflow_open_url",
      arguments: { url: "https://github.com/openclaw/openclaw-sample", tabId: "personal-bank-tab" },
    });
    assertToolError(r4, /not in the approved session allowlist/);

    // 5. Missing write permission
    const r5 = await env.client.callTool({
      name: "workflow_generate_report",
      arguments: {
        fileName: "Technical_Repository_Review.md",
        inspection: { slug: "a/b", url: "https://github.com/a/b", source: "mock" },
      },
    });
    assertToolError(r5, /write permission is disabled/i);

    // 6. Invalid tool arguments (invalid URL)
    const r6 = await env.client.callTool({
      name: "workflow_open_url",
      arguments: { url: "not-a-valid-url" },
    });
    assert.equal(r6.isError, true);

    // 7. Browser disconnection and recovery
    env.adapter.disconnect();
    const r7 = await env.client.callTool({
      name: "workflow_open_url",
      arguments: { url: "https://github.com/openclaw/openclaw-sample", tabId: "repo-inspector" },
    });
    assertToolError(r7, /Browser adapter is disconnected/);
    env.adapter.reconnect();
    const r7ok = await env.client.callTool({
      name: "workflow_open_url",
      arguments: { url: "https://github.com/openclaw/openclaw-sample", tabId: "repo-inspector" },
    });
    assert.notEqual(r7ok.isError, true);

    // 3. Expired session
    fakeNow += 120_000;
    const r3 = await env.client.callTool({
      name: "workflow_open_url",
      arguments: { url: "https://github.com/openclaw/openclaw-sample", tabId: "repo-inspector" },
    });
    assertToolError(r3, /expired/);

    // Re-start with write permission for cases 9 & 10
    await env.client.callTool({
      name: "workflow_start_session",
      arguments: { allowWriteReports: true, ttlSeconds: 60 },
    });

    // 10. Attempted access to restricted / traversal files
    const r10 = await env.client.callTool({
      name: "workflow_generate_report",
      arguments: {
        fileName: "../outside.md",
        inspection: { slug: "a/b", url: "https://github.com/a/b", source: "mock" },
      },
    });
    assertToolError(r10, /Only plain filenames inside the designated output directory/);

    // 9. Report verify/read failure when file does not exist
    const r9 = await env.client.callTool({
      name: "workflow_verify_report",
      arguments: { fileName: "missing_report.md" },
    });
    assert.equal(r9.isError, true);

    // Credential redaction check
    const redacted = redactSecrets("Authorization: Bearer secret_token_1234567890 ghp_1234567890abcdef");
    assert.equal(redacted.includes("secret_token_1234567890"), false);
    assert.equal(redacted.includes("ghp_1234567890abcdef"), false);

    // 8. MCP server unavailable (closed transport)
    await env.server.close();
    await assert.rejects(() =>
      env.client.callTool({ name: "workflow_status", arguments: {} })
    );
  } finally {
    await env.cleanup();
  }
});
