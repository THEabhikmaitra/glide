import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Bell,
  Brain,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Clock,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Folder,
  FolderPlus,
  Globe,
  Hand,
  KeyRound,
  Keyboard,
  Languages,
  Lock,
  MessageCircle,
  Monitor,
  Plus,
  Puzzle,
  RotateCcw,
  Save,
  Scan,
  Search,
  Settings,
  Sparkles,
  Terminal,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  GlideLogo,
  Input,
  Select,
  Textarea,
  type DataColumn,
} from "@/components/ui";
import {
  tauriBridge,
  type AppSettings,
  type DetectedAgent,
  type DetectedBrowser,
  type GlideMetrics,
  type Project,
  type Workflow,
} from "@/lib/tauri-bridge";
import {
  DEFAULT_SHORTCUTS,
  SIDEBAR_SECTION_LABELS,
  type AsidePrefs,
  type EffortMode,
  type EngineMode,
  type FollowUpMode,
  type PermissionMode,
  type SidebarSectionId,
  type TaskItem,
} from "@/lib/workspace-state";

interface SettingsPageProps {
  appSettings: AppSettings;
  projects: Project[];
  workflows: Workflow[];
  tasks: TaskItem[];
  metrics: GlideMetrics;
  asidePrefs: AsidePrefs;
  onUpdateAsidePrefs: (next: AsidePrefs) => void;
  onNavigateTab: (tab: "console" | "profiles" | "routines" | "vault" | "settings") => void;
  layoutMode: "san-francisco" | "new-york";
  themeMode: "system" | "light" | "dark";
  zoomLevel: number;
  setLayoutMode: (m: "san-francisco" | "new-york") => void;
  setThemeMode: (m: "system" | "light" | "dark") => void;
  setZoomLevel: (z: number) => void;
  onSettingsSaved: (next: AppSettings) => void;
  onRefreshAll: () => void;
  onOpenOnboarding: () => void;
  onClose?: () => void;
}

type SettingsView =
  | "general"
  | "account"
  | "about"
  | "languages"
  | "shortcuts"
  | "sidebar_prefs"
  | "plan"
  | "devices"
  | "notifications"
  | "privacy"
  | "models"
  | "capabilities"
  | "memory"
  | "permissions"
  | "developers"
  | "vault_opts"
  | "context_awareness"
  | "routines"
  | "channels"
  | "projects"
  | "lasso"
  | "telemetry";

const VIEW_TITLES: Record<SettingsView, string> = {
  general: "General",
  account: "Account",
  about: "About",
  languages: "Languages",
  shortcuts: "Keyboard shortcuts",
  sidebar_prefs: "Sidebar & previews",
  plan: "Plan & usage",
  devices: "Devices",
  notifications: "Notifications",
  privacy: "Privacy",
  models: "Models",
  capabilities: "Capabilities",
  memory: "Memory",
  permissions: "Permissions",
  developers: "Developers",
  vault_opts: "Glide Vault",
  context_awareness: "Context Awareness",
  routines: "Routines",
  channels: "Channels",
  projects: "Projects",
  lasso: "Lasso & Selection",
  telemetry: "Updates & Telemetry",
};

interface SkillDef {
  key: string;
  label: string;
  desc: string;
}

const BUILTIN_SKILLS: SkillDef[] = [
  { key: "visual_browse", label: "Visual Browse Fallback", desc: "Attach JPEG vision snapshot when ariaSnapshot() fails or page has sparse DOM." },
  { key: "adblock", label: "AdBlock & Tracker Shield", desc: "Block third-party ad/analytics networks inside isolated browser contexts." },
  { key: "xhr_sniffer", label: "XHR / GraphQL API Sniffer", desc: "Intercept JSON responses during cold runs for $0-token direct HTTP replay." },
  { key: "secure_form", label: "Secure Form & DPAPI Blind Autofill", desc: "Inject credentials directly into DOM without exposing passwords to LLMs." },
  { key: "captcha_handoff", label: "Cloud→Local CAPTCHA / 2FA Handoff", desc: "Export cookies/storageState when a challenge appears in headless mode." },
  { key: "auto_memory", label: "Auto-Learn Markdown Memory", desc: "Append discovered site quirks into %LOCALAPPDATA%\\Glide\\memory\\<domain>.md." },
  { key: "computer_use", label: "OS Computer Use (Opt-In)", desc: "Allow local desktop automation outside browser sandbox when explicitly granted." },
];

interface NavEntry {
  id: SettingsView;
  group: "primary" | "Agent" | "Features" | "Extras";
  label: string;
  icon: typeof Settings;
  tileBg: string;
}

const SIDEBAR_ITEMS: NavEntry[] = [
  { id: "general", group: "primary", label: "General", icon: Settings, tileBg: "bg-zinc-500" },
  { id: "plan", group: "primary", label: "Plan & usage", icon: CreditCard, tileBg: "bg-emerald-500" },
  { id: "devices", group: "primary", label: "Devices", icon: Monitor, tileBg: "bg-slate-500" },
  { id: "notifications", group: "primary", label: "Notifications", icon: Bell, tileBg: "bg-rose-500" },
  { id: "privacy", group: "primary", label: "Privacy", icon: Hand, tileBg: "bg-blue-500" },

  { id: "models", group: "Agent", label: "Models", icon: Sparkles, tileBg: "bg-violet-500" },
  { id: "capabilities", group: "Agent", label: "Capabilities", icon: Puzzle, tileBg: "bg-amber-500" },
  { id: "memory", group: "Agent", label: "Memory", icon: Brain, tileBg: "bg-green-500" },
  { id: "permissions", group: "Agent", label: "Permissions", icon: Lock, tileBg: "bg-neutral-500" },
  { id: "developers", group: "Agent", label: "Developers", icon: Terminal, tileBg: "bg-zinc-700" },

  { id: "vault_opts", group: "Features", label: "Glide Vault", icon: KeyRound, tileBg: "bg-slate-700" },
  { id: "context_awareness", group: "Features", label: "Context Awareness", icon: Eye, tileBg: "bg-purple-500" },
  { id: "routines", group: "Features", label: "Routines", icon: Clock, tileBg: "bg-orange-500" },
  { id: "channels", group: "Features", label: "Channels", icon: MessageCircle, tileBg: "bg-emerald-600" },

  { id: "projects", group: "Extras", label: "Projects", icon: Folder, tileBg: "bg-sky-500" },
  { id: "lasso", group: "Extras", label: "Lasso & Selection", icon: Scan, tileBg: "bg-indigo-500" },
  { id: "telemetry", group: "Extras", label: "Updates & Telemetry", icon: Activity, tileBg: "bg-blue-600" },
];

const ROW_DIVIDER_STYLE = { borderColor: "var(--aside-border)" };

function GroupedCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`aside-group-card overflow-hidden ${className}`}>
      {children}
    </div>
  );
}

