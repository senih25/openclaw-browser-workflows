#!/usr/bin/env node
import path from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SecurityPolicy } from "./policy.js";
import { BrowserAdapter } from "./browser-adapter.js";
import { createWorkflowServer } from "./mcp-server.js";

const outputDir = path.resolve(process.env.OPENCLAW_OUTPUT_DIR || "./output");
const mode = process.env.OPENCLAW_BROWSER_MODE || "mock";

const policy = new SecurityPolicy({ outputDir });
const adapter = new BrowserAdapter({ mode });
const { server } = createWorkflowServer({ policy, adapter });

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[openclaw-browser-workflows] MCP stdio server ready (mode=${mode})`);
}

main().catch((err) => {
  console.error("[openclaw-browser-workflows] Fatal:", err);
  process.exit(1);
});
