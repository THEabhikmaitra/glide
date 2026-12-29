import type { Page } from "patchright";
import { performBlindAutofill, type HostRpcCaller } from "./blind_autofill.js";
import {
  generateNextAgentStep,
  generatePatchrightPlan,
  type LlmConfig,
} from "./llm_router.js";
import { NetworkSniffer, replayCapturedApi } from "./network_sniffer.js";
import {
  launchProfileContext,
  runPreFlightHealthCheck,
  type ProfileLaunchConfig,
} from "./profile_runner.js";
import { executeSandboxedScript, validateScriptSafety } from "./safety.js";

export type TaskLogEmitter = (
  runId: string,
  level: "info" | "warn" | "error" | "success",
  source: "sidecar" | "llm" | "network",
  message: string,
) => void;

export type TaskFrameEmitter = (
  runId: string,
  imageBase64: string,
  url: string,
  cursorX: number,
  cursorY: number,
  action?: string,
) => void;

interface ActiveRunEntry {
  cancelled: boolean;
  controller: AbortController;
  close?: () => Promise<void>;
}

const activeRuns = new Map<string, ActiveRunEntry>();

class TaskCancelledError extends Error {
  constructor(message = "Task cancelled by user.") {
    super(message);
    this.name = "TaskCancelledError";
  }
}

export function cancelRun(runId?: string): { cancelled: boolean; runIds: string[] } {
  const targets = runId && runId.trim()
    ? (activeRuns.has(runId.trim()) ? [runId.trim()] : [])
    : Array.from(activeRuns.keys());

  for (const id of targets) {
    const entry = activeRuns.get(id);
    if (!entry) continue;
    entry.cancelled = true;
    entry.controller.abort();
    if (entry.close) {
      void entry.close().catch(() => {});
    }
  }
  return { cancelled: targets.length > 0, runIds: targets };
}

function throwIfCancelled(runId: string): void {
  if (activeRuns.get(runId)?.cancelled) {
    throw new TaskCancelledError();
  }
}

function startFrameStreamer(
  page: Page,
  runId: string,
  emitFrame: TaskFrameEmitter | undefined,
  getAction: () => string,
): () => void {
  if (!emitFrame) return () => {};
  let stopped = false;
  let inFlight = false;
  let tick = 0;

  const waypoints = [
    { x: 24, y: 32 },
    { x: 58, y: 26 },
    { x: 46, y: 54 },
    { x: 72, y: 62 },
    { x: 30, y: 68 },
    { x: 52, y: 38 },
  ];

  const captureOnce = async () => {
    if (stopped || inFlight || activeRuns.get(runId)?.cancelled) return;
    inFlight = true;
    try {
      const buf = await page.screenshot({
        type: "jpeg",
        quality: 45,
        timeout: 2_500,
      });
      if (!stopped && !activeRuns.get(runId)?.cancelled) {
        const pt = waypoints[tick % waypoints.length];
        tick++;
        emitFrame(runId, buf.toString("base64"), page.url(), pt.x, pt.y, getAction());
      }
    } catch {
      // Page may be navigating or closing; skip frame.
    } finally {
      inFlight = false;
    }
  };

  void captureOnce();
  const timer = setInterval(() => {
    void captureOnce();
  }, 1_100);
  timer.unref?.();

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

export type SafetyMode = "autonomous" | "guard";

export interface ExecutionOptions {
  adBlock?: boolean;
  autoSubmitAfterAutofill?: boolean;
  visualBrowse?: boolean;
  xhrSniffer?: boolean;
  captchaHandoff?: boolean;
}

export interface ExecuteTaskPayload {
  runId: string;
  executablePath: string;
  safetyMode?: SafetyMode;
  memoryContext?: string;
  options?: ExecutionOptions;
  profile: ProfileLaunchConfig;
  task: {
    prompt: string;
    startUrl: string;
  };
  llm: LlmConfig;
}

export interface ReplayWorkflowPayload {
  runId: string;
  executablePath: string;
  mode: "auto" | "dom" | "api";
  safetyMode?: SafetyMode;
  memoryContext?: string;
  options?: ExecutionOptions;
  profile: ProfileLaunchConfig;
  workflow: {
    id: string;
    name: string;
    prompt: string;
    startUrl: string;
    cachedJsScript?: string | null;
    capturedApiJson?: string | null;
  };
  llm: LlmConfig;
}

export interface TaskExecutionResult {
  runId: string;
  success: boolean;
  mode: "0-token-dom" | "0-token-api" | "llm-guided" | "manual-login";
  tokensUsed: number;
  tokensSaved: number;
  output: unknown;
  cachedJsScript: string | null;
  capturedApiJson: string | null;
  learnedNote?: string | null;
  apiPromoted?: boolean;
  durationMs?: number;
  error: string | null;
  workflowId: string | null;
}

const ESTIMATED_BASELINE_LLM_TOKENS = 1850;
const MAX_MULTI_TURN_STEPS = 8;
const HITL_SENSITIVE_PATTERN =
  /\b(pay|checkout|purchase|order|send|submit|delete|remove|transfer|wire|confirm)\b/gi;
const HANDOFF_CHALLENGE_PATTERN =
  /\b(captcha|verify you are human|cloudflare|turnstile|two-factor|2fa|security key|passkey|hardware token)\b/i;

class HitlDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HitlDeniedError";
  }
}

