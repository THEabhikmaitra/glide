import { useEffect, useMemo, useState } from "react";
import {
  Bot,
  Check,
  Copy,
  FolderKanban,
  Globe,
  Mic,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Terminal,
} from "lucide-react";
import { Badge, Button, Card, Input, Select, Textarea } from "@/components/ui";
import {
  tauriBridge,
  type AppSettings,
  type BookmarkEntry,
  type BotRunRecord,
  type ByokKeySummary,
  type GlideMetrics,
  type HistoryEntry,
  type LlmProvider,
  type MemoryEntry,
  type Profile,
  type Project,
  type SafetyMode,
  type TaskLogEvent,
  type TaskRunResult,
} from "@/lib/tauri-bridge";

interface LiveConsolePageProps {
  profiles: Profile[];
  byokKeys: ByokKeySummary[];
  metrics: GlideMetrics;
  runs: BotRunRecord[];
  logs: TaskLogEvent[];
  appSettings: AppSettings | null;
  projects: Project[];
  bookmarks: BookmarkEntry[];
  onClearLogs: () => void;
  onTaskFinished: () => void;
}

const PROVIDER_DEFAULTS: Record<LlmProvider, string> = {
  ollama: "qwen2.5:7b",
  lmstudio: "local-model",
  openai: "gpt-4o-mini",
  gemini: "gemini-2.5-flash",
  anthropic: "claude-3-5-sonnet-latest",
  openrouter: "anthropic/claude-3.5-sonnet",
  deepseek: "deepseek-chat",
  groq: "llama-3.1-8b-instant",
  cohere: "command-r-plus",
  mistral: "mistral-small-latest",
  perplexity: "llama-3.1-sonar-small-128k-online",
  xai: "grok-beta",
  together: "meta-llama/Llama-3-8b-chat-hf",
};

function buildSearchUrl(query: string, engine: AppSettings["defaultSearchEngine"]): string {
  const trimmed = query.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) return `https://${trimmed}`;
  const encoded = encodeURIComponent(trimmed);
  if (engine === "duckduckgo") return `https://duckduckgo.com/?q=${encoded}`;
  if (engine === "brave") return `https://search.brave.com/search?q=${encoded}`;
  return `https://www.google.com/search?q=${encoded}`;
}

