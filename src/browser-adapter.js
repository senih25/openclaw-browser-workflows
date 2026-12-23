import { redactSecrets, PolicyError } from "./policy.js";

const MOCK_REPOS = {
  "openclaw/openclaw-sample": {
    url: "https://github.com/openclaw/openclaw-sample",
    name: "openclaw/openclaw-sample",
    description: "Sample public repository for auditable OpenClaw MCP browser workflow verification.",
    defaultBranch: "main",
    languages: ["JavaScript", "Markdown"],
    dependencies: {
      "@modelcontextprotocol/sdk": "^1.12.1",
      zod: "^3.24.2",
    },
    readme: "# OpenClaw Sample\n\nA deterministic public mock repository demonstrating structured inspection, CI checks, and security boundaries.",
    tree: [
      "README.md",
      "package.json",
      "src/index.js",
      "src/agent.js",
      "test/agent.test.js",
      ".github/workflows/ci.yml",
    ],
    ciConfig: "name: CI\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm test",
    tests: ["test/agent.test.js"],
  },
};

export class BrowserAdapter {
  constructor({ mode = process.env.OPENCLAW_BROWSER_MODE || "mock", fetchFn = fetch } = {}) {
    this.mode = mode;
    this.fetchFn = fetchFn;
    this.connected = true;
  }

  disconnect() {
    this.connected = false;
  }

  reconnect() {
    this.connected = true;
  }

  assertConnected() {
    if (!this.connected) {
      throw new PolicyError("ERR_BROWSER_DISCONNECTED", "Browser adapter is disconnected.");
    }
  }

  async openUrl(url) {
    this.assertConnected();
    if (this.mode === "mock") {
      const match = Object.values(MOCK_REPOS).find((r) => url.startsWith(r.url));
      if (!match) {
        return {
          url,
          title: "Public Page Snapshot (Mock)",
          excerpt: redactSecrets(`Fetched public page at ${url}`),
        };
      }
      return {
        url: match.url,
        title: `${match.name} — GitHub (Mock)`,
        excerpt: redactSecrets(match.readme),
      };
    }

    const res = await this.fetchFn(url, {
      headers: { "User-Agent": "openclaw-browser-workflows/1.0" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    const text = await res.text();
    return {
      url,
      title: url,
      excerpt: redactSecrets(text.slice(0, 2000)),
    };
  }

  async inspectGitHubRepo(repoUrl) {
    this.assertConnected();
    const parsed = new URL(repoUrl);
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length < 2) {
      throw new PolicyError("ERR_INVALID_ARGUMENT", "Repository URL must be https://github.com/<owner>/<repo>");
    }
    const slug = `${parts[0]}/${parts[1]}`;
    let requestedRef = null;
    if (parts[2] === "tree") {
      if (parts.length !== 4 || !parts[3]) {
        throw new PolicyError("ERR_INVALID_ARGUMENT", "Branch inspection URL must be https://github.com/<owner>/<repo>/tree/<branch>");
      }
      requestedRef = decodeURIComponent(parts[3]);
      if (requestedRef.includes("..") || !/^[A-Za-z0-9._-]{1,100}$/.test(requestedRef)) {
        throw new PolicyError("ERR_INVALID_ARGUMENT", "Branch name contains unsupported characters.");
      }
    }

    if (this.mode === "mock" || MOCK_REPOS[slug]) {
      const mock = MOCK_REPOS[slug] || MOCK_REPOS["openclaw/openclaw-sample"];
      return {
        source: "mock",
        slug,
        url: `https://github.com/${slug}`,
        description: mock.description,
        defaultBranch: mock.defaultBranch,
        languages: mock.languages,
        dependencies: mock.dependencies,
        tree: mock.tree,
        ciConfig: mock.ciConfig,
        tests: mock.tests,
        readmeExcerpt: redactSecrets(mock.readme),
      };
    }

    const apiBase = `https://api.github.com/repos/${slug}`;
    const headers = {
      Accept: "application/vnd.github+json",
      "User-Agent": "openclaw-browser-workflows/1.0",
    };

    const metaRes = await this.fetchFn(apiBase, { headers });
    if (!metaRes.ok) {
      throw new Error(`GitHub API error ${metaRes.status} for ${slug}`);
    }
    const meta = await metaRes.json();
    const targetRef = requestedRef || meta.default_branch;

    const treeRes = await this.fetchFn(`${apiBase}/git/trees/${encodeURIComponent(targetRef)}?recursive=1`, { headers });
    const treeJson = treeRes.ok ? await treeRes.json() : { tree: [] };
    const paths = (treeJson.tree || []).map((t) => t.path).slice(0, 120);

    const readmeRes = await this.fetchFn(
      `https://raw.githubusercontent.com/${slug}/${encodeURIComponent(targetRef)}/README.md`,
      { headers }
    );
    const readmeText = readmeRes.ok ? await readmeRes.text() : "";

    let dependencies = {};
    if (paths.includes("package.json")) {
      const pkgRes = await this.fetchFn(
        `https://raw.githubusercontent.com/${slug}/${encodeURIComponent(targetRef)}/package.json`,
        { headers }
      );
      if (pkgRes.ok) {
        const pkg = await pkgRes.json();
        dependencies = pkg.dependencies || {};
      }
    }

    return {
      source: "public_github",
      slug,
      url: requestedRef ? `https://github.com/${slug}/tree/${encodeURIComponent(targetRef)}` : (meta.html_url || `https://github.com/${slug}`),
      description: meta.description || "",
      defaultBranch: targetRef,
      languages: meta.language ? [meta.language] : [],
      dependencies,
      tree: paths,
      ciConfig: paths.filter((p) => p.startsWith(".github/workflows/")),
      tests: paths.filter((p) => /(^|\/)(test|tests|__tests__)\//i.test(p) || /\.test\./i.test(p)),
      readmeExcerpt: redactSecrets(readmeText.slice(0, 1200)),
    };
  }
}