async function enforceHitlSafetyGate(
  safetyMode: SafetyMode | undefined,
  runId: string,
  actionSummary: string,
  contentToInspect: string,
  targetUrl: string,
  callHost: HostRpcCaller,
  emitLog: TaskLogEmitter,
): Promise<void> {
  if (safetyMode !== "guard") return;
  const matches = Array.from(
    new Set(
      (contentToInspect.match(HITL_SENSITIVE_PATTERN) ?? []).map((w) =>
        w.toLowerCase(),
      ),
    ),
  );
  if (matches.length === 0) return;

  emitLog(
    runId,
    "warn",
    "sidecar",
    `HITL Guard Mode triggered on [${matches.join(", ")}] — awaiting human approval...`,
  );

  const resp = (await callHost("hitl/requestApproval", {
    runId,
    actionSummary,
    matchedKeywords: matches,
    targetUrl,
  })) as { approved?: boolean } | null;

  if (!resp?.approved) {
    throw new HitlDeniedError(
      `Blocked by HITL Guard: action [${matches.join(", ")}] was denied or timed out.`,
    );
  }
  emitLog(runId, "success", "sidecar", "HITL Guard approved sensitive action.");
}

async function runCompiledScript(
  page: Page,
  script: string,
  runId: string,
  callHost: HostRpcCaller,
  emitLog: TaskLogEmitter,
  autoSubmit = false,
): Promise<unknown> {
  const autofillHelper = async (domain: string): Promise<boolean> => {
    emitLog(runId, "info", "sidecar", `Blind autofill requested for domain '${domain}'`);
    const ok = await performBlindAutofill(page, domain, runId, callHost, {
      autoSubmit,
    });
    if (!ok) {
      emitLog(runId, "warn", "sidecar", `No stored vault credential matched '${domain}'`);
    } else {
      emitLog(runId, "success", "sidecar", `Injected DPAPI credential into DOM for '${domain}'`);
    }
    return ok;
  };

  const logHelper = (msg: string) => {
    emitLog(runId, "info", "sidecar", String(msg));
  };

  return await executeSandboxedScript(page, script, {
    autofill: autofillHelper,
    log: logHelper,
  });
}

async function captureAriaSnapshot(page: Page): Promise<string> {
  return await page.locator("body").ariaSnapshot();
}

