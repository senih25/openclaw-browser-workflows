import test from "node:test";
import assert from "node:assert/strict";
import { BrowserAdapter } from "../src/browser-adapter.js";

test("public GitHub inspection honors a /tree/<branch> repository URL", async () => {
  const requestedUrls = [];
  const apiBase = "https://api.github.com/repos/senih25/openclaw-browser-workflows";
  const branch = "openshell-integration";
  const fetchFn = async (url) => {
    requestedUrls.push(url);
    if (url === apiBase) {
      return {
        ok: true,
        json: async () => ({
          html_url: "https://github.com/senih25/openclaw-browser-workflows",
          description: "A test repository",
          default_branch: "master",
          language: "JavaScript",
        }),
      };
    }
    if (url === `${apiBase}/git/trees/${branch}?recursive=1`) {
      return {
        ok: true,
        json: async () => ({
          tree: [
            { path: "README.md" },
            { path: "package.json" },
            { path: "src/openshell-adapter.js" },
            { path: "test/openshell.test.js" },
          ],
        }),
      };
    }
    if (url === `https://raw.githubusercontent.com/senih25/openclaw-browser-workflows/${branch}/README.md`) {
      return { ok: true, text: async () => "# OpenShell branch README" };
    }
    if (url === `https://raw.githubusercontent.com/senih25/openclaw-browser-workflows/${branch}/package.json`) {
      return { ok: true, json: async () => ({ dependencies: { zod: "^4.6.7" } }) };
    }
    return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
  };

  const adapter = new BrowserAdapter({ mode: "public", fetchFn });
  const inspection = await adapter.inspectGitHubRepo(
    `https://github.com/senih25/openclaw-browser-workflows/tree/${branch}`
  );

  assert.equal(inspection.source, "public_github");
  assert.equal(inspection.defaultBranch, branch);
  assert.equal(inspection.url, `https://github.com/senih25/openclaw-browser-workflows/tree/${branch}`);
  assert.ok(inspection.tree.includes("src/openshell-adapter.js"));
  assert.deepEqual(inspection.dependencies, { zod: "^4.6.7" });
  assert.ok(requestedUrls.includes(`${apiBase}/git/trees/${branch}?recursive=1`));
  assert.ok(requestedUrls.includes(`https://raw.githubusercontent.com/senih25/openclaw-browser-workflows/${branch}/README.md`));
});
