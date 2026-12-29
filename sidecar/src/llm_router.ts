import OpenAI from "openai";

export type LlmProvider =
  | "openai"
  | "gemini"
  | "anthropic"
  | "openrouter"
  | "deepseek"
  | "lmstudio"
  | "ollama"
  | "groq"
  | "cohere"
  | "mistral"
  | "perplexity"
  | "xai"
  | "together";

export interface LlmConfig {
  provider: LlmProvider;
  model: string;
  endpoint: string;
  apiKey: string;
}

export interface GeneratedActionPlan {
  script: string;
  summary: string;
  learnedNote: string | null;
  tokensUsed: number;
  modelFallbackNotice?: string | null;
}

export interface GeneratedAgentStep {
  done: boolean;
  stepScript: string;
  summary: string;
  learnedNote: string | null;
  tokensUsed: number;
  modelFallbackNotice?: string | null;
}

const RETIRED_MODEL_FALLBACKS: Record<string, string> = {
  "gpt-4-0314": "gpt-4o-mini",
  "gpt-4-0613": "gpt-4o-mini",
  "gpt-4-32k": "gpt-4o",
  "gpt-3.5-turbo-0613": "gpt-4o-mini",
  "gpt-3.5-turbo-16k": "gpt-4o-mini",
  "claude-3-5-sonnet-20240620": "claude-3-5-sonnet-latest",
  "claude-3-sonnet-20240229": "claude-3-5-sonnet-latest",
  "claude-3-opus-20240229": "claude-3-5-sonnet-latest",
  "gemini-1.0-pro": "gemini-2.5-flash",
  "gemini-1.5-pro": "gemini-2.5-flash",
  "gemini-1.5-flash": "gemini-2.5-flash",
};

const PROVIDER_REPLACEMENT_MODEL: Record<LlmProvider, string> = {
  openai: "gpt-4o-mini",
  gemini: "gemini-2.5-flash",
  anthropic: "claude-3-5-sonnet-latest",
  openrouter: "anthropic/claude-3.5-sonnet",
  deepseek: "deepseek-chat",
  lmstudio: "local-model",
  ollama: "qwen2.5:7b",
  groq: "llama-3.1-8b-instant",
  cohere: "command-r-plus",
  mistral: "mistral-small-latest",
  perplexity: "llama-3.1-sonar-small-128k-online",
  xai: "grok-beta",
  together: "meta-llama/Llama-3-8b-chat-hf",
};

async function createCompletionWithFallback(
  client: OpenAI,
  llm: LlmConfig,
  requestedModel: string,
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  signal?: AbortSignal,
): Promise<{
  completion: OpenAI.Chat.Completions.ChatCompletion;
  fallbackNotice: string | null;
}> {
  const mappedModel = RETIRED_MODEL_FALLBACKS[requestedModel] ?? requestedModel;
  let fallbackNotice: string | null =
    mappedModel !== requestedModel
      ? `Retired model '${requestedModel}' auto-migrated to '${mappedModel}'.`
      : null;

  try {
    const completion = await client.chat.completions.create(
      {
        model: mappedModel,
        temperature: 0.1,
        messages,
      },
      signal ? { signal } : undefined,
    );
    return { completion, fallbackNotice };
  } catch (err) {
    if (signal?.aborted) {
      throw new Error("Task cancelled by user.");
    }
    const msg = err instanceof Error ? err.message : String(err);
    const isModelRetiredOrMissing =
      /model_not_found|deprecated|retired|decommissioned|does not exist|not found/i.test(msg);

    if (!isModelRetiredOrMissing) {
      throw err;
    }

    let retryModel = PROVIDER_REPLACEMENT_MODEL[llm.provider];
    if (llm.provider === "ollama") {
      try {
        const discovered = await discoverOllamaModels(normalizeBaseUrl("ollama", llm.endpoint));
        if (discovered.length > 0) retryModel = discovered[0];
      } catch {
        // Use default fallback model
      }
    }

    if (retryModel === mappedModel) {
      throw err;
    }

    fallbackNotice = `Model '${mappedModel}' failed (${msg.slice(0, 80)}); auto-switched to '${retryModel}'.`;
    const completion = await client.chat.completions.create(
      {
        model: retryModel,
        temperature: 0.1,
        messages,
      },
      signal ? { signal } : undefined,
    );
    return { completion, fallbackNotice };
  }
}

