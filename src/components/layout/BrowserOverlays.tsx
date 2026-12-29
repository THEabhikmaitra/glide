import { useEffect, useState } from "react";
import {
  Activity,
  Camera,
  Copy,
  ExternalLink,
  Languages,
  Maximize2,
  Scan,
  Sparkles,
  X,
} from "lucide-react";
import { Badge, Button, Modal } from "@/components/ui";
import type { BotRunRecord, TaskFrameEvent, TaskLogEvent } from "@/lib/tauri-bridge";

/* ---------------- Colorful Agent Cursor Palette ---------------- */

const CURSOR_THEMES = [
  { fill: "#2563eb", ring: "rgba(37, 99, 235, 0.35)", pill: "bg-blue-600 text-white" },
  { fill: "#059669", ring: "rgba(5, 150, 105, 0.35)", pill: "bg-emerald-600 text-white" },
  { fill: "#7c3aed", ring: "rgba(124, 58, 237, 0.35)", pill: "bg-violet-600 text-white" },
  { fill: "#ea580c", ring: "rgba(234, 88, 12, 0.35)", pill: "bg-orange-600 text-white" },
  { fill: "#db2777", ring: "rgba(219, 39, 119, 0.35)", pill: "bg-pink-600 text-white" },
];

const CURSOR_WAYPOINTS: Array<{ x: number; y: number }> = [
  { x: 24, y: 34 },
  { x: 64, y: 28 },
  { x: 48, y: 58 },
  { x: 76, y: 66 },
  { x: 30, y: 72 },
  { x: 54, y: 40 },
];

function cursorThemeFor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash += seed.charCodeAt(i);
  return CURSOR_THEMES[hash % CURSOR_THEMES.length];
}

