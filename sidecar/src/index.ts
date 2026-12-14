import readline from "node:readline";
import crypto from "node:crypto";
import {
  openBrowserUrl,
  openManualLoginWindow,
  type ProfileLaunchConfig,
} from "./profile_runner.js";
import {
  executeNewTask,
  replayWorkflow,
  type ExecuteTaskPayload,
  type ReplayWorkflowPayload,
  type TaskLogEmitter,
} from "./replay_engine.js";

// Ensure stdout remains 100% pure newline-delimited JSON-RPC 2.0
console.log = (...args: unknown[]) => {
  process.stderr.write(`[sidecar] ${args.map(String).join(" ")}\n`);
};
console.info = console.log;
console.warn = console.log;

interface JsonRpcMessage {
  jsonrpc: "2.0";
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { code: number; message: string };
}

const pendingHostCalls = new Map<
  string,
  {
    resolve: (val: unknown) => void;
    reject: (err: Error) => void;
  }
>();

function writeStdoutJson(payload: JsonRpcMessage): void {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function sendHostRpc(
  method: string,
  params: Record<string, unknown>,
): Promise<unknown> {
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    pendingHostCalls.set(id, { resolve, reject });
    writeStdoutJson({
      jsonrpc: "2.0",
      id,
      method,
      params,
    });
  });
}

const emitLog: TaskLogEmitter = (runId, level, source, message) => {
  writeStdoutJson({
    jsonrpc: "2.0",
    method: "task/log",
    params: {
      runId,
      timestamp: new Date().toISOString(),
      level,
      source,
      message,
    },
  });
};

async function handleHostRequest(msg: JsonRpcMessage): Promise<void> {
  const id = msg.id ?? null;
  const method = msg.method ?? "";
  const params = msg.params ?? {};

  try {
    let result: unknown;
    switch (method) {
      case "task/execute": {
        result = await executeNewTask(
          params as unknown as ExecuteTaskPayload,
          sendHostRpc,
          emitLog,
        );
        break;
      }
      case "workflow/replay": {
        result = await replayWorkflow(
          params as unknown as ReplayWorkflowPayload,
          sendHostRpc,
          emitLog,
        );
        break;
      }
      case "profile/manualLogin": {
        const executablePath = String(params.executablePath ?? "");
        const profile = params.profile as Omit<ProfileLaunchConfig, "headless">;
        const startUrl = String(params.startUrl ?? "https://accounts.google.com");
        const storageStatePath =
          typeof params.storageStatePath === "string" ? params.storageStatePath : undefined;
        await openManualLoginWindow(executablePath, profile, startUrl, storageStatePath);
        result = { closed: true };
        break;
      }
      case "browser/openUrl": {
        const executablePath = String(params.executablePath ?? "");
        const profile = params.profile as Omit<ProfileLaunchConfig, "headless">;
        const url = String(params.url ?? "https://google.com");
        const adBlock = params.adBlock !== false;
        const incognito = Boolean(params.incognito);
        await openBrowserUrl(executablePath, profile, url, adBlock, incognito);
        result = { closed: true };
        break;
      }
      default: {
        writeStdoutJson({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Unknown method: ${method}` },
        });
        return;
      }
    }

    writeStdoutJson({
      jsonrpc: "2.0",
      id,
      result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    writeStdoutJson({
      jsonrpc: "2.0",
      id,
      error: { code: -32000, message },
    });
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let msg: JsonRpcMessage;
  try {
    msg = JSON.parse(trimmed) as JsonRpcMessage;
  } catch (err) {
    process.stderr.write(`[sidecar] Invalid JSON input: ${String(err)}\n`);
    return;
  }

  // Response to a sidecar -> Rust host request (e.g. vault/getCredential)
  if (!msg.method && msg.id !== undefined && msg.id !== null) {
    const key = String(msg.id);
    const pending = pendingHostCalls.get(key);
    if (pending) {
      pendingHostCalls.delete(key);
      if (msg.error) {
        pending.reject(new Error(msg.error.message));
      } else {
        pending.resolve(msg.result);
      }
    }
    return;
  }

  // Request from Rust host -> sidecar
  if (msg.method) {
    void handleHostRequest(msg);
  }
});

rl.on("close", () => {
  process.exit(0);
});