export function LiveConsolePage({
  profiles,
  byokKeys,
  metrics,
  runs,
  logs,
  appSettings,
  projects,
  bookmarks,
  onClearLogs,
  onTaskFinished,
}: LiveConsolePageProps) {
  const [omniboxMode, setOmniboxMode] = useState<"search" | "ask">(
    appSettings?.newTabDefaultMode ?? "ask",
  );
  const [omniboxQuery, setOmniboxQuery] = useState("");
  const [incognitoSearch, setIncognitoSearch] = useState(false);
  const [historyHits, setHistoryHits] = useState<HistoryEntry[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [dictating, setDictating] = useState(false);

  const [profileId, setProfileId] = useState<string>(profiles[0]?.id ?? "default");
  const [provider, setProvider] = useState<LlmProvider>(
    (byokKeys[0]?.provider as LlmProvider | undefined) ?? "ollama",
  );
  const [model, setModel] = useState<string>(
    byokKeys[0]?.defaultModel ?? PROVIDER_DEFAULTS.ollama,
  );
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [openAiCompatibleModels, setOpenAiCompatibleModels] = useState<string[]>([]);
  const [discoveringOpenAiModels, setDiscoveringOpenAiModels] = useState(false);
  const [startUrl, setStartUrl] = useState("https://news.ycombinator.com");
  const [prompt, setPrompt] = useState(
    "Extract the top 5 front-page story titles and URLs into a clean JSON list.",
  );
  const [workflowName, setWorkflowName] = useState("");
  const [safetyMode, setSafetyMode] = useState<SafetyMode>("autonomous");
  const [saveAsRoutine, setSaveAsRoutine] = useState(true);
  const [launchingCount, setLaunchingCount] = useState(0);
  const [selectedRunId, setSelectedRunId] = useState<string | "all">("all");
  const [lastResult, setLastResult] = useState<TaskRunResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [summaryProvider, setSummaryProvider] = useState<LlmProvider>(
    (appSettings?.lightProvider as LlmProvider | undefined) ?? "ollama",
  );
  const [summaryModel, setSummaryModel] = useState<string>(
    appSettings?.lightModel ?? "qwen2.5:7b",
  );
  const [memories, setMemories] = useState<MemoryEntry[]>([]);

  useEffect(() => {
    if (appSettings?.newTabDefaultMode) {
      setOmniboxMode(appSettings.newTabDefaultMode);
    }
    if (appSettings?.lightProvider) {
      setSummaryProvider(appSettings.lightProvider as LlmProvider);
    }
    if (appSettings?.lightModel) {
      setSummaryModel(appSettings.lightModel);
    }
  }, [appSettings?.newTabDefaultMode, appSettings?.lightProvider, appSettings?.lightModel]);

  useEffect(() => {
    void tauriBridge.listMemories().then(setMemories).catch(() => {});
  }, []);

  useEffect(() => {
    if (omniboxMode !== "search") return;
    const cleaned = omniboxQuery.replace(/^@history\s*/i, "").trim();
    void tauriBridge
      .listHistory(cleaned || undefined, 8)
      .then(setHistoryHits)
      .catch(() => {});
  }, [omniboxMode, omniboxQuery]);

  useEffect(() => {
    if (profiles.length > 0 && !profiles.some((p) => p.id === profileId)) {
      setProfileId(profiles[0].id);
    }
  }, [profiles, profileId]);

  const discoverOllama = async () => {
    try {
      const found = await tauriBridge.listOllamaModels();
      setOllamaModels(found);
      if (found.length > 0) {
        setModel(found[0]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const discoverOpenAiCompatibleModels = async () => {
    const configured = byokKeys.find((k) => k.provider === provider);
    if (!configured) return;
    setDiscoveringOpenAiModels(true);
    try {
      const found = await tauriBridge.listOpenAiCompatibleModels(
        configured.endpoint,
        undefined,
      );
      setOpenAiCompatibleModels(found);
      if (found.length > 0) {
        setModel(found[0]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setDiscoveringOpenAiModels(false);
    }
  };

  useEffect(() => {
    if (provider === "ollama") {
      void discoverOllama();
      setOpenAiCompatibleModels([]);
    } else if (provider === "lmstudio") {
      setOpenAiCompatibleModels([]);
    } else {
      const configured = byokKeys.find((k) => k.provider === provider);
      setModel(configured?.defaultModel ?? PROVIDER_DEFAULTS[provider]);
      setOpenAiCompatibleModels([]);
      if (configured) {
        void discoverOpenAiCompatibleModels();
      }
    }
  }, [provider, byokKeys]);

  const modelInput = () => {
    const isOllama = provider === "ollama";
    const discovered = isOllama ? ollamaModels : openAiCompatibleModels;
    if (discovered.length > 0) {
      return (
        <Select
          label="Model"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          options={discovered.map((m) => ({ value: m, label: m }))}
        />
      );
    }
    return (
      <Input
        label="Model ID"
        value={model}
        onChange={(e) => setModel(e.target.value)}
        placeholder={PROVIDER_DEFAULTS[provider]}
      />
    );
  };

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const lassoPresets = useMemo<Array<{ id: string; label: string; prompt: string }>>(() => {
    if (!appSettings?.lassoPresetsJson) return [];
    try {
      return JSON.parse(appSettings.lassoPresetsJson) as Array<{
        id: string;
        label: string;
        prompt: string;
      }>;
    } catch {
      return [];
    }
  }, [appSettings?.lassoPresetsJson]);

  const launchBotTask = (taskPrompt: string, taskUrl: string) => {
    setErrorMsg(null);
    setLaunchingCount((c) => c + 1);

    const scopedPrompt = selectedProject
      ? `[Project: ${selectedProject.name}${selectedProject.folderPath ? ` | Folder: ${selectedProject.folderPath}` : ""}] ${taskPrompt}`
      : taskPrompt;

    void tauriBridge
      .runTask({
        profileId,
        prompt: scopedPrompt,
        startUrl: taskUrl,
        provider,
        model,
        workflowName: workflowName.trim() || undefined,
        saveAsRoutine,
        safetyModeOverride: safetyMode,
      })
      .then((res) => {
        setLastResult(res);
        if (!res.success && res.error) {
          setErrorMsg(res.error);
        }
        onTaskFinished();
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        setLaunchingCount((c) => Math.max(0, c - 1));
      });
  };

  const handleOmniboxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = omniboxQuery.trim();
    if (!raw) return;

    if (omniboxMode === "search") {
      const targetUrl = buildSearchUrl(
        raw.replace(/^@history\s*/i, ""),
        appSettings?.defaultSearchEngine ?? "google",
      );
      try {
        await tauriBridge.openUrlInBrowser(profileId, targetUrl, incognitoSearch);
        onTaskFinished();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
      return;
    }

    const urlToUse = selectedProject?.startUrl || startUrl;
    setPrompt(raw);
    launchBotTask(raw, urlToUse);
  };

  const handleDictate = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg("Voice dictation API unavailable in this WebView runtime.");
      return;
    }

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (evt: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = "en-US";
    rec.interimResults = false;
    setDictating(true);
    rec.onresult = (evt) => {
      const transcript = evt.results[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setOmniboxMode("ask");
        setOmniboxQuery(transcript);
        setPrompt(transcript);
      }
    };
    rec.onerror = () => setDictating(false);
    rec.onend = () => setDictating(false);
    rec.start();
  };

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    launchBotTask(prompt, selectedProject?.startUrl || startUrl);
  };

  const matchingBookmarks = useMemo(() => {
    const q = omniboxQuery.replace(/^@history\s*/i, "").trim().toLowerCase();
    if (!q) return bookmarks.slice(0, 4);
    return bookmarks
      .filter(
        (b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [bookmarks, omniboxQuery]);

  const activeBotsCount = useMemo(
    () => runs.filter((r) => r.status === "running").length,
    [runs],
  );

  const filteredLogs = useMemo(() => {
    if (selectedRunId === "all") return logs;
    return logs.filter((l) => l.runId === selectedRunId);
  }, [logs, selectedRunId]);

  const inspectedResult = useMemo(() => {
    if (selectedRunId !== "all") {
      const found = runs.find((r) => r.runId === selectedRunId);
      if (found?.result) return found.result;
    }
    return lastResult ?? runs.find((r) => r.result)?.result ?? null;
  }, [selectedRunId, runs, lastResult]);

  return (
    <div className="space-y-5">
      <Card className="border-cyan-500/20 bg-zinc-900/80" bodyClassName="p-4">
        <form onSubmit={handleOmniboxSubmit} className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 focus-within:border-cyan-500/60">
              {omniboxMode === "search" ? (
                <Search className="h-4 w-4 text-zinc-400 shrink-0" />
              ) : (
                <Sparkles className="h-4 w-4 text-cyan-400 shrink-0" />
              )}
              <input
                type="text"
                value={omniboxQuery}
                onChange={(e) => setOmniboxQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Tab") {
                    e.preventDefault();
                    setOmniboxMode((m) => (m === "search" ? "ask" : "search"));
                  }
                }}
                placeholder={
                  omniboxMode === "search"
                    ? "Search URL, web, or @history... (Tab to switch to Ask)"
                    : "Give Glide a task or ask anything, @ for memory... (Tab to switch to Search)"
                }
                className="flex-1 bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleDictate}
                title="Dictate voice prompt"
                className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                  dictating
                    ? "bg-rose-500/20 text-rose-300"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                }`}
              >
                <Mic className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
              <button
                type="button"
                onClick={() => setOmniboxMode("search")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  omniboxMode === "search"
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setOmniboxMode("ask")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  omniboxMode === "ask"
                    ? "bg-cyan-500 text-zinc-950 font-semibold"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Ask
              </button>
            </div>

            <Button type="submit" size="md">
              {omniboxMode === "search" ? "Open" : "Run"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              {omniboxMode === "ask" ? (
                <>
                  <span className="inline-flex items-center gap-1 text-zinc-400">
                    <FolderKanban className="h-3.5 w-3.5 text-cyan-400" />
                    <select
                      aria-label="Scope to project"
                      value={selectedProjectId}
                      onChange={(e) => {
                        setSelectedProjectId(e.target.value);
                        const prj = projects.find((x) => x.id === e.target.value);
                        if (prj?.startUrl) setStartUrl(prj.startUrl);
                      }}
                      className="rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200"
                    >
                      <option value="">No Project</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setSafetyMode((s) => (s === "guard" ? "autonomous" : "guard"))
                    }
                    className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] cursor-pointer ${
                      safetyMode === "guard"
                        ? "border-violet-500/40 bg-violet-500/10 text-violet-200"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400"
                    }`}
                  >
                    <ShieldAlert className="h-3 w-3" />
                    {safetyMode === "guard" ? "Ask first (Guard)" : "Skip confirmation"}
                  </button>

                  {lassoPresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setPrompt(preset.prompt);
                        setOmniboxQuery(preset.prompt);
                      }}
                      className="rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300 hover:border-cyan-500/40 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </>
              ) : (
                <label className="inline-flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={incognitoSearch}
                    onChange={(e) => setIncognitoSearch(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-950"
                  />
                  Open in Incognito Window (autofill off)
                </label>
              )}
            </div>

            <span className="text-zinc-500">
              Engine: {appSettings?.defaultSearchEngine ?? "google"} · AdBlock{" "}
              {appSettings?.adblockEnabled !== false ? "ON" : "OFF"}
            </span>
          </div>

          {omniboxMode === "search" && (matchingBookmarks.length > 0 || historyHits.length > 0) && (
            <div className="flex flex-wrap gap-1.5 border-t border-zinc-800/80 pt-2">
              {matchingBookmarks.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() =>
                    void tauriBridge.openUrlInBrowser(profileId, b.url, incognitoSearch)
                  }
                  className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-cyan-200 hover:border-cyan-500/40 cursor-pointer"
                >
                  <Globe className="h-3 w-3" />
                  {b.title}
                </button>
              ))}
              {historyHits.slice(0, 4).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() =>
                    void tauriBridge.openUrlInBrowser(profileId, h.url, incognitoSearch)
                  }
                  className="rounded border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[10px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  @history: {h.url.slice(0, 36)}
                </button>
              ))}
            </div>
          )}
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card className="p-0" bodyClassName="py-4 px-5">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400">
            Active Bots
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-cyan-300">
            {activeBotsCount}
          </div>
        </Card>
        <Card className="p-0" bodyClassName="py-4 px-5">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400">
            Total Tokens Saved
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400">
            {metrics.totalTokensSaved.toLocaleString()}
          </div>
        </Card>
        <Card className="p-0" bodyClassName="py-4 px-5">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400">
            0-Token Replays
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-zinc-100">
            {metrics.totalZeroTokenRuns}
          </div>
        </Card>
        <Card className="p-0" bodyClassName="py-4 px-5">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400">
            Compiled Routines
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-zinc-100">
            {metrics.totalWorkflows}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <Card
          className="xl:col-span-2"
          title="Launch Autonomous 0-Human Bot"
          subtitle="Non-blocking multi-bot execution: launch multiple profiles concurrently via ariaSnapshot() + XHR/GraphQL capture."
        >
          <form onSubmit={handleRun} className="space-y-4">
            <Select
              label="Browser Profile"
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              options={
                profiles.length > 0
                  ? profiles.map((p) => ({
                      value: p.id,
                      label: `${p.name} (${p.headless ? "Headless" : "Headed"})`,
                    }))
                  : [{ value: "default", label: "Default Autonomous" }]
              }
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="LLM Provider"
                value={provider}
                onChange={(e) => setProvider(e.target.value as LlmProvider)}
                options={[
                  { value: "ollama", label: "Local Ollama (Offline)" },
                  { value: "lmstudio", label: "LM Studio (Offline)" },
                  { value: "openai", label: "OpenAI (BYOK)" },
                  { value: "gemini", label: "Google Gemini (BYOK)" },
                  { value: "anthropic", label: "Anthropic (BYOK)" },
                  { value: "openrouter", label: "OpenRouter (BYOK)" },
                  { value: "deepseek", label: "DeepSeek (BYOK)" },
                  { value: "groq", label: "Groq (BYOK)" },
                  { value: "cohere", label: "Cohere (BYOK)" },
                  { value: "mistral", label: "Mistral (BYOK)" },
                  { value: "perplexity", label: "Perplexity (BYOK)" },
                  { value: "xai", label: "xAI (BYOK)" },
                  { value: "together", label: "Together AI (BYOK)" },
                ]}
              />

              {modelInput()}
            </div>

            {(provider === "ollama" || (provider !== "lmstudio" && openAiCompatibleModels.length > 0)) && (
              <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 text-[11px] text-zinc-400">
                <span>
                  {provider === "ollama"
                    ? ollamaModels.length > 0
                      ? `${ollamaModels.length} local Ollama model(s) detected`
                      : "Click Refresh to discover local Ollama models"
                    : openAiCompatibleModels.length > 0
                      ? `${openAiCompatibleModels.length} model(s) discovered`
                      : "Click Refresh to discover remote models"}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={discoveringOpenAiModels}
                  icon={
                    discoveringOpenAiModels ? (
                      <RefreshCw className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )
                  }
                  onClick={
                    provider === "ollama" ? discoverOllama : discoverOpenAiCompatibleModels
                  }
                >
                  Refresh
                </Button>
              </div>
            )}

            {provider !== "ollama" &&
              provider !== "lmstudio" &&
              !byokKeys.some((k) => k.provider === provider) && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <span>No DPAPI key saved for &apos;{provider}&apos;.</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = byokKeys[0]?.provider ?? "ollama";
                      setProvider(next);
                      setErrorMsg(null);
                    }}
                    className="rounded border border-amber-400/50 bg-zinc-950 px-2 py-0.5 font-medium text-amber-200 hover:bg-amber-500/20 cursor-pointer"
                  >
                    Switch to {byokKeys[0]?.provider ?? "Ollama"}
                  </button>
                </div>
              )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-2.5">
              <Select
                label="Summary / Replay Model"
                value={summaryProvider}
                onChange={(e) => {
                  const sp = e.target.value as LlmProvider;
                  const sm = PROVIDER_DEFAULTS[sp];
                  setSummaryProvider(sp);
                  setSummaryModel(sm);
                  if (appSettings) {
                    void tauriBridge.saveAppSettings({
                      ...appSettings,
                      lightProvider: sp,
                      lightModel: sm,
                    });
                  }
                }}
                options={[
                  { value: "ollama", label: "Ollama (Fast/Free)" },
                  { value: "openai", label: "OpenAI gpt-4o-mini" },
                  { value: "gemini", label: "Gemini 2.5 Flash" },
                  { value: "anthropic", label: "Claude Haiku/Sonnet" },
                  { value: "groq", label: "Groq" },
                  { value: "mistral", label: "Mistral" },
                  { value: "perplexity", label: "Perplexity" },
                  { value: "xai", label: "xAI" },
                  { value: "together", label: "Together AI" },
                ]}
              />
              <Input
                label="Summary Model ID"
                value={summaryModel}
                onChange={(e) => setSummaryModel(e.target.value)}
                onBlur={() => {
                  if (appSettings) {
                    void tauriBridge.saveAppSettings({
                      ...appSettings,
                      lightProvider: summaryProvider,
                      lightModel: summaryModel.trim() || PROVIDER_DEFAULTS[summaryProvider],
                    });
                  }
                }}
                placeholder="qwen2.5:7b"
              />
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Starting URL"
                  type="url"
                  value={startUrl}
                  onChange={(e) => setStartUrl(e.target.value)}
                  required
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="md"
                aria-label="Copy target URL"
                icon={
                  copiedUrl ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )
                }
                onClick={async () => {
                  await navigator.clipboard.writeText(startUrl);
                  setCopiedUrl(true);
                  setTimeout(() => setCopiedUrl(false), 1500);
                }}
              >
                {copiedUrl ? "Copied" : "Copy URL"}
              </Button>
            </div>

            <Textarea
              label="Task Instruction"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe what Glide should do autonomously... (@scope for memory)"
              required
            />

            {memories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-zinc-500">@ memory:</span>
                {memories.slice(0, 6).map((m) => (
                  <button
                    key={m.scope}
                    type="button"
                    onClick={() =>
                      setPrompt((prev) =>
                        prev.includes(`@${m.scope}`)
                          ? prev
                          : `${prev.trim()} [Use @${m.scope}.md memory]`.trim(),
                      )
                    }
                    className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] text-cyan-300 hover:border-cyan-500/40 cursor-pointer"
                  >
                    @{m.scope}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Routine Name (Optional)"
                value={workflowName}
                onChange={(e) => setWorkflowName(e.target.value)}
                placeholder="Auto-generated from task prompt if blank"
              />
              <Select
                label="Safety Gate"
                value={safetyMode}
                onChange={(e) => setSafetyMode(e.target.value as SafetyMode)}
                options={[
                  { value: "autonomous", label: "Autonomous (0-Human)" },
                  { value: "guard", label: "Guard Mode (HITL Approval)" },
                ]}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsRoutine}
                onChange={(e) => setSaveAsRoutine(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
              />
              Save compiled Patchright JS & captured APIs as a 0-Token Routine
            </label>

            {errorMsg && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {errorMsg}
              </div>
            )}

            <Button
              type="submit"
              icon={<Play className="h-4 w-4" />}
              className="w-full"
            >
              {launchingCount > 0
                ? `Launch Another Bot (${launchingCount} active)`
                : "Launch Autonomous Bot"}
            </Button>
          </form>
        </Card>

        <div className="space-y-5 xl:col-span-3">
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Bot className="h-4 w-4 text-cyan-400" />
                Concurrent Bot Runs
              </span>
            }
            actions={
              selectedRunId !== "all" && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedRunId("all")}
                >
                  Show All Logs
                </Button>
              )
            }
          >
            {runs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800 px-3 py-4 text-center text-xs text-zinc-500">
                No active or recent runs yet. Launch multiple profiles concurrently from the left panel.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {runs.slice(0, 12).map((r) => {
                  const selected = selectedRunId === r.runId;
                  return (
                    <button
                      key={r.runId}
                      type="button"
                      onClick={() =>
                        setSelectedRunId(selected ? "all" : r.runId)
                      }
                      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                        selected
                          ? "border-cyan-500/60 bg-cyan-500/10 text-zinc-100"
                          : "border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700"
                      }`}
                    >
                      <Badge
                        tone={
                          r.status === "running"
                            ? "cyan"
                            : r.status === "success"
                              ? "emerald"
                              : "rose"
                        }
                        dot
                      >
                        {r.status === "running"
                          ? "running"
                          : r.result?.mode ?? r.status}
                      </Badge>
                      <span className="font-medium">{r.profileName}</span>
                      <span className="max-w-36 truncate text-[11px] text-zinc-500">
                        {r.prompt}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Terminal className="h-4 w-4 text-cyan-400" />
                Live Sidecar & Network Stream
                {selectedRunId !== "all" && (
                  <Badge tone="cyan" className="font-mono text-[10px]">
                    {selectedRunId.slice(0, 12)}
                  </Badge>
                )}
              </span>
            }
            actions={
              <Button size="sm" variant="ghost" onClick={onClearLogs}>
                Clear
              </Button>
            }
          >
            <div className="h-64 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed">
              {filteredLogs.length === 0 ? (
                <div className="flex h-full items-center justify-center text-zinc-500">
                  Awaiting task execution. Sidecar stdout JSON-RPC logs appear here in real time.
                </div>
              ) : (
                filteredLogs.map((entry, idx) => (
                  <div key={`${entry.timestamp}-${idx}`} className="flex gap-2 py-0.5">
                    <span className="shrink-0 text-zinc-600">
                      {entry.timestamp.slice(11, 19)}
                    </span>
                    <span className="shrink-0 text-zinc-500">
                      [{entry.runId.slice(0, 8)}]
                    </span>
                    <Badge
                      tone={
                        entry.level === "error"
                          ? "rose"
                          : entry.level === "warn"
                            ? "amber"
                            : entry.level === "success"
                              ? "emerald"
                              : "cyan"
                      }
                      className="px-1.5 py-0 text-[10px]"
                    >
                      {entry.source}
                    </Badge>
                    <span className="text-zinc-200 break-all">{entry.message}</span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                Execution Output
              </span>
            }
            actions={
              inspectedResult && (
                <div className="flex items-center gap-2">
                  <Badge tone={inspectedResult.success ? "emerald" : "rose"}>
                    {inspectedResult.mode}
                  </Badge>
                  <Badge tone="neutral">{inspectedResult.tokensUsed} tok used</Badge>
                </div>
              )
            }
          >
            <pre className="max-h-52 overflow-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-300">
              {inspectedResult
                ? JSON.stringify(inspectedResult.output, null, 2)
                : "// Run a task or replay a routine to inspect extracted JSON output."}
            </pre>
          </Card>
        </div>
      </div>
    </div>
  );
}