function AgentCursorViewport({
  run,
  logs,
  frame,
  compact = false,
}: {
  run: BotRunRecord;
  logs: TaskLogEvent[];
  frame?: TaskFrameEvent;
  compact?: boolean;
}) {
  const runLogs = logs.filter((l) => l.runId === run.runId);
  const latestLog = runLogs[runLogs.length - 1];
  const theme = cursorThemeFor(run.runId);
  const stepIdx = runLogs.length % CURSOR_WAYPOINTS.length;
  const fallbackPoint = CURSOR_WAYPOINTS[stepIdx];
  const point = frame
    ? { x: Math.min(92, Math.max(4, frame.cursorX)), y: Math.min(82, Math.max(18, frame.cursorY)) }
    : fallbackPoint;
  const isRunning = run.status === "running";

  return (
    <div
      className={`relative overflow-hidden rounded-xl border ${compact ? "h-36" : "h-44"}`}
      style={{
        borderColor: "var(--aside-border)",
        background:
          "radial-gradient(circle at 20% 20%, rgba(37,99,235,0.08), transparent 55%), var(--aside-panel)",
      }}
    >
      {/* Mini browser chrome */}
      <div
        className="relative z-10 flex items-center justify-between gap-2 border-b px-2.5 py-1 text-[10px]"
        style={{ borderColor: "var(--aside-border)", backgroundColor: "var(--aside-surface)" }}
      >
        <div className="flex items-center gap-1 shrink-0">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
        </div>
        <span className="truncate font-mono text-[var(--aside-text-muted)]">
          {frame?.url || `${run.profileName} · ${run.model}`}
        </span>
        <span
          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
            isRunning
              ? "bg-blue-500/15 text-blue-600"
              : run.status === "success"
                ? "bg-emerald-500/15 text-emerald-600"
                : "bg-rose-500/15 text-rose-600"
          }`}
        >
          {isRunning ? (frame ? "LIVE CDP" : "LIVE") : run.status.toUpperCase()}
        </span>
      </div>

      {/* Real streamed Patchright JPEG viewport frame (falls back to skeleton until 1st frame arrives) */}
      {frame?.imageBase64 ? (
        <img
          src={`data:image/jpeg;base64,${frame.imageBase64}`}
          alt={`Live viewport preview for ${run.profileName}`}
          className="h-full w-full object-cover object-top select-none"
        />
      ) : (
        <div className="p-3 space-y-2 opacity-50 pointer-events-none">
          <div className="h-2 w-2/5 rounded-full" style={{ backgroundColor: "var(--aside-border-strong)" }} />
          <div className="h-1.5 w-4/5 rounded-full" style={{ backgroundColor: "var(--aside-border)" }} />
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="h-10 rounded-lg" style={{ backgroundColor: "var(--aside-border)" }} />
            <div className="h-10 rounded-lg" style={{ backgroundColor: "var(--aside-border)" }} />
            <div className="h-10 rounded-lg" style={{ backgroundColor: "var(--aside-border)" }} />
          </div>
        </div>
      )}

      {/* Colorful animated agent cursor + click ripple */}
      <div
        className="pointer-events-none absolute z-10 transition-all duration-500 ease-out"
        style={{ left: `${point.x}%`, top: `${point.y}%` }}
      >
        {isRunning && (
          <span
            className="absolute -left-2.5 -top-2.5 h-6 w-6 rounded-full animate-ping"
            style={{ backgroundColor: theme.ring }}
          />
        )}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          className="relative drop-shadow-md"
          aria-hidden="true"
        >
          <path
            d="M4 3L20 11L13 13.5L10.5 21L4 3Z"
            fill={theme.fill}
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        <span
          className={`absolute left-3.5 top-3.5 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-semibold shadow-sm ${theme.pill}`}
        >
          {run.profileName}
        </span>
      </div>

      {/* Live action ticker */}
      <div
        className="absolute inset-x-0 bottom-0 z-10 border-t px-2.5 py-1 font-mono text-[9.5px] truncate backdrop-blur-sm"
        style={{
          borderColor: "var(--aside-border)",
          backgroundColor: "color-mix(in srgb, var(--aside-surface) 90%, transparent)",
          color: "var(--aside-text-muted)",
        }}
      >
        {frame?.action || (latestLog ? `[${latestLog.source}] ${latestLog.message}` : run.prompt)}
      </div>
    </div>
  );
}

/* ---------------- Floating Live Agent Preview Card ---------------- */

export function AgentLivePreviewDock({
  runs,
  logs,
  frames,
  onExpand,
  onFocusRun,
}: {
  runs: BotRunRecord[];
  logs: TaskLogEvent[];
  frames: Record<string, TaskFrameEvent>;
  onExpand: () => void;
  onFocusRun: (run: BotRunRecord) => void;
}) {
  const [dismissedRunId, setDismissedRunId] = useState<string | null>(null);
  const activeRun = runs.find((r) => r.status === "running");

  if (!activeRun || dismissedRunId === activeRun.runId) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[58] w-72 aside-popover overflow-hidden p-2 space-y-2"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center justify-between px-1">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
          <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
          Live Agent Preview
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onExpand}
            aria-label="Expand live agent preview"
            className="rounded p-1 text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] cursor-pointer"
          >
            <Maximize2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setDismissedRunId(activeRun.runId)}
            aria-label="Hide live agent preview"
            className="rounded p-1 text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onFocusRun(activeRun)}
        className="block w-full text-left cursor-pointer"
      >
        <AgentCursorViewport run={activeRun} logs={logs} frame={frames[activeRun.runId]} compact />
      </button>
    </div>
  );
}

/* ---------------- Page Right-Click Context Menu ---------------- */

export interface PageContextMenuState {
  x: number;
  y: number;
  selectedText: string;
}

interface PageContextMenuProps {
  menu: PageContextMenuState | null;
  onClose: () => void;
  onCapture: (mode: "screen" | "full_page" | "selection") => void;
  onTranslatePage: () => void;
  onTranslateSelection: (text: string) => void;
  onAskAside: (prompt?: string) => void;
  onCopyUrl: () => void;
  onOpenLasso: () => void;
}

export function PageContextMenu({
  menu,
  onClose,
  onCapture,
  onTranslatePage,
  onTranslateSelection,
  onAskAside,
  onCopyUrl,
  onOpenLasso,
}: PageContextMenuProps) {
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu, onClose]);

  if (!menu) return null;

  const clampedX = Math.min(menu.x, window.innerWidth - 240);
  const clampedY = Math.min(menu.y, window.innerHeight - 310);

  return (
    <div
      className="fixed inset-0 z-[70]"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        role="menu"
        className="fixed w-56 aside-popover p-1.5 text-xs"
        style={{
          left: Math.max(8, clampedX),
          top: Math.max(8, clampedY),
          color: "var(--aside-text)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--aside-text-dim)]">
          Capture
        </div>
        <button
          role="menuitem"
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
          onClick={() => {
            onCapture("screen");
            onClose();
          }}
        >
          <Camera className="h-3.5 w-3.5 text-blue-500" /> Screen
        </button>
        <button
          role="menuitem"
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
          onClick={() => {
            onCapture("full_page");
            onClose();
          }}
        >
          <Maximize2 className="h-3.5 w-3.5 text-blue-500" /> Full page
        </button>
        <button
          role="menuitem"
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
          onClick={() => {
            onCapture("selection");
            onClose();
          }}
        >
          <Scan className="h-3.5 w-3.5 text-blue-500" /> Selection
        </button>

        <div className="my-1 border-t" style={{ borderColor: "var(--aside-border)" }} />

        <button
          role="menuitem"
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
          onClick={() => {
            onTranslatePage();
            onClose();
          }}
        >
          <Languages className="h-3.5 w-3.5 text-emerald-500" /> Translate this page
        </button>

        {menu.selectedText && (
          <button
            role="menuitem"
            type="button"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
            onClick={() => {
              onTranslateSelection(menu.selectedText);
              onClose();
            }}
          >
            <Languages className="h-3.5 w-3.5 text-emerald-500" /> Translate selected text
          </button>
        )}

        <div className="my-1 border-t" style={{ borderColor: "var(--aside-border)" }} />

        <button
          role="menuitem"
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
          onClick={() => {
            onAskAside(
              menu.selectedText
                ? `Explain and summarize: "${menu.selectedText.slice(0, 400)}"`
                : undefined,
            );
            onClose();
          }}
        >
          <Sparkles className="h-3.5 w-3.5 text-blue-500" /> Ask Glide
        </button>

        <button
          role="menuitem"
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
          onClick={() => {
            onOpenLasso();
            onClose();
          }}
        >
          <Scan className="h-3.5 w-3.5 text-violet-500" /> Lasso Selection
        </button>

        <button
          role="menuitem"
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
          onClick={() => {
            onCopyUrl();
            onClose();
          }}
        >
          <Copy className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" /> Copy current URL
        </button>
      </div>
    </div>
  );
}

/* ---------------- Selection Floating Action Bar ---------------- */

interface SelectionActionBarProps {
  enabled: boolean;
  actions: string[];
  onAction: (action: string, text: string) => void;
}

export function SelectionActionBar({
  enabled,
  actions,
  onAction,
}: SelectionActionBarProps) {
  const [sel, setSel] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!enabled) {
      setSel(null);
      return;
    }
    const handleMouseUp = () => {
      setTimeout(() => {
        const active = document.activeElement;
        if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
          setSel(null);
          return;
        }
        const selection = window.getSelection();
        const text = selection?.toString().trim() ?? "";
        if (text.length < 3 || !selection || selection.rangeCount === 0) {
          setSel(null);
          return;
        }
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
          setSel(null);
          return;
        }
        setSel({
          text,
          x: Math.min(Math.max(12, rect.left + rect.width / 2 - 120), window.innerWidth - 260),
          y: Math.max(12, rect.top - 42),
        });
      }, 15);
    };
    const handleClear = () => setSel(null);
    document.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("scroll", handleClear, true);
    return () => {
      document.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("scroll", handleClear, true);
    };
  }, [enabled]);

  if (!enabled || !sel) return null;

  return (
    <div
      className="fixed z-[65] flex items-center gap-1 aside-popover px-2 py-1"
      style={{ left: sel.x, top: sel.y, color: "var(--aside-text)" }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {actions.map((action) => (
        <button
          key={action}
          type="button"
          onClick={() => {
            onAction(action, sel.text);
            setSel(null);
            window.getSelection()?.removeAllRanges();
          }}
          className="rounded-lg px-2 py-1 text-[11px] font-medium hover:bg-[var(--aside-accent-soft)] hover:text-[var(--aside-accent)] cursor-pointer whitespace-nowrap"
        >
          {action}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Lasso Selection Overlay ---------------- */

interface LassoOverlayProps {
  open: boolean;
  onClose: () => void;
  onRunAction: (action: "ask" | "copy" | "search" | "capture", region: { x: number; y: number; w: number; h: number }) => void;
}

export function LassoOverlay({ open, onClose, onRunAction }: LassoOverlayProps) {
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [end, setEnd] = useState<{ x: number; y: number } | null>(null);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!open) {
      setStart(null);
      setEnd(null);
      setLocked(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const rect =
    start && end
      ? {
          x: Math.min(start.x, end.x),
          y: Math.min(start.y, end.y),
          w: Math.abs(end.x - start.x),
          h: Math.abs(end.y - start.y),
        }
      : null;

  return (
    <div
      className="fixed inset-0 z-[80] cursor-crosshair bg-black/30 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (locked) return;
        setStart({ x: e.clientX, y: e.clientY });
        setEnd({ x: e.clientX, y: e.clientY });
      }}
      onMouseMove={(e) => {
        if (!start || locked) return;
        setEnd({ x: e.clientX, y: e.clientY });
      }}
      onMouseUp={() => {
        if (start && end && Math.abs(end.x - start.x) > 12 && Math.abs(end.y - start.y) > 12) {
          setLocked(true);
        }
      }}
    >
      <div className="fixed top-4 left-1/2 -translate-x-1/2 flex items-center gap-3 aside-popover px-4 py-2 text-xs">
        <Scan className="h-4 w-4 text-blue-500" />
        <span>Drag to lasso a region (Esc to exit)</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Exit lasso"
          className="rounded-md p-1 hover:bg-[var(--aside-row-hover)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {rect && (
        <div
          className="fixed rounded-xl border-2 border-dashed border-blue-500 bg-blue-500/10"
          style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
        >
          {locked && (
            <div
              className="absolute -bottom-11 left-0 flex items-center gap-1 aside-popover p-1.5"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <Button size="sm" onClick={() => { onRunAction("ask", rect); onClose(); }}>
                Ask Glide
              </Button>
              <Button size="sm" variant="secondary" onClick={() => { onRunAction("capture", rect); onClose(); }}>
                Capture
              </Button>
              <Button size="sm" variant="secondary" onClick={() => { onRunAction("search", rect); onClose(); }}>
                Search
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { onRunAction("copy", rect); onClose(); }}>
                Copy
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- Peek Preview & Mini Glide ---------------- */

interface PeekModalProps {
  url: string | null;
  onClose: () => void;
  onOpenAsTab: (url: string) => void;
  onOpenExternal: (url: string) => void;
}

export function PeekModal({ url, onClose, onOpenAsTab, onOpenExternal }: PeekModalProps) {
  return (
    <Modal
      open={url !== null}
      onClose={onClose}
      title="Peek Preview"
      description={url ?? ""}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          {url && (
            <>
              <Button variant="secondary" icon={<ExternalLink className="h-3.5 w-3.5" />} onClick={() => onOpenExternal(url)}>
                Open in Browser
              </Button>
              <Button onClick={() => { onOpenAsTab(url); onClose(); }}>
                Open as Tab
              </Button>
            </>
          )}
        </>
      }
    >
      {url && (
        <div className="space-y-3 text-xs">
          <div className="rounded-xl border p-4 font-mono text-[11px] break-all" style={{ borderColor: "var(--aside-border)", backgroundColor: "var(--aside-panel)" }}>
            {url}
          </div>
          <p className="text-[var(--aside-text-muted)]">
            Preview links quickly without leaving your workspace. Click <strong>Open as Tab</strong> to promote it to a full tab.
          </p>
        </div>
      )}
    </Modal>
  );
}

interface MiniAsideWindowProps {
  url: string | null;
  title: string;
  onClose: () => void;
  onOpenAsTab: (url: string) => void;
  onOpenExternal: (url: string) => void;
}

export function MiniAsideWindow({
  url,
  title,
  onClose,
  onOpenAsTab,
  onOpenExternal,
}: MiniAsideWindowProps) {
  if (!url) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[60] w-80 overflow-hidden aside-popover">
      <div className="flex items-center justify-between border-b px-3 py-2" style={{ borderColor: "var(--aside-border)" }}>
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold">Mini Glide · {title}</div>
          <div className="truncate font-mono text-[10px] text-[var(--aside-text-muted)]">{url}</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 hover:bg-[var(--aside-row-hover)] cursor-pointer"
          aria-label="Close Mini Glide"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-3 p-3 text-xs">
        <p className="text-[var(--aside-text-muted)]">
          Compact external link window. Promote to a full tab or launch in an isolated profile.
        </p>
        <div className="flex items-center gap-2">
          <Button size="sm" className="flex-1" onClick={() => { onOpenAsTab(url); onClose(); }}>
            Open as Tab
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<ExternalLink className="h-3.5 w-3.5" />}
            onClick={() => onOpenExternal(url)}
          >
            Launch
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Expanded Agent Activity Modal with Live Colorful Cursors ---------------- */

interface AgentActivityModalProps {
  open: boolean;
  onClose: () => void;
  runs: BotRunRecord[];
  logs: TaskLogEvent[];
  frames: Record<string, TaskFrameEvent>;
  onFocusRun: (run: BotRunRecord) => void;
}

export function AgentActivityModal({
  open,
  onClose,
  runs,
  logs,
  frames,
  onFocusRun,
}: AgentActivityModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Agent Activity & Live Previews"
      description="Watch real-time viewport frames, colorful agent cursors, and live logs across concurrent Glide runs."
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {runs.length === 0 ? (
        <div
          className="rounded-xl border border-dashed p-8 text-center text-xs text-[var(--aside-text-muted)]"
          style={{ borderColor: "var(--aside-border)" }}
        >
          No active agent tabs right now. Launch a task from <strong>Ask Glide</strong> or <strong>Live Console</strong>.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 max-h-[62vh] overflow-y-auto">
          {runs.map((run) => (
            <div
              key={run.runId}
              className="aside-group-card p-3 space-y-2.5 text-xs"
            >
              <AgentCursorViewport run={run} logs={logs} frame={frames[run.runId]} />
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                  <Activity
                    className={`h-3.5 w-3.5 shrink-0 ${
                      run.status === "running"
                        ? "text-blue-500 animate-pulse"
                        : run.status === "success"
                          ? "text-emerald-500"
                          : "text-rose-500"
                    }`}
                  />
                  {run.profileName}
                </span>
                <Badge
                  tone={
                    run.status === "running"
                      ? "cyan"
                      : run.status === "success"
                        ? "emerald"
                        : "rose"
                  }
                >
                  {run.status}
                </Badge>
              </div>
              <p className="line-clamp-2 text-[11px] text-[var(--aside-text-muted)]">{run.prompt}</p>
              <div className="flex items-center justify-between text-[10px] text-[var(--aside-text-dim)]">
                <span>{run.provider} · {run.model}</span>
                <button
                  type="button"
                  onClick={() => {
                    onFocusRun(run);
                    onClose();
                  }}
                  className="text-blue-600 hover:underline cursor-pointer font-medium"
                >
                  Open logs →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
