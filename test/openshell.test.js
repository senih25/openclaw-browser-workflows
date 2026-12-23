import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { OpenShellAdapter } from "../src/openshell-adapter.js";
import { SecurityPolicy } from "../src/policy.js";
import { BrowserAdapter } from "../src/browser-adapter.js";
import { createWorkflowServer } from "../src/mcp-server.js";

function fakeSpawnFactory(output = "HTTP 200\\n") {
  let invocation;
  const spawnFn = (command, args, options) => {
    invocation = { command, args, options };
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.kill = () => true;
    queueMicrotask(() => {
      child.stdout.write(output);
      child.stdout.end();
      child.stderr.end();
      child.emit("close", 0, null);
    });
    return child;
  };
  return { spawnFn, getInvocation: () => invocation };
}

test("OpenShell adapter uses argument vectors and never invokes a host shell", async () => {
  const fake = fakeSpawnFactory();
  const adapter = new OpenShellAdapter({
    sandboxName: "workshop-lab",
    command: "wsl.exe",
    prefixArgs: ["-d", "Ubuntu", "--", "openshell"],
    spawnFn: fake.spawnFn,
  });

  const result = await adapter.execute(["python", "/tmp/openshell-policy-probe.py", "GET"], 6);
  const invocation = fake.getInvocation();

  assert.equal(invocation.command, "wsl.exe");
  assert.deepEqual(invocation.args, [
    "-d", "Ubuntu", "--", "openshell",
    "sandbox", "exec", "workshop-lab", "--timeout", "6", "--",
    "python", "/tmp/openshell-policy-probe.py", "GET",
  ]);
  assert.equal(invocation.options.shell, false);
  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /HTTP 200/);
});

test("OpenShell adapter rejects invalid sandbox names and unsafe command arguments", async () => {
  assert.throws(() => new OpenShellAdapter({ sandboxName: "../host" }), /valid, configured sandbox name/);

  const fake = fakeSpawnFactory();
  const adapter = new OpenShellAdapter({ sandboxName: "workshop-lab", spawnFn: fake.spawnFn });
  await assert.rejects(() => adapter.execute(["python", "bad" + String.fromCharCode(0) + "arg"], 5), /plain strings/);
  await assert.rejects(() => adapter.execute(["python", "api_key=example-value"], 5), /Credential-like values/);
  await assert.rejects(() => adapter.execute([], 5), /between 1 and 16/);
  await assert.rejects(() => adapter.execute(["python"], 90), /between 1 and 60/);
});

test("OpenShell MCP tools are read-only apart from sandbox exec; policy mutation is not exposed", async () => {
  const openShellAdapter = {
    sandboxName: "workshop-lab",
    status: async () => ({ exitCode: 0, stdout: "Status: Connected", stderr: "", truncated: false }),
    sandboxStatus: async () => ({ name: "workshop-lab", phase: "Ready", ready: true, currentPolicyVersion: 2 }),
    execute: async (command, timeoutSeconds) => ({ exitCode: 0, stdout: command.join(" "), stderr: "", truncated: false, timeoutSeconds }),
    policy: async () => ({ exitCode: 0, stdout: "network_policies: github_api", stderr: "", truncated: false }),
    logs: async ({ since, limit }) => ({ exitCode: 0, stdout: `HTTP:POST DENIED (${since}, ${limit})`, stderr: "", truncated: false }),
  };
  const { server } = createWorkflowServer({
    policy: new SecurityPolicy(),
    adapter: new BrowserAdapter({ mode: "mock" }),
    openShellAdapter,
  });
  const client = new Client({ name: "openshell-test-client", version: "1.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  try {
    const listed = await client.listTools();
    const names = listed.tools.map((tool) => tool.name);
    assert.ok(names.includes("openshell_status"));
    assert.ok(names.includes("openshell_sandbox_status"));
    assert.ok(names.includes("openshell_sandbox_exec"));
    assert.ok(names.includes("openshell_policy_get"));
    assert.ok(names.includes("openshell_audit_logs"));
    const reportTool = listed.tools.find((tool) => tool.name === "workflow_generate_report");
    assert.equal(reportTool.inputSchema.properties.fileName.pattern.includes("[.]md"), true);
    assert.equal(names.includes("openshell_policy_update"), false);
    assert.equal(names.includes("openshell_sandbox_create"), false);

    const execResult = await client.callTool({
      name: "openshell_sandbox_exec",
      arguments: { command: ["python", "probe.py", "GET"], timeoutSeconds: 5 },
    });
    const execPayload = JSON.parse(execResult.content[0].text);
    assert.equal(execPayload.exitCode, 0);
    assert.equal(execPayload.sandbox, "workshop-lab");
    assert.equal(execPayload.stdout, "python probe.py GET");

    const statusResult = await client.callTool({ name: "openshell_sandbox_status", arguments: {} });
    assert.equal(JSON.parse(statusResult.content[0].text).ready, true);
  } finally {
    await client.close().catch(() => {});
    await server.close().catch(() => {});
  }
});