async function captureVisionFallback(
  page: Page,
  provider: LlmConfig["provider"],
  ariaYaml: string,
  hadError: boolean,
): Promise<string | undefined> {
  if (provider === "ollama") return undefined;
  if (!hadError && ariaYaml.trim().length >= 140) return undefined;
  try {
    const buf = await page.screenshot({ type: "jpeg", quality: 55 });
    return buf.toString("base64");
  } catch {
    return undefined;
  }
}

async function assertNoChallengeOrExportHandoff(
  ariaYaml: string,
  profile: ProfileLaunchConfig,
  launched: { context: { storageState: () => Promise<unknown> }; page: Page },
  opts: {
    runId: string;
    startUrl: string;
    prompt: string;
    callHost: HostRpcCaller;
    emitLog: TaskLogEmitter;
  },
): Promise<void> {
  const challengeMatch = HANDOFF_CHALLENGE_PATTERN.exec(ariaYaml);
  if (!challengeMatch || !profile.headless) return;
  const reason = `Human intervention required (${challengeMatch[0]})`;
  opts.emitLog(
    opts.runId,
    "warn",
    "sidecar",
    `${reason} — exporting Cloud->Local Handoff bundle`,
  );
  const stateObj = await launched.context
    .storageState()
    .catch(() => ({ cookies: [], origins: [] }));
  await opts
    .callHost("handoff/export", {
      runId: opts.runId,
      profileId: profile.id,
      startUrl: opts.startUrl,
      currentUrl: launched.page.url(),
      prompt: opts.prompt,
      reason,
      stateJson: JSON.stringify(stateObj),
    })
    .catch(() => {});
  throw new Error(`${reason}. Click 'Resume Locally' in Glide Console.`);
}

