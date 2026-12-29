// Strip ANSI terminal escape sequences (e.g. Playwright/Patchright call logs).
export function stripAnsi(text: string): string {
  return text.replace(/\x1b\[[0-9;]*m/g, "").replace(/\u001b\[[0-9;]*m/g, "").replace(/\[[0-9;]{1,4}m/g, "");
}

export interface FriendlyError {
  title: string;
  message: string;
  actionHint?: string;
  actionKind?: "vault_keys" | "ollama" | "open_window" | "retry";
}

export function toFriendlyError(raw: unknown): FriendlyError {
  const cleaned = stripAnsi(raw instanceof Error ? raw.message : String(raw ?? "")).trim();
  const lower = cleaned.toLowerCase();

  if (!cleaned) {
    return {
      title: "Something went wrong",
      message: "Glide could not finish this action. Please try again.",
      actionKind: "retry",
    };
  }

  if (/401|missing authentication|missing api key|no byok api key|invalid api key|unauthorized/.test(lower)) {
    return {
      title: "AI API key missing or invalid",
      message: "Your AI provider rejected the request because no valid API key is saved.",
      actionHint: "Open Vault & Triggers → API Keys to add a working key, or switch to free local Ollama.",
      actionKind: "vault_keys",
    };
  }

  if (/cannot navigate to invalid url|navigating to ""|invalid url/.test(lower)) {
    return {
      title: "Missing or invalid website address",
      message: "Glide needs a valid website link like https://example.com before starting this task.",
      actionHint: "Type a website URL (or leave it on the default page) and try again.",
    };
  }

  if (/already exists/.test(lower) && /webview/.test(lower)) {
    return {
      title: "Page view is still loading",
      message: "This tab's embedded page is finishing setup. Refreshing usually fixes it immediately.",
      actionHint: "Click Retry or open the site in its own window.",
      actionKind: "retry",
    };
  }

  if (/econnrefused|11434|ollama unreachable|connection refused/.test(lower)) {
    return {
      title: "Local AI (Ollama) isn't running",
      message: "Glide tried to reach Ollama on your computer, but it isn't started yet.",
      actionHint: "Start Ollama on your PC, or pick a cloud AI provider with an API key.",
      actionKind: "ollama",
    };
  }

  if (/sidecar process exited|sidecar is not running|response channel dropped/.test(lower)) {
    return {
      title: "Automation helper stopped unexpectedly",
      message: "Glide's background browser helper restarted or closed early.",
      actionHint: "Try running the task again. If it keeps happening, click Verify / Sync Engine.",
      actionKind: "retry",
    };
  }

  if (/task cancelled|cancelled by user/.test(lower)) {
    return {
      title: "Task stopped",
      message: "You stopped this task before it finished.",
    };
  }

  if (/timeout|timed out/.test(lower)) {
    return {
      title: "The website took too long to respond",
      message: "The page didn't finish loading in time. It may be slow or blocking automated visits.",
      actionHint: "Check your internet connection or try opening the page directly.",
      actionKind: "open_window",
    };
  }

  if (/quota|rate limit|429/.test(lower)) {
    return {
      title: "AI rate limit reached",
      message: "Your AI provider temporarily paused requests because too many were sent.",
      actionHint: "Wait a minute and try again, or switch to another model.",
      actionKind: "vault_keys",
    };
  }

  if (/no chromium|executable found/.test(lower)) {
    return {
      title: "Browser engine not ready",
      message: "Glide couldn't find its built-in Chromium engine yet.",
      actionHint: "Open the sidebar and click Verify / Sync Engine to finish setup.",
    };
  }

  return {
    title: "Action could not finish",
    message: cleaned.length > 220 ? `${cleaned.slice(0, 220)}…` : cleaned,
    actionKind: "retry",
  };
}
