import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Blocks,
  BookOpen,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FolderPlus,
  Globe,
  KeyRound,
  Keyboard,
  Laptop,
  Layout,
  Menu,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Save,
  Scan,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  DataTable,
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
  type Project,
  type Workflow,
} from "@/lib/tauri-bridge";
import {
  DEFAULT_SHORTCUTS,
  SIDEBAR_SECTION_LABELS,
  type AsidePrefs,
  type EffortMode,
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
  asidePrefs: AsidePrefs;
  onUpdateAsidePrefs: (next: AsidePrefs) => void;
  onNavigateTab: (tab: "console" | "profiles" | "routines" | "vault" | "settings") => void;
  layoutMode: "san-francisco" | "new-york";
  themeMode: "system" | "light" | "dark";
  setLayoutMode: (m: "san-francisco" | "new-york") => void;
  setThemeMode: (m: "system" | "light" | "dark") => void;
  onSettingsSaved: (next: AppSettings) => void;
  onRefreshAll: () => void;
  onOpenOnboarding: () => void;
}

type SettingsSection =
  | "general"
  | "appearance"
  | "models"
  | "routines"
  | "memories"
  | "context_awareness"
  | "notifications"
  | "lasso"
  | "devices"
  | "shortcuts"
  | "privacy"
  | "telemetry"
  | "capabilities"
  | "sandbox"
  | "vault_opts"
  | "projects"
  | "developers";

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

