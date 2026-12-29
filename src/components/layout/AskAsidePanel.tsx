import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Folder,
  KeyRound,
  Mic,
  Send,
  ShieldAlert,
  Sparkles,
  StopCircle,
  UserX,
} from "lucide-react";
import { Badge, Button } from "@/components/ui";
import type { ByokKeySummary, Project } from "@/lib/tauri-bridge";
import type {
  EffortMode,
  FollowUpMode,
  PermissionMode,
  TaskItem,
} from "@/lib/workspace-state";
import type { Tab } from "./TabBar";

export interface AskAsideSendOptions {
  prompt: string;
  includePageContext: boolean;
  confirmationMode: "ask_first" | "skip";
  permissionMode: PermissionMode;
  effortMode: EffortMode;
  followUpMode: FollowUpMode;
  provider: string;
  model: string;
  projectId: string | null;
  incognito: boolean;
}

export interface AskAsidePanelProps {
  open: boolean;
  onClose: () => void;
  pageTitle: string | null;
  pageUrl: string | null;
  activeTask: TaskItem | null;
  tabs: Tab[];
  projects: Project[];
  byokKeys: ByokKeySummary[];
  initialPrompt?: string;
  defaultFollowUpMode: FollowUpMode;
  defaultPermissionMode: PermissionMode;
  defaultEffort: EffortMode;
  onSend: (opts: AskAsideSendOptions) => void;
  onStop: () => void;
  onOpenSettings: () => void;
  onHitlDecision?: (approvalId: string, approved: boolean) => void;
  onHandoffAction?: (handoffId: string, action: "resume" | "dismiss") => void;
  onVaultDecision?: (messageId: string, allowed: boolean) => void;
  onOpenVault?: () => void;
  onDraftCopy?: (body: string) => void;
  isRunning: boolean;
  queuedCount: number;
}

const SLASH_COMMANDS = [
  { cmd: "/summarize", desc: "Summarize the current page in 5 bullet points" },
  { cmd: "/translate", desc: "Translate the current page to English" },
  { cmd: "/extract", desc: "Extract structured JSON data from this page" },
  { cmd: "$ultrabrowse", desc: "Run deeper multi-source research mode" },
];

