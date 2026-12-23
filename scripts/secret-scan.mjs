import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const IGNORE_DIRS = new Set(["node_modules", ".git", "output"]);
const PATTERNS = [
  { name: "GitHub PAT", re: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g },
  { name: "OpenAI-style key", re: /\bsk-[A-Za-z0-9\-_]{20,}\b/g },
  { name: "Private key block", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { name: "Pairing token leak", re: /\bormcp_[0-9a-f]{16,}\b/g },
];

const findings = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.isFile()) {
      const rel = path.relative(ROOT, full);
      if (rel === path.join("scripts", "secret-scan.mjs")) continue;
      const content = fs.readFileSync(full, "utf8");
      for (const p of PATTERNS) {
        if (p.re.test(content)) {
          findings.push({ file: rel, rule: p.name });
        }
      }
    }
  }
}

walk(ROOT);
if (findings.length > 0) {
  console.error("SECRET SCAN FAILED:", findings);
  process.exit(1);
}
console.log("SECRET SCAN PASSED: 0 findings.");