export async function executeNewTask(
  payload: ExecuteTaskPayload,
  callHost: HostRpcCaller,
  emitLog: TaskLogEmitter,
  emitFrame?: TaskFrameEmitter,
): Promise<TaskExecutionResult> {
  const startedAt = Date.now();
  const { runId, executablePath, profile, task, llm } = payload;
  const sniffer = new NetworkSniffer();
  const runEntry: ActiveRunEntry = {
    cancelled: false,
    controller: new AbortController(),
  };
  activeRuns.set(runId, runEntry);
  let currentAction = `Opening ${task.startUrl}`;
  let stopFrames = () => {};

  emitLog(
    runId,
    "info",
    "sidecar",
    `Launching isolated context '${profile.id}'${profile.hiddenDesktop ? " (Win32 Hidden Desktop)" : ""}`,
  );
  const launched = await launchProfileContext(executablePath, {
    ...profile,
    adBlock: payload.options?.adBlock ?? profile.adBlock ?? true,
  });
  runEntry.close = () => launched.close();
  if (runEntry.cancelled) {
    await launched.close().catch(() => {});
    activeRuns.delete(runId);
    throw new TaskCancelledError();
  }
  stopFrames = startFrameStreamer(launched.page, runId, emitFrame, () => currentAction);
  const health = await runPreFlightHealthCheck(launched.page, profile.proxyUrl);
  emitLog(
    runId,
    health.webdriverOk && health.proxyReachable ? "info" : "warn",
    "sidecar",
    `Health Check: webdriver=${health.webdriverOk ? "false(ok)" : "true(leaked)"}, webrtc=protected, tz=${health.timezone}${
      profile.proxyUrl
        ? `, proxyIp=${health.proxyIp ?? "unreachable"}`
        : ""
    }`,
  );
  if (profile.proxyUrl && !health.proxyReachable) {
    await launched.close();
    throw new Error("Pre-flight proxy health check failed: configured proxy unreachable.");
  }
  if (payload.options?.xhrSniffer !== false) {
    sniffer.attach(launched.page);
  }
  const allowAutoSubmit =
    Boolean(payload.options?.autoSubmitAfterAutofill) &&
    payload.safetyMode !== "guard";

  try {
    const rawStart = (task.startUrl ?? "").trim();
    const safeStartUrl = rawStart
      ? /^https?:\/\//i.test(rawStart)
        ? rawStart
        : `https://${rawStart}`
      : "https://example.com";
    emitLog(runId, "info", "sidecar", `Navigating to ${safeStartUrl}`);
    await launched.page.goto(safeStartUrl, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });

    const compiledSteps: string[] = [];
    const stepSummaries: string[] = [];
    let totalTokens = 0;
    let lastOutput: unknown = null;
    let learnedNote: string | null = null;
    let lastError: string | undefined;

    for (let stepIdx = 0; stepIdx < MAX_MULTI_TURN_STEPS; stepIdx++) {
      throwIfCancelled(runId);
      currentAction = `Observing step ${stepIdx + 1}/${MAX_MULTI_TURN_STEPS}`;
      emitLog(
        runId,
        "info",
        "sidecar",
        `Step ${stepIdx + 1}/${MAX_MULTI_TURN_STEPS}: observing locator('body').ariaSnapshot()`,
      );
      const ariaYaml = await captureAriaSnapshot(launched.page);
      throwIfCancelled(runId);
      if (payload.options?.captchaHandoff !== false) {
        await assertNoChallengeOrExportHandoff(ariaYaml, profile, launched, {
          runId,
          startUrl: task.startUrl,
          prompt: task.prompt,
          callHost,
          emitLog,
        });
      }
      const screenshotBase64 =
        payload.options?.visualBrowse !== false
          ? await captureVisionFallback(
              launched.page,
              llm.provider,
              ariaYaml,
              Boolean(lastError),
            )
          : undefined;
      if (screenshotBase64) {
        emitLog(runId, "info", "sidecar", "Attached JPEG vision fallback snapshot");
      }

      emitLog(
        runId,
        "info",
        "llm",
        `Planning step ${stepIdx + 1} via ${llm.provider}/${llm.model}`,
      );
      currentAction = `Planning step ${stepIdx + 1} (${llm.model})`;
      const step = await generateNextAgentStep(llm, {
        prompt: task.prompt,
        currentUrl: launched.page.url(),
        ariaSnapshotYaml: ariaYaml,
        screenshotBase64,
        stepIndex: stepIdx,
        maxSteps: MAX_MULTI_TURN_STEPS,
        previousSteps: stepSummaries,
        memoryContext: payload.memoryContext,
        previousError: lastError,
        signal: runEntry.controller.signal,
      });
      throwIfCancelled(runId);
      currentAction = step.summary;

      totalTokens += step.tokensUsed;
      if (step.modelFallbackNotice) {
        emitLog(runId, "warn", "llm", step.modelFallbackNotice);
      }
      if (step.learnedNote) {
        learnedNote = step.learnedNote;
      }

      validateScriptSafety(step.stepScript);

      await enforceHitlSafetyGate(
        payload.safetyMode,
        runId,
        step.summary,
        `${task.prompt}\n${step.stepScript}`,
        launched.page.url(),
        callHost,
        emitLog,
      );

      try {
        lastOutput = await runCompiledScript(
          launched.page,
          step.stepScript,
          runId,
          callHost,
          emitLog,
          allowAutoSubmit,
        );
        compiledSteps.push(step.stepScript);
        stepSummaries.push(`${stepIdx + 1}. ${step.summary}`);
        lastError = undefined;
        emitLog(
          runId,
          "success",
          "llm",
          `Step ${stepIdx + 1} OK (${step.tokensUsed} tok): ${step.summary}`,
        );

        await launched.page.waitForLoadState("domcontentloaded", { timeout: 5_000 }).catch(() => {});

        if (step.done) {
          break;
        }
      } catch (stepErr) {
        if (stepErr instanceof HitlDeniedError || stepErr instanceof TaskCancelledError) {
          throw stepErr;
        }
        if (runEntry.cancelled) {
          throw new TaskCancelledError();
        }
        lastError = stepErr instanceof Error ? stepErr.message : String(stepErr);
        emitLog(
          runId,
          "warn",
          "sidecar",
          `Step ${stepIdx + 1} error (${lastError}); retrying with fresh snapshot`,
        );
        if (stepIdx === MAX_MULTI_TURN_STEPS - 1) {
          throw stepErr;
        }
      }
    }

    await launched.page.waitForTimeout(800);
    const capturedApiJson = sniffer.exportCapturedJson();
    if (capturedApiJson) {
      emitLog(
        runId,
        "success",
        "network",
        "Captured XHR/GraphQL API endpoint(s) for 0-token replay",
      );
    }

    return {
      runId,
      success: true,
      mode: "llm-guided",
      tokensUsed: totalTokens,
      tokensSaved: 0,
      output: lastOutput ?? { status: "completed", url: launched.page.url() },
      cachedJsScript: compiledSteps.join("\n\n"),
      capturedApiJson,
      learnedNote,
      apiPromoted: Boolean(capturedApiJson),
      durationMs: Date.now() - startedAt,
      error: null,
      workflowId: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    emitLog(runId, "error", "sidecar", `Task failed: ${message}`);
    return {
      runId,
      success: false,
      mode: "llm-guided",
      tokensUsed: 0,
      tokensSaved: 0,
      output: null,
      cachedJsScript: null,
      capturedApiJson: null,
      error: message,
      workflowId: null,
    };
  } finally {
    stopFrames();
    sniffer.detach();
    activeRuns.delete(runId);
    await launched.close().catch(() => {});
  }
}

