import { spawn } from "node:child_process";
import { redactSecrets } from "./policy.js";

const DEFAULT_MAX_OUTPUT_BYTES = 32 * 1024;
const SANDBOX_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,18}$/;
const DURATION_PATTERN = /^\d{1,4}(s|m|h|d)$/;

export class OpenShellAdapter {
  constructor({
    sandboxName = process.env.OPENCLAW_OPENSHELL_SANDBOX_NAME,
    command,
    prefixArgs,
    spawnFn = spawn,
    platform = process.platform,
    wslDistro = process.env.OPENCLAW_OPENSHELL_WSL_DISTRO || "Ubuntu",
    cli = process.env.OPENCLAW_OPENSHELL_CLI || "openshell",
    maxOutputBytes = DEFAULT_MAX_OUTPUT_BYTES,
  } = {}) {
    if (!sandboxName || !SANDBOX_NAME_PATTERN.test(sandboxName)) {
      throw new Error("OPENCLAW_OPENSHELL_SANDBOX_NAME must be a valid, configured sandbox name.");
    }

    this.sandboxName = sandboxName;
    this.command = command || process.env.OPENCLAW_OPENSHELL_COMMAND || (platform === "win32" ? "wsl.exe" : cli);
    this.prefixArgs = prefixArgs || (platform === "win32" ? ["-d", wslDistro, "--", cli] : []);
    this.spawnFn = spawnFn;
    this.maxOutputBytes = maxOutputBytes;
  }

  runCli(args, { timeoutMs = 15_000 } = {}) {
    if (!Array.isArray(args) || args.some((arg) => typeof arg !== "string" || arg.includes("\0"))) {
      throw new Error("OpenShell CLI arguments must be an array of plain strings.");
    }
    if (!Number.isFinite(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 120_000) {
      throw new Error("OpenShell command timeout must be between 1000 and 120000 milliseconds.");
    }

    return new Promise((resolve, reject) => {
      let stdout = Buffer.alloc(0);
      let stderr = Buffer.alloc(0);
      let truncated = false;
      let timedOut = false;
      let settled = false;
      let child;
      let timer;

      const finishError = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      };

      const append = (current, chunk) => {
        const remaining = Math.max(0, this.maxOutputBytes - current.length);
        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        const accepted = bytes.subarray(0, remaining);
        if (accepted.length < bytes.length) {
          truncated = true;
          child?.kill();
        }
        return Buffer.concat([current, accepted]);
      };

      try {
        child = this.spawnFn(this.command, [...this.prefixArgs, ...args], {
          shell: false,
          windowsHide: true,
          stdio: ["ignore", "pipe", "pipe"],
        });
      } catch (error) {
        finishError(new Error(`Unable to start OpenShell CLI: ${redactSecrets(error.message)}`));
        return;
      }

      child.stdout.on("data", (chunk) => {
        stdout = append(stdout, chunk);
      });
      child.stderr.on("data", (chunk) => {
        stderr = append(stderr, chunk);
      });
      child.on("error", (error) => {
        finishError(new Error(`OpenShell CLI process error: ${redactSecrets(error.message)}`));
      });
      child.on("close", (code, signal) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (timedOut) {
          reject(new Error(`OpenShell command timed out after ${timeoutMs} ms.`));
          return;
        }
        resolve({
          exitCode: Number.isInteger(code) ? code : -1,
          signal: signal || null,
          stdout: redactSecrets(stdout.toString("utf8")),
          stderr: redactSecrets(stderr.toString("utf8")),
          truncated,
        });
      });

      timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);
      timer.unref?.();
    });
  }

  async status() {
    return this.runCli(["status"]);
  }

  async sandboxStatus() {
    const result = await this.runCli(["sandbox", "get", this.sandboxName, "--output", "json"]);
    if (result.exitCode !== 0) return result;

    let raw;
    try {
      raw = JSON.parse(result.stdout);
    } catch {
      throw new Error("OpenShell returned an unreadable sandbox status response.");
    }

    const ready = (raw.conditions || []).find((condition) => condition.type === "Ready");
    const configurationReady = (raw.conditions || []).find((condition) => condition.type === "ConfigurationReady");
    return {
      name: raw.name,
      phase: raw.phase,
      ready: ready?.status === "True",
      readyReason: ready?.reason || null,
      readyMessage: redactSecrets(ready?.message || ""),
      configurationReady: configurationReady?.status === "True",
      currentPolicyVersion: raw.current_policy_version,
      policyState: raw.configuration_admission?.state || null,
      policySource: raw.policy_source || null,
    };
  }

  async execute(command, timeoutSeconds = 20) {
    if (!Array.isArray(command) || command.length < 1 || command.length > 16) {
      throw new Error("Sandbox command must contain between 1 and 16 arguments.");
    }
    if (command.some((part) => typeof part !== "string" || part.length > 2_048 || part.includes("\0"))) {
      throw new Error("Sandbox command arguments must be plain strings up to 2048 characters.");
    }
    if (command.some((part) => {
      const lower = part.toLowerCase();
      return lower.includes("bearer ") || /gh[pousr]_[a-z0-9]{10,}|sk-[a-z0-9_-]{10,}|(?:api[_-]?key|token|password|secret)=/.test(lower);
    })) {
      throw new Error("Credential-like values are not allowed in command arguments; use an OpenShell provider.");
    }
    if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 1 || timeoutSeconds > 60) {
      throw new Error("Sandbox command timeout must be between 1 and 60 seconds.");
    }

    return this.runCli(
      ["sandbox", "exec", this.sandboxName, "--timeout", String(timeoutSeconds), "--", ...command],
      { timeoutMs: (timeoutSeconds + 5) * 1_000 }
    );
  }

  async policy() {
    return this.runCli(["policy", "get", this.sandboxName, "--full"]);
  }

  async logs({ since = "5m", limit = 80 } = {}) {
    if (!DURATION_PATTERN.test(since)) {
      throw new Error("Log duration must be a value such as 30s, 5m, 1h, or 1d.");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      throw new Error("Log line limit must be between 1 and 200.");
    }
    return this.runCli(["logs", this.sandboxName, "--since", since, "--source", "sandbox", "-n", String(limit)]);
  }
}
