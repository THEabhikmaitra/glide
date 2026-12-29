import {
  Activity,
  ArrowUpCircle,
  Cpu,
  Globe,
  MessageSquarePlus,
  PanelLeftClose,
  Search,
  Settings,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";
import { Badge, Button, GlideLogo } from "@/components/ui";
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
  hint: string;
  icon: typeof Terminal;
}> = [
  { id: "console", label: "Live Console", hint: "Omnibox · Multi-Bot", icon: Terminal },
  { id: "profiles", label: "Profiles", hint: "Isolated Contexts", icon: Globe },
  { id: "routines", label: "0-Token Routines", hint: "DOM · API · Memory", icon: Workflow },
  { id: "vault", label: "Vault & Triggers", hint: "DPAPI · MCP · Channels", icon: ShieldCheck },
  { id: "settings", label: "Settings", hint: "Skills · Import · CLI", icon: Settings },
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
      className="flex w-[232px] shrink-0 flex-col border-r"
      style={{
        backgroundColor: "var(--aside-sidebar-bg)",
        borderColor: "var(--aside-border)",
        color: "var(--aside-text)",
      }}
    >
      <div
        className="flex items-center justify-between gap-2 border-b px-3.5 py-3"
        style={{ borderColor: "var(--aside-border)" }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <GlideLogo className="h-7 w-7 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-[13.5px] font-semibold leading-tight tracking-tight text-[var(--aside-text)]">
              Glide
            </h1>
            <p className="text-[10.5px] text-[var(--aside-text-dim)] truncate">
              AI Work Browser
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="Quick Launcher (Ctrl+K)"
            aria-label="Quick Launcher"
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

      <nav aria-label="Primary navigation" className="flex-1 space-y-0.5 p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? "page" : undefined}
              className={`flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--aside-accent-soft)] text-[var(--aside-accent)]"
                  : "text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)]"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-[var(--aside-accent)]" : "text-[var(--aside-text-dim)]"
                }`}
              />
              <div className="min-w-0">
                <div
                  className={`text-[12.5px] leading-tight truncate ${
                    active ? "font-semibold text-[var(--aside-text)]" : "font-medium"
                  }`}
                >
                  {item.label}
                </div>
                <div
                  className={`text-[10.5px] leading-tight mt-0.5 truncate ${
                    active ? "text-[var(--aside-text-muted)]" : "text-[var(--aside-text-dim)]"
                  }`}
                >
                  {item.hint}
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      <div
        className="space-y-2.5 border-t p-3"
        style={{ borderColor: "var(--aside-border)" }}
      >
        <div
          className="rounded-xl border px-3 py-2.5"
          style={{
            backgroundColor: "var(--aside-surface)",
            borderColor: "var(--aside-border)",
          }}
        >
          <div className="flex items-center justify-between text-[11px] text-[var(--aside-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-emerald-500" />
              Tokens Saved
            </span>
            <Badge tone="emerald">{metrics.totalZeroTokenRuns} replays</Badge>
          </div>
          <div className="mt-1 font-mono text-[16px] font-semibold tabular-nums text-[var(--aside-text)]">
            {metrics.totalTokensSaved.toLocaleString()}
          </div>
        </div>

        <div
          className="rounded-xl border px-3 py-2.5 space-y-2"
          style={{
            backgroundColor: "var(--aside-surface)",
            borderColor: "var(--aside-border)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--aside-text-muted)]">
              <Cpu className="h-3.5 w-3.5 text-[var(--aside-accent)]" />
              Engine
            </span>
            <Badge tone={engineStatus?.ready ? "cyan" : "amber"} dot>
              {engineStatus?.ready ? engineStatus.source : "Checking"}
            </Badge>
          </div>

          {engineProgress && engineProgress.percent > 0 && engineProgress.percent < 100 && (
            <div className="space-y-1">
              <div
                className="h-1.5 w-full overflow-hidden rounded-full"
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
              <p className="truncate text-[10px] text-[var(--aside-text-muted)]">
                {engineProgress.message}
              </p>
            </div>
          )}

          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={onCheckEngine}
          >
            Verify / Sync Engine
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2 px-1 text-[10.5px] text-[var(--aside-text-dim)]">
          <span className="font-mono tabular-nums">v0.2.15</span>
          <div className="flex items-center gap-1.5">
            {updateAvailableVersion && onSelectUpdate && (
              <button
                type="button"
                onClick={onSelectUpdate}
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium cursor-pointer transition-colors"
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
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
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
