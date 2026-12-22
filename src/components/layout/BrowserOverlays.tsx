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
import type { BotRunRecord, TaskLogEvent } from "@/lib/tauri-bridge";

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
        className="fixed w-56 rounded-xl border border-zinc-800 bg-zinc-950/95 p-1.5 shadow-2xl backdrop-blur-md text-xs text-zinc-200"
        style={{ left: Math.max(8, clampedX), top: Math.max(8, clampedY) }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Capture
        </div>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
          onClick={() => {
            onCapture("screen");
            onClose();
          }}
        >
          <Camera className="h-3.5 w-3.5 text-cyan-400" /> Screen
        </button>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
          onClick={() => {
            onCapture("full_page");
            onClose();
          }}
        >
          <Maximize2 className="h-3.5 w-3.5 text-cyan-400" /> Full page
        </button>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
          onClick={() => {
            onCapture("selection");
            onClose();
          }}
        >
          <Scan className="h-3.5 w-3.5 text-cyan-400" /> Selection
        </button>

        <div className="my-1 border-t border-zinc-800" />

        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
          onClick={() => {
            onTranslatePage();
            onClose();
          }}
        >
          <Languages className="h-3.5 w-3.5 text-emerald-400" /> Translate this page
        </button>

        {menu.selectedText && (
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
            onClick={() => {
              onTranslateSelection(menu.selectedText);
              onClose();
            }}
          >
            <Languages className="h-3.5 w-3.5 text-emerald-400" /> Translate selected text
          </button>
        )}

        <div className="my-1 border-t border-zinc-800" />

        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
          onClick={() => {
            onAskAside(
              menu.selectedText
                ? `Explain and summarize: "${menu.selectedText.slice(0, 400)}"`
                : undefined,
            );
            onClose();
          }}
        >
          <Sparkles className="h-3.5 w-3.5 text-cyan-400" /> Ask Aside
        </button>

        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
          onClick={() => {
            onOpenLasso();
            onClose();
          }}
        >
          <Scan className="h-3.5 w-3.5 text-violet-400" /> Lasso Selection
        </button>

        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
          onClick={() => {
            onCopyUrl();
            onClose();
          }}
        >
          <Copy className="h-3.5 w-3.5 text-zinc-400" /> Copy current URL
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
      className="fixed z-[65] flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950/95 px-2 py-1 shadow-2xl backdrop-blur-md"
      style={{ left: sel.x, top: sel.y }}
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
          className="rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-cyan-500/20 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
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
      className="fixed inset-0 z-[80] cursor-crosshair bg-zinc-950/40 backdrop-blur-[1px]"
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
      <div className="fixed top-4 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-xl border border-cyan-500/40 bg-zinc-950/95 px-4 py-2 text-xs text-cyan-200 shadow-2xl">
        <Scan className="h-4 w-4" />
        <span>Drag to lasso a region (Esc to exit)</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {rect && (
        <div
          className="fixed rounded-xl border-2 border-dashed border-cyan-400 bg-cyan-500/10"
          style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
        >
          {locked && (
            <div
              className="absolute -bottom-11 left-0 flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950/95 p-1.5 shadow-xl"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <Button size="sm" onClick={() => { onRunAction("ask", rect); onClose(); }}>
                Ask Aside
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

/* ---------------- Peek Preview & Mini Aside ---------------- */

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
                Open in Chromium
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
        <div className="space-y-3 text-xs text-zinc-300">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-[11px] text-cyan-200 break-all">
            {url}
          </div>
          <p className="text-zinc-400">
            Preview links quickly without leaving your current workspace. Click <strong>Open as Tab</strong> to promote it to a full tab, or <strong>Open in Chromium</strong> to launch inside an isolated Patchright profile.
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
    <div className="fixed bottom-4 right-4 z-[60] w-80 overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-950/95 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-zinc-100">Mini Glide · {title}</div>
          <div className="truncate font-mono text-[10px] text-zinc-400">{url}</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
          aria-label="Close Mini Aside"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-3 p-3 text-xs">
        <p className="text-zinc-400">
          Compact external link window. Promote to a full workspace tab or launch in an isolated browser profile.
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

/* ---------------- Expanded Agent Activity Modal ---------------- */

interface AgentActivityModalProps {
  open: boolean;
  onClose: () => void;
  runs: BotRunRecord[];
  logs: TaskLogEvent[];
  onFocusRun: (run: BotRunRecord) => void;
}

export function AgentActivityModal({
  open,
  onClose,
  runs,
  logs,
  onFocusRun,
}: AgentActivityModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Agent Activity & Background Tabs"
      description="Monitor active and recent autonomous runs across isolated browser tabs."
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {runs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
          No active agent tabs right now. Launch a task from <strong>Ask Aside</strong> or <strong>Live Console</strong>.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-h-[60vh] overflow-y-auto">
          {runs.map((run) => {
            const runLogs = logs.filter((l) => l.runId === run.runId).slice(-2);
            return (
              <div
                key={run.runId}
                className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-100 truncate">
                    <Activity
                      className={`h-3.5 w-3.5 shrink-0 ${
                        run.status === "running"
                          ? "text-cyan-400 animate-pulse"
                          : run.status === "success"
                            ? "text-emerald-400"
                            : "text-rose-400"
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
                <p className="line-clamp-2 text-[11px] text-zinc-300">{run.prompt}</p>
                {runLogs.length > 0 && (
                  <div className="rounded-lg border border-zinc-800/70 bg-zinc-900/50 p-2 font-mono text-[10px] text-zinc-400 space-y-0.5">
                    {runLogs.map((l, idx) => (
                      <div key={idx} className="truncate">
                        [{l.source}] {l.message}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between text-[10px] text-zinc-500">
                  <span>{run.provider} · {run.model}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onFocusRun(run);
                      onClose();
                    }}
                    className="text-cyan-400 hover:text-cyan-300 cursor-pointer font-medium"
                  >
                    Inspect →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
