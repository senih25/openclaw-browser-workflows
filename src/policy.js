import path from "node:path";

const SECRET_PATTERNS = [
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{10,}\b/g,
  /\bsk-[A-Za-z0-9\-_]{10,}\b/g,
  /(Cookie|Set-Cookie|Authorization)\s*:\s*[^\r\n]+/gi,
];

export function redactSecrets(input) {
  let text = String(input ?? "");
  for (const re of SECRET_PATTERNS) {
    text = text.replace(re, "[REDACTED]");
  }
  return text;
}

export class PolicyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "PolicyError";
    this.code = code;
  }
}

export class SecurityPolicy {
  constructor({ outputDir = path.resolve("output"), now = () => Date.now() } = {}) {
    this.outputDir = path.resolve(outputDir);
    this.now = now;
    this.session = null;
    this.auditLog = [];
  }

  recordAudit({ tool, decision, target = "", reason = "" }) {
    this.auditLog.push({
      timestamp: new Date(this.now()).toISOString(),
      tool,
      decision,
      target: redactSecrets(target).slice(0, 200),
      reason: redactSecrets(reason).slice(0, 240),
    });
  }

  startSession({
    allowedDomains = ["github.com", "api.github.com", "raw.githubusercontent.com"],
    allowedTabs = ["repo-inspector"],
    ttlSeconds = 900,
    allowWriteReports = false,
  } = {}) {
    if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
      throw new PolicyError("ERR_INVALID_ARGUMENT", "ttlSeconds must be a positive number.");
    }
    const createdAt = this.now();
    this.session = {
      id: `ocbw_${createdAt.toString(36)}`,
      active: true,
      allowedDomains: allowedDomains.map((d) => String(d).toLowerCase().trim()).filter(Boolean),
      allowedTabs: allowedTabs.map((t) => String(t).trim()).filter(Boolean),
      allowWriteReports: Boolean(allowWriteReports),
      createdAt,
      expiresAt: createdAt + ttlSeconds * 1000,
    };
    this.recordAudit({
      tool: "workflow_start_session",
      decision: "ALLOW",
      target: this.session.allowedDomains.join(","),
      reason: `Session started (ttl=${ttlSeconds}s, write=${this.session.allowWriteReports})`,
    });
    return { ...this.session };
  }

  revokeSession() {
    const prevId = this.session?.id || null;
    this.session = null;
    this.recordAudit({
      tool: "workflow_revoke_session",
      decision: "ALLOW",
      target: prevId || "none",
      reason: "Session explicitly revoked",
    });
    return { revoked: true, previousSessionId: prevId };
  }

  assertSessionActive(tool) {
    if (!this.session || !this.session.active) {
      this.recordAudit({ tool, decision: "DENY", reason: "No active browser sharing session" });
      throw new PolicyError("ERR_NO_SESSION", "No active browser sharing session. Start a scoped session first.");
    }
    if (this.now() > this.session.expiresAt) {
      this.session.active = false;
      this.recordAudit({ tool, decision: "DENY", reason: "Session expired" });
      throw new PolicyError("ERR_SESSION_EXPIRED", "Browser sharing session has expired.");
    }
    return this.session;
  }

  assertUrlAllowed(urlStr, tabId = "repo-inspector", tool = "workflow_open_url") {
    const session = this.assertSessionActive(tool);

    if (tabId && session.allowedTabs.length > 0 && !session.allowedTabs.includes(tabId)) {
      this.recordAudit({ tool, decision: "DENY", target: tabId, reason: "Unauthorized tab" });
      throw new PolicyError("ERR_UNAUTHORIZED_TAB", `Tab "${tabId}" is not in the approved session allowlist.`);
    }

    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch {
      this.recordAudit({ tool, decision: "DENY", target: urlStr, reason: "Invalid URL" });
      throw new PolicyError("ERR_INVALID_ARGUMENT", `Invalid URL: ${urlStr}`);
    }

    if (parsed.protocol !== "https:") {
      this.recordAudit({ tool, decision: "DENY", target: urlStr, reason: "Only HTTPS public URLs allowed" });
      throw new PolicyError("ERR_UNAUTHORIZED_TARGET", "Only HTTPS URLs are permitted.");
    }

    const host = parsed.hostname.toLowerCase();
    const ok = session.allowedDomains.some((d) => host === d || host.endsWith(`.${d}`));
    if (!ok) {
      this.recordAudit({ tool, decision: "DENY", target: host, reason: "Domain not in allowlist" });
      throw new PolicyError("ERR_UNAUTHORIZED_TARGET", `Domain "${host}" is outside the allowed scope.`);
    }

    this.recordAudit({ tool, decision: "ALLOW", target: parsed.origin + parsed.pathname, reason: "Scope verified" });
    return parsed;
  }

  assertOutputPathAllowed(fileName, tool = "workflow_generate_report") {
    const session = this.assertSessionActive(tool);
    if (!session.allowWriteReports) {
      this.recordAudit({ tool, decision: "DENY", target: fileName, reason: "Write permission not granted" });
      throw new PolicyError("ERR_PERMISSION_DENIED", "Report write permission is disabled for this session.");
    }

    const raw = String(fileName || "");
    if (!raw || raw.includes("..") || path.isAbsolute(raw) || /[\\/]/.test(raw)) {
      this.recordAudit({ tool, decision: "DENY", target: raw, reason: "Restricted or traversal path" });
      throw new PolicyError("ERR_RESTRICTED_PATH", "Only plain filenames inside the designated output directory are allowed.");
    }

    const resolved = path.resolve(this.outputDir, raw);
    if (!resolved.startsWith(this.outputDir + path.sep)) {
      this.recordAudit({ tool, decision: "DENY", target: raw, reason: "Path escaped output directory" });
      throw new PolicyError("ERR_RESTRICTED_PATH", "Target path escapes the designated output directory.");
    }

    this.recordAudit({ tool, decision: "ALLOW", target: raw, reason: "Output path verified" });
    return resolved;
  }

  getStatus() {
    if (!this.session || !this.session.active) {
      return { active: false, auditEntries: this.auditLog.length };
    }
    const remainingMs = Math.max(0, this.session.expiresAt - this.now());
    return {
      active: remainingMs > 0,
      sessionId: this.session.id,
      allowedDomains: this.session.allowedDomains,
      allowedTabs: this.session.allowedTabs,
      allowWriteReports: this.session.allowWriteReports,
      remainingSeconds: Math.round(remainingMs / 1000),
      auditEntries: this.auditLog.length,
    };
  }
}
