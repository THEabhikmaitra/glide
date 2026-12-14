import { useEffect, useState } from "react";
import {
  Blocks,
  Download,
  FolderPlus,
  Globe,
  KeyRound,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Sliders,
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
} from "@/lib/tauri-bridge";

interface SettingsPageProps {
  appSettings: AppSettings;
  projects: Project[];
  onSettingsSaved: (next: AppSettings) => void;
  onRefreshAll: () => void;
  onOpenOnboarding: () => void;
}

type SettingsSection =
  | "general"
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
  onSettingsSaved,
  onRefreshAll,
  onOpenOnboarding,
}: SettingsPageProps) {
  const [section, setSection] = useState<SettingsSection>("general");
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
    { id: "privacy", group: "Settings", label: "Privacy & Import" },
    { id: "telemetry", group: "Settings", label: "Updates & Telemetry" },
    { id: "capabilities", group: "Agent", label: "Capabilities, Skills & MCP" },
    { id: "sandbox", group: "Agent", label: "Permissions & Sandbox" },
    { id: "vault_opts", group: "Features", label: "Vault Controls" },
    { id: "projects", group: "Features", label: "Projects" },
    { id: "developers", group: "Features", label: "Developers & Agents" },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
      <Card title="Control Settings" className="lg:col-span-1 h-fit">
        <div className="space-y-4">
          {["Settings", "Agent", "Features"].map((grp) => (
            <div key={grp} className="space-y-1">
              <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                {grp}
              </div>
              {MENU.filter((m) => m.group === grp).map((m) => (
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
          ))}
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

        {section === "telemetry" && (
          <Card
            title="In-App Updater, Opt-In Telemetry, Geography & Demography"
            subtitle="Off by default. Zero IPs, zero prompts, and zero credentials ever leave your PC."
          >
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                <div>
                  <div className="font-semibold text-zinc-100">
                    Glide Desktop Updater (Current: v0.2.0)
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
