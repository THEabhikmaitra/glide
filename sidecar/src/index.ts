import readline from "node:readline";
import crypto from "node:crypto";
import {
  openBrowserUrl,
  openManualLoginWindow,
  type ProfileLaunchConfig,
} from "./profile_runner.js";
import {
  cancelRun,
  executeNewTask,
  replayWorkflow,
  type ExecuteTaskPayload,
  type ReplayWorkflowPayload,
  type TaskFrameEmitter,
  type TaskLogEmitter,
} from "./replay_engine.js";

// Ensure stdout remains 100% pure newline-delimited JSON-RPC 2.0
console.log = (...args: unknown[]) => {
  process.stderr.write(`[sidecar] ${args.map(String).join(" ")}\n`);
};
console.info = console.log;
console.warn = console.log;

// Capture uncaught exceptions and unhandled rejections so the sidecar
// does not silently crash — report them to the Rust host via stderr and
// attempt a graceful shutdown instead of an abrupt process exit.
process.on("uncaughtException", (err) => {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(
    `[sidecar] FATAL uncaughtException: ${message}\n${err instanceof Error ? err.stack ?? "" : ""}\n`,
  );
  try {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        method: "task/log",
        params: {
          runId: "sidecar",
          timestamp: new Date().toISOString(),
          level: "error",
          source: "sidecar",
          message: `Sidecar crashed: ${message}`,
        },
      }) + "\n",
    );
  } catch {
    // stdout may be broken; ignore
  }
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  process.stderr.write(
    `[sidecar] FATAL unhandledRejection: ${message}\n${reason instanceof Error ? reason.stack ?? "" : ""}\n`,
  );
  try {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        method: "task/log",
        params: {
          runId: "sidecar",
          timestamp: new Date().toISOString(),
          level: "error",
          source: "sidecar",
          message: `Sidecar unhandled rejection: ${message}`,
        },
      }) + "\n",
    );
  } catch {
    // stdout may be broken; ignore
  }
  // Do not exit immediately — let in-flight requests finish, but log the error.
});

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
    timer: NodeJS.Timeout;
  }
>();

const HOST_RPC_TIMEOUT_MS = 30_000;

function writeStdoutJson(payload: JsonRpcMessage): void {
  try {
    process.stdout.write(`${JSON.stringify(payload)}\n`);
  } catch {
    // stdout pipe may be broken (EPIPE); swallow so we don't crash
  }
}

function sendHostRpc(
  method: string,
  params: Record<string, unknown>,
): Promise<unknown> {
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingHostCalls.delete(id);
      reject(new Error(`Host RPC timeout: ${method}`));
    }, HOST_RPC_TIMEOUT_MS);
    // Ensure the timer does not keep the process alive
    timer.unref?.();
    pendingHostCalls.set(id, { resolve, reject, timer });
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

const emitFrame: TaskFrameEmitter = (
  runId,
  imageBase64,
  url,
  cursorX,
  cursorY,
  action,
) => {
  writeStdoutJson({
    jsonrpc: "2.0",
    method: "task/frame",
    params: {
      runId,
      timestamp: new Date().toISOString(),
      imageBase64,
      url,
      cursorX,
      cursorY,
      action: action ?? "",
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
          emitFrame,
        );
        break;
      }
      case "task/cancel": {
        const runId = typeof params.runId === "string" ? params.runId : undefined;
        result = cancelRun(runId);
        break;
      }
      case "workflow/replay": {
        result = await replayWorkflow(
          params as unknown as ReplayWorkflowPayload,
          sendHostRpc,
          emitLog,
          emitFrame,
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
      clearTimeout(pending.timer);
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
  process.stderr.write("[sidecar] stdin closed by host\n");
  // Reject any pending host RPC calls since the host is gone
  for (const [key, pending] of pendingHostCalls) {
    pendingHostCalls.delete(key);
    clearTimeout(pending.timer);
    pending.reject(new Error("Sidecar stdin closed by host"));
  }
  // Allow a brief flush window before exiting
  setTimeout(() => process.exit(0), 500).unref?.();
});
