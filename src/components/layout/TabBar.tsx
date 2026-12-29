import { useState } from "react";
import {
  Activity,
  Columns2,
  ExternalLink,
  Globe,
  LayoutGrid,
  Maximize2,
  Plus,
  Rows2,
  Settings,
  Sparkles,
  User,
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
  history?: string[];
  historyIdx?: number;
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
  onOpenSettings?: () => void;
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
  onOpenSettings,
}: TabBarProps) {
  const [activityOpen, setActivityOpen] = useState(false);
  const [tabMenu, setTabMenu] = useState<{ tab: Tab; x: number; y: number } | null>(null);
  const activeRuns = runs.filter((r) => r.status === "running");

  const renderTabIcon = (tab: Tab) => {
    if (tab.agent) {
      return <Activity className="h-3.5 w-3.5 shrink-0 text-[var(--aside-accent)] animate-pulse" />;
    }
    if (tab.url === "glide://settings") {
      return <Settings className="h-3.5 w-3.5 shrink-0 text-blue-500" />;
    }
    if (tab.url === "glide://tasks" || tab.url === "about:newtab") {
      return <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--aside-text-muted)]" />;
    }
    return <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--aside-text-muted)]" />;
  };

  return (
    <div
      className="relative flex h-10 items-center gap-1 px-2.5 overflow-x-auto shrink-0 z-20 select-none"
      style={{
        backgroundColor: "var(--aside-tab-bg)",
        color: "var(--aside-text)",
      }}
    >
      {/* Far-left Agent Activity / Overview icon (matches Aside top-left tab icon) */}
      <button
        type="button"
        onClick={() => setActivityOpen((o) => !o)}
        title="Agent Activity & Background Tabs"
        className={`relative mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
          activeRuns.length > 0 || activityOpen
            ? "bg-[var(--aside-pill-active)] text-[var(--aside-text)]"
            : "text-[var(--aside-text-muted)] hover:bg-[var(--aside-pill-active)] hover:text-[var(--aside-text)]"
        }`}
        aria-label="Agent Activity"
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        {activeRuns.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-blue-500 ring-2 ring-[var(--aside-tab-bg)]" />
        )}
      </button>

      {/* Horizontal tabs */}
      {tabs.map((tab) => {
        const active = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            onContextMenu={(e) => {
              e.preventDefault();
              setTabMenu({ tab, x: e.clientX, y: e.clientY });
            }}
            className={`group flex h-[30px] items-center gap-1.5 rounded-[10px] px-2.5 transition-all shrink-0 ${
              active
                ? "aside-tab-pill text-[var(--aside-text)] font-medium"
                : "text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)]"
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className="flex items-center gap-1.5 text-[12px] max-w-[165px] truncate cursor-pointer"
            >
              {renderTabIcon(tab)}
              <span className="truncate">{tab.title}</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCloseTab(tab.id);
              }}
              className={`h-4 w-4 rounded flex items-center justify-center cursor-pointer transition-opacity text-[var(--aside-text-dim)] hover:text-[var(--aside-text)] ${
                active ? "opacity-80 hover:opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
              aria-label={`Close ${tab.title}`}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}

      {/* New tab + button */}
      <button
        type="button"
        onClick={onNewTab}
        title="New Tab"
        aria-label="New Tab"
        className="ml-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-pill-active)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
      >
        <Plus className="h-4 w-4" />
      </button>

      <div className="flex-1 min-w-4" />

      {/* Compact Split View controls */}
      <div className="flex items-center gap-0.5 shrink-0 mr-1">
        <button
          type="button"
          title="Split side by side (Ctrl+Shift+\)"
          onClick={() => onSetSplitMode(splitMode === "side-by-side" ? "none" : "side-by-side")}
          className={`flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition-colors ${
            splitMode === "side-by-side"
              ? "bg-[var(--aside-accent-soft)] text-[var(--aside-accent)]"
              : "text-[var(--aside-text-muted)] hover:bg-[var(--aside-pill-active)] hover:text-[var(--aside-text)]"
          }`}
          aria-label="Split side by side"
        >
          <Columns2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Split stacked (Ctrl+Shift+-)"
          onClick={() => onSetSplitMode(splitMode === "stacked" ? "none" : "stacked")}
          className={`flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition-colors ${
            splitMode === "stacked"
              ? "bg-[var(--aside-accent-soft)] text-[var(--aside-accent)]"
              : "text-[var(--aside-text-muted)] hover:bg-[var(--aside-pill-active)] hover:text-[var(--aside-text)]"
          }`}
          aria-label="Split stacked"
        >
          <Rows2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Circular profile/avatar trigger */}
      <button
        type="button"
        onClick={onOpenSettings}
        title="Profiles & Browser Menu"
        aria-label="Profiles and Browser Menu"
        aria-haspopup="menu"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--aside-text)] text-[var(--aside-surface)] cursor-pointer hover:opacity-85 transition-opacity"
      >
        <User className="h-3.5 w-3.5" />
      </button>

      {/* Agent Activity dropdown */}
      {activityOpen && (
        <>
          <div className="fixed inset-0 z-[55]" onClick={() => setActivityOpen(false)} />
          <div
            className="fixed left-3 top-[46px] z-[60] w-72 rounded-xl p-2.5 text-xs aside-sheet"
            style={{ color: "var(--aside-text)" }}
          >
            <div
              className="flex items-center justify-between pb-2 mb-2 border-b"
              style={{ borderColor: "var(--aside-border)" }}
            >
              <span className="font-semibold">
                Agent Tabs {activeRuns.length > 0 ? `(${activeRuns.length})` : ""}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Expand Agent Activity"
                  onClick={() => {
                    setActivityOpen(false);
                    onExpandActivity();
                  }}
                  className="rounded-md p-1 text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivityOpen(false)}
                  className="rounded-md p-1 text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {runs.length === 0 ? (
              <p className="py-4 text-center text-[11px] text-[var(--aside-text-muted)]">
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
                    className="w-full rounded-lg border p-2 text-left hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
                    style={{ borderColor: "var(--aside-border)" }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{run.profileName}</span>
                      <span
                        className={`text-[10px] font-medium ${
                          run.status === "running"
                            ? "text-blue-500"
                            : run.status === "success"
                              ? "text-emerald-600"
                              : "text-rose-500"
                        }`}
                      >
                        {run.status}
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-[var(--aside-text-muted)] mt-0.5">
                      {run.prompt}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}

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
            className="fixed w-48 rounded-xl p-1.5 text-xs aside-sheet"
            style={{
              left: Math.min(tabMenu.x, window.innerWidth - 200),
              top: Math.min(tabMenu.y, window.innerHeight - 160),
              color: "var(--aside-text)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
              onClick={() => {
                onSetSplitMode("side-by-side");
                setTabMenu(null);
              }}
            >
              <Columns2 className="h-3.5 w-3.5 text-blue-500" /> Split side by side
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
              onClick={() => {
                onOpenMiniAside(tabMenu.tab);
                setTabMenu(null);
              }}
            >
              <ExternalLink className="h-3.5 w-3.5 text-emerald-500" /> Open in Mini Glide
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] text-rose-500 cursor-pointer"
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