function ListRow({
  icon,
  title,
  subtitle,
  right,
  onClick,
  first = false,
}: {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onClick?: () => void;
  first?: boolean;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${!first ? "border-t" : ""
        } ${onClick ? "cursor-pointer hover:bg-[var(--aside-row-hover)]" : ""}`}
      style={ROW_DIVIDER_STYLE}
    >
      <div className="flex items-center gap-3 min-w-0">
        {icon && <span className="shrink-0 text-[var(--aside-text-muted)]">{icon}</span>}
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-[var(--aside-text)] truncate">{title}</div>
          {subtitle && (
            <div className="text-[11px] text-[var(--aside-text-muted)] truncate">{subtitle}</div>
          )}
        </div>
      </div>
      {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
    </Tag>
  );
}

function TabModeThumb({ mode, selected, onClick }: { mode: "san-francisco" | "new-york"; selected: boolean; onClick: () => void }) {
  const isSF = mode === "san-francisco";
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 cursor-pointer group"
    >
      <div
        className={`relative h-[54px] w-[82px] overflow-hidden rounded-[9px] border transition-all ${selected
            ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-[var(--aside-surface)] border-blue-500"
            : "border-[var(--aside-border-strong)] group-hover:opacity-90"
          }`}
        style={{
          background: isSF
            ? "linear-gradient(135deg, #274c5b 0%, #3d7588 100%)"
            : "linear-gradient(135deg, #3c3428 0%, #241f18 100%)",
        }}
      >
        {isSF ? (
          <>
            <div className="flex items-center gap-0.5 px-1.5 pt-1.5">
              <span className="h-1 w-1 rounded-full bg-rose-400" />
              <span className="h-1 w-1 rounded-full bg-amber-300" />
              <span className="h-1 w-1 rounded-full bg-emerald-400" />
              <span className="ml-1 h-2 flex-1 rounded-sm bg-white/75" />
              <span className="h-2 w-3 rounded-sm bg-white/30" />
            </div>
            <div className="mx-1.5 mt-1 h-1.5 rounded-sm bg-white/25" />
            <div className="mx-1.5 mt-1.5 h-7 rounded-sm bg-white/15" />
          </>
        ) : (
          <div className="flex h-full">
            <div className="w-[24px] h-full bg-black/30 p-1 space-y-1">
              <div className="flex gap-0.5">
                <span className="h-1 w-1 rounded-full bg-rose-400" />
                <span className="h-1 w-1 rounded-full bg-amber-300" />
                <span className="h-1 w-1 rounded-full bg-emerald-400" />
              </div>
              <div className="h-1.5 w-full rounded-sm bg-amber-200/70" />
              <div className="h-1.5 w-4/5 rounded-sm bg-white/35" />
              <div className="h-1.5 w-full rounded-sm bg-white/25" />
              <div className="h-1.5 w-3/4 rounded-sm bg-white/25" />
            </div>
            <div className="flex-1 p-1.5">
              <div className="h-full rounded-sm bg-white/10" />
            </div>
          </div>
        )}
      </div>
      <span
        className={`text-[11px] font-medium ${selected ? "text-[var(--aside-text)]" : "text-[var(--aside-text-muted)]"
          }`}
      >
        {isSF ? "San Francisco" : "New York"}
      </span>
    </button>
  );
}

export function SettingsPage({
  appSettings,
  projects,
  workflows,
  tasks,
  metrics,
  asidePrefs,
  onUpdateAsidePrefs,
  onNavigateTab,
  layoutMode,
  themeMode,
  zoomLevel,
  setLayoutMode,
  setThemeMode,
  setZoomLevel,
  onSettingsSaved,
  onRefreshAll,
  onOpenOnboarding,
  onClose,
}: SettingsPageProps) {
  const [history, setHistory] = useState<SettingsView[]>(["general"]);
  const [histIdx, setHistIdx] = useState(0);
  const view = history[histIdx];

  const [settingsSearch, setSettingsSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [projectTab, setProjectTab] = useState<"tasks" | "routines" | "personalize">("tasks");
  const [draft, setDraft] = useState<AppSettings>(appSettings);
  const [excludedDomainInput, setExcludedDomainInput] = useState("");
  const [sandboxDirInput, setSandboxDirInput] = useState("");
  const [browsers, setBrowsers] = useState<DetectedBrowser[]>([]);
  const [agents, setAgents] = useState<DetectedAgent[]>([]);

  const [projName, setProjName] = useState("");
  const [projUrl, setProjUrl] = useState("");
  const [projFolder, setProjFolder] = useState("");
  const [projNotes, setProjNotes] = useState("");

  const [mcpName, setMcpName] = useState("");
  const [mcpUrl, setMcpUrl] = useState("");

  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement | null)?.closest("button, input, select, a")) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = dragOffset.x;
    const origY = dragOffset.y;
    setDragging(true);
    const onMove = (ev: PointerEvent) => {
      const maxX = Math.max(120, window.innerWidth / 2 - 140);
      const maxY = Math.max(80, window.innerHeight / 2 - 100);
      setDragOffset({
        x: Math.max(-maxX, Math.min(maxX, origX + ev.clientX - startX)),
        y: Math.max(-maxY, Math.min(maxY, origY + ev.clientY - startY)),
      });
    };
    const onUp = () => {
      setDragging(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const navigate = (next: SettingsView, resetStack = false) => {
    setBanner(null);
    if (resetStack) {
      setHistory([next]);
      setHistIdx(0);
      return;
    }
    if (next === view) return;
    const trimmed = history.slice(0, histIdx + 1);
    setHistory([...trimmed, next]);
    setHistIdx(trimmed.length);
  };

  const canBack = histIdx > 0;
  const canForward = histIdx < history.length - 1;

  useEffect(() => {
    setDraft(appSettings);
  }, [appSettings]);

  useEffect(() => {
    void Promise.all([
      tauriBridge.detectLocalBrowsers().then(setBrowsers).catch(() => { }),
      tauriBridge.detectLocalAgents().then(setAgents).catch(() => { }),
    ]);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && onClose) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const parsedSkills: Record<string, boolean> = (() => {
    try {
      return JSON.parse(draft.skillsJson) as Record<string, boolean>;
    } catch {
      return {};
    }
  })();

  const parsedConnectors: Array<{ name: string; url: string }> = (() => {
    try {
      return JSON.parse(draft.mcpConnectorsJson) as Array<{ name: string; url: string }>;
    } catch {
      return [];
    }
  })();

  const saveDraft = async (next: AppSettings, msg = "Settings saved.") => {
    setSaving(true);
    setBanner(null);
    try {
      const saved = await tauriBridge.saveAppSettings(next);
      setDraft(saved);
      onSettingsSaved(saved);
      setBanner(msg);
    } catch (err) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const moveSidebarSection = (id: SidebarSectionId, dir: -1 | 1) => {
    const idx = asidePrefs.sidebarOrder.indexOf(id);
    const nextIdx = idx + dir;
    if (idx === -1 || nextIdx < 0 || nextIdx >= asidePrefs.sidebarOrder.length) return;
    const order = [...asidePrefs.sidebarOrder];
    [order[idx], order[nextIdx]] = [order[nextIdx], order[idx]];
    onUpdateAsidePrefs({ ...asidePrefs, sidebarOrder: order });
  };

  const toggleSidebarSection = (id: SidebarSectionId) => {
    const hidden = asidePrefs.hiddenSidebarSections.includes(id)
      ? asidePrefs.hiddenSidebarSections.filter((x) => x !== id)
      : [...asidePrefs.hiddenSidebarSections, id];
    onUpdateAsidePrefs({ ...asidePrefs, hiddenSidebarSections: hidden });
  };

  const toggleSkill = (key: string) => {
    const updated = { ...parsedSkills, [key]: !(parsedSkills[key] ?? true) };
    void saveDraft({ ...draft, skillsJson: JSON.stringify(updated) }, `Updated skill '${key}'.`);
  };

  const addExcludedDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const d = excludedDomainInput.trim().toLowerCase();
    if (!d || draft.excludedDomains.includes(d)) return;
    setExcludedDomainInput("");
    void saveDraft({ ...draft, excludedDomains: [...draft.excludedDomains, d] });
  };

  const addSandboxDir = (e: React.FormEvent) => {
    e.preventDefault();
    const dir = sandboxDirInput.trim();
    if (!dir || draft.sandboxAllowedDirs.includes(dir)) return;
    setSandboxDirInput("");
    void saveDraft({ ...draft, sandboxAllowedDirs: [...draft.sandboxAllowedDirs, dir] });
  };

  const addMcpConnector = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcpName.trim() || !mcpUrl.trim()) return;
    const nextList = [...parsedConnectors, { name: mcpName.trim(), url: mcpUrl.trim() }];
    setMcpName("");
    setMcpUrl("");
    void saveDraft({ ...draft, mcpConnectorsJson: JSON.stringify(nextList) });
  };

  const handleDownloadRecovery = async () => {
    const bundle = await tauriBridge.generateVaultRecoveryKey();
    const blob = new Blob([bundle.fileContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = bundle.fileName;
    a.click();
    URL.revokeObjectURL(url);
    setBanner(`Downloaded ${bundle.fileName}`);
    onRefreshAll();
  };

  const handleExportVaultJson = async () => {
    const json = await tauriBridge.exportCredentialsJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `glide-vault-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBanner("Exported decrypted credentials JSON backup.");
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) return;
    await tauriBridge.upsertProject({
      name: projName.trim(),
      startUrl: projUrl.trim() || null,
      folderPath: projFolder.trim() || null,
      notes: projNotes.trim() || null,
    });
    setProjName("");
    setProjUrl("");
    setProjFolder("");
    setProjNotes("");
    onRefreshAll();
    setBanner("Project created.");
  };

  const projectColumns: DataColumn<Project>[] = [
    { key: "name", header: "Project", render: (p) => <span className="font-semibold">{p.name}</span> },
    { key: "url", header: "Default URL", render: (p) => <span className="font-mono text-[11px] text-[var(--aside-text-muted)]">{p.startUrl ?? "—"}</span> },
    { key: "folder", header: "Folder", render: (p) => <span className="font-mono text-[11px] text-[var(--aside-text-muted)]">{p.folderPath ?? "—"}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (p) => (
        <Button
          size="sm"
          variant="danger"
          icon={<Trash2 className="h-3.5 w-3.5" />}
          onClick={async () => {
            await tauriBridge.deleteProject(p.id);
            onRefreshAll();
          }}
        />
      ),
    },
  ];

  const sq = settingsSearch.trim().toLowerCase();
  const filteredItems = sq
    ? SIDEBAR_ITEMS.filter(
      (m) => m.label.toLowerCase().includes(sq) || m.group.toLowerCase().includes(sq),
    )
    : SIDEBAR_ITEMS;

  const isActiveSidebar = (id: SettingsView) => {
    if (view === id) return true;
    if (id === "general" && ["account", "about", "languages", "shortcuts", "sidebar_prefs"].includes(view)) {
      return true;
    }
    return false;
  };

  return (
    <div
      className="fixed inset-0 z-[54] flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4 sm:p-8 overflow-hidden"
      onClick={() => onClose?.()}
    >
      {/* Independent movable floating Glide Settings sheet */}
      <div
        className="aside-sheet relative flex h-[78vh] max-h-[720px] min-h-[520px] w-full max-w-[900px] overflow-hidden transition-shadow"
        style={{
          color: "var(--aside-text)",
          transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Navigation Rail */}
        <aside
          className="flex w-[220px] shrink-0 flex-col border-r p-3 overflow-y-auto"
          style={{
            backgroundColor: "var(--aside-sidebar-bg)",
            borderColor: "var(--aside-border)",
          }}
        >
          <div className="px-1.5 pt-1 pb-2 text-[12px] font-semibold text-[var(--aside-text-muted)]">
            Settings
          </div>

          {/* Full-pill Search bar */}
          <div
            className="mb-3 flex items-center gap-2 rounded-full border px-3 py-1.5"
            style={{
              backgroundColor: "var(--aside-surface)",
              borderColor: "var(--aside-border)",
            }}
          >
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--aside-text-dim)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={settingsSearch}
              onChange={(e) => setSettingsSearch(e.target.value)}
              placeholder="Search"
              className="flex-1 bg-transparent text-[12px] text-[var(--aside-text)] placeholder:text-[var(--aside-text-dim)] focus:outline-none min-w-0"
            />
          </div>

          {/* Grouped items with macOS-style colorful rounded-square icon tiles */}
          <div className="flex-1 space-y-3.5">
            {(["primary", "Agent", "Features", "Extras"] as const).map((grp) => {
              const items = filteredItems.filter((i) => i.group === grp);
              if (items.length === 0) return null;
              return (
                <div key={grp} className="space-y-0.5">
                  {grp !== "primary" && (
                    <div className="px-2 pb-1 text-[11px] font-medium text-[var(--aside-text-dim)]">
                      {grp}
                    </div>
                  )}
                  {items.map((item) => {
                    const active = isActiveSidebar(item.id);
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item.id, true)}
                        className={`flex w-full items-center gap-2.5 rounded-[9px] px-2 py-1.5 text-left text-[12.5px] transition-colors cursor-pointer ${
                          active
                            ? "font-semibold text-[var(--aside-text)]"
                            : "text-[var(--aside-text)]/85 hover:bg-[var(--aside-row-hover)]"
                        }`}
                        style={active ? { backgroundColor: "var(--aside-pill-active)" } : undefined}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] text-white shadow-sm ${item.tileBg}`}
                        >
                          <Icon className="h-3 w-3" strokeWidth={2.2} />
                        </span>
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Detail Pane */}
        <section className="flex flex-1 flex-col min-w-0" style={{ backgroundColor: "var(--aside-surface)" }}>
          {/* Sticky draggable header bar with < | > history, centered title, and × close */}
          <div
            onPointerDown={startDrag}
            onDoubleClick={() => setDragOffset({ x: 0, y: 0 })}
            title="Drag to move · Double-click to re-center"
            className={`relative flex h-12 shrink-0 items-center justify-between px-4 select-none ${
              dragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            <div
              className="inline-flex items-center rounded-full border p-0.5"
              style={{
                borderColor: "var(--aside-border)",
                backgroundColor: "var(--aside-panel)",
              }}
            >
              <button
                type="button"
                disabled={!canBack}
                onClick={() => canBack && setHistIdx((i) => i - 1)}
                aria-label="Previous settings view"
                className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] disabled:opacity-30 cursor-pointer disabled:pointer-events-none"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="h-3.5 w-px" style={{ backgroundColor: "var(--aside-border)" }} />
              <button
                type="button"
                disabled={!canForward}
                onClick={() => canForward && setHistIdx((i) => i + 1)}
                aria-label="Next settings view"
                className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] disabled:opacity-30 cursor-pointer disabled:pointer-events-none"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <h2 className="absolute left-1/2 -translate-x-1/2 text-[14px] font-semibold text-[var(--aside-text)]">
              {VIEW_TITLES[view]}
            </h2>

            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <div className="w-7" />
            )}
          </div>

          {/* Scrollable Detail Content */}
          <div className="flex-1 overflow-y-auto px-6 pb-8 pt-1 space-y-5">
            {banner && (
              <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2 text-xs text-blue-600 dark:text-blue-300">
                {banner}
              </div>
            )}

            {/* === GENERAL (exact screenshot layout) === */}
            {view === "general" && (
              <>
                {/* Standalone Default Browser Banner Card */}
                <div className="aside-group-card flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <GlideLogo className="h-5 w-5 shrink-0" />
                    <span className="text-[13px] font-medium text-[var(--aside-text)] truncate">
                      Glide works best as your default browser
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      window.open("ms-settings:defaultapps", "_blank");
                      setBanner("Opened Windows Default Apps — select Glide to set as default browser.");
                    }}
                    className="shrink-0 rounded-lg border px-3 py-1 text-[12px] font-medium text-[var(--aside-text)] hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
                    style={{
                      borderColor: "var(--aside-border)",
                      backgroundColor: "var(--aside-panel)",
                    }}
                  >
                    Set as default
                  </button>
                </div>

                {/* Account & Core Rows Grouped Card */}
                <GroupedCard>
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: "var(--aside-pill-active)" }}
                      >
                        <User className="h-5 w-5 text-[var(--aside-text-muted)]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--aside-text)] truncate">
                          {draft.userDisplayName || "Local Operator"}
                        </div>
                        <div className="text-[11px] text-[var(--aside-text-muted)] truncate">
                          Local-first · Windows DPAPI encrypted
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("account")}
                      className="flex items-center gap-1.5 rounded-lg border px-3 py-1 text-[12px] font-medium hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
                      style={{
                        borderColor: "var(--aside-border)",
                        backgroundColor: "var(--aside-panel)",
                      }}
                    >
                      Manage
                      <ChevronRight className="h-3.5 w-3.5 text-[var(--aside-text-dim)]" />
                    </button>
                  </div>

                  <ListRow
                    icon={<Globe className="h-4 w-4" />}
                    title="About"
                    right={<ChevronRight className="h-4 w-4 text-[var(--aside-text-dim)]" />}
                    onClick={() => navigate("about")}
                  />
                  <ListRow
                    icon={<Languages className="h-4 w-4" />}
                    title="Languages"
                    right={<ChevronRight className="h-4 w-4 text-[var(--aside-text-dim)]" />}
                    onClick={() => navigate("languages")}
                  />
                  <ListRow
                    icon={<Keyboard className="h-4 w-4" />}
                    title="Keyboard shortcuts"
                    right={<ChevronRight className="h-4 w-4 text-[var(--aside-text-dim)]" />}
                    onClick={() => navigate("shortcuts")}
                  />
                  <ListRow
                    icon={<Puzzle className="h-4 w-4" />}
                    title="Extensions"
                    right={<ArrowUpRight className="h-4 w-4 text-[var(--aside-text-dim)]" />}
                    onClick={() => navigate("capabilities", true)}
                  />
                </GroupedCard>

                {/* Appearance Section */}
                <div className="space-y-2">
                  <div className="px-1 text-[13px] font-semibold text-[var(--aside-text)]">
                    Appearance
                  </div>
                  <GroupedCard>
                    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                      <span className="text-[13px] font-medium text-[var(--aside-text)]">
                        Tab mode
                      </span>
                      <div className="flex items-center gap-3.5">
                        <TabModeThumb
                          mode="san-francisco"
                          selected={layoutMode === "san-francisco"}
                          onClick={() => setLayoutMode("san-francisco")}
                        />
                        <TabModeThumb
                          mode="new-york"
                          selected={layoutMode === "new-york"}
                          onClick={() => setLayoutMode("new-york")}
                        />
                      </div>
                    </div>

                    <div
                      className="flex items-center justify-between gap-4 border-t px-4 py-3"
                      style={ROW_DIVIDER_STYLE}
                    >
                      <span className="text-[13px] font-medium text-[var(--aside-text)]">
                        Theme
                      </span>
                      <div className="relative flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-[var(--aside-row-hover)] transition-colors">
                        <Monitor className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" />
                        <select
                          aria-label="Theme"
                          value={themeMode}
                          onChange={(e) => setThemeMode(e.target.value as "system" | "light" | "dark")}
                          className="appearance-none bg-transparent pr-5 text-[13px] font-medium text-[var(--aside-text)] focus:outline-none cursor-pointer"
                        >
                          <option value="system">System</option>
                          <option value="light">Light</option>
                          <option value="dark">Dark</option>
                        </select>
                        <ChevronsUpDown className="pointer-events-none h-3.5 w-3.5 -ml-4 text-[var(--aside-text-dim)]" />
                      </div>
                    </div>

                    <div
                      className="flex items-center justify-between gap-4 border-t px-4 py-3"
                      style={ROW_DIVIDER_STYLE}
                    >
                      <span className="text-[13px] font-medium text-[var(--aside-text)]">
                        Zoom level
                      </span>
                      <div className="relative flex items-center rounded-lg px-2 py-1 hover:bg-[var(--aside-row-hover)] transition-colors">
                        <select
                          aria-label="Zoom level"
                          value={zoomLevel}
                          onChange={(e) => setZoomLevel(Number(e.target.value))}
                          className="appearance-none bg-transparent pr-5 text-[13px] font-medium text-[var(--aside-text)] focus:outline-none cursor-pointer"
                        >
                          {[75, 90, 100, 110, 125, 150].map((z) => (
                            <option key={z} value={z}>
                              {z}%
                            </option>
                          ))}
                        </select>
                        <ChevronsUpDown className="pointer-events-none h-3.5 w-3.5 -ml-4 text-[var(--aside-text-dim)]" />
                      </div>
                    </div>

                    <ListRow
                      title="Sidebar sections & link previews"
                      subtitle="Reorder/hide sidebar items, Peek, and Mini Glide"
                      right={<ChevronRight className="h-4 w-4 text-[var(--aside-text-dim)]" />}
                      onClick={() => navigate("sidebar_prefs")}
                    />
                  </GroupedCard>
                </div>
              </>
            )}

            {/* === ACCOUNT (drill-down) === */}
            {view === "account" && (
              <GroupedCard>
                <div className="p-4 space-y-4">
                  <Input
                    label="Operator / Workspace Name"
                    value={draft.userDisplayName ?? ""}
                    onChange={(e) =>
                      setDraft({ ...draft, userDisplayName: e.target.value || null })
                    }
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button loading={saving} icon={<Save className="h-3.5 w-3.5" />} onClick={() => void saveDraft(draft)}>
                      Save Profile
                    </Button>
                    <Button variant="secondary" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={onOpenOnboarding}>
                      Re-run Onboarding Wizard
                    </Button>
                  </div>
                </div>
              </GroupedCard>
            )}

            {/* === ABOUT (drill-down) === */}
            {view === "about" && (
              <GroupedCard>
                <ListRow first title="Glide Desktop Browser" subtitle="Local-first autonomous AI browser" right={<Badge tone="cyan">v0.2.16</Badge>} />
                <ListRow
                  title="Check for Updates"
                  subtitle={`Feed: ${draft.updateFeedUrl || "default"}`}
                  right={
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Download className="h-3.5 w-3.5" />}
                      onClick={async () => {
                        try {
                          const res = await tauriBridge.checkForUpdates();
                          setBanner(
                            res.updateAvailable
                              ? `Update available: v${res.latestVersion}`
                              : `You are up to date (v${res.currentVersion}).`,
                          );
                        } catch (err) {
                          setBanner(err instanceof Error ? err.message : String(err));
                        }
                      }}
                    >
                      Check now
                    </Button>
                  }
                />
                <ListRow
                  title="Updates & Telemetry Settings"
                  right={<ChevronRight className="h-4 w-4 text-[var(--aside-text-dim)]" />}
                  onClick={() => navigate("telemetry")}
                />
              </GroupedCard>
            )}

            {/* === LANGUAGES & OMNIBOX (drill-down) === */}
            {view === "languages" && (
              <GroupedCard>
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Select
                      label="Default Search Engine"
                      value={draft.defaultSearchEngine}
                      onChange={(e) =>
                        setDraft({ ...draft, defaultSearchEngine: e.target.value as AppSettings["defaultSearchEngine"] })
                      }
                      options={[
                        { value: "google", label: "Google Search" },
                        { value: "duckduckgo", label: "DuckDuckGo" },
                        { value: "brave", label: "Brave Search" },
                      ]}
                    />
                    <Select
                      label="Omnibox Default Mode"
                      value={draft.newTabDefaultMode}
                      onChange={(e) =>
                        setDraft({ ...draft, newTabDefaultMode: e.target.value as AppSettings["newTabDefaultMode"] })
                      }
                      options={[
                        { value: "ask", label: "Ask (Autonomous AI Task)" },
                        { value: "search", label: "Search (URL / Web / @history)" },
                      ]}
                    />
                    <Select
                      label="Clean Up Agent-Opened Tabs"
                      value={String(draft.autoCleanupTabsMin)}
                      onChange={(e) => setDraft({ ...draft, autoCleanupTabsMin: Number(e.target.value) })}
                      options={[
                        { value: "0", label: "Immediately on completion" },
                        { value: "15", label: "After 15 minutes" },
                        { value: "-1", label: "Never" },
                      ]}
                    />
                    <Select
                      label="Chats: Follow-up Behavior"
                      value={asidePrefs.followUpMode}
                      onChange={(e) =>
                        onUpdateAsidePrefs({ ...asidePrefs, followUpMode: e.target.value as FollowUpMode })
                      }
                      options={[
                        { value: "after_task", label: "After the task (Queue)" },
                        { value: "right_away", label: "Right away (Steer active run)" },
                      ]}
                    />
                  </div>
                  <Button loading={saving} icon={<Save className="h-3.5 w-3.5" />} onClick={() => void saveDraft(draft)}>
                    Save Preferences
                  </Button>
                </div>
              </GroupedCard>
            )}

            {/* === KEYBOARD SHORTCUTS === */}
            {view === "shortcuts" && (
              <GroupedCard>
                {Object.entries({
                  ask_aside: "Ask Glide side panel",
                  new_task: "New task",
                  toggle_sidebar: "Toggle sidebar",
                  split_side_by_side: "Split side by side",
                  split_stacked: "Split stacked",
                  copy_url: "Copy current URL",
                  quick_launcher: "Quick Launcher (Ctrl+K)",
                  lasso: "Lasso selection overlay",
                }).map(([key, label], idx) => (
                  <ListRow
                    key={key}
                    first={idx === 0}
                    title={label}
                    right={
                      <input
                        type="text"
                        value={asidePrefs.shortcuts[key] ?? DEFAULT_SHORTCUTS[key]}
                        onChange={(e) =>
                          onUpdateAsidePrefs({
                            ...asidePrefs,
                            shortcuts: { ...asidePrefs.shortcuts, [key]: e.target.value },
                          })
                        }
                        className="w-32 rounded-lg border px-2.5 py-1 text-center font-mono text-[11px]"
                        style={{
                          borderColor: "var(--aside-border)",
                          backgroundColor: "var(--aside-panel)",
                        }}
                      />
                    }
                  />
                ))}
                <div className="border-t p-3 flex justify-end" style={ROW_DIVIDER_STYLE}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onUpdateAsidePrefs({ ...asidePrefs, shortcuts: DEFAULT_SHORTCUTS })}
                  >
                    Reset to Defaults
                  </Button>
                </div>
              </GroupedCard>
            )}

            {/* === SIDEBAR & LINK PREVIEWS === */}
            {view === "sidebar_prefs" && (
              <div className="space-y-4">
                <GroupedCard>
                  {asidePrefs.sidebarOrder.map((secId, idx) => {
                    const hidden = asidePrefs.hiddenSidebarSections.includes(secId);
                    return (
                      <ListRow
                        key={secId}
                        first={idx === 0}
                        title={SIDEBAR_SECTION_LABELS[secId]}
                        subtitle={hidden ? "Hidden" : "Visible"}
                        right={
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveSidebarSection(secId, -1)}
                              disabled={idx === 0}
                              className="rounded p-1 hover:bg-[var(--aside-row-hover)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSidebarSection(secId, 1)}
                              disabled={idx === asidePrefs.sidebarOrder.length - 1}
                              className="rounded p-1 hover:bg-[var(--aside-row-hover)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSidebarSection(secId)}
                              className="rounded p-1 hover:bg-[var(--aside-row-hover)] cursor-pointer"
                            >
                              {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        }
                      />
                    );
                  })}
                </GroupedCard>
                <GroupedCard>
                  <ListRow
                    first
                    title="Peek link previews"
                    subtitle="Shift-click any link to preview without leaving the page"
                    right={
                      <input
                        type="checkbox"
                        checked={asidePrefs.peekEnabled}
                        onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, peekEnabled: e.target.checked })}
                        className="h-4 w-4"
                      />
                    }
                  />
                  <ListRow
                    title="Mini Glide compact window"
                    subtitle="Open external links in a floating compact window"
                    right={
                      <input
                        type="checkbox"
                        checked={asidePrefs.miniAsideEnabled}
                        onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, miniAsideEnabled: e.target.checked })}
                        className="h-4 w-4"
                      />
                    }
                  />
                </GroupedCard>
              </div>
            )}

            {/* === PLAN & USAGE === */}
            {view === "plan" && (
              <GroupedCard>
                <ListRow first title="Plan" subtitle="Local-first, BYOK, $0 subscription required" right={<Badge tone="emerald">Free / Local-First</Badge>} />
                <ListRow title="Total Tokens Saved" right={<span className="font-mono font-semibold text-emerald-600">{metrics.totalTokensSaved.toLocaleString()}</span>} />
                <ListRow title="0-Token Replays" right={<span className="font-mono font-semibold">{metrics.totalZeroTokenRuns}</span>} />
                <ListRow title="Compiled Routines" right={<span className="font-mono font-semibold">{metrics.totalWorkflows}</span>} />
                <ListRow title="Isolated Profiles" right={<span className="font-mono font-semibold">{metrics.totalProfiles}</span>} />
              </GroupedCard>
            )}

            {/* === DEVICES === */}
            {view === "devices" && (
              <GroupedCard>
                <ListRow
                  first
                  title="End-to-End Encrypted Sync"
                  subtitle="Argon2id + XChaCha20-Poly1305 encrypted sync bundles across PCs"
                  right={
                    <Button size="sm" onClick={() => onNavigateTab("vault")}>
                      Open Sync →
                    </Button>
                  }
                />
              </GroupedCard>
            )}

            {/* === NOTIFICATIONS === */}
            {view === "notifications" && (
              <GroupedCard>
                <ListRow
                  first
                  title="Completion sound chime"
                  subtitle="Play chime when background tasks finish or need HITL approval"
                  right={
                    <input
                      type="checkbox"
                      checked={draft.completionSound}
                      onChange={(e) => void saveDraft({ ...draft, completionSound: e.target.checked })}
                      className="h-4 w-4"
                    />
                  }
                />
                <ListRow
                  title="Task completion alerts"
                  right={
                    <input
                      type="checkbox"
                      checked={asidePrefs.notifyOnComplete}
                      onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, notifyOnComplete: e.target.checked })}
                      className="h-4 w-4"
                    />
                  }
                />
                <ListRow
                  title="HITL / Guard approval alerts"
                  right={
                    <input
                      type="checkbox"
                      checked={asidePrefs.notifyOnHitl}
                      onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, notifyOnHitl: e.target.checked })}
                      className="h-4 w-4"
                    />
                  }
                />
                <ListRow
                  title="Routine schedule alerts"
                  right={
                    <input
                      type="checkbox"
                      checked={asidePrefs.notifyOnRoutine}
                      onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, notifyOnRoutine: e.target.checked })}
                      className="h-4 w-4"
                    />
                  }
                />
              </GroupedCard>
            )}

            {/* === PRIVACY === */}
            {view === "privacy" && (
              <div className="space-y-4">
                <GroupedCard>
                  <ListRow
                    first
                    title="AdBlock & Tracker Shield"
                    subtitle="Block third-party ads and trackers across Patchright contexts"
                    right={
                      <input
                        type="checkbox"
                        checked={draft.adblockEnabled}
                        onChange={(e) => void saveDraft({ ...draft, adblockEnabled: e.target.checked })}
                        className="h-4 w-4"
                      />
                    }
                  />
                  <ListRow
                    title="Clear Browsing History"
                    subtitle="Remove local Glide omnibox and page visit history"
                    right={
                      <Button
                        size="sm"
                        variant="danger"
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={async () => {
                          await tauriBridge.clearBrowsingHistory();
                          setBanner("Cleared local browsing history.");
                        }}
                      >
                        Clear
                      </Button>
                    }
                  />
                </GroupedCard>

                <div className="space-y-2">
                  <div className="px-1 text-[12px] font-semibold text-[var(--aside-text-muted)]">
                    Import Bookmarks
                  </div>
                  <GroupedCard>
                    {browsers.length === 0 ? (
                      <div className="p-4 text-xs text-[var(--aside-text-muted)]">
                        No Chrome, Edge, or Brave profiles detected on this machine.
                      </div>
                    ) : (
                      browsers.map((b, idx) => (
                        <ListRow
                          key={b.id}
                          first={idx === 0}
                          title={b.name}
                          subtitle={`${b.bookmarkCount} bookmarks · ${b.userDataDir}`}
                          right={
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={async () => {
                                const res = await tauriBridge.importBrowserBookmarks(b.id);
                                setBanner(`Imported ${res.bookmarksImported} bookmarks from ${b.name}.`);
                                onRefreshAll();
                              }}
                            >
                              Import
                            </Button>
                          }
                        />
                      ))
                    )}
                  </GroupedCard>
                </div>
              </div>
            )}

            {/* === MODELS === */}
            {view === "models" && (
              <div className="space-y-4">
                <GroupedCard>
                  <div className="p-4 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Select
                        label="Default Reasoning Effort"
                        value={asidePrefs.defaultEffort}
                        onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, defaultEffort: e.target.value as EffortMode })}
                        options={[
                          { value: "standard", label: "Standard (Fast)" },
                          { value: "deep", label: "Deep Reasoning" },
                          { value: "ultrabrowse", label: "Ultrabrowse (Multi-source research)" },
                        ]}
                      />
                      <Select
                        label="Default Permission Mode"
                        value={asidePrefs.defaultPermissionMode}
                        onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, defaultPermissionMode: e.target.value as PermissionMode })}
                        options={[
                          { value: "read_only", label: "Read only" },
                          { value: "guard", label: "Guard (Ask first)" },
                          { value: "full_access", label: "Full access" },
                        ]}
                      />
                      <Select
                        label="Model Tier"
                        value={draft.defaultModelTier}
                        onChange={(e) => setDraft({ ...draft, defaultModelTier: e.target.value as AppSettings["defaultModelTier"] })}
                        options={[
                          { value: "normal", label: "Normal (Full capability)" },
                          { value: "instant", label: "Instant (Fast / Summary)" },
                        ]}
                      />
                      <Input
                        label="Light / Summary Model ID"
                        value={draft.lightModel ?? ""}
                        onChange={(e) => setDraft({ ...draft, lightModel: e.target.value || null })}
                        placeholder="qwen2.5:7b"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button loading={saving} icon={<Save className="h-3.5 w-3.5" />} onClick={() => void saveDraft(draft)}>
                        Save Models
                      </Button>
                      <Button variant="secondary" onClick={() => onNavigateTab("vault")}>
                        Manage BYOK Keys →
                      </Button>
                    </div>
                  </div>
                </GroupedCard>

                <div className="space-y-2">
                  <div className="px-1 text-[12px] font-semibold text-[var(--aside-text-muted)]">
                    Browser Automation Engine
                  </div>
                  <GroupedCard>
                    <div className="p-4 space-y-4">
                      <Select
                        label="Engine Mode"
                        value={asidePrefs.engineMode}
                        onChange={(e) =>
                          onUpdateAsidePrefs({
                            ...asidePrefs,
                            engineMode: e.target.value as EngineMode,
                          })
                        }
                        options={[
                          {
                            value: "chromium_cft",
                            label: "Chrome for Testing + Patchright (Default — Full GPU / 0-Token Replay)",
                          },
                          {
                            value: "abp",
                            label: "Agent Browser Protocol / ABP (Opt-In — Frozen DOM Exploration)",
                          },
                        ]}
                      />
                      {asidePrefs.engineMode === "abp" && (
                        <div className="space-y-3 rounded-xl border p-3.5" style={{ borderColor: "var(--aside-border)", backgroundColor: "var(--aside-panel)" }}>
                          <div className="flex items-end gap-2">
                            <div className="flex-1">
                              <Input
                                label="ABP Server Endpoint"
                                value={asidePrefs.abpEndpoint}
                                onChange={(e) =>
                                  onUpdateAsidePrefs({
                                    ...asidePrefs,
                                    abpEndpoint: e.target.value,
                                  })
                                }
                                placeholder="http://127.0.0.1:9229"
                                hint="Freezes JS & rendering after each step for deterministic cold LLM exploration."
                              />
                            </div>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={async () => {
                                const url = `${(asidePrefs.abpEndpoint || "http://127.0.0.1:9229").replace(/\/+$/, "")}/health`;
                                try {
                                  const resp = await fetch(url);
                                  setBanner(
                                    resp.ok
                                      ? `ABP endpoint reachable (${url}).`
                                      : `ABP endpoint responded HTTP ${resp.status}.`,
                                  );
                                } catch {
                                  setBanner(`ABP endpoint offline (${url}). Fallback to Patchright is ${asidePrefs.abpFallbackToPatchright ? "ON" : "OFF"}.`);
                                }
                              }}
                            >
                              Test
                            </Button>
                          </div>
                          <label className="flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={asidePrefs.abpFallbackToPatchright}
                              onChange={(e) =>
                                onUpdateAsidePrefs({
                                  ...asidePrefs,
                                  abpFallbackToPatchright: e.target.checked,
                                })
                              }
                              className="h-4 w-4"
                            />
                            Auto-fallback to Chrome for Testing + Patchright if ABP is offline
                          </label>
                        </div>
                      )}
                    </div>
                  </GroupedCard>
                </div>
              </div>
            )}

            {/* === CAPABILITIES, SKILLS & MCP === */}
            {view === "capabilities" && (
              <div className="space-y-4">
                <GroupedCard>
                  {BUILTIN_SKILLS.map((sk, idx) => {
                    const enabled = parsedSkills[sk.key] ?? true;
                    return (
                      <ListRow
                        key={sk.key}
                        first={idx === 0}
                        title={sk.label}
                        subtitle={sk.desc}
                        right={
                          <Button
                            size="sm"
                            variant={enabled ? "primary" : "secondary"}
                            onClick={() => toggleSkill(sk.key)}
                          >
                            {enabled ? "Enabled" : "Disabled"}
                          </Button>
                        }
                      />
                    );
                  })}
                </GroupedCard>

                <div className="space-y-2">
                  <div className="px-1 text-[12px] font-semibold text-[var(--aside-text-muted)]">
                    External MCP Connectors
                  </div>
                  <GroupedCard>
                    <form onSubmit={addMcpConnector} className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                      <Input label="Name" value={mcpName} onChange={(e) => setMcpName(e.target.value)} placeholder="Figma" />
                      <Input label="MCP Endpoint" value={mcpUrl} onChange={(e) => setMcpUrl(e.target.value)} placeholder="http://127.0.0.1:3845/mcp" />
                      <div className="flex items-end">
                        <Button type="submit" icon={<Plus className="h-3.5 w-3.5" />} className="w-full">
                          Add
                        </Button>
                      </div>
                    </form>
                    {parsedConnectors.map((c, idx) => (
                      <ListRow
                        key={`${c.name}-${idx}`}
                        title={c.name}
                        subtitle={c.url}
                        right={
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                            onClick={() => {
                              const nextList = parsedConnectors.filter((_, i) => i !== idx);
                              void saveDraft({ ...draft, mcpConnectorsJson: JSON.stringify(nextList) });
                            }}
                          />
                        }
                      />
                    ))}
                  </GroupedCard>
                </div>
              </div>
            )}

            {/* === MEMORY === */}
            {view === "memory" && (
              <GroupedCard>
                <ListRow
                  first
                  title="Local Markdown + SQLite FTS5 Memory"
                  subtitle="Stored in %LOCALAPPDATA%\Glide\memory\ and injected into exploration & self-healing"
                  right={<Button size="sm" onClick={() => onNavigateTab("routines")}>Open Editor →</Button>}
                />
              </GroupedCard>
            )}

            {/* === PERMISSIONS & SANDBOX === */}
            {view === "permissions" && (
              <GroupedCard>
                <form onSubmit={addSandboxDir} className="flex gap-2 p-4">
                  <input
                    type="text"
                    value={sandboxDirInput}
                    onChange={(e) => setSandboxDirInput(e.target.value)}
                    placeholder="C:\Users\You\Documents\GlideExports"
                    className="flex-1 rounded-lg border px-3 py-2 text-xs"
                    style={{ borderColor: "var(--aside-border)", backgroundColor: "var(--aside-panel)" }}
                  />
                  <Button type="submit" icon={<FolderPlus className="h-3.5 w-3.5" />}>
                    Allow Folder
                  </Button>
                </form>
                {draft.sandboxAllowedDirs.map((dir) => (
                  <ListRow
                    key={dir}
                    title={dir}
                    right={
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                        onClick={() =>
                          void saveDraft({
                            ...draft,
                            sandboxAllowedDirs: draft.sandboxAllowedDirs.filter((d) => d !== dir),
                          })
                        }
                      />
                    }
                  />
                ))}
              </GroupedCard>
            )}

            {/* === DEVELOPERS === */}
            {view === "developers" && (
              <div className="space-y-4">
                <GroupedCard>
                  <div className="p-4 font-mono text-[11px] space-y-1 text-[var(--aside-text-muted)]">
                    <div>glide.exe exec &quot;Extract top 5 HN posts&quot; --profile default --guard</div>
                    <div>glide.exe repl --profile default</div>
                    <div>glide.exe mcp</div>
                  </div>
                </GroupedCard>
                <GroupedCard>
                  {agents.length === 0 ? (
                    <div className="p-4 text-xs text-[var(--aside-text-muted)]">
                      No local coding agent directories detected (~/.claude, ~/.codex, ~/.cursor).
                    </div>
                  ) : (
                    agents.map((a, idx) => (
                      <ListRow
                        key={a.id}
                        first={idx === 0}
                        title={a.name}
                        subtitle={a.configDir}
                        right={
                          a.installed ? (
                            <Badge tone="emerald">Skill Installed</Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={async () => {
                                const updated = await tauriBridge.installAgentIntegration(a.id);
                                setAgents((prev) => prev.map((x) => (x.id === a.id ? updated : x)));
                                setBanner(`Installed glide-browser skill into ${a.name}.`);
                              }}
                            >
                              Install Skill
                            </Button>
                          )
                        }
                      />
                    ))
                  )}
                </GroupedCard>
              </div>
            )}

            {/* === ASIDE VAULT === */}
            {view === "vault_opts" && (
              <div className="space-y-4">
                <GroupedCard>
                  <ListRow
                    first
                    title="Blind DPAPI Autofill"
                    subtitle="Inject credentials directly into DOM without exposing secrets to AI"
                    right={
                      <input
                        type="checkbox"
                        checked={draft.autofillEnabled}
                        onChange={(e) => void saveDraft({ ...draft, autofillEnabled: e.target.checked })}
                        className="h-4 w-4"
                      />
                    }
                  />
                  <ListRow
                    title="Auto-submit login forms"
                    subtitle="Skipped automatically in Guard Mode"
                    right={
                      <input
                        type="checkbox"
                        checked={draft.autoSubmitAfterAutofill}
                        onChange={(e) => void saveDraft({ ...draft, autoSubmitAfterAutofill: e.target.checked })}
                        className="h-4 w-4"
                      />
                    }
                  />
                  <ListRow
                    title="Disable autofill in Incognito"
                    right={
                      <input
                        type="checkbox"
                        checked={draft.turnOffAutofillIncognito}
                        onChange={(e) => void saveDraft({ ...draft, turnOffAutofillIncognito: e.target.checked })}
                        className="h-4 w-4"
                      />
                    }
                  />
                </GroupedCard>

                <GroupedCard>
                  <form onSubmit={addExcludedDomain} className="flex gap-2 p-4">
                    <input
                      type="text"
                      value={excludedDomainInput}
                      onChange={(e) => setExcludedDomainInput(e.target.value)}
                      placeholder="Exclude domain (e.g. bank.example.com)"
                      className="flex-1 rounded-lg border px-3 py-1.5 text-xs"
                      style={{ borderColor: "var(--aside-border)", backgroundColor: "var(--aside-panel)" }}
                    />
                    <Button size="sm" type="submit">Exclude</Button>
                  </form>
                  {draft.excludedDomains.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 px-4 pb-3">
                      {draft.excludedDomains.map((dom) => (
                        <Badge key={dom} tone="amber">
                          {dom}
                          <button
                            type="button"
                            className="ml-1 cursor-pointer"
                            onClick={() =>
                              void saveDraft({
                                ...draft,
                                excludedDomains: draft.excludedDomains.filter((d) => d !== dom),
                              })
                            }
                          >
                            ×
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 border-t p-4" style={ROW_DIVIDER_STYLE}>
                    <Button size="sm" variant="secondary" icon={<KeyRound className="h-3.5 w-3.5" />} onClick={() => void handleDownloadRecovery()}>
                      {draft.hasRecoveryKey ? "Regenerate Recovery Key" : "Generate Recovery Key"}
                    </Button>
                    <Button size="sm" variant="secondary" icon={<Download className="h-3.5 w-3.5" />} onClick={() => void handleExportVaultJson()}>
                      Export JSON
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={async () => {
                        await tauriBridge.clearVaultData();
                        onRefreshAll();
                        setBanner("Cleared all stored vault credentials.");
                      }}
                    >
                      Clear Vault
                    </Button>
                  </div>
                </GroupedCard>
              </div>
            )}

            {/* === CONTEXT AWARENESS === */}
            {view === "context_awareness" && (
              <GroupedCard>
                <ListRow
                  first
                  title="Recall recent activity"
                  subtitle="Let Ask Glide use relevant open tabs, projects, and task context"
                  right={
                    <input
                      type="checkbox"
                      checked={asidePrefs.contextAwarenessEnabled}
                      onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, contextAwarenessEnabled: e.target.checked })}
                      className="h-4 w-4"
                    />
                  }
                />
              </GroupedCard>
            )}

            {/* === ROUTINES === */}
            {view === "routines" && (
              <GroupedCard>
                {workflows.slice(0, 5).map((wf, idx) => (
                  <ListRow
                    key={wf.id}
                    first={idx === 0}
                    title={wf.name}
                    subtitle={wf.cronSchedule ?? "Manual / Trigger"}
                    right={<Badge tone={wf.enabled ? "emerald" : "neutral"}>{wf.enabled ? "Enabled" : "Paused"}</Badge>}
                  />
                ))}
                <div className="p-4">
                  <Button size="sm" onClick={() => onNavigateTab("routines")}>
                    Open 0-Token Routines Manager →
                  </Button>
                </div>
              </GroupedCard>
            )}

            {/* === CHANNELS === */}
            {view === "channels" && (
              <GroupedCard>
                <ListRow
                  first
                  title="Telegram, Slack, Discord & IMAP OTP"
                  subtitle="Configure remote triggers, interactive HITL buttons, and local MCP server"
                  right={<Button size="sm" onClick={() => onNavigateTab("vault")}>Configure →</Button>}
                />
              </GroupedCard>
            )}

            {/* === PROJECTS === */}
            {view === "projects" && (
              <div className="space-y-4">
                <GroupedCard>
                  <form onSubmit={handleCreateProject} className="space-y-3 p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <Input label="Project Name" value={projName} onChange={(e) => setProjName(e.target.value)} placeholder="Stripe Billing Ops" required />
                      <Input label="Start URL" value={projUrl} onChange={(e) => setProjUrl(e.target.value)} placeholder="https://dashboard.stripe.com" />
                      <Input label="Folder Path" value={projFolder} onChange={(e) => setProjFolder(e.target.value)} placeholder="C:\Reports" />
                    </div>
                    <Textarea label="Standing Instructions" rows={2} value={projNotes} onChange={(e) => setProjNotes(e.target.value)} />
                    <Button type="submit" size="sm" icon={<Plus className="h-3.5 w-3.5" />}>
                      Add Project
                    </Button>
                  </form>
                </GroupedCard>

                <DataTable
                  caption="Glide projects"
                  columns={projectColumns}
                  rows={projects}
                  rowKey={(p) => p.id}
                  emptyMessage="No projects created yet."
                />

                {projects.length > 0 && (
                  <GroupedCard>
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b" style={ROW_DIVIDER_STYLE}>
                      <select
                        value={selectedProjectId || projects[0].id}
                        onChange={(e) => setSelectedProjectId(e.target.value)}
                        className="rounded-lg border px-2.5 py-1 text-xs"
                        style={{ borderColor: "var(--aside-border)", backgroundColor: "var(--aside-panel)" }}
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1">
                        {(["tasks", "routines", "personalize"] as const).map((t) => (
                          <Button key={t} size="sm" variant={projectTab === t ? "primary" : "ghost"} onClick={() => setProjectTab(t)}>
                            {t === "tasks" ? "Tasks" : t === "routines" ? "Routines" : "Personalize"}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div className="p-4 text-xs">
                      {(() => {
                        const prj = projects.find((x) => x.id === (selectedProjectId || projects[0].id)) ?? projects[0];
                        if (projectTab === "tasks") {
                          const prjTasks = tasks.filter((t) => t.projectId === prj.id);
                          return prjTasks.length === 0 ? (
                            <p className="text-[var(--aside-text-muted)]">No tasks assigned to {prj.name}.</p>
                          ) : (
                            <div className="space-y-1.5">
                              {prjTasks.map((t) => (
                                <div key={t.id} className="flex items-center justify-between">
                                  <span>{t.title}</span>
                                  <Badge tone={t.status === "completed" ? "emerald" : t.status === "running" ? "cyan" : "neutral"}>{t.status}</Badge>
                                </div>
                              ))}
                            </div>
                          );
                        }
                        if (projectTab === "routines") {
                          return <p className="text-[var(--aside-text-muted)]">{workflows.length} routine(s) available in this workspace.</p>;
                        }
                        return (
                          <div className="space-y-1 text-[var(--aside-text-muted)]">
                            <div><strong className="text-[var(--aside-text)]">Folder:</strong> {prj.folderPath ?? "Not set"}</div>
                            <div><strong className="text-[var(--aside-text)]">URL:</strong> {prj.startUrl ?? "Not set"}</div>
                            <div><strong className="text-[var(--aside-text)]">Instructions:</strong> {prj.notes ?? "None"}</div>
                          </div>
                        );
                      })()}
                    </div>
                  </GroupedCard>
                )}
              </div>
            )}

            {/* === LASSO & SELECTION === */}
            {view === "lasso" && (
              <div className="space-y-4">
                <GroupedCard>
                  <ListRow
                    first
                    title="Floating selection action bar"
                    subtitle="Show quick actions when highlighting text"
                    right={
                      <input
                        type="checkbox"
                        checked={asidePrefs.selectionBarEnabled}
                        onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, selectionBarEnabled: e.target.checked })}
                        className="h-4 w-4"
                      />
                    }
                  />
                  <ListRow
                    title="Lasso region capture mode"
                    right={
                      <input
                        type="checkbox"
                        checked={asidePrefs.lassoEnabled}
                        onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, lassoEnabled: e.target.checked })}
                        className="h-4 w-4"
                      />
                    }
                  />
                  <ListRow
                    title="Lasso Shortcut"
                    right={
                      <input
                        type="text"
                        value={asidePrefs.lassoShortcut}
                        onChange={(e) => onUpdateAsidePrefs({ ...asidePrefs, lassoShortcut: e.target.value })}
                        className="w-28 rounded-lg border px-2 py-1 text-center font-mono text-[11px]"
                        style={{ borderColor: "var(--aside-border)", backgroundColor: "var(--aside-panel)" }}
                      />
                    }
                  />
                </GroupedCard>
                <div className="flex flex-wrap gap-2">
                  {["Summarize", "Translate", "Ask Glide", "Copy"].map((act) => {
                    const active = asidePrefs.selectionActions.includes(act);
                    return (
                      <Button
                        key={act}
                        size="sm"
                        variant={active ? "primary" : "secondary"}
                        onClick={() => {
                          const next = active
                            ? asidePrefs.selectionActions.filter((a) => a !== act)
                            : [...asidePrefs.selectionActions, act];
                          onUpdateAsidePrefs({ ...asidePrefs, selectionActions: next.length > 0 ? next : ["Ask Glide"] });
                        }}
                      >
                        {act}
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* === UPDATES & TELEMETRY === */}
            {view === "telemetry" && (
              <GroupedCard>
                <div className="p-4 space-y-4 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.telemetryEnabled}
                      onChange={(e) => setDraft({ ...draft, telemetryEnabled: e.target.checked })}
                      className="h-4 w-4"
                    />
                    Enable anonymous opt-in install heartbeat (off by default)
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input label="Region Code" value={draft.userRegion ?? ""} onChange={(e) => setDraft({ ...draft, userRegion: e.target.value.toUpperCase() || null })} placeholder="US, IN, DE..." />
                    <Select
                      label="Role / Persona"
                      value={draft.userRoleSegment ?? ""}
                      onChange={(e) => setDraft({ ...draft, userRoleSegment: e.target.value || null })}
                      options={[
                        { value: "", label: "Unspecified" },
                        { value: "Solo Builder", label: "Solo Builder" },
                        { value: "Engineering", label: "Engineering" },
                        { value: "Operations", label: "Operations" },
                        { value: "Sales & Growth", label: "Sales & Growth" },
                      ]}
                    />
                    <Input label="Telemetry Endpoint" value={draft.telemetryEndpoint} onChange={(e) => setDraft({ ...draft, telemetryEndpoint: e.target.value })} />
                    <Input label="Update Feed URL" value={draft.updateFeedUrl} onChange={(e) => setDraft({ ...draft, updateFeedUrl: e.target.value })} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button loading={saving} icon={<Save className="h-3.5 w-3.5" />} onClick={() => void saveDraft(draft)}>
                      Save Config
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        try {
                          await saveDraft(draft);
                          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
                          const sent = await tauriBridge.sendTelemetryPing(tz, navigator.language || "en-US");
                          setBanner(sent ? "Anonymous heartbeat sent." : "Telemetry is disabled.");
                        } catch (err) {
                          setBanner(err instanceof Error ? err.message : String(err));
                        }
                      }}
                    >
                      Send Test Ping
                    </Button>
                  </div>
                </div>
              </GroupedCard>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