export async function replayWorkflow(
  payload: ReplayWorkflowPayload,
  callHost: HostRpcCaller,
  emitLog: TaskLogEmitter,
  emitFrame?: TaskFrameEmitter,
): Promise<TaskExecutionResult> {
  const startedAt = Date.now();
  const { runId, executablePath, mode, profile, workflow, llm } = payload;
  const runEntry: ActiveRunEntry = {
    cancelled: false,
    controller: new AbortController(),
  };
  activeRuns.set(runId, runEntry);
  let currentAction = `Replaying '${workflow.name}'`;
  let stopFrames = () => {};

  // 1. Direct 0-token XHR/GraphQL API replay (with live profile cookies if needed)
  if ((mode === "api" || mode === "auto") && workflow.capturedApiJson) {
    try {
      await enforceHitlSafetyGate(
        payload.safetyMode,
        runId,
        `Direct API replay for '${workflow.name}'`,
        `${workflow.prompt}\n${workflow.capturedApiJson}`,
        workflow.startUrl,
        callHost,
        emitLog,
      );
      emitLog(
        runId,
        "info",
        "network",
        `Attempting 0-token direct API replay for '${workflow.name}'`,
      );
      let apiRes = await replayCapturedApi(workflow.capturedApiJson);
      if (!apiRes.ok) {
        // Retry once with profile's live cookie jar via headless context.request
        const cookieCtx = await launchProfileContext(executablePath, {
          ...profile,
          headless: true,
        });
        try {
          apiRes = await replayCapturedApi(
            workflow.capturedApiJson,
            cookieCtx.context,
          );
        } finally {
          await cookieCtx.close();
        }
      }
      if (apiRes.ok) {
        const dur = Date.now() - startedAt;
        emitLog(
          runId,
          "success",
          "network",
          `0-token API replay succeeded in ${dur}ms (${apiRes.results.length} endpoint(s))`,
        );
        return {
          runId,
          success: true,
          mode: "0-token-api",
          tokensUsed: 0,
          tokensSaved: ESTIMATED_BASELINE_LLM_TOKENS,
          output: apiRes.results,
          cachedJsScript: workflow.cachedJsScript ?? null,
          capturedApiJson: workflow.capturedApiJson,
          apiPromoted: true,
          durationMs: dur,
          error: null,
          workflowId: workflow.id,
        };
      }
      emitLog(runId, "warn", "network", "API replay returned non-2xx; falling back to DOM replay");
    } catch (err) {
      if (err instanceof HitlDeniedError) {
        return {
          runId,
          success: false,
          mode: "0-token-api",
          tokensUsed: 0,
          tokensSaved: 0,
          output: null,
          cachedJsScript: workflow.cachedJsScript ?? null,
          capturedApiJson: workflow.capturedApiJson ?? null,
          error: err.message,
          workflowId: workflow.id,
        };
      }
      const msg = err instanceof Error ? err.message : String(err);
      emitLog(runId, "warn", "network", `Direct API replay fallback (${msg})`);
    }
  }

  // 2. Fast 0-token sandboxed DOM script replay (with self-healing on UI drift)
  const sniffer = new NetworkSniffer();
  const launched = await launchProfileContext(executablePath, {
    ...profile,
    adBlock: payload.options?.adBlock ?? profile.adBlock ?? true,
  });
  runEntry.close = () => launched.close();
  if (runEntry.cancelled) {
    await launched.close().catch(() => {});
    activeRuns.delete(runId);
    throw new TaskCancelledError();
  }
  stopFrames = startFrameStreamer(launched.page, runId, emitFrame, () => currentAction);
  const health = await runPreFlightHealthCheck(launched.page, profile.proxyUrl);
  emitLog(
    runId,
    health.webdriverOk && health.proxyReachable ? "info" : "warn",
    "sidecar",
    `Health Check: webdriver=${health.webdriverOk ? "false(ok)" : "true(leaked)"}, webrtc=protected, tz=${health.timezone}`,
  );
  if (payload.options?.xhrSniffer !== false) {
    sniffer.attach(launched.page);
  }
  const allowAutoSubmit =
    Boolean(payload.options?.autoSubmitAfterAutofill) &&
    payload.safetyMode !== "guard";

  try {
    await launched.page.goto(workflow.startUrl, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });

    if (workflow.cachedJsScript && (mode === "auto" || mode === "dom")) {
      try {
        validateScriptSafety(workflow.cachedJsScript);
        await enforceHitlSafetyGate(
          payload.safetyMode,
          runId,
          `0-token DOM replay for '${workflow.name}'`,
          `${workflow.prompt}\n${workflow.cachedJsScript}`,
          launched.page.url(),
          callHost,
          emitLog,
        );
        emitLog(
          runId,
          "info",
          "sidecar",
          `Executing cached 0-token DOM script for '${workflow.name}'`,
        );
        const out = await runCompiledScript(
          launched.page,
          workflow.cachedJsScript,
          runId,
          callHost,
          emitLog,
          allowAutoSubmit,
        );
        await launched.page.waitForTimeout(500);
        const refreshedApi = sniffer.exportCapturedJson();
        emitLog(runId, "success", "sidecar", "0-token DOM replay succeeded");
        return {
          runId,
          success: true,
          mode: "0-token-dom",
          tokensUsed: 0,
          tokensSaved: ESTIMATED_BASELINE_LLM_TOKENS,
          output: out ?? { status: "replayed", url: launched.page.url() },
          cachedJsScript: workflow.cachedJsScript,
          capturedApiJson: refreshedApi ?? workflow.capturedApiJson ?? null,
          apiPromoted: Boolean(refreshedApi ?? workflow.capturedApiJson),
          durationMs: Date.now() - startedAt,
          error: null,
          workflowId: workflow.id,
        };
      } catch (driftErr) {
        if (driftErr instanceof HitlDeniedError) {
          throw driftErr;
        }
        const msg = driftErr instanceof Error ? driftErr.message : String(driftErr);
        emitLog(
          runId,
          "warn",
          "sidecar",
          `UI drift detected (${msg}); self-healing with ariaSnapshot() + vision fallback`,
        );

        const ariaYaml = await captureAriaSnapshot(launched.page);
        if (payload.options?.captchaHandoff !== false) {
          await assertNoChallengeOrExportHandoff(ariaYaml, profile, launched, {
            runId,
            startUrl: workflow.startUrl,
            prompt: workflow.prompt,
            callHost,
            emitLog,
          });
        }
        const screenshotBase64 =
          payload.options?.visualBrowse !== false
            ? await captureVisionFallback(
                launched.page,
                llm.provider,
                ariaYaml,
                true,
              )
            : undefined;
        const healed = await generatePatchrightPlan(llm, {
          prompt: workflow.prompt,
          currentUrl: launched.page.url(),
          ariaSnapshotYaml: ariaYaml,
          screenshotBase64,
          memoryContext: payload.memoryContext,
          previousError: msg,
        });

        if (healed.modelFallbackNotice) {
          emitLog(runId, "warn", "llm", healed.modelFallbackNotice);
        }

        validateScriptSafety(healed.script);
        await enforceHitlSafetyGate(
          payload.safetyMode,
          runId,
          healed.summary,
          `${workflow.prompt}\n${healed.script}`,
          launched.page.url(),
          callHost,
          emitLog,
        );

        const healedOut = await runCompiledScript(
          launched.page,
          healed.script,
          runId,
          callHost,
          emitLog,
          allowAutoSubmit,
        );
        const capturedApiJson = sniffer.exportCapturedJson();

        return {
          runId,
          success: true,
          mode: "llm-guided",
          tokensUsed: healed.tokensUsed,
          tokensSaved: 0,
          output: healedOut ?? { status: "healed", url: launched.page.url() },
          cachedJsScript: healed.script,
          capturedApiJson: capturedApiJson ?? workflow.capturedApiJson ?? null,
          learnedNote: healed.learnedNote,
          error: null,
          workflowId: workflow.id,
        };
      }
    }

    // No cached script yet -> compile via LLM
    const ariaYaml = await captureAriaSnapshot(launched.page);
    const screenshotBase64 =
      payload.options?.visualBrowse !== false
        ? await captureVisionFallback(
            launched.page,
            llm.provider,
            ariaYaml,
            false,
          )
        : undefined;
    const compiled = await generatePatchrightPlan(llm, {
      prompt: workflow.prompt,
      currentUrl: launched.page.url(),
      ariaSnapshotYaml: ariaYaml,
      screenshotBase64,
      memoryContext: payload.memoryContext,
    });
    validateScriptSafety(compiled.script);
    await enforceHitlSafetyGate(
      payload.safetyMode,
      runId,
      compiled.summary,
      `${workflow.prompt}\n${compiled.script}`,
      launched.page.url(),
      callHost,
      emitLog,
    );
    const out = await runCompiledScript(
      launched.page,
      compiled.script,
      runId,
      callHost,
      emitLog,
      allowAutoSubmit,
    );
    const capturedApiJson = sniffer.exportCapturedJson();

    return {
      runId,
      success: true,
      mode: "llm-guided",
      tokensUsed: compiled.tokensUsed,
      tokensSaved: 0,
      output: out ?? { status: "compiled", url: launched.page.url() },
      cachedJsScript: compiled.script,
      capturedApiJson: capturedApiJson ?? workflow.capturedApiJson ?? null,
      learnedNote: compiled.learnedNote,
      error: null,
      workflowId: workflow.id,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emitLog(runId, "error", "sidecar", `Workflow replay failed: ${msg}`);
    return {
      runId,
      success: false,
      mode: "0-token-dom",
      tokensUsed: 0,
      tokensSaved: 0,
      output: null,
      cachedJsScript: workflow.cachedJsScript ?? null,
      capturedApiJson: workflow.capturedApiJson ?? null,
      error: msg,
      workflowId: workflow.id,
    };
  } finally {
    stopFrames();
    sniffer.detach();
    activeRuns.delete(runId);
    await launched.close().catch(() => {});
  }
}
