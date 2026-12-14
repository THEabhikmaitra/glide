import {
  Activity,
  ArrowUpCircle,
  Cpu,
  Globe,
  MessageSquarePlus,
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
  updateAvailableVersion,
  onSelectUpdate,
  onOpenFeedback,
}: SidebarProps) {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800/90 bg-zinc-950/95">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 px-5 py-4">
        <div className="flex items-center gap-3">
          <GlideLogo className="h-9 w-9 shrink-0" />
          <div>
            <h1 className="text-base font-bold tracking-tight text-zinc-100">Glide</h1>
            <p className="text-[11px] text-zinc-400">0-Human AI Browser</p>
          </div>
        </div>
        <button
          type="button"
          title="Quick Launcher (Ctrl+K)"
          onClick={onOpenQuickLauncher}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[10px] font-mono text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 cursor-pointer"
        >
          <Search className="h-3 w-3" />
          Ctrl+K
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                active
                  ? "bg-cyan-500/12 text-cyan-200 border border-cyan-500/30"
                  : "text-zinc-400 border border-transparent hover:bg-zinc-900 hover:text-zinc-200"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? "text-cyan-400" : "text-zinc-500"}`} />
              <div className="min-w-0">
                <div className="text-xs font-semibold leading-tight">{item.label}</div>
                <div className="text-[10px] text-zinc-500">{item.hint}</div>
              </div>
            </button>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-zinc-800/80 p-4">
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              Tokens Saved
            </span>
            <Badge tone="emerald">{metrics.totalZeroTokenRuns} replays</Badge>
          </div>
          <div className="mt-1.5 font-mono text-lg font-bold text-zinc-100">
            {metrics.totalTokensSaved.toLocaleString()}
          </div>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
              Engine
            </span>
            <Badge tone={engineStatus?.ready ? "cyan" : "amber"} dot>
              {engineStatus?.ready ? engineStatus.source : "Checking"}
            </Badge>
          </div>

          {engineProgress && engineProgress.percent > 0 && engineProgress.percent < 100 && (
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-cyan-400 transition-all"
                  style={{ width: `${engineProgress.percent}%` }}
                />
              </div>
              <p className="truncate text-[10px] text-zinc-400">{engineProgress.message}</p>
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

        <div className="flex items-center justify-between gap-2 px-1 text-[10px] text-zinc-500">
          <span className="font-mono">v0.2.0</span>
          <div className="flex items-center gap-1.5">
            {updateAvailableVersion && onSelectUpdate && (
              <button
                type="button"
                onClick={onSelectUpdate}
                className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-1.5 py-0.5 font-medium text-cyan-300 hover:bg-cyan-500/30 cursor-pointer"
              >
                <ArrowUpCircle className="h-3 w-3" />
                v{updateAvailableVersion}
              </button>
            )}
            {onOpenFeedback && (
              <button
                type="button"
                onClick={onOpenFeedback}
                className="inline-flex items-center gap-1 rounded border border-zinc-800 px-1.5 py-0.5 text-zinc-400 hover:text-zinc-200 cursor-pointer"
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
