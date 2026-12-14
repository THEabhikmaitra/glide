#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const tasksPath =
  args.find((a) => !a.startsWith("--")) ??
  path.resolve(import.meta.dirname, "sample_tasks.json");
const glideBin = process.env.GLIDE_BIN ?? "glide.exe";
const provider = process.env.GLIDE_PROVIDER ?? "ollama";
const model = process.env.GLIDE_MODEL ?? "qwen2.5:7b";
const mcpUrl = process.env.GLIDE_MCP_URL ?? "http://127.0.0.1:41920/mcp";

const tasks = JSON.parse(fs.readFileSync(tasksPath, "utf-8"));

function median(nums) {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? Math.round((s[mid - 1] + s[mid]) / 2) : s[mid];
}

async function replayViaMcp(workflowId) {
  const resp = await fetch(mcpUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: workflowId,
      method: "tools/call",
      params: {
        name: "replay_workflow",
        arguments: { workflow_id: workflowId, mode: "auto" },
      },
    }),
  });
  const payload = await resp.json();
  const txt = payload?.result?.content?.[0]?.text ?? "{}";
  return JSON.parse(txt);
}

const report = [];
for (const task of tasks) {
  const coldStart = Date.now();
  let coldResult = { success: false, tokensUsed: 0, workflowId: null, output: null, error: null };
  try {
    const out = execFileSync(
      glideBin,
      [
        "exec",
        task.goal,
        "--url",
        task.url,
        "--provider",
        provider,
        "--model",
        model,
      ],
      { encoding: "utf-8", timeout: 120_000 },
    );
    coldResult = JSON.parse(out);
  } catch (err) {
    coldResult.error = err instanceof Error ? err.message : String(err);
  }
  const coldMs = Date.now() - coldStart;

  const assertion = new RegExp(task.assertRegex, "i");
  const coldPass =
    Boolean(coldResult.success) &&
    assertion.test(JSON.stringify(coldResult.output ?? ""));

  let warmPass = false;
  let warmMs = 0;
  let warmTokens = 0;
  let warmSaved = 0;
  if (coldPass && coldResult.workflowId) {
    const warmStart = Date.now();
    try {
      const warmRes = await replayViaMcp(coldResult.workflowId);
      warmMs = Date.now() - warmStart;
      warmTokens = warmRes.tokensUsed ?? 0;
      warmSaved = warmRes.tokensSaved ?? 0;
      warmPass =
        Boolean(warmRes.success) &&
        warmTokens === 0 &&
        assertion.test(JSON.stringify(warmRes.output ?? ""));
    } catch {
      warmMs = Date.now() - warmStart;
    }
  }

  report.push({
    id: task.id,
    suite: task.suite,
    coldPass,
    coldMs,
    coldTokens: coldResult.tokensUsed ?? 0,
    warmPass,
    warmMs,
    warmTokens,
    warmSaved,
    error: coldResult.error ?? null,
  });
}

const coldPassCount = report.filter((r) => r.coldPass).length;
const warmPassCount = report.filter((r) => r.warmPass).length;
const summary = {
  total: report.length,
  coldPassRate: Number(((coldPassCount / Math.max(report.length, 1)) * 100).toFixed(1)),
  warmZeroTokenPassRate: Number(
    ((warmPassCount / Math.max(report.length, 1)) * 100).toFixed(1),
  ),
  medianColdMs: median(report.map((r) => r.coldMs)),
  medianWarmMs: median(report.filter((r) => r.warmMs > 0).map((r) => r.warmMs)),
  totalTokensSavedOnWarm: report.reduce((acc, r) => acc + r.warmSaved, 0),
  tasks: report,
};

const outPath = path.resolve(import.meta.dirname, "results.json");
fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