export function SettingsPage({
  appSettings,
  projects,
  workflows,
  tasks,
  asidePrefs,
  onUpdateAsidePrefs,
  onNavigateTab,
  layoutMode,
  themeMode,
  setLayoutMode,
  setThemeMode,
  onSettingsSaved,
  onRefreshAll,
  onOpenOnboarding,
}: SettingsPageProps) {
  const [section, setSection] = useState<SettingsSection>("general");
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

  useEffect(() => {
    setDraft(appSettings);
  }, [appSettings]);

  useEffect(() => {
    void Promise.all([
      tauriBridge.detectLocalBrowsers().then(setBrowsers).catch(() => {}),
      tauriBridge.detectLocalAgents().then(setAgents).catch(() => {}),
    ]);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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

  const toggleSkill = (key: string) => {
    const updated = { ...parsedSkills, [key]: !parsedSkills[key] };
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
    void saveDraft({
      ...draft,
      sandboxAllowedDirs: [...draft.sandboxAllowedDirs, dir],
    });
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
    {
      key: "name",
      header: "Project",
      render: (p) => <span className="font-semibold text-zinc-100">{p.name}</span>,
    },
    {
      key: "url",
      header: "Default URL",
      render: (p) => (
        <span className="font-mono text-[11px] text-zinc-400">{p.startUrl ?? "—"}</span>
      ),
    },
    {
      key: "folder",
      header: "Workspace Folder",
      render: (p) => (
        <span className="font-mono text-[11px] text-zinc-400">{p.folderPath ?? "—"}</span>
      ),
    },
    {
      key: "actions",
      header: "Remove",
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

  const MENU: Array<{ id: SettingsSection; group: string; label: string }> = [
    { id: "general", group: "Settings", label: "General & Browser" },
    { id: "appearance", group: "Settings", label: "Appearance & Sidebar" },
    { id: "models", group: "Settings", label: "Models & Effort" },
    { id: "notifications", group: "Settings", label: "Notifications" },
    { id: "lasso", group: "Settings", label: "Lasso & Selection" },
    { id: "shortcuts", group: "Settings", label: "Keyboard Shortcuts" },
    { id: "privacy", group: "Settings", label: "Privacy & Import" },
    { id: "telemetry", group: "Settings", label: "Updates & Telemetry" },
    { id: "capabilities", group: "Agent", label: "Capabilities, Skills & MCP" },
    { id: "sandbox", group: "Agent", label: "Permissions & Sandbox" },
    { id: "context_awareness", group: "Agent", label: "Context Awareness" },
    { id: "memories", group: "Agent", label: "Memories" },
    { id: "routines", group: "Features", label: "Routines" },
    { id: "vault_opts", group: "Features", label: "Vault Controls" },
    { id: "projects", group: "Features", label: "Projects" },
    { id: "devices", group: "Features", label: "Devices & Sync" },
    { id: "developers", group: "Features", label: "Channels & Developers" },
  ];

  const sq = settingsSearch.trim().toLowerCase();
  const filteredMenu = sq
    ? MENU.filter((m) => m.label.toLowerCase().includes(sq) || m.group.toLowerCase().includes(sq))
    : MENU;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
      <Card title="Control Settings" className="lg:col-span-1 h-fit">
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={settingsSearch}
              onChange={(e) => setSettingsSearch(e.target.value)}
              placeholder="Search settings (Ctrl+F)..."
              className="flex-1 bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
          {["Settings", "Agent", "Features"].map((grp) => {
            const items = filteredMenu.filter((m) => m.group === grp);
            if (items.length === 0) return null;
            return (
              <div key={grp} className="space-y-1">
                <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  {grp}
                </div>
                {items.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSection(m.id)}
                    className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      section === m.id
                        ? "bg-cyan-500/15 text-cyan-200 border border-cyan-500/30 font-semibold"
                        : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            );
          })}
          <div className="border-t border-zinc-800 pt-3">
            <Button
              size="sm"
              variant="secondary"
              className="w-full"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={onOpenOnboarding}
            >
              Re-run Onboarding Wizard
            </Button>
          </div>
        </div>
      </Card>

      <div className="space-y-5 lg:col-span-3">
        {banner && (
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
            {banner}
          </div>
        )}

        {section === "general" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Sliders className="h-4 w-4 text-cyan-400" />
                General, Omnibox & Tab Behavior
              </span>
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Operator / Workspace Name"
                  value={draft.userDisplayName ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, userDisplayName: e.target.value || null })
                  }
                />
                <Select
                  label="Default Search Engine"
                  value={draft.defaultSearchEngine}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultSearchEngine: e.target.value as AppSettings["defaultSearchEngine"],
                    })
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
                    setDraft({
                      ...draft,
                      newTabDefaultMode: e.target.value as AppSettings["newTabDefaultMode"],
                    })
                  }
                  options={[
                    { value: "ask", label: "Ask (Autonomous AI Task)" },
                    { value: "search", label: "Search (URL / Web / @history)" },
                  ]}
                />
                <Select
                  label="Clean Up Agent-Opened Tabs"
                  value={String(draft.autoCleanupTabsMin)}
                  onChange={(e) =>
                    setDraft({ ...draft, autoCleanupTabsMin: Number(e.target.value) })
                  }
                  options={[
                    { value: "0", label: "Immediately on completion" },
                    { value: "15", label: "After 15 minutes" },
                    { value: "-1", label: "Never" },
                  ]}
                />
                <Select
                  label="Chats: Follow-up Message Behavior"
                  value={asidePrefs.followUpMode}
                  onChange={(e) =>
                    onUpdateAsidePrefs({
                      ...asidePrefs,
                      followUpMode: e.target.value as FollowUpMode,
                    })
                  }
                  options={[
                    { value: "after_task", label: "After the task (Queue until done)" },
                    { value: "right_away", label: "Right away (Steer active run)" },
                  ]}
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.completionSound}
                  onChange={(e) =>
                    setDraft({ ...draft, completionSound: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Play completion chime when background bots finish or require HITL approval
              </label>

              <Button
                loading={saving}
                icon={<Save className="h-3.5 w-3.5" />}
                onClick={() => void saveDraft(draft)}
              >
                Save General Settings
              </Button>
            </div>
          </Card>
        )}

        {section === "appearance" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Monitor className="h-4 w-4 text-cyan-400" />
                Appearance & Layout
              </span>
            }
            subtitle="Choose your tab layout and color theme."
          >
            <div className="space-y-5">
              <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                  Tab Layout
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    onClick={() => setLayoutMode("san-francisco")}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                      layoutMode === "san-francisco"
                        ? "border-cyan-500/50 bg-cyan-500/10 text-zinc-100"
                        : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                    }`}
                  >
                    <Layout className="h-4 w-4 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold">San Francisco</div>
                      <div className="text-[10px] text-zinc-500">
                        Tabs across the top · dedicated sidebar
                      </div>
                    </div>
                  </button>
                  <button
                    onClick={() => setLayoutMode("new-york")}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                      layoutMode === "new-york"
                        ? "border-cyan-500/50 bg-cyan-500/10 text-zinc-100"
                        : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                    }`}
                  >
                    <Menu className="h-4 w-4 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold">New York</div>
                      <div className="text-[10px] text-zinc-500">
                        Tabs vertical in left sidebar · with tasks & projects
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                  Color Theme
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {([
                    ["system", "System", Monitor],
                    ["light", "Light", Sun],
                    ["dark", "Dark", Moon],
                  ] as const).map(([value, label, Icon]) => (
                    <button
                      key={value}
                      onClick={() =>
                        setThemeMode(value as "system" | "light" | "dark")
                      }
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                        themeMode === value
                          ? "border-cyan-500/50 bg-cyan-500/10 text-zinc-100"
                          : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <div>
                        <div className="text-sm font-semibold">{label}</div>
                        <div className="text-[10px] text-zinc-500">
                          {value === "system"
                            ? "Follows OS preference"
                            : value === "light"
                            ? "Light neutral surfaces"
                            : "Dark neutral surfaces"}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Sidebar Sections (Reorder or Hide)
                </div>
                {asidePrefs.sidebarOrder.map((secId, idx) => {
                  const hidden = asidePrefs.hiddenSidebarSections.includes(secId);
                  return (
                    <div
                      key={secId}
                      className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-1.5 text-xs"
                    >
                      <span className={hidden ? "text-zinc-500 line-through" : "text-zinc-200"}>
                        {SIDEBAR_SECTION_LABELS[secId]}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveSidebarSection(secId, -1)}
                          disabled={idx === 0}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSidebarSection(secId, 1)}
                          disabled={idx === asidePrefs.sidebarOrder.length - 1}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSidebarSection(secId)}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-cyan-300 cursor-pointer"
                          title={hidden ? "Show section" : "Hide section"}
                        >
                          {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2 text-xs text-zinc-300">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                  Link Preview Windows
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={asidePrefs.peekEnabled}
                    onChange={(e) =>
                      onUpdateAsidePrefs({ ...asidePrefs, peekEnabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                  />
                  Enable Peek (Shift-click links to preview without leaving page)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={asidePrefs.miniAsideEnabled}
                    onChange={(e) =>
                      onUpdateAsidePrefs({ ...asidePrefs, miniAsideEnabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                  />
                  Enable Mini Glide compact window for external links
                </label>
              </div>

              <Button
                loading={saving}
                icon={<Save className="h-3.5 w-3.5" />}
                onClick={() => void saveDraft(draft)}
              >
                Save Appearance
              </Button>
            </div>
          </Card>
        )}

        {section === "models" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Cpu className="h-4 w-4 text-cyan-400" />
                Models, Reasoning Effort & Providers
              </span>
            }
            subtitle="Configure default reasoning effort, model tier, and manage BYOK provider keys."
          >
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Default Reasoning Effort"
                  value={asidePrefs.defaultEffort}
                  onChange={(e) =>
                    onUpdateAsidePrefs({
                      ...asidePrefs,
                      defaultEffort: e.target.value as EffortMode,
                    })
                  }
                  options={[
                    { value: "standard", label: "Standard (Fast)" },
                    { value: "deep", label: "Deep Reasoning" },
                    { value: "ultrabrowse", label: "Ultrabrowse (Multi-source research)" },
                  ]}
                />
                <Select
                  label="Default Permission Mode"
                  value={asidePrefs.defaultPermissionMode}
                  onChange={(e) =>
                    onUpdateAsidePrefs({
                      ...asidePrefs,
                      defaultPermissionMode: e.target.value as PermissionMode,
                    })
                  }
                  options={[
                    { value: "read_only", label: "Read only" },
                    { value: "guard", label: "Guard (Ask first on sensitive actions)" },
                    { value: "full_access", label: "Full access" },
                  ]}
                />
                <Select
                  label="Model Tier"
                  value={draft.defaultModelTier}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultModelTier: e.target.value as AppSettings["defaultModelTier"],
                    })
                  }
                  options={[
                    { value: "normal", label: "Normal (Full capability)" },
                    { value: "instant", label: "Instant (Fast / Summary)" },
                  ]}
                />
                <Input
                  label="Light / Summary Model ID"
                  value={draft.lightModel ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, lightModel: e.target.value || null })
                  }
                  placeholder="qwen2.5:7b"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  loading={saving}
                  icon={<Save className="h-3.5 w-3.5" />}
                  onClick={() => void saveDraft(draft)}
                >
                  Save Model Settings
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onNavigateTab("vault")}
                >
                  Manage BYOK Keys in Vault →
                </Button>
              </div>
            </div>
          </Card>
        )}

        {section === "routines" && (
          <Card
            title="Routines (Scheduled Recurring Tasks)"
            subtitle={`${workflows.length} compiled routine(s) registered. Routines run locally while Glide is open and online.`}
          >
            <div className="space-y-3 text-xs">
              {workflows.length === 0 ? (
                <p className="text-zinc-400">No routines created yet.</p>
              ) : (
                workflows.slice(0, 5).map((wf) => (
                  <div key={wf.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
                    <div>
                      <div className="font-semibold text-zinc-100">{wf.name}</div>
                      <div className="text-[10px] text-zinc-400">{wf.cronSchedule ?? "Manual / Trigger"}</div>
                    </div>
                    <Badge tone={wf.enabled ? "emerald" : "neutral"}>{wf.enabled ? "Enabled" : "Paused"}</Badge>
                  </div>
                ))
              )}
              <Button size="sm" onClick={() => onNavigateTab("routines")}>
                Open Full 0-Token Routines Manager →
              </Button>
            </div>
          </Card>
        )}

        {section === "memories" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-cyan-400" />
                Memories & Knowledge Sources
              </span>
            }
            subtitle="Local Markdown files (%LOCALAPPDATA%\Glide\memory\) indexed with SQLite FTS5."
          >
            <div className="space-y-3 text-xs text-zinc-400">
              <p>Inspect, edit, search, or delete global and per-domain memories injected into cold exploration and self-healing runs.</p>
              <Button size="sm" onClick={() => onNavigateTab("routines")}>
                Open Memory Editor →
              </Button>
            </div>
          </Card>
        )}

        {section === "context_awareness" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                Context Awareness
              </span>
            }
            subtitle="Control optional recall of recent browsing and task activity."
          >
            <div className="space-y-3 text-xs text-zinc-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={asidePrefs.contextAwarenessEnabled}
                  onChange={(e) =>
                    onUpdateAsidePrefs({
                      ...asidePrefs,
                      contextAwarenessEnabled: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Allow Ask Aside to recall relevant recent tabs, projects, and task context
              </label>
              <p className="text-[11px] text-zinc-500">
                When off, only explicitly attached page context or @mentions are included.
              </p>
            </div>
          </Card>
        )}

        {section === "notifications" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-400" />
                Notifications & Alerts
              </span>
            }
            subtitle="Manage chimes and alerts for tasks, approvals, and scheduled routines."
          >
            <div className="space-y-3 text-xs text-zinc-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.completionSound}
                  onChange={(e) =>
                    void saveDraft({ ...draft, completionSound: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Play completion audio chime
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={asidePrefs.notifyOnComplete}
                  onChange={(e) =>
                    onUpdateAsidePrefs({ ...asidePrefs, notifyOnComplete: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Notify when background tasks complete
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={asidePrefs.notifyOnHitl}
                  onChange={(e) =>
                    onUpdateAsidePrefs({ ...asidePrefs, notifyOnHitl: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Alert when HITL / Guard Mode approval is required
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={asidePrefs.notifyOnRoutine}
                  onChange={(e) =>
                    onUpdateAsidePrefs({ ...asidePrefs, notifyOnRoutine: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Notify when scheduled routines finish or fail
              </label>
            </div>
          </Card>
        )}

        {section === "lasso" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Scan className="h-4 w-4 text-violet-400" />
                Lasso & Selection Actions
              </span>
            }
            subtitle="Customize the floating text selection bar and visual Lasso shortcut."
          >
            <div className="space-y-4 text-xs text-zinc-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={asidePrefs.selectionBarEnabled}
                  onChange={(e) =>
                    onUpdateAsidePrefs({ ...asidePrefs, selectionBarEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Show floating action bar when highlighting text
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={asidePrefs.lassoEnabled}
                  onChange={(e) =>
                    onUpdateAsidePrefs({ ...asidePrefs, lassoEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Enable Lasso circle/region capture mode
              </label>
              <Input
                label="Lasso Shortcut"
                value={asidePrefs.lassoShortcut}
                onChange={(e) =>
                  onUpdateAsidePrefs({ ...asidePrefs, lassoShortcut: e.target.value })
                }
                placeholder="Ctrl+Shift+L"
              />
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-zinc-400">Selection Bar Actions</div>
                <div className="flex flex-wrap gap-2">
                  {["Summarize", "Translate", "Ask Aside", "Copy"].map((act) => {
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
                          onUpdateAsidePrefs({
                            ...asidePrefs,
                            selectionActions: next.length > 0 ? next : ["Ask Aside"],
                          });
                        }}
                      >
                        {act}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>
        )}

        {section === "devices" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Laptop className="h-4 w-4 text-emerald-400" />
                Devices & End-to-End Encrypted Sync
              </span>
            }
            subtitle="Export or import Argon2id + XChaCha20-Poly1305 encrypted sync bundles across devices."
          >
            <div className="space-y-3 text-xs text-zinc-400">
              <p>Sync profiles, routines, DPAPI vault logins, and memories safely with a zero-knowledge passphrase.</p>
              <Button size="sm" onClick={() => onNavigateTab("vault")}>
                Open E2EE Sync in Vault & Triggers →
              </Button>
            </div>
          </Card>
        )}

        {section === "shortcuts" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-cyan-400" />
                Keyboard Shortcuts
              </span>
            }
            subtitle="Default and customized shortcuts across the browser shell."
          >
            <div className="space-y-2 text-xs">
              {Object.entries({
                ask_aside: "Ask Aside side panel",
                new_task: "New task",
                toggle_sidebar: "Toggle sidebar",
                split_side_by_side: "Split side by side",
                split_stacked: "Split stacked",
                copy_url: "Copy current URL",
                quick_launcher: "Quick Launcher (Ctrl+K)",
                lasso: "Lasso selection overlay",
              }).map(([key, label]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2"
                >
                  <span className="text-zinc-200">{label}</span>
                  <input
                    type="text"
                    value={asidePrefs.shortcuts[key] ?? DEFAULT_SHORTCUTS[key]}
                    onChange={(e) =>
                      onUpdateAsidePrefs({
                        ...asidePrefs,
                        shortcuts: { ...asidePrefs.shortcuts, [key]: e.target.value },
                      })
                    }
                    className="w-36 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-center font-mono text-[11px] text-cyan-300"
                  />
                </div>
              ))}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onUpdateAsidePrefs({ ...asidePrefs, shortcuts: DEFAULT_SHORTCUTS })}
              >
                Reset to Defaults
              </Button>
            </div>
          </Card>
        )}

        {section === "telemetry" && (
          <Card
            title="In-App Updater, Opt-In Telemetry, Geography & Demography"
            subtitle="Off by default. Zero IPs, zero prompts, and zero credentials ever leave your PC."
          >
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                <div>
                  <div className="font-semibold text-zinc-100">
                    Glide Desktop Updater (Current: v0.2.2)
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Checks {draft.updateFeedUrl || "update feed"} for newer Windows releases.
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={async () => {
                    try {
                      const res = await tauriBridge.checkForUpdates();
                      setBanner(
                        res.updateAvailable
                          ? `Update available: v${res.latestVersion} (${res.releaseNotes})`
                          : `You are on the latest version (v${res.currentVersion}).`,
                      );
                    } catch (err) {
                      setBanner(err instanceof Error ? err.message : String(err));
                    }
                  }}
                >
                  Check for Updates
                </Button>
              </div>

              <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.telemetryEnabled}
                  onChange={(e) =>
                    setDraft({ ...draft, telemetryEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Enable anonymous opt-in install heartbeat (DAU/MAU, version, coarse geography & demography)
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Country / Region Code (Optional Coarse Geo)"
                  value={draft.userRegion ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, userRegion: e.target.value.toUpperCase() || null })
                  }
                  placeholder="US, IN, DE, GB..."
                />
                <Select
                  label="Role / Persona (Demography)"
                  value={draft.userRoleSegment ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, userRoleSegment: e.target.value || null })
                  }
                  options={[
                    { value: "", label: "Unspecified" },
                    { value: "Solo Builder", label: "Solo Builder" },
                    { value: "Engineering", label: "Engineering" },
                    { value: "Operations", label: "Operations" },
                    { value: "Sales & Growth", label: "Sales & Growth" },
                    { value: "Hiring & HR", label: "Hiring & HR" },
                    { value: "Research", label: "Research" },
                  ]}
                />
                <Select
                  label="Team Size (Demography)"
                  value={draft.teamSizeBucket ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, teamSizeBucket: e.target.value || null })
                  }
                  options={[
                    { value: "", label: "Unspecified" },
                    { value: "Solo", label: "Solo (1)" },
                    { value: "2-10", label: "2-10 people" },
                    { value: "11-50", label: "11-50 people" },
                    { value: "50+", label: "50+ people" },
                  ]}
                />
                <Select
                  label="Primary Use Case (Demography)"
                  value={draft.primaryUseCase ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, primaryUseCase: e.target.value || null })
                  }
                  options={[
                    { value: "", label: "Unspecified" },
                    { value: "0-Token Extraction", label: "0-Token Extraction" },
                    { value: "Authenticated Portals", label: "Authenticated Portals" },
                    { value: "QA & CI", label: "QA & CI" },
                    { value: "Lead Generation", label: "Lead Generation" },
                    { value: "Personal Assistant", label: "Personal Assistant" },
                  ]}
                />
                <Input
                  label="Fleet Telemetry Endpoint"
                  value={draft.telemetryEndpoint}
                  onChange={(e) =>
                    setDraft({ ...draft, telemetryEndpoint: e.target.value })
                  }
                  placeholder="https://glide.zelmu.com"
                />
                <Input
                  label="Update Feed URL"
                  value={draft.updateFeedUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, updateFeedUrl: e.target.value })
                  }
                  placeholder="https://glide.zelmu.com/update/latest.json"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  loading={saving}
                  icon={<Save className="h-3.5 w-3.5" />}
                  onClick={() => void saveDraft(draft)}
                >
                  Save Updater & Telemetry Config
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await saveDraft(draft);
                      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
                      const sent = await tauriBridge.sendTelemetryPing(
                        tz,
                        navigator.language || "en-US",
                      );
                      setBanner(
                        sent
                          ? "Anonymous fleet heartbeat sent cleanly."
                          : "Telemetry is disabled — enable checkbox above to send.",
                      );
                    } catch (err) {
                      setBanner(err instanceof Error ? err.message : String(err));
                    }
                  }}
                >
                  Send Test Ping
                </Button>
              </div>
            </div>
          </Card>
        )}

        {section === "privacy" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Globe className="h-4 w-4 text-emerald-400" />
                Privacy Shield, History & Browser Import
              </span>
            }
          >
            <div className="space-y-4">
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.adblockEnabled}
                  onChange={(e) =>
                    void saveDraft({ ...draft, adblockEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Block third-party ads and trackers across all Patchright contexts (AdBlock)
              </label>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  icon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={async () => {
                    await tauriBridge.clearBrowsingHistory();
                    setBanner("Cleared local Glide browsing & omnibox history.");
                  }}
                >
                  Clear Browsing History
                </Button>
              </div>

              <div className="border-t border-zinc-800 pt-4 space-y-2.5">
                <div className="text-xs font-semibold text-zinc-200">
                  Import Bookmarks from Local Browsers
                </div>
                {browsers.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No Chrome, Edge, or Brave user data folders detected on this machine.
                  </p>
                ) : (
                  browsers.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-zinc-100">{b.name}</div>
                        <div className="text-[11px] text-zinc-400">
                          {b.bookmarkCount} bookmarks · {b.userDataDir}
                        </div>
                      </div>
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
                    </div>
                  ))
                )}
              </div>
            </div>
          </Card>
        )}

        {section === "capabilities" && (
          <div className="space-y-5">
            <Card
              title={
                <span className="inline-flex items-center gap-2">
                  <Blocks className="h-4 w-4 text-cyan-400" />
                  Built-In Agent Capabilities & Skills
                </span>
              }
            >
              <div className="space-y-2.5">
                {BUILTIN_SKILLS.map((sk) => {
                  const enabled = parsedSkills[sk.key] ?? true;
                  return (
                    <div
                      key={sk.key}
                      className="flex items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5"
                    >
                      <div>
                        <div className="text-xs font-semibold text-zinc-100">{sk.label}</div>
                        <div className="text-[11px] text-zinc-400">{sk.desc}</div>
                      </div>
                      <Button
                        size="sm"
                        variant={enabled ? "primary" : "secondary"}
                        onClick={() => toggleSkill(sk.key)}
                      >
                        {enabled ? "Enabled" : "Disabled"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card
              title="External MCP Connectors"
              subtitle="Register external MCP servers (Figma, Linear, Notion, etc.) for agent orchestration."
            >
              <form onSubmit={addMcpConnector} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  label="Connector Name"
                  value={mcpName}
                  onChange={(e) => setMcpName(e.target.value)}
                  placeholder="Figma"
                />
                <Input
                  label="MCP Endpoint / Command"
                  value={mcpUrl}
                  onChange={(e) => setMcpUrl(e.target.value)}
                  placeholder="http://127.0.0.1:3845/mcp"
                />
                <div className="flex items-end">
                  <Button type="submit" icon={<Plus className="h-3.5 w-3.5" />} className="w-full">
                    Add Connector
                  </Button>
                </div>
              </form>
              {parsedConnectors.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {parsedConnectors.map((c, idx) => (
                    <div
                      key={`${c.name}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-zinc-100">{c.name}</span>{" "}
                        <span className="font-mono text-[11px] text-zinc-400">{c.url}</span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Trash2 className="h-3.5 w-3.5 text-rose-400" />}
                        onClick={() => {
                          const nextList = parsedConnectors.filter((_, i) => i !== idx);
                          void saveDraft({
                            ...draft,
                            mcpConnectorsJson: JSON.stringify(nextList),
                          });
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {section === "sandbox" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <Shield className="h-4 w-4 text-violet-400" />
                Workspace Sandbox & File Permissions
              </span>
            }
            subtitle="Restrict local filesystem directories accessible to Glide skills and compiled routines."
          >
            <div className="space-y-4">
              <form onSubmit={addSandboxDir} className="flex gap-2">
                <input
                  type="text"
                  value={sandboxDirInput}
                  onChange={(e) => setSandboxDirInput(e.target.value)}
                  placeholder="C:\Users\Three\Documents\GlideExports"
                  className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                />
                <Button type="submit" icon={<FolderPlus className="h-3.5 w-3.5" />}>
                  Allow Folder
                </Button>
              </form>

              <div className="space-y-1.5">
                {draft.sandboxAllowedDirs.map((dir) => (
                  <div
                    key={dir}
                    className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 font-mono text-xs text-zinc-200"
                  >
                    <span>{dir}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Trash2 className="h-3.5 w-3.5 text-rose-400" />}
                      onClick={() =>
                        void saveDraft({
                          ...draft,
                          sandboxAllowedDirs: draft.sandboxAllowedDirs.filter((d) => d !== dir),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        {section === "vault_opts" && (
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-emerald-400" />
                DPAPI Vault Autofill, Recovery & Exclusions
              </span>
            }
          >
            <div className="space-y-4 text-xs">
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.autofillEnabled}
                    onChange={(e) =>
                      void saveDraft({ ...draft, autofillEnabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                  />
                  Enable Blind DPAPI Autofill (// AUTOFILL:&lt;domain&gt;)
                </label>
                <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.autoSubmitAfterAutofill}
                    onChange={(e) =>
                      void saveDraft({
                        ...draft,
                        autoSubmitAfterAutofill: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                  />
                  Auto-submit login form after autofill (skipped in Guard Mode)
                </label>
                <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.turnOffAutofillIncognito}
                    onChange={(e) =>
                      void saveDraft({
                        ...draft,
                        turnOffAutofillIncognito: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                  />
                  Turn off autofill in Incognito windows
                </label>
              </div>

              <div className="border-t border-zinc-800 pt-4 space-y-2">
                <div className="font-semibold text-zinc-200">Excluded Domains</div>
                <form onSubmit={addExcludedDomain} className="flex gap-2">
                  <input
                    type="text"
                    value={excludedDomainInput}
                    onChange={(e) => setExcludedDomainInput(e.target.value)}
                    placeholder="bank.example.com"
                    className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100"
                  />
                  <Button size="sm" type="submit">
                    Exclude Domain
                  </Button>
                </form>
                <div className="flex flex-wrap gap-1.5">
                  {draft.excludedDomains.map((dom) => (
                    <Badge key={dom} tone="amber">
                      {dom}
                      <button
                        type="button"
                        aria-label={`Remove ${dom}`}
                        className="ml-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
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
              </div>

              <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-4">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<KeyRound className="h-3.5 w-3.5" />}
                  onClick={() => void handleDownloadRecovery()}
                >
                  {draft.hasRecoveryKey
                    ? "Regenerate 12-Word Recovery Key (.txt)"
                    : "Generate 12-Word Recovery Key (.txt)"}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => void handleExportVaultJson()}
                >
                  Export Credentials JSON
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
                  Clear Vault Data
                </Button>
              </div>
            </div>
          </Card>
        )}

        {section === "projects" && (
          <Card
            title="Projects & Scoped Contexts"
            subtitle="Group target URLs, local folders, and instructions so Ask mode scopes execution automatically."
          >
            <div className="space-y-4">
              <form onSubmit={handleCreateProject} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    label="Project Name"
                    value={projName}
                    onChange={(e) => setProjName(e.target.value)}
                    placeholder="e.g. Stripe Billing Ops"
                    required
                  />
                  <Input
                    label="Default Start URL"
                    value={projUrl}
                    onChange={(e) => setProjUrl(e.target.value)}
                    placeholder="https://dashboard.stripe.com"
                  />
                  <Input
                    label="Local Folder Path (Optional)"
                    value={projFolder}
                    onChange={(e) => setProjFolder(e.target.value)}
                    placeholder="C:\Users\Three\Documents\Reports"
                  />
                </div>
                <Textarea
                  label="Project Context Notes (Optional)"
                  rows={2}
                  value={projNotes}
                  onChange={(e) => setProjNotes(e.target.value)}
                  placeholder="Default extraction schema or workflow hints..."
                />
                <Button type="submit" icon={<Plus className="h-3.5 w-3.5" />}>
                  Add Project
                </Button>
              </form>

              <DataTable
                caption="Glide projects"
                columns={projectColumns}
                rows={projects}
                rowKey={(p) => p.id}
                emptyMessage="No projects created yet."
              />

              {projects.length > 0 && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      aria-label="Inspect project"
                      value={selectedProjectId || projects[0].id}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1">
                      {(["tasks", "routines", "personalize"] as const).map((t) => (
                        <Button
                          key={t}
                          size="sm"
                          variant={projectTab === t ? "primary" : "ghost"}
                          onClick={() => setProjectTab(t)}
                        >
                          {t === "tasks" ? "Tasks" : t === "routines" ? "Routines" : "Personalize"}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {(() => {
                    const prj = projects.find((x) => x.id === (selectedProjectId || projects[0].id)) ?? projects[0];
                    if (projectTab === "tasks") {
                      const prjTasks = tasks.filter((t) => t.projectId === prj.id);
                      return prjTasks.length === 0 ? (
                        <p className="text-zinc-500">No tasks assigned to {prj.name} yet.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {prjTasks.map((t) => (
                            <div key={t.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-1.5">
                              <span className="text-zinc-200">{t.title}</span>
                              <Badge tone={t.status === "completed" ? "emerald" : t.status === "running" ? "cyan" : "neutral"}>{t.status}</Badge>
                            </div>
                          ))}
                        </div>
                      );
                    }
                    if (projectTab === "routines") {
                      return (
                        <div className="space-y-2">
                          <p className="text-zinc-400">
                            {workflows.length} total routine(s) available for this workspace.
                          </p>
                          <Button size="sm" variant="secondary" onClick={() => onNavigateTab("routines")}>
                            Manage Routines →
                          </Button>
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-1.5 text-zinc-400">
                        <div><strong className="text-zinc-200">Folder:</strong> {prj.folderPath ?? "Not set"}</div>
                        <div><strong className="text-zinc-200">Start URL:</strong> {prj.startUrl ?? "Not set"}</div>
                        <div><strong className="text-zinc-200">Standing Instructions:</strong> {prj.notes ?? "None added"}</div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </Card>
        )}

        {section === "developers" && (
          <Card
            title="Local Coding Agent Integrations & CLI"
            subtitle="Discover Claude Code, Codex CLI, Cursor, Hermes, and Grok Build and install the glide-browser skill."
          >
            <div className="space-y-4 text-xs">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] text-cyan-200 space-y-1">
                <div>glide.exe exec &quot;Extract top 5 HN posts&quot; --profile default --guard</div>
                <div>glide.exe repl --profile default</div>
                <div>glide.exe mcp</div>
              </div>

              <div className="space-y-2">
                {agents.length === 0 ? (
                  <div className="text-zinc-500">
                    No local coding agent directories detected (~/.claude, ~/.codex, ~/.cursor).
                  </div>
                ) : (
                  agents.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5"
                    >
                      <div>
                        <div className="font-semibold text-zinc-100">{a.name}</div>
                        <div className="font-mono text-[10px] text-zinc-500">{a.configDir}</div>
                      </div>
                      {a.installed ? (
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
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