export function AskAsidePanel({
  open,
  onClose,
  pageTitle,
  pageUrl,
  activeTask,
  tabs,
  projects,
  byokKeys,
  initialPrompt = "",
  defaultFollowUpMode,
  defaultPermissionMode,
  defaultEffort,
  onSend,
  onStop,
  onOpenSettings,
  onHitlDecision,
  onHandoffAction,
  onVaultDecision,
  onOpenVault,
  onDraftCopy,
  isRunning,
  queuedCount,
}: AskAsidePanelProps) {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [confirmationMode, setConfirmationMode] = useState<"ask_first" | "skip">("ask_first");
  const [permissionMode, setPermissionMode] = useState<PermissionMode>(defaultPermissionMode);
  const [effortMode, setEffortMode] = useState<EffortMode>(defaultEffort);
  const [followUpMode, setFollowUpMode] = useState<FollowUpMode>(defaultFollowUpMode);
  const [projectId, setProjectId] = useState<string>("");
  const [incognito, setIncognito] = useState(false);
  const [includeContext, setIncludeContext] = useState(true);
  const [dictating, setDictating] = useState(false);
  const [dictateError, setDictateError] = useState<string | null>(null);
  const [selectedModelKey, setSelectedModelKey] = useState("ollama::qwen2.5:7b");
  const [pickerOpen, setPickerOpen] = useState<"at" | "slash" | null>(null);

  useEffect(() => {
    if (initialPrompt) setPrompt(initialPrompt);
  }, [initialPrompt]);

  useEffect(() => {
    setFollowUpMode(defaultFollowUpMode);
  }, [defaultFollowUpMode]);

  useEffect(() => {
    setPermissionMode(defaultPermissionMode);
  }, [defaultPermissionMode]);

  useEffect(() => {
    setEffortMode(defaultEffort);
  }, [defaultEffort]);

  const modelOptions = [
    { value: "ollama::qwen2.5:7b", label: "Ollama · qwen2.5:7b (Local)" },
    { value: "lmstudio::local-model", label: "LM Studio · Local" },
    ...byokKeys.map((k) => ({
      value: `${k.provider}::${k.defaultModel}`,
      label: `${k.provider.toUpperCase()} · ${k.defaultModel}`,
    })),
  ];

  const handleDictate = () => {
    setDictateError(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setDictateError("Voice dictation unavailable in this runtime.");
      return;
    }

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
          setPrompt((prev) => `${prev}${prev ? " " : ""}${transcript}`);
        }
      };
      rec.onerror = () => setDictating(false);
      rec.onend = () => setDictating(false);
      rec.start();
    } catch {
      setDictating(false);
      setDictateError("Could not start microphone.");
    }
  };

  const submitPrompt = () => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const [provider, model] = selectedModelKey.split("::");
    onSend({
      prompt: trimmed,
      includePageContext: includeContext,
      confirmationMode,
      permissionMode,
      effortMode,
      followUpMode,
      provider: provider || "ollama",
      model: model || "qwen2.5:7b",
      projectId: projectId || null,
      incognito,
    });
    setPrompt("");
    setPickerOpen(null);
  };

  const messages = activeTask?.messages ?? [];

  return (
    <div
      className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col border-l border-zinc-800/60 bg-zinc-950/95 backdrop-blur-md shadow-2xl transition-transform duration-300 ${
        open ? "translate-x-0" : "translate-x-full pointer-events-none"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800/50 bg-zinc-950/90 px-4 py-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 shrink-0 rounded-xl border border-zinc-800 bg-zinc-900 flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-zinc-100 truncate">
              {activeTask ? activeTask.title : "Ask Glide"}
            </h3>
            <p className="text-[10px] text-zinc-500 truncate">
              {pageTitle ? pageTitle : "No page context"} · {pageUrl ? pageUrl : "Ask anything"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer transition-colors"
          aria-label="Close Ask Glide panel"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      {/* Conversation / Task Work Log */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-[11px] text-zinc-400">
          <span className="truncate">
            Page context:{" "}
            <span className="font-mono text-zinc-300">
              {includeContext ? (pageUrl ?? "none") : "removed"}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setIncludeContext((v) => !v)}
            className="shrink-0 text-[10px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            {includeContext ? "Remove" : "Attach"}
          </button>
        </div>

        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-zinc-500 text-xs space-y-2">
            <p>Start a conversation about this page or delegate a multi-step task.</p>
            <p className="text-[11px]">
              Press <span className="font-mono text-zinc-300">Ctrl+E</span> to toggle ·{" "}
              <span className="font-mono text-zinc-300">Ctrl+Shift+E</span> for New Task
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {messages.map((m) => {
              const card = m.card;
              return (
              <div key={m.id} className="space-y-2">
                {m.content && (
                  <div
                    className={`rounded-xl border p-3 text-xs whitespace-pre-wrap break-words ${
                      m.role === "user"
                        ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-50 ml-6"
                        : m.role === "system"
                          ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                          : "border-zinc-800 bg-zinc-900/70 text-zinc-200 mr-4"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between text-[10px] opacity-60">
                      <span className="uppercase font-semibold">{m.role}</span>
                      <span>{m.timestamp}</span>
                    </div>
                    {m.content}
                  </div>
                )}

                {card?.kind === "hitl_approval" && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                        Guard Approval Required
                      </span>
                      {card.resolved && (
                        <Badge tone={card.resolved === "approved" ? "emerald" : "rose"}>
                          {card.resolved}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-amber-100/90">{card.actionSummary}</p>
                    <p className="truncate font-mono text-[10px] text-amber-200/70">{card.targetUrl}</p>
                    {card.matchedKeywords.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {card.matchedKeywords.map((kw) => (
                          <Badge key={kw} tone="amber" className="text-[9px]">
                            {kw}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {!card.resolved && onHitlDecision && (
                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          icon={<Check className="h-3 w-3" />}
                          onClick={() => onHitlDecision(card.approvalId, true)}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => onHitlDecision(card.approvalId, false)}
                        >
                          Deny
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {card?.kind === "vault_access" && (
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                        <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                        Glide Vault Access
                      </span>
                      {card.resolved && (
                        <Badge tone={card.resolved === "allowed" ? "emerald" : "rose"}>
                          {card.resolved}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-emerald-100/90">
                      Domain: <span className="font-mono">{card.domain}</span>
                      {card.username ? ` · ${card.username}` : ""}
                    </p>
                    {!card.resolved && (
                      <div className="flex items-center gap-2 pt-1">
                        {onVaultDecision && (
                          <>
                            <Button size="sm" onClick={() => onVaultDecision(m.id, true)}>
                              Allow Blind Autofill
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => onVaultDecision(m.id, false)}>
                              Deny
                            </Button>
                          </>
                        )}
                        {onOpenVault && (
                          <Button size="sm" variant="ghost" onClick={onOpenVault}>
                            Open Vault
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {card?.kind === "handoff" && (
                  <div className="rounded-xl border border-violet-500/40 bg-violet-500/10 p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-violet-200">
                        <ExternalLink className="h-3.5 w-3.5 text-violet-400" />
                        Browser Handoff ({card.reason})
                      </span>
                      {card.resolved && (
                        <Badge tone={card.resolved === "resumed" ? "emerald" : "neutral"}>
                          {card.resolved}
                        </Badge>
                      )}
                    </div>
                    <p className="truncate font-mono text-[10px] text-violet-200/80">{card.currentUrl}</p>
                    {!card.resolved && onHandoffAction && (
                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          icon={<ExternalLink className="h-3 w-3" />}
                          onClick={() => onHandoffAction(card.handoffId, "resume")}
                        >
                          Resume Locally
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onHandoffAction(card.handoffId, "dismiss")}
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {card?.kind === "draft_preview" && (
                  <div className="rounded-xl border border-cyan-500/30 bg-zinc-900/90 p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-100">
                        <FileText className="h-3.5 w-3.5 text-cyan-400" />
                        {card.title}
                      </span>
                      <Badge tone="cyan">{card.status ?? "draft"}</Badge>
                    </div>
                    <pre className="whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-[11px] text-zinc-200 font-sans">
                      {card.body}
                    </pre>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Copy className="h-3 w-3" />}
                        onClick={() => {
                          if (onDraftCopy) {
                            onDraftCopy(card.body);
                          } else {
                            void navigator.clipboard?.writeText(card.body);
                          }
                        }}
                      >
                        Copy Draft
                      </Button>
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-zinc-800/60 bg-zinc-950/90 p-3.5 space-y-2.5">
        {/* Compact task-composer controls */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <select
            aria-label="Permission mode"
            value={permissionMode}
            onChange={(e) => setPermissionMode(e.target.value as PermissionMode)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-200"
          >
            <option value="read_only">Read only</option>
            <option value="guard">Guard</option>
            <option value="full_access">Full access</option>
          </select>

          <select
            aria-label="Effort selector"
            value={effortMode}
            onChange={(e) => setEffortMode(e.target.value as EffortMode)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-200"
          >
            <option value="standard">Effort: Standard</option>
            <option value="deep">Effort: Deep</option>
            <option value="ultrabrowse">Ultrabrowse</option>
          </select>

          <select
            aria-label="Model selector"
            value={selectedModelKey}
            onChange={(e) => setSelectedModelKey(e.target.value)}
            className="max-w-[145px] rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-200"
          >
            {modelOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setIncognito((v) => !v)}
            title="Incognito mode (no saved task context)"
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 cursor-pointer ${
              incognito
                ? "border-violet-500/50 bg-violet-500/15 text-violet-200"
                : "border-zinc-800 bg-zinc-900 text-zinc-400"
            }`}
          >
            <UserX className="h-3 w-3" /> Incognito
          </button>
        </div>

        {/* Working folder + Confirmation + Follow-up controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
          <div className="flex items-center gap-1.5">
            <Badge tone={confirmationMode === "ask_first" ? "cyan" : "amber"} className="px-2 py-0.5 text-[10px]">
              <ShieldAlert className="h-3 w-3" />
              {confirmationMode === "ask_first" ? "Ask first" : "Skip confirmation"}
            </Badge>
            <button
              type="button"
              onClick={() =>
                setConfirmationMode((m) => (m === "ask_first" ? "skip" : "ask_first"))
              }
              className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
            >
              Switch
            </button>
          </div>

          <select
            aria-label="Follow-up mode"
            value={followUpMode}
            onChange={(e) => setFollowUpMode(e.target.value as FollowUpMode)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-300"
          >
            <option value="after_task">Follow-up: After task</option>
            <option value="right_away">Follow-up: Right away</option>
          </select>
        </div>

        {projects.length > 0 && (
          <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
            <Folder className="h-3 w-3 text-cyan-400 shrink-0" />
            <select
              aria-label="Working folder project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-200"
            >
              <option value="">No project folder</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.folderPath ? `(${p.folderPath})` : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Quick @ / $ / / pickers */}
        {pickerOpen === "at" && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 space-y-1 text-[11px] max-h-32 overflow-y-auto">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 px-1">
              Attach tab or project context
            </div>
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className="w-full rounded px-2 py-1 text-left text-zinc-200 hover:bg-zinc-800 cursor-pointer truncate"
                onClick={() => {
                  setPrompt((p) => `${p}${p ? " " : ""}@tab:"${t.title}" `);
                  setPickerOpen(null);
                }}
              >
                @tab: {t.title}
              </button>
            ))}
            {projects.map((pr) => (
              <button
                key={pr.id}
                type="button"
                className="w-full rounded px-2 py-1 text-left text-cyan-200 hover:bg-zinc-800 cursor-pointer truncate"
                onClick={() => {
                  setPrompt((p) => `${p}${p ? " " : ""}@project:"${pr.name}" `);
                  setPickerOpen(null);
                }}
              >
                @project: {pr.name}
              </button>
            ))}
          </div>
        )}

        {pickerOpen === "slash" && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 space-y-1 text-[11px]">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 px-1">
              Skills & Commands
            </div>
            {SLASH_COMMANDS.map((c) => (
              <button
                key={c.cmd}
                type="button"
                className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left hover:bg-zinc-800 cursor-pointer"
                onClick={() => {
                  setPrompt((p) => `${p}${p ? " " : ""}${c.cmd} `);
                  setPickerOpen(null);
                }}
              >
                <span className="font-mono text-cyan-300">{c.cmd}</span>
                <span className="truncate text-[10px] text-zinc-400">{c.desc}</span>
              </button>
            ))}
          </div>
        )}

        {/* Input row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitPrompt();
          }}
          className="space-y-2"
        >
          <div className="flex items-end gap-2">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask about this page or start a task... (Shift+Enter for new line)"
              rows={2}
              className="flex-1 min-h-[40px] max-h-32 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-cyan-500/40 resize-y"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submitPrompt();
                }
              }}
            />
            <div className="flex flex-col gap-1">
              <Button
                type="submit"
                size="sm"
                disabled={!prompt.trim()}
                icon={<Send className="h-3.5 w-3.5" />}
              >
                Send
              </Button>
              {isRunning && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={onStop}
                  icon={<StopCircle className="h-3.5 w-3.5" />}
                >
                  Stop
                </Button>
              )}
            </div>
          </div>

          {(isRunning || queuedCount > 0) && (
            <div className="flex items-center gap-2 text-[10px] text-cyan-400">
              {isRunning && <span className="animate-pulse">● Running</span>}
              {queuedCount > 0 && <span>· {queuedCount} queued follow-up(s)</span>}
            </div>
          )}

          {dictateError && (
            <div className="text-[10px] text-rose-400">{dictateError}</div>
          )}
        </form>

        {/* Bottom utility row */}
        <div className="flex items-center justify-between text-[10px] text-zinc-400">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen((p) => (p === "at" ? null : "at"))}
              className="rounded px-1.5 py-0.5 font-mono hover:bg-zinc-800 hover:text-cyan-300 cursor-pointer"
            >
              @ Attach
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen((p) => (p === "slash" ? null : "slash"))}
              className="rounded px-1.5 py-0.5 font-mono hover:bg-zinc-800 hover:text-cyan-300 cursor-pointer"
            >
              $ / Skills
            </button>
            <button
              type="button"
              onClick={handleDictate}
              title="Dictate voice prompt"
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 cursor-pointer ${
                dictating
                  ? "bg-rose-500/20 text-rose-300"
                  : "hover:bg-zinc-800 hover:text-zinc-100"
              }`}
            >
              <Mic className="h-3 w-3" /> {dictating ? "Listening..." : "Dictate"}
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            Settings
          </button>
        </div>
      </div>
    </div>
  );
}
