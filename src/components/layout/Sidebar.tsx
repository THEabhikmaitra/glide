import {
  Activity,
  ArrowUpCircle,
  Globe,
  MessageSquarePlus,
  PanelLeftClose,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";
import { GlideLogo } from "@/components/ui";
import type { EngineProgressEvent, EngineStatus, GlideMetrics } from "@/lib/tauri-bridge";

export type NavTab = "console" | "profiles" | "routines" | "vault" | "settings";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  engineStatus: EngineStatus | null;
  engineProgress: EngineProgressEvent | null;
  metrics: GlideMetrics;
  onCheckEngine: () => void;
  onOpenQuickLauncher: () => void;
  onCollapse?: () => void;
  updateAvailableVersion?: string | null;
  onSelectUpdate?: () => void;
  onOpenFeedback?: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof Terminal;
}> = [
  { id: "console", label: "Live Console", icon: Terminal },
  { id: "profiles", label: "Profiles", icon: Globe },
  { id: "routines", label: "Routines", icon: Workflow },
  { id: "vault", label: "Vault & Triggers", icon: ShieldCheck },
  { id: "settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  engineStatus,
  engineProgress,
  metrics,
  onCheckEngine,
  onOpenQuickLauncher,
  onCollapse,
  updateAvailableVersion,
  onSelectUpdate,
  onOpenFeedback,
}: SidebarProps) {
  return (
    <aside
      className="flex w-[212px] shrink-0 flex-col border-r"
      style={{
        backgroundColor: "var(--aside-sidebar-bg)",
        borderColor: "var(--aside-border)",
        color: "var(--aside-text)",
      }}
    >
      <div
        className="flex items-center justify-between gap-2 px-3 py-2.5"
        style={{ borderBottom: "1px solid var(--aside-border)" }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GlideLogo className="h-5 w-5 shrink-0" />
          <span className="text-[13px] font-semibold tracking-tight text-[var(--aside-text)] truncate">
            Glide
          </span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            title="Quick Jump (Ctrl+K)"
            aria-label="Quick Jump"
            onClick={onOpenQuickLauncher}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
          </button>
          {onCollapse && (
            <button
              type="button"
              title="Hide sidebar (Ctrl+S)"
              aria-label="Hide sidebar"
              onClick={onCollapse}
              className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Clean inline single-line navigation rows (Aside-style calm density) */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-0.5 p-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? "page" : undefined}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--aside-pill-active)] font-semibold text-[var(--aside-text)]"
                  : "font-medium text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)]"
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${
                  active ? "text-[var(--aside-accent)]" : "text-[var(--aside-text-dim)]"
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Compact inline status footer (zero bulky dashboard cards) */}
      <div
        className="space-y-1.5 border-t px-3 py-2.5 text-[11px] text-[var(--aside-text-muted)]"
        style={{ borderColor: "var(--aside-border)" }}
      >
        {engineProgress && engineProgress.percent > 0 && engineProgress.percent < 100 && (
          <div className="space-y-1 pb-1">
            <div
              className="h-1 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: "var(--aside-track-bg)" }}
            >
              <div
                className="h-full transition-all"
                style={{
                  width: `${engineProgress.percent}%`,
                  backgroundColor: "var(--aside-accent)",
                }}
              />
            </div>
            <p className="truncate text-[10px] text-[var(--aside-text-dim)]">
              {engineProgress.message}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 tabular-nums truncate">
            <Activity className="h-3 w-3 text-emerald-500 shrink-0" />
            {metrics.totalTokensSaved.toLocaleString()} saved
          </span>
          <button
            type="button"
            onClick={onCheckEngine}
            title={engineStatus?.ready ? `Engine ready (${engineStatus.source}) — click to re-check` : "Sync browser engine"}
            className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[10.5px] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors shrink-0"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                engineStatus?.ready ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            <span>{engineStatus?.ready ? "Ready" : "Sync"}</span>
            <RefreshCw className="h-2.5 w-2.5 opacity-60" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--aside-text-dim)]">
          <span className="font-mono tabular-nums">v0.2.17</span>
          <div className="flex items-center gap-1.5">
            {updateAvailableVersion && onSelectUpdate && (
              <button
                type="button"
                onClick={onSelectUpdate}
                className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium cursor-pointer"
                style={{
                  backgroundColor: "var(--aside-accent-soft)",
                  color: "var(--aside-accent)",
                }}
              >
                <ArrowUpCircle className="h-3 w-3" />
                v{updateAvailableVersion}
              </button>
            )}
            {onOpenFeedback && (
              <button
                type="button"
                onClick={onOpenFeedback}
                className="inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
              >
                <MessageSquarePlus className="h-3 w-3" />
                Feedback
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
