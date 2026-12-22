import { useState } from "react";
import {
  Activity,
  Bot,
  Columns2,
  ExternalLink,
  Globe,
  Maximize2,
  Plus,
  Rows2,
  X,
} from "lucide-react";
import type { BotRunRecord } from "@/lib/tauri-bridge";
import type { SplitMode } from "@/lib/workspace-state";

export interface Tab {
  id: string;
  title: string;
  url: string;
  active: boolean;
  agent?: boolean;
}

export interface TabBarProps {
  tabs: Tab[];
  activeTabId: string | null;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  runs: BotRunRecord[];
  splitMode: SplitMode;
  onSetSplitMode: (mode: SplitMode) => void;
  onOpenMiniAside: (tab: Tab) => void;
  onExpandActivity: () => void;
  onFocusRun: (run: BotRunRecord) => void;
}

export function TabBar({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  runs,
  splitMode,
  onSetSplitMode,
  onOpenMiniAside,
  onExpandActivity,
  onFocusRun,
}: TabBarProps) {
  const [activityOpen, setActivityOpen] = useState(false);
  const [tabMenu, setTabMenu] = useState<{ tab: Tab; x: number; y: number } | null>(null);
  const activeRuns = runs.filter((r) => r.status === "running");

  return (
    <div className="relative flex items-center gap-1 border-b border-zinc-800/50 bg-zinc-950/60 backdrop-blur px-3 py-1.5 overflow-x-auto shrink-0 z-20">
      {tabs.map((tab) => {
        const active = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            onContextMenu={(e) => {
              e.preventDefault();
              setTabMenu({ tab, x: e.clientX, y: e.clientY });
            }}
            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 transition-colors cursor-default shrink-0 ${
              active
                ? "border-cyan-500/50 bg-cyan-500/10 text-zinc-100 shadow-sm shadow-cyan-500/10"
                : "border-transparent bg-zinc-900/40 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 hover:bg-zinc-800/60"
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className="flex items-center gap-1.5 text-xs max-w-[160px] truncate cursor-pointer"
            >
              {tab.agent ? (
                <Activity className="h-3 w-3 shrink-0 text-cyan-400 animate-pulse" />
              ) : (
                <Globe className="h-3 w-3 shrink-0 text-zinc-500" />
              )}
              <span className="font-medium truncate">{tab.title}</span>
              {tab.agent && (
                <span className="h-4 w-4 shrink-0 rounded-full bg-cyan-500 text-[9px] font-bold text-zinc-950 flex items-center justify-center">
                  A
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCloseTab(tab.id);
              }}
              className="h-4 w-4 rounded text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 cursor-pointer transition-colors flex items-center justify-center"
              aria-label={`Close ${tab.title}`}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}

      <button
        type="button"
        onClick={onNewTab}
        className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/40 px-2 py-1 text-xs text-zinc-400 hover:border-zinc-600 hover:text-zinc-100 cursor-pointer transition-colors shrink-0"
      >
        <Plus className="h-3 w-3" /> New
      </button>

      <div className="flex-1 min-w-4" />

      {/* Split View controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          title="Split side by side (Ctrl+Shift+\)"
          onClick={() => onSetSplitMode(splitMode === "side-by-side" ? "none" : "side-by-side")}
          className={`rounded-lg border p-1.5 cursor-pointer transition-colors ${
            splitMode === "side-by-side"
              ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-300"
              : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-zinc-100"
          }`}
          aria-label="Split side by side"
        >
          <Columns2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Split stacked (Ctrl+Shift+-)"
          onClick={() => onSetSplitMode(splitMode === "stacked" ? "none" : "stacked")}
          className={`rounded-lg border p-1.5 cursor-pointer transition-colors ${
            splitMode === "stacked"
              ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-300"
              : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-zinc-100"
          }`}
          aria-label="Split stacked"
        >
          <Rows2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Live Agent Activity menu */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => setActivityOpen((o) => !o)}
          className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] cursor-pointer transition-colors ${
            activeRuns.length > 0
              ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
              : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Bot className={`h-3 w-3 ${activeRuns.length > 0 ? "text-cyan-400 animate-pulse" : "text-zinc-400"}`} />
          <span>Agent Activity</span>
          {activeRuns.length > 0 && (
            <span className="rounded-full bg-cyan-500 px-1.5 text-[9px] font-bold text-zinc-950">
              {activeRuns.length}
            </span>
          )}
        </button>

        {activityOpen && (
          <div className="fixed right-3 top-[92px] z-[60] w-72 rounded-xl border border-zinc-800 bg-zinc-950/95 p-2.5 shadow-2xl backdrop-blur-md text-xs">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-2">
              <span className="font-semibold text-zinc-100">Agent Tabs</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Expand Agent Activity"
                  onClick={() => {
                    setActivityOpen(false);
                    onExpandActivity();
                  }}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-cyan-300 cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivityOpen(false)}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {runs.length === 0 ? (
              <p className="py-3 text-center text-[11px] text-zinc-500">
                No agent tabs running yet.
              </p>
            ) : (
              <div className="max-h-56 space-y-1.5 overflow-y-auto">
                {runs.slice(0, 6).map((run) => (
                  <button
                    key={run.runId}
                    type="button"
                    onClick={() => {
                      onFocusRun(run);
                      setActivityOpen(false);
                    }}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900/50 p-2 text-left hover:border-cyan-500/40 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-zinc-200">{run.profileName}</span>
                      <span className={`text-[10px] ${run.status === "running" ? "text-cyan-300" : run.status === "success" ? "text-emerald-300" : "text-rose-300"}`}>
                        {run.status}
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-zinc-400 mt-0.5">{run.prompt}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tab right-click menu */}
      {tabMenu && (
        <div
          className="fixed inset-0 z-[70]"
          onClick={() => setTabMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setTabMenu(null);
          }}
        >
          <div
            className="fixed w-48 rounded-xl border border-zinc-800 bg-zinc-950/95 p-1.5 shadow-2xl text-xs text-zinc-200"
            style={{ left: Math.min(tabMenu.x, window.innerWidth - 200), top: Math.min(tabMenu.y, window.innerHeight - 160) }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
              onClick={() => {
                onSetSplitMode("side-by-side");
                setTabMenu(null);
              }}
            >
              <Columns2 className="h-3.5 w-3.5 text-cyan-400" /> Split side by side
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
              onClick={() => {
                onOpenMiniAside(tabMenu.tab);
                setTabMenu(null);
              }}
            >
              <ExternalLink className="h-3.5 w-3.5 text-emerald-400" /> Open in Mini Glide
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 text-rose-300 cursor-pointer"
              onClick={() => {
                onCloseTab(tabMenu.tab.id);
                setTabMenu(null);
              }}
            >
              <X className="h-3.5 w-3.5" /> Close tab
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