export async function discoverOllamaModels(endpoint: string): Promise<string[]> {
  const base = endpoint.replace(/\/+$/, "").replace(/\/v1$/i, "");
  const resp = await fetch(`${base}/api/tags`, {
    signal: AbortSignal.timeout(3000),
  });
  if (!resp.ok) {
    throw new Error(`Ollama model discovery failed with HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as { models?: Array<{ name?: string }> };
  return (data.models ?? [])
    .map((m) => m.name)
    .filter((name): name is string => typeof name === "string" && name.length > 0);
}

function normalizeBaseUrl(provider: LlmProvider, endpoint: string): string {
  const trimmed = endpoint.trim().replace(/\/+$/, "");
  if (trimmed) return trimmed;
  switch (provider) {
    case "openai":
      return "https://api.openai.com/v1";
    case "gemini":
      return "https://generativelanguage.googleapis.com/v1beta/openai";
    case "anthropic":
      return "https://api.anthropic.com/v1";
    case "openrouter":
      return "https://openrouter.ai/api/v1";
    case "deepseek":
      return "https://api.deepseek.com/v1";
    case "lmstudio":
      return "http://localhost:1234/v1";
    case "ollama":
      return "http://localhost:11434/v1";
    case "groq":
      return "https://api.groq.com/openai/v1";
    case "cohere":
      return "https://api.cohere.ai/v1";
    case "mistral":
      return "https://api.mistral.ai/v1";
    case "perplexity":
      return "https://api.perplexity.ai";
    case "xai":
      return "https://api.x.ai/v1";
    case "together":
      return "https://api.together.xyz/v1";
  }
}

async function resolveClientAndModel(llm: LlmConfig): Promise<{
  client: OpenAI;
  model: string;
}> {
  const baseURL = normalizeBaseUrl(llm.provider, llm.endpoint);
  let model = llm.model.trim();

  if (llm.provider === "ollama" && (!model || model === "auto")) {
    const models = await discoverOllamaModels(baseURL);
    model = models[0] ?? "qwen2.5:7b";
  }

  const trimmedKey = (llm.apiKey ?? "").trim();
  const isLocal = llm.provider === "ollama" || llm.provider === "lmstudio";
  if (!isLocal && (!trimmedKey || trimmedKey === "ollama")) {
    throw new Error(
      `Missing API key for provider '${llm.provider}'. Add a valid key in Glide Vault & Triggers → API Keys.`,
    );
  }

  const defaultHeaders: Record<string, string> | undefined =
    llm.provider === "anthropic"
      ? { "anthropic-version": "2023-06-01" }
      : llm.provider === "openrouter"
        ? {
            "HTTP-Referer": "https://glide.zelmu.com",
            "X-Title": "Glide Browser",
          }
        : undefined;

  const client = new OpenAI({
    apiKey: trimmedKey || "ollama",
    baseURL,
    defaultHeaders,
  });

  return { client, model };
}

const COMPILER_RULES = [
  "STRICT RULES:",
  "1. NEVER hardcode passwords or secrets. If login/authentication is required on a domain, emit a standalone line `// AUTOFILL:<domain>` (e.g. `// AUTOFILL:github.com`) right before clicking Sign In / Submit.",
  "2. Prefer resilient semantic locators (`page.getByRole`, `page.getByLabel`, `page.getByPlaceholder`, `page.getByText`).",
  "3. Keep JavaScript self-contained, deterministic, and sandbox-safe (NO `process`, `require`, `import`, `eval`, or `Function`).",
  "4. Output valid JSON only. No markdown fences outside JSON.",
].join("\n");

export async function generatePatchrightPlan(
  llm: LlmConfig,
  params: {
    prompt: string;
    currentUrl: string;
    ariaSnapshotYaml: string;
    screenshotBase64?: string;
    memoryContext?: string;
    previousError?: string;
    signal?: AbortSignal;
  },
): Promise<GeneratedActionPlan> {
  const { client, model } = await resolveClientAndModel(llm);

  const systemPrompt = [
    "You are Glide's autonomous Patchright browser compiler.",
    "Given a user task, current page URL, and a compact YAML ARIA snapshot from `page.locator('body').ariaSnapshot()`,",
    "output ONLY a JSON object with keys:",
    '- "summary": short description of what the script does',
    '- "script": async JavaScript body using Patchright `page` (e.g. `await page.getByRole(...).click();`, `await page.getByLabel(...).fill(...);`) and returning a result value via `return { ... };`.',
    '- "learnedNote": optional 1-sentence site quirk to append to Markdown memory (or null).',
    "",
    COMPILER_RULES,
  ].join("\n");

  const userText = [
    `TASK: ${params.prompt}`,
    `CURRENT_URL: ${params.currentUrl}`,
    params.memoryContext ? `AGENT_MARKDOWN_MEMORY:\n${params.memoryContext.slice(0, 4000)}` : "",
    params.previousError ? `PREVIOUS_REPLAY_ERROR (fix selectors): ${params.previousError}` : "",
    "ARIA_SNAPSHOT_YAML:",
    params.ariaSnapshotYaml.slice(0, 18_000),
  ]
    .filter(Boolean)
    .join("\n\n");

  const userContent = buildMultimodalContent(
    userText,
    llm.provider !== "ollama" ? params.screenshotBase64 : undefined,
  );

  const { completion, fallbackNotice } = await createCompletionWithFallback(
    client,
    llm,
    model,
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
    params.signal,
  );

  const rawText = completion.choices[0]?.message?.content ?? "{}";
  const tokensUsed = completion.usage?.total_tokens ?? 800;

  const parsed = extractJsonBlock(rawText);
  const script =
    typeof parsed.script === "string" && parsed.script.trim().length > 0
      ? parsed.script.trim()
      : extractCodeFallback(rawText);

  if (!script) {
    throw new Error("LLM returned an empty Patchright action script.");
  }

  return {
    script,
    summary:
      typeof parsed.summary === "string" ? parsed.summary : "Compiled Patchright routine",
    learnedNote:
      typeof parsed.learnedNote === "string" && parsed.learnedNote.trim().length > 0
        ? parsed.learnedNote.trim()
        : null,
    tokensUsed,
    modelFallbackNotice: fallbackNotice,
  };
}

export async function generateNextAgentStep(
  llm: LlmConfig,
  params: {
    prompt: string;
    currentUrl: string;
    ariaSnapshotYaml: string;
    screenshotBase64?: string;
    stepIndex: number;
    maxSteps: number;
    previousSteps: string[];
    memoryContext?: string;
    previousError?: string;
    signal?: AbortSignal;
  },
): Promise<GeneratedAgentStep> {
  const { client, model } = await resolveClientAndModel(llm);

  const systemPrompt = [
    "You are Glide's multi-turn Patchright browser agent.",
    "Execute ONE logical step (or finish in 1 step if the whole task can be completed cleanly on the current page).",
    "Output ONLY a JSON object with keys:",
    '- "done": boolean (`true` if this step completes the user task and returns the final result via `return { ... };`, `false` if navigation/interaction is still needed before observing the next state).',
    '- "summary": concise description of this step.',
    '- "stepScript": async JavaScript statements for THIS step using Patchright `page` (no `return` unless `done` is true).',
    '- "learnedNote": optional 1-sentence site quirk to append to Markdown memory (or null).',
    "",
    COMPILER_RULES,
  ].join("\n");

  const userText = [
    `TASK: ${params.prompt}`,
    `STEP: ${params.stepIndex + 1} of ${params.maxSteps}`,
    `CURRENT_URL: ${params.currentUrl}`,
    params.previousSteps.length > 0
      ? `COMPLETED_STEPS_SO_FAR:\n${params.previousSteps.join("\n")}`
      : "",
    params.memoryContext ? `AGENT_MARKDOWN_MEMORY:\n${params.memoryContext.slice(0, 4000)}` : "",
    params.previousError ? `LAST_STEP_ERROR (adapt selectors/actions): ${params.previousError}` : "",
    "ARIA_SNAPSHOT_YAML:",
    params.ariaSnapshotYaml.slice(0, 18_000),
  ]
    .filter(Boolean)
    .join("\n\n");

  const userContent = buildMultimodalContent(
    userText,
    llm.provider !== "ollama" ? params.screenshotBase64 : undefined,
  );

  const { completion, fallbackNotice } = await createCompletionWithFallback(
    client,
    llm,
    model,
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
    params.signal,
  );

  const rawText = completion.choices[0]?.message?.content ?? "{}";
  const tokensUsed = completion.usage?.total_tokens ?? 650;
  const parsed = extractJsonBlock(rawText);

  const stepScript =
    typeof parsed.stepScript === "string" && parsed.stepScript.trim().length > 0
      ? parsed.stepScript.trim()
      : typeof parsed.script === "string" && parsed.script.trim().length > 0
        ? parsed.script.trim()
        : extractCodeFallback(rawText);

  if (!stepScript) {
    throw new Error("LLM returned an empty Patchright step script.");
  }

  return {
    done: Boolean(parsed.done ?? true),
    stepScript,
    summary:
      typeof parsed.summary === "string"
        ? parsed.summary
        : `Step ${params.stepIndex + 1}`,
    learnedNote:
      typeof parsed.learnedNote === "string" && parsed.learnedNote.trim().length > 0
        ? parsed.learnedNote.trim()
        : null,
    tokensUsed,
    modelFallbackNotice: fallbackNotice,
  };
}

function buildMultimodalContent(
  text: string,
  screenshotBase64?: string,
): string | OpenAI.Chat.Completions.ChatCompletionContentPart[] {
  if (!screenshotBase64) return text;
  return [
    { type: "text", text },
    {
      type: "image_url",
      image_url: {
        url: `data:image/jpeg;base64,${screenshotBase64}`,
      },
    },
  ];
}

function extractJsonBlock(text: string): Record<string, unknown> {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return {};
      }
    }
    return {};
  }
}

function extractCodeFallback(text: string): string {
  const match = /```(?:js|javascript|ts|typescript)?\s*([\s\S]*?)```/i.exec(text);
  return match?.[1]?.trim() ?? "";
}
