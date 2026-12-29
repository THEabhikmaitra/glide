import { useState } from "react";
import {
  Briefcase,
  ChevronDown,
  FastForward,
  FolderKanban,
  Home,
  Mic,
  Plus,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { GlideLogo } from "@/components/ui";
import type { ByokKeySummary, Project } from "@/lib/tauri-bridge";

export interface NewTabAskOptions {
  prompt: string;
  projectId: string | null;
  confirmationMode: "ask_first" | "skip";
  provider: string;
  model: string;
}

export interface NewTabPageProps {
  onSearch: (query: string) => void;
  onAsk: (prompt: string, opts?: NewTabAskOptions) => void;
  mode: "search" | "ask";
  setMode: (m: "search" | "ask") => void;
  projects?: Project[];
  byokKeys?: ByokKeySummary[];
  onOpenVault?: () => void;
}

const SUGGESTIONS = [
  {
    text: "Compare five CRM tools for a small sales team and summarize pricing",
    icon: Home,
    bg: "bg-rose-500",
  },
  {
    text: "Find 20 product-management roles matching my profile and requirements",
    icon: Briefcase,
    bg: "bg-blue-600",
  },
  {
    text: "Find top-rated wireless headphones under $300 with pros and cons",
    icon: ShoppingBag,
    bg: "bg-orange-500",
  },
];

export function NewTabPage({
  onSearch,
  onAsk,
  mode,
  setMode,
  projects = [],
  byokKeys = [],
  onOpenVault,
}: NewTabPageProps) {
  const [query, setQuery] = useState("");
  const [projectId, setProjectId] = useState("");
  const [confirmationMode, setConfirmationMode] = useState<"ask_first" | "skip">("skip");
  const [selectedModelKey, setSelectedModelKey] = useState(
    byokKeys[0] ? `${byokKeys[0].provider}::${byokKeys[0].defaultModel}` : "ollama::qwen2.5:7b",
  );
  const [dictating, setDictating] = useState(false);
  const [connectDismissed, setConnectDismissed] = useState(false);

  const modelOptions = [
    { value: "ollama::qwen2.5:7b", label: "Ollama · qwen2.5:7b" },
    { value: "lmstudio::local-model", label: "LM Studio · Local" },
    ...byokKeys.map((k) => ({
      value: `${k.provider}::${k.defaultModel}`,
      label: `${k.defaultModel}`,
    })),
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (mode === "search") {
      onSearch(trimmed);
    } else {
      const [provider, model] = selectedModelKey.split("::");
      onAsk(trimmed, {
        prompt: trimmed,
        projectId: projectId || null,
        confirmationMode,
        provider: provider || "ollama",
        model: model || "qwen2.5:7b",
      });
    }
  };

  const handleDictate = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;
    if (!SpeechRec) return;
    try {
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
          setMode("ask");
          setQuery((prev) => `${prev}${prev ? " " : ""}${transcript}`);
        }
      };
      rec.onerror = () => setDictating(false);
      rec.onend = () => setDictating(false);
      rec.start();
    } catch {
      setDictating(false);
    }
  };

  const showConnectBanner = mode === "ask" && byokKeys.length === 0 && !connectDismissed && onOpenVault;

  return (
    <div
      className="flex min-h-[calc(100vh-140px)] w-full flex-col items-center justify-center px-6 py-12"
      style={{ color: "var(--aside-text)" }}
    >
      {/* Subtle monochrome emblem above search pill (matches Screenshot 1 & 6) */}
      <div className="mb-8 opacity-25 grayscale">
        <GlideLogo className="h-14 w-14" />
      </div>

      <div className="w-full max-w-[680px]">
        <form onSubmit={handleSubmit} aria-label="New tab search or task composer">
          {/* Primary floating pill input */}
          <div className="aside-pill-input flex h-[54px] items-center gap-3 pl-5 pr-2 transition-shadow focus-within:ring-2 focus-within:ring-blue-500/20">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab" && !e.shiftKey) {
                  e.preventDefault();
                  setMode(mode === "search" ? "ask" : "search");
                }
              }}
              aria-label={mode === "search" ? "Search or type a URL" : "Ask Glide or describe a task"}
              placeholder={
                mode === "search"
                  ? "Search or type a URL"
                  : "Describe a task or ask anything..."
              }
              className="flex-1 bg-transparent text-[15px] font-normal text-[var(--aside-text)] placeholder:text-[var(--aside-text-dim)] focus:outline-none min-w-0"
              autoFocus
            />

            {/* Embedded segmented Search | Ask pill switch */}
            <div
              role="tablist"
              aria-label="Input mode"
              className="aside-track inline-flex shrink-0 items-center p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "search"}
                onClick={() => setMode("search")}
                className={`rounded-full px-3.5 py-1 text-[12.5px] font-medium transition-all cursor-pointer ${
                  mode === "search"
                    ? "aside-tab-pill text-[var(--aside-text)]"
                    : "text-[var(--aside-text-muted)] hover:text-[var(--aside-text)]"
                }`}
              >
                Search
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "ask"}
                onClick={() => setMode("ask")}
                className={`rounded-full px-3.5 py-1 text-[12.5px] font-medium transition-all cursor-pointer ${
                  mode === "ask"
                    ? "aside-tab-pill text-[var(--aside-text)]"
                    : "text-[var(--aside-text-muted)] hover:text-[var(--aside-text)]"
                }`}
              >
                Ask
              </button>
            </div>
          </div>

          {/* Ask mode expanded controls (matches Screenshot 6) */}
          {mode === "ask" && (
            <div className="mt-2.5 space-y-2.5 px-2">
              {showConnectBanner && (
                <div
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-[12px]"
                  style={{
                    backgroundColor: "var(--aside-panel)",
                    borderColor: "var(--aside-border)",
                  }}
                >
                  <span className="inline-flex items-center gap-2 text-[var(--aside-text-muted)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--aside-text)]" />
                    Connect a cloud API key (or run local Ollama free)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onOpenVault}
                      className="rounded-full border px-3 py-0.5 text-[11.5px] font-medium hover:bg-[var(--aside-row-hover)] cursor-pointer"
                      style={{
                        borderColor: "var(--aside-border)",
                        backgroundColor: "var(--aside-surface)",
                      }}
                    >
                      Connect
                    </button>
                    <button
                      type="button"
                      onClick={() => setConnectDismissed(true)}
                      aria-label="Dismiss connect prompt"
                      className="rounded p-0.5 text-[var(--aside-text-dim)] hover:text-[var(--aside-text)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--aside-text-muted)]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuery((q) => `${q}${q ? " " : ""}@`)}
                    aria-label="Attach context"
                    title="Attach context (@)"
                    className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>

                  <label className="relative inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-[var(--aside-row-hover)] cursor-pointer">
                    <FolderKanban className="h-3.5 w-3.5" />
                    <select
                      aria-label="Scope task to project"
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                      className="appearance-none bg-transparent pr-4 text-[12px] font-medium focus:outline-none cursor-pointer"
                    >
                      <option value="">Project</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none h-3 w-3 -ml-3.5" />
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      setConfirmationMode((m) => (m === "ask_first" ? "skip" : "ask_first"))
                    }
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer"
                  >
                    {confirmationMode === "ask_first" ? (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5 text-blue-600" />
                        Ask first
                      </>
                    ) : (
                      <>
                        <FastForward className="h-3.5 w-3.5" />
                        Skip confirmation
                      </>
                    )}
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="relative inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-[var(--aside-row-hover)] cursor-pointer">
                    <Sparkles className="h-3.5 w-3.5" />
                    <select
                      aria-label="Select AI model"
                      value={selectedModelKey}
                      onChange={(e) => setSelectedModelKey(e.target.value)}
                      className="max-w-[160px] appearance-none bg-transparent pr-4 text-[12px] font-medium focus:outline-none cursor-pointer truncate"
                    >
                      {modelOptions.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none h-3 w-3 -ml-3.5" />
                  </label>

                  <button
                    type="button"
                    onClick={handleDictate}
                    aria-label="Dictate prompt with microphone"
                    aria-pressed={dictating}
                    title="Dictate prompt"
                    className={`flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition-colors ${
                      dictating
                        ? "bg-rose-500/15 text-rose-600"
                        : "hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)]"
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>

        {/* Minimal single-line suggestion rows with colorful mini icons */}
        <ul className="mt-7 space-y-1.5 px-2" aria-label="Suggested tasks">
          {SUGGESTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.text}>
                <button
                  type="button"
                  onClick={() => {
                    setMode("ask");
                    setQuery(item.text);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[13px] text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-white ${item.bg}`}
                  >
                    <Icon className="h-3 w-3" />
                  </span>
                  <span className="truncate">{item.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
