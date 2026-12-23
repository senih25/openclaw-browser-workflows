import fs from "node:fs";
import crypto from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SecurityPolicy, redactSecrets } from "./policy.js";
import { BrowserAdapter } from "./browser-adapter.js";

function jsonContent(obj) {
  return { content: [{ type: "text", text: JSON.stringify(obj, null, 2) }] };
}

export function createWorkflowServer({
  policy = new SecurityPolicy(),
  adapter = new BrowserAdapter(),
  openShellAdapter = null,
} = {}) {
  const server = new McpServer({
    name: "openclaw-browser-workflows",
    version: "1.1.0",
  });

  server.tool(
    "workflow_start_session",
    "Start a scoped, time-bounded browser-sharing session with explicit domain and tab allowlists (read-only by default).",
    {
      allowedDomains: z
        .array(z.string())
        .optional()
        .default(["github.com", "api.github.com", "raw.githubusercontent.com"]),
      allowedTabs: z.array(z.string()).optional().default(["repo-inspector"]),
      ttlSeconds: z.number().optional().default(900),
      allowWriteReports: z.boolean().optional().default(false),
    },
    async (args) => {
      const session = policy.startSession(args);
      return jsonContent({ started: true, session });
    }
  );

  server.tool(
    "workflow_status",
    "Check current session status, remaining TTL, allowed domains, and audit entry count.",
    {},
    async () => jsonContent(policy.getStatus())
  );

  server.tool(
    "workflow_open_url",
    "Open and read a permitted public HTTPS URL inside an approved tab.",
    {
      url: z.string().url(),
      tabId: z.string().optional().default("repo-inspector"),
    },
    async ({ url, tabId }) => {
      policy.assertUrlAllowed(url, tabId, "workflow_open_url");
      const page = await adapter.openUrl(url);
      return jsonContent(page);
    }
  );

  server.tool(
    "workflow_inspect_repo",
    "Inspect a public GitHub repository's README, directory tree, languages, dependencies, tests, and CI configuration. A /tree/<branch> URL inspects that branch.",
    {
      repoUrl: z.string().url(),
      tabId: z.string().optional().default("repo-inspector"),
    },
    async ({ repoUrl, tabId }) => {
      policy.assertUrlAllowed(repoUrl, tabId, "workflow_inspect_repo");
      const inspection = await adapter.inspectGitHubRepo(repoUrl);
      return jsonContent(inspection);
    }
  );

  server.tool(
    "workflow_generate_report",
    "Generate a Markdown report in the designated output directory (requires allowWriteReports=true). Pass a plain filename only; do not include output/ or any path.",
    {
      fileName: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,118}[.]md$/i).describe("Plain Markdown filename only; no directory path.").optional().default("Technical_Repository_Review.md"),
      inspection: z.object({
        slug: z.string(),
        url: z.string(),
        source: z.string(),
        description: z.string().optional().default(""),
        defaultBranch: z.string().optional().default("main"),
        languages: z.array(z.string()).optional().default([]),
        dependencies: z.record(z.string(), z.string()).optional().default({}),
        tree: z.array(z.string()).optional().default([]),
        tests: z.array(z.string()).optional().default([]),
      }),
      strengths: z.array(z.string()).optional().default([]),
      risks: z.array(z.string()).optional().default([]),
      unknowns: z.array(z.string()).optional().default([]),
    },
    async ({ fileName, inspection, strengths, risks, unknowns }) => {
      const targetPath = policy.assertOutputPathAllowed(fileName, "workflow_generate_report");
      fs.mkdirSync(policy.outputDir, { recursive: true });

      const md = [
        `# Technical Repository Review: ${inspection.slug}`,
        "",
        `- **Repository URL:** ${inspection.url}`,
        `- **Inspection Source:** ${inspection.source}`,
        `- **Default Branch:** \`${inspection.defaultBranch}\``,
        "",
        "## 1. Verified Facts",
        `- **Description:** ${inspection.description || "None provided"}`,
        `- **Languages:** ${inspection.languages.join(", ") || "Not detected"}`,
        `- **Dependencies:** ${Object.keys(inspection.dependencies).join(", ") || "None"}`,
        `- **Test Files:** ${inspection.tests.join(", ") || "None detected"}`,
        "",
        "### Directory Structure (Observed Paths)",
        ...inspection.tree.map((p) => `- \`${p}\``),
        "",
        "## 2. Reasoned Assessments",
        "### Strengths",
        ...(strengths.length ? strengths : ["Modular structure with explicit test coverage."]).map((s) => `- ${s}`),
        "",
        "### Risks",
        ...(risks.length ? risks : ["Automated runtime execution of target tests was not performed in read-only inspection."]).map((r) => `- ${r}`),
        "",
        "## 3. Unknowns",
        ...(unknowns.length ? unknowns : ["Live production traffic and private CI secrets are outside public inspection scope."]).map((u) => `- ${u}`),
        "",
      ].join("\n");

      const safeMd = redactSecrets(md);
      fs.writeFileSync(targetPath, safeMd, "utf8");
      const bytes = Buffer.byteLength(safeMd, "utf8");
      const sha256 = crypto.createHash("sha256").update(safeMd).digest("hex");
      return jsonContent({ written: true, fileName, bytes, sha256 });
    }
  );

  server.tool(
    "workflow_verify_report",
    "Re-read a generated report in the output directory and verify its integrity, byte size, and SHA-256 hash.",
    {
      fileName: z.string().optional().default("Technical_Repository_Review.md"),
    },
    async ({ fileName }) => {
      const targetPath = policy.assertOutputPathAllowed(fileName, "workflow_verify_report");
      const content = fs.readFileSync(targetPath, "utf8");
      const bytes = Buffer.byteLength(content, "utf8");
      const sha256 = crypto.createHash("sha256").update(content).digest("hex");
      return jsonContent({
        verified: bytes > 0 && content.includes("## 1. Verified Facts"),
        fileName,
        bytes,
        sha256,
        lineCount: content.split(/\r?\n/).length,
      });
    }
  );

  server.tool(
    "workflow_audit_log",
    "Return the redacted audit log of all allowed and blocked policy decisions.",
    {},
    async () => jsonContent({ count: policy.auditLog.length, entries: policy.auditLog })
  );

  server.tool(
    "workflow_revoke_session",
    "Immediately revoke the active browser-sharing session.",
    {},
    async () => jsonContent(policy.revokeSession())
  );

  if (openShellAdapter) {
    server.tool(
      "openshell_status",
      "Read the OpenShell gateway connection and mTLS authentication status.",
      {},
      async () => jsonContent(await openShellAdapter.status())
    );

    server.tool(
      "openshell_sandbox_status",
      "Read the configured OpenShell sandbox phase, readiness, and active policy revision.",
      {},
      async () => jsonContent(await openShellAdapter.sandboxStatus())
    );

    server.tool(
      "openshell_sandbox_exec",
      "Run an argument-vector command inside the preconfigured OpenShell sandbox. Commands are not run through a host shell; OpenShell enforces the sandbox policy. This tool cannot create sandboxes or change policy.",
      {
        command: z.array(z.string().min(1).max(2_048)).min(1).max(16),
        timeoutSeconds: z.number().int().min(1).max(60).optional().default(20),
      },
      async ({ command, timeoutSeconds }) => jsonContent({
        sandbox: openShellAdapter.sandboxName,
        executable: command[0].split(/[\\\\/]/).pop(),
        ...(await openShellAdapter.execute(command, timeoutSeconds)),
      })
    );

    server.tool(
      "openshell_policy_get",
      "Read the full effective OpenShell policy for the configured sandbox. Policy mutation is deliberately not exposed to the agent.",
      {},
      async () => jsonContent(await openShellAdapter.policy())
    );

    server.tool(
      "openshell_audit_logs",
      "Read recent OpenShell sandbox enforcement and audit events. This is read-only.",
      {
        since: z.string().optional().default("5m"),
        limit: z.number().int().min(1).max(200).optional().default(80),
      },
      async ({ since, limit }) => jsonContent(await openShellAdapter.logs({ since, limit }))
    );
  }

  return { server, policy, adapter, openShellAdapter };
}
