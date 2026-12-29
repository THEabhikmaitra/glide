import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpCircle,
  ExternalLink,
  ShieldAlert,
  X,
} from "lucide-react";
import { Sidebar, type NavTab } from "@/components/layout/Sidebar";
import { BrowserNav } from "@/components/layout/BrowserNav";
import { TabBar, type Tab } from "@/components/layout/TabBar";
import { TaskSidebar } from "@/components/layout/TaskSidebar";
import { WebView } from "@/components/layout/WebView";
import {
  AskAsidePanel,
  type AskAsideSendOptions,
} from "@/components/layout/AskAsidePanel";
import {
  AgentActivityModal,
  AgentLivePreviewDock,
  LassoOverlay,
  MiniAsideWindow,
  PageContextMenu,
  PeekModal,
  SelectionActionBar,
  type PageContextMenuState,
} from "@/components/layout/BrowserOverlays";
import {
  ExtensionsPopover,
  ProfilePopover,
  VaultPopover,
} from "@/components/layout/ToolbarPopovers";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { Badge, Button, Input, Modal, Select, Textarea } from "@/components/ui";
import { LiveConsolePage } from "@/pages/LiveConsolePage";
import { NewTabPage } from "@/pages/NewTabPage";
import { ProfilesPage } from "@/pages/ProfilesPage";
import { RoutinesPage } from "@/pages/RoutinesPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { VaultTriggersPage } from "@/pages/VaultTriggersPage";
import { toFriendlyError } from "@/lib/friendly-errors";
import {
  loadAsidePrefs,
  loadTasks,
  matchesShortcut,
  saveAsidePrefs,
  saveTasks,
  type AsidePrefs,
  type LayoutMode,
  type SplitMode,
  type TaskItem,
  type ThemeMode,
} from "@/lib/workspace-state";
import {
  tauriBridge,
  type AppSettings,
  type AuditLog,
  type BookmarkEntry,
  type BotRunRecord,
  type ByokKeySummary,
  type CredentialSummary,
  type EngineProgressEvent,
  type EngineStatus,
  type GlideMetrics,
  type HandoffRecord,
  type HitlRequestEvent,
  type Profile,
  type Project,
  type TaskFrameEvent,
  type TaskLogEvent,
  type TriggerSettings,
  type UpdateCheckResult,
  type Workflow,
} from "@/lib/tauri-bridge";

function playCompletionChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    // Ignore audio context errors
  }
}

const EMPTY_METRICS: GlideMetrics = {
  totalTokensSaved: 0,
  totalZeroTokenRuns: 0,
  totalWorkflows: 0,
  totalProfiles: 0,
};

const DEFAULT_APP_SETTINGS: AppSettings = {
  onboardingCompleted: true,
  userDisplayName: null,
  defaultSearchEngine: "google",
  newTabDefaultMode: "ask",
  adblockEnabled: true,
  completionSound: true,
  autoCleanupTabsMin: 15,
  autofillEnabled: true,
  autoSubmitAfterAutofill: false,
  turnOffAutofillIncognito: true,
  excludedDomains: [],
  skillsJson: "{}",
  mcpConnectorsJson: "[]",
  sandboxAllowedDirs: [],
  defaultModelTier: "normal",
  lightProvider: "ollama",
  lightModel: "qwen2.5:7b",
  lassoPresetsJson: "[]",
  hasRecoveryKey: false,
  telemetryEnabled: false,
  telemetryEndpoint: "https://glide.zelmu.com",
  updateFeedUrl: "https://glide.zelmu.com/update/latest.json",
  userRegion: null,
  userRoleSegment: null,
  teamSizeBucket: null,
  primaryUseCase: null,
};

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("console");
  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);
  const [engineProgress, setEngineProgress] = useState<EngineProgressEvent | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [credentials, setCredentials] = useState<CredentialSummary[]>([]);
  const [byokKeys, setByokKeys] = useState<ByokKeySummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [triggerSettings, setTriggerSettings] = useState<TriggerSettings | null>(null);
  const [metrics, setMetrics] = useState<GlideMetrics>(EMPTY_METRICS);
  const [logs, setLogs] = useState<TaskLogEvent[]>([]);
  const [runs, setRuns] = useState<BotRunRecord[]>([]);
  const [latestFrames, setLatestFrames] = useState<Record<string, TaskFrameEvent>>({});
  const activeRunIdRef = useRef<string | null>(null);
  const activeTaskIdRef = useRef<string | null>(null);
  const dbTasksHydratedRef = useRef(false);
  const [hitlQueue, setHitlQueue] = useState<HitlRequestEvent[]>([]);
  const [handoffs, setHandoffs] = useState<HandoffRecord[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [quickLauncherOpen, setQuickLauncherOpen] = useState(false);
  const [quickInput, setQuickInput] = useState("");
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState("feature");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [feedbackStatus, setFeedbackStatus] = useState<string | null>(null);

  // New browser shell state
  const [layoutMode, setLayoutModeState] = useState<LayoutMode>(() => {
    try {
      const saved = localStorage.getItem("glide_layout_mode");
      return saved === "new-york" ? "new-york" : "san-francisco";
    } catch {
      return "san-francisco";
    }
  });
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem("glide_theme_mode");
      return saved === "light" || saved === "dark" || saved === "system" ? saved : "system";
    } catch {
      return "system";
    }
  });
  const [zoomLevel, setZoomLevelState] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem("glide_zoom_level"));
      return saved >= 75 && saved <= 150 ? saved : 100;
    } catch {
      return 100;
    }
  });
  const [prevNonSettingsTab, setPrevNonSettingsTab] = useState<NavTab>("console");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [navHistory, setNavHistory] = useState<NavTab[]>(["console"]);
  const [navHistIdx, setNavHistIdx] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNewTab, setShowNewTab] = useState(true);
  const [askAsideOpen, setAskAsideOpen] = useState(false);
  const [askInitialPrompt, setAskInitialPrompt] = useState("");
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadTasks());
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [followUpQueue, setFollowUpQueue] = useState<AskAsideSendOptions[]>([]);
  const [asidePrefs, setAsidePrefsState] = useState<AsidePrefs>(() => loadAsidePrefs());
  const [splitMode, setSplitMode] = useState<SplitMode>("none");
  const [splitRatio, setSplitRatio] = useState(50);
  const [secondaryTab, setSecondaryTab] = useState<NavTab>("routines");
  const [contextMenu, setContextMenu] = useState<PageContextMenuState | null>(null);
  const [lassoOpen, setLassoOpen] = useState(false);
  const [peekUrl, setPeekUrl] = useState<string | null>(null);
  const [miniAside, setMiniAside] = useState<{ url: string; title: string } | null>(null);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [vaultPopoverOpen, setVaultPopoverOpen] = useState(false);
  const [extensionsPopoverOpen, setExtensionsPopoverOpen] = useState(false);
  const [activeProfileId, setActiveProfileId] = useState<string>("default");
  const [toast, setToast] = useState<string | null>(null);
  const stoppedRef = useRef(false);
  const completionSoundRef = useRef(true);
  completionSoundRef.current = appSettings?.completionSound !== false;
  const notifyCompleteRef = useRef(true);
  notifyCompleteRef.current = asidePrefs.notifyOnComplete;
  const notifyHitlRef = useRef(true);
  notifyHitlRef.current = asidePrefs.notifyOnHitl;
  const [tabs, setTabs] = useState<Tab[]>([
    {
      id: "tab-1",
      title: "New Tab",
      url: "about:newtab",
      active: true,
      agent: false,
      history: ["about:newtab"],
      historyIdx: 0,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState<string | null>("tab-1");
  const [pageQuery, setPageQuery] = useState("");
  const [pageMode, setPageMode] = useState<"search" | "ask">("search");
  const [isAgentRunning, setIsAgentRunning] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  const updateAsidePrefs = useCallback((next: AsidePrefs) => {
    setAsidePrefsState(next);
    saveAsidePrefs(next);
  }, []);

  useEffect(() => {
    activeTaskIdRef.current = activeTaskId;
  }, [activeTaskId]);

  const persistTask = useCallback((task: TaskItem) => {
    void tauriBridge
      .upsertTask({
        id: task.id,
        title: task.title,
        prompt: task.prompt,
        status: task.status,
        pinned: task.pinned,
        unread: task.unread,
        archived: task.archived,
        projectId: task.projectId ?? null,
        folderPath: task.folderPath ?? null,
        permissionMode: task.permissionMode ?? null,
        effortMode: task.effortMode ?? null,
        incognito: task.incognito,
        updatedAt: task.updatedAt,
        messages: task.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
          card: m.card as unknown as Record<string, unknown> | undefined,
        })),
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    saveTasks(tasks);
    if (!dbTasksHydratedRef.current) return;
    for (const t of tasks.slice(0, 10)) {
      if (!t.incognito) persistTask(t);
    }
  }, [tasks, persistTask]);

  const setLayoutMode = useCallback((m: LayoutMode) => {
    setLayoutModeState(m);
    try {
      localStorage.setItem("glide_layout_mode", m);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setThemeMode = useCallback((m: ThemeMode) => {
    setThemeModeState(m);
    try {
      localStorage.setItem("glide_theme_mode", m);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setZoomLevel = useCallback((z: number) => {
    setZoomLevelState(z);
    try {
      localStorage.setItem("glide_zoom_level", String(z));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [
        eng,
        profs,
        wfs,
        creds,
        keys,
        audits,
        triggers,
        mets,
        hos,
        cfg,
        prjs,
        bms,
      ] = await Promise.all([
        tauriBridge.getEngineStatus(),
        tauriBridge.listProfiles(),
        tauriBridge.listWorkflows(),
        tauriBridge.listCredentials(),
        tauriBridge.listByokKeys(),
        tauriBridge.listAuditLogs(100),
        tauriBridge.getTriggerSettings(),
        tauriBridge.getMetrics(),
        tauriBridge.listHandoffs(),
        tauriBridge.getAppSettings(),
        tauriBridge.listProjects(),
        tauriBridge.listBookmarks(),
      ]);
      setEngineStatus(eng);
      setProfiles(profs);
      setWorkflows(wfs);
      setCredentials(creds);
      setByokKeys(keys);
      setAuditLogs(audits);
      setTriggerSettings(triggers);
      setMetrics(mets);
      setHandoffs(hos.filter((h) => h.status === "pending"));
      setAppSettings(cfg);
      setProjects(prjs);
      setBookmarks(bms);
      try {
        const dbTasks = await tauriBridge.listTasks();
        if (dbTasks.length > 0) {
          setTasks(
            dbTasks.map((t) => ({
              id: t.id,
              title: t.title,
              prompt: t.prompt,
              status: t.status,
              pinned: t.pinned,
              unread: t.unread,
              archived: t.archived,
              projectId: t.projectId ?? null,
              folderPath: t.folderPath ?? null,
              permissionMode: (t.permissionMode as TaskItem["permissionMode"]) ?? undefined,
              effortMode: (t.effortMode as TaskItem["effortMode"]) ?? undefined,
              incognito: t.incognito,
              updatedAt: t.updatedAt,
              messages: (t.messages ?? []) as TaskItem["messages"],
            })),
          );
        } else {
          // One-time migration of legacy localStorage tasks into SQLite
          const legacy = loadTasks();
          for (const t of legacy) {
            if (!t.incognito) persistTask(t);
          }
        }
        dbTasksHydratedRef.current = true;
      } catch {
        // Browser preview without Tauri runtime
      }
      if (!cfg.onboardingCompleted) {
        setOnboardingOpen(true);
      }
      if (cfg.telemetryEnabled) {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        void tauriBridge.sendTelemetryPing(tz, navigator.language || "en-US").catch(() => {});
      }
    } catch {
      // Browser preview without Tauri runtime
    }
  }, []);

  useEffect(() => {
    void refreshAll();

    let disposed = false;
    const unlisteners: Array<() => void> = [];
    const register = async (promise: Promise<() => void>) => {
      const unlisten = await promise;
      if (disposed) {
        unlisten();
      } else {
        unlisteners.push(unlisten);
      }
    };

    void (async () => {
      try {
        await register(
          tauriBridge.onEngineProgress((evt) => {
            setEngineProgress(evt);
            if (evt.stage === "ready" || evt.stage === "fallback") {
              void tauriBridge.getEngineStatus().then(setEngineStatus);
            }
          }),
        );
        await register(
          tauriBridge.onTaskStarted((evt) => {
            activeRunIdRef.current = evt.runId;
            setRuns((prev) => [
              {
                runId: evt.runId,
                profileId: evt.profileId,
                profileName: evt.profileName,
                prompt: evt.prompt,
                provider: evt.provider,
                model: evt.model,
                kind: evt.kind,
                status: "running",
                startedAt: evt.startedAt,
              },
              ...prev.filter((r) => r.runId !== evt.runId).slice(0, 29),
            ]);
          }),
        );
        await register(
          tauriBridge.onTaskLog((evt) => {
            setLogs((prev) => [...prev.slice(-499), evt]);
          }),
        );
        await register(
          tauriBridge.onTaskFrame((evt) => {
            setLatestFrames((prev) => ({ ...prev, [evt.runId]: evt }));
          }),
        );
        await register(
          tauriBridge.onTaskCompleted((res) => {
            if (completionSoundRef.current && notifyCompleteRef.current) {
              playCompletionChime();
            }
            if (notifyCompleteRef.current) {
              showToast(res.success ? "Background task completed." : "Background task failed.");
            }
            setRuns((prev) => {
              const idx = prev.findIndex((r) => r.runId === res.runId);
              if (idx === -1) {
                return [
                  {
                    runId: res.runId,
                    profileId: "default",
                    profileName: "Autonomous",
                    prompt: res.mode,
                    provider: "replay",
                    model: res.mode,
                    kind: res.mode,
                    status: res.success ? "success" : "failed",
                    startedAt: new Date().toISOString(),
                    result: res,
                  },
                  ...prev.slice(0, 29),
                ];
              }
              const next = [...prev];
              next[idx] = {
                ...next[idx],
                status: res.success ? "success" : "failed",
                result: res,
              };
              return next;
            });
            void refreshAll();
          }),
        );
        await register(
          tauriBridge.onWorkflowUpdated(() => {
            void refreshAll();
          }),
        );
        await register(
          tauriBridge.onHitlRequest((evt) => {
            if (completionSoundRef.current && notifyHitlRef.current) {
              playCompletionChime();
            }
            if (notifyHitlRef.current) {
              showToast("HITL approval required.");
            }
            setHitlQueue((prev) => [...prev, evt]);
            const tid = activeTaskIdRef.current;
            if (tid) {
              setTasks((prev) =>
                prev.map((t) =>
                  t.id === tid
                    ? {
                        ...t,
                        messages: [
                          ...t.messages,
                          {
                            id: `hitl-${evt.approvalId}`,
                            role: "system",
                            content: "",
                            timestamp: new Date().toLocaleTimeString(),
                            card: {
                              kind: "hitl_approval",
                              approvalId: evt.approvalId,
                              runId: evt.runId,
                              actionSummary: evt.actionSummary,
                              matchedKeywords: evt.matchedKeywords,
                              targetUrl: evt.targetUrl,
                            },
                          },
                        ],
                      }
                    : t,
                ),
              );
            }
          }),
        );
        await register(
          tauriBridge.onHandoffRequested((rec) => {
            setHandoffs((prev) => [rec, ...prev.filter((h) => h.id !== rec.id)]);
            const tid = activeTaskIdRef.current;
            if (tid) {
              setTasks((prev) =>
                prev.map((t) =>
                  t.id === tid
                    ? {
                        ...t,
                        messages: [
                          ...t.messages,
                          {
                            id: `handoff-${rec.id}`,
                            role: "system",
                            content: "",
                            timestamp: new Date().toLocaleTimeString(),
                            card: {
                              kind: "handoff",
                              handoffId: rec.id,
                              reason: rec.reason,
                              currentUrl: rec.currentUrl,
                            },
                          },
                        ],
                      }
                    : t,
                ),
              );
            }
          }),
        );
        await register(
          tauriBridge.onUpdateAvailable((info) => {
            if (info.updateAvailable) {
              setUpdateInfo(info);
              setUpdateDismissed(false);
            }
          }),
        );
      } catch {
        // Ignore outside Tauri runtime
      }
    })();

    return () => {
      disposed = true;
      for (const unlisten of unlisteners) {
        unlisten();
      }
    };
  }, [refreshAll]);

  const activeTabObj = useMemo(() => tabs.find((t) => t.id === activeTabId), [tabs, activeTabId]);
  const activeTaskObj = useMemo(() => tasks.find((t) => t.id === activeTaskId) ?? null, [tasks, activeTaskId]);

  // True when the active browser tab is a real web page (http/https) that
  // should be rendered inside the embedded web view instead of a dashboard.
  const isWebTab = useMemo(
    () => splitMode === "none" && !!activeTabObj && /^https?:\/\//i.test(activeTabObj.url),
    [splitMode, activeTabObj?.url],
  );

  // Keep the omnibox in sync with the currently active web page so the
  // address bar shows the real URL and clears stale URLs on internal tabs.
  useEffect(() => {
    if (showNewTab || !activeTabObj) return;
    if (/^https?:\/\//i.test(activeTabObj.url)) {
      setPageQuery(activeTabObj.url);
      setPageMode("search");
    } else {
      setPageQuery("");
    }
  }, [activeTabObj?.url, showNewTab]);

  const copyCurrentUrl = useCallback(() => {
    const url = activeTabObj?.url || `glide://${activeTab}`;
    void navigator.clipboard?.writeText(url).catch(() => {});
    showToast(`Copied URL: ${url}`);
  }, [activeTabObj?.url, activeTab, showToast]);

  const startNewTask = useCallback(() => {
    const id = `task-${Date.now()}`;
    const newTask: TaskItem = {
      id,
      title: "New Task",
      prompt: "",
      status: "pending",
      pinned: false,
      unread: false,
      archived: false,
      permissionMode: asidePrefs.defaultPermissionMode,
      effortMode: asidePrefs.defaultEffort,
      updatedAt: new Date().toLocaleTimeString(),
      messages: [],
    };
    setTasks((prev) => [newTask, ...prev]);
    setActiveTaskId(id);
    setAskInitialPrompt("");
    setAskAsideOpen(true);
  }, [asidePrefs.defaultEffort, asidePrefs.defaultPermissionMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (matchesShortcut(e, asidePrefs.shortcuts.quick_launcher) || (mod && key === "k")) {
        e.preventDefault();
        setQuickLauncherOpen((open) => !open);
      } else if (matchesShortcut(e, asidePrefs.shortcuts.new_task)) {
        e.preventDefault();
        startNewTask();
      } else if (matchesShortcut(e, asidePrefs.shortcuts.ask_aside)) {
        e.preventDefault();
        setAskAsideOpen((open) => !open);
      } else if (matchesShortcut(e, asidePrefs.shortcuts.toggle_sidebar)) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          e.preventDefault();
          setSidebarOpen((open) => !open);
        }
      } else if (
        matchesShortcut(e, asidePrefs.shortcuts.split_side_by_side) ||
        (mod && e.shiftKey && (e.key === "\\" || e.key === "|"))
      ) {
        e.preventDefault();
        setSplitMode((m) => (m === "side-by-side" ? "none" : "side-by-side"));
      } else if (
        matchesShortcut(e, asidePrefs.shortcuts.split_stacked) ||
        (mod && e.shiftKey && (e.key === "-" || e.key === "_"))
      ) {
        e.preventDefault();
        setSplitMode((m) => (m === "stacked" ? "none" : "stacked"));
      } else if (matchesShortcut(e, asidePrefs.shortcuts.copy_url)) {
        const sel = window.getSelection()?.toString();
        if (!sel) {
          e.preventDefault();
          copyCurrentUrl();
        }
      } else if (mod && !e.shiftKey && e.key === ",") {
        e.preventDefault();
        setProfileMenuOpen(false);
        setVaultPopoverOpen(false);
        setExtensionsPopoverOpen(false);
        setSettingsOpen(true);
      } else if (mod && e.shiftKey && key === "n") {
        e.preventDefault();
        void tauriBridge
          .openUrlInBrowser(activeProfileId || profiles[0]?.id || "default", "https://duckduckgo.com", true)
          .catch(() => showToast("Incognito window launched."));
      } else if (mod && e.altKey && /^[1-5]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (profiles[idx]) {
          e.preventDefault();
          setActiveProfileId(profiles[idx].id);
          showToast(`Switched profile: ${profiles[idx].name}`);
        }
      } else if (asidePrefs.lassoEnabled && matchesShortcut(e, asidePrefs.shortcuts.lasso)) {
        e.preventDefault();
        setLassoOpen((o) => !o);
      }
    };
    const onClickLink = (e: MouseEvent) => {
      if (!asidePrefs.peekEnabled || !e.shiftKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (anchor?.href) {
        e.preventDefault();
        setPeekUrl(anchor.href);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("click", onClickLink, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("click", onClickLink, true);
    };
  }, [asidePrefs.lassoEnabled, asidePrefs.peekEnabled, asidePrefs.shortcuts, activeProfileId, profiles, copyCurrentUrl, startNewTask, showToast]);

  const handleCheckEngine = async () => {
    try {
      const status = await tauriBridge.ensureEngine();
      setEngineStatus(status);
    } catch {
      // Ignore outside Tauri runtime
    }
  };

  const activeHitl = hitlQueue[0] ?? null;

  const handleHitlDecision = async (approved: boolean) => {
    if (!activeHitl) return;
    const current = activeHitl;
    setHitlQueue((prev) => prev.slice(1));
    try {
      await tauriBridge.resolveHitlApproval(current.approvalId, approved);
    } catch {
      // Ignore if already timed out
    }
  };

  const resolveSearchOrUrl = (rawInput: string): { url: string; title: string } => {
    const raw = rawInput.trim();
    const engine = appSettings?.defaultSearchEngine ?? "google";
    const targetUrl = /^https?:\/\//i.test(raw)
      ? raw
      : /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(raw)
        ? `https://${raw}`
        : engine === "duckduckgo"
          ? `https://duckduckgo.com/?q=${encodeURIComponent(raw)}`
          : engine === "brave"
            ? `https://search.brave.com/search?q=${encodeURIComponent(raw)}`
            : `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
    let title = targetUrl;
    try {
      const u = new URL(targetUrl);
      const q = u.searchParams.get("q");
      title = q ? `${q} — Search` : u.hostname.replace(/^www\./, "");
    } catch {
      // keep raw URL
    }
    return { url: targetUrl, title };
  };

  const navigateActiveTabToUrl = (rawInput: string) => {
    const { url, title } = resolveSearchOrUrl(rawInput);
    setShowNewTab(false);
    setTabs((prev) => {
      const targetId = activeTabId ?? prev[0]?.id;
      if (!targetId) {
        const created: Tab = {
          id: `tab-${Date.now()}`,
          title,
          url,
          active: true,
          agent: false,
          history: [url],
          historyIdx: 0,
        };
        setActiveTabId(created.id);
        return [created];
      }
      return prev.map((t) => {
        if (t.id !== targetId) return { ...t, active: false };
        const baseHist = t.history ?? [t.url];
        const baseIdx = t.historyIdx ?? baseHist.length - 1;
        const nextHist =
          baseHist[baseIdx] === url
            ? baseHist
            : [...baseHist.slice(0, baseIdx + 1), url];
        return {
          ...t,
          title,
          url,
          active: true,
          history: nextHist,
          historyIdx: nextHist.length - 1,
        };
      });
    });
  };

  const handlePageNavigate = () => {
    const raw = pageQuery.trim();
    if (!raw) return;
    if (pageMode === "search") {
      navigateActiveTabToUrl(raw);
    } else {
      setPageQuery("");
      handleAskSubmit(raw);
    }
  };

  const handleSearchSubmit = (query: string) => {
    navigateActiveTabToUrl(query);
  };

  const executeAskOptions = useCallback(
    async (opts: AskAsideSendOptions) => {
      stoppedRef.current = false;
      const nowStr = new Date().toLocaleTimeString();
      const targetTaskId = activeTaskId ?? `task-${Date.now()}`;
      const titlePreview = opts.prompt.slice(0, 42) + (opts.prompt.length > 42 ? "…" : "");

      setActiveTaskId(targetTaskId);
      setTasks((prev) => {
        const exists = prev.some((t) => t.id === targetTaskId);
        const userMsg = {
          id: `msg-${Date.now()}-u`,
          role: "user" as const,
          content: opts.prompt,
          timestamp: nowStr,
        };
        if (!exists) {
          return [
            {
              id: targetTaskId,
              title: titlePreview,
              prompt: opts.prompt,
              status: "running",
              pinned: false,
              unread: false,
              archived: false,
              projectId: opts.projectId,
              permissionMode: opts.permissionMode,
              effortMode: opts.effortMode,
              incognito: opts.incognito,
              updatedAt: nowStr,
              messages: [userMsg],
            },
            ...prev,
          ];
        }
        return prev.map((t) =>
          t.id === targetTaskId
            ? {
                ...t,
                title: t.title === "New Task" ? titlePreview : t.title,
                prompt: opts.prompt,
                status: "running",
                projectId: opts.projectId ?? t.projectId,
                permissionMode: opts.permissionMode,
                effortMode: opts.effortMode,
                incognito: opts.incognito,
                updatedAt: nowStr,
                messages: [...t.messages, userMsg],
              }
            : t,
        );
      });

      setIsAgentRunning(true);
      const startUrl =
        opts.includePageContext && activeTabObj?.url && /^https?:\/\//i.test(activeTabObj.url)
          ? activeTabObj.url
          : undefined;
      const safetyOverride =
        opts.permissionMode === "guard" || opts.confirmationMode === "ask_first"
          ? "guard"
          : "autonomous";
      const enrichedPrompt = [
        opts.effortMode === "ultrabrowse" ? "[Ultrabrowse deep multi-source mode]" : "",
        opts.permissionMode === "read_only" ? "[READ-ONLY: do not submit, edit, or delete]" : "",
        opts.prompt,
      ]
        .filter(Boolean)
        .join(" ");

      try {
        const res = await tauriBridge.runTask({
          profileId: profiles[0]?.id ?? "default",
          prompt: enrichedPrompt,
          startUrl,
          provider: (opts.provider as "ollama") || "ollama",
          model: opts.model || "qwen2.5:7b",
          saveAsRoutine: !opts.incognito,
          safetyModeOverride: safetyOverride,
        });
        if (!stoppedRef.current) {
          const friendlyErr = !res.success ? toFriendlyError(res.error ?? "Unknown error") : null;
          const replyText = res.success
            ? typeof res.output === "string"
              ? res.output
              : JSON.stringify(res.output, null, 2)
            : `${friendlyErr!.title}\n${friendlyErr!.message}${friendlyErr!.actionHint ? `\n\nNext step: ${friendlyErr!.actionHint}` : ""}`;
          setTasks((prev) =>
            prev.map((t) =>
              t.id === targetTaskId
                ? {
                    ...t,
                    status: res.success ? "completed" : "pending",
                    unread: !askAsideOpen,
                    updatedAt: new Date().toLocaleTimeString(),
                    messages: [
                      ...t.messages,
                      {
                        id: `msg-${Date.now()}-a`,
                        role: "assistant",
                        content: replyText,
                        timestamp: new Date().toLocaleTimeString(),
                      },
                    ],
                  }
                : t,
            ),
          );
        }
      } catch (err) {
        if (!stoppedRef.current) {
          setTasks((prev) =>
            prev.map((t) =>
              t.id === targetTaskId
                ? {
                    ...t,
                    status: "pending",
                    messages: [
                      ...t.messages,
                      {
                        id: `msg-${Date.now()}-s`,
                        role: "system",
                        content: `Runtime note: ${err instanceof Error ? err.message : String(err)}`,
                        timestamp: new Date().toLocaleTimeString(),
                      },
                    ],
                  }
                : t,
            ),
          );
        }
      } finally {
        setIsAgentRunning(false);
        void refreshAll();
        setFollowUpQueue((q) => {
          if (q.length === 0 || stoppedRef.current) return q;
          const [next, ...rest] = q;
          window.setTimeout(() => void executeAskOptions(next), 50);
          return rest;
        });
      }
    },
    [activeTaskId, activeTabObj?.url, askAsideOpen, profiles, refreshAll],
  );

  const handleAskSend = (opts: AskAsideSendOptions) => {
    setAskAsideOpen(true);
    if (isAgentRunning && opts.followUpMode === "after_task") {
      setFollowUpQueue((q) => [...q, opts]);
      showToast("Queued follow-up to run after current task.");
      return;
    }
    void executeAskOptions(opts);
  };

  const handleAskStop = () => {
    stoppedRef.current = true;
    setIsAgentRunning(false);
    setFollowUpQueue([]);
    const runId = activeRunIdRef.current ?? runs.find((r) => r.status === "running")?.runId;
    void tauriBridge.cancelTask(runId ?? undefined).catch(() => {});
    if (activeTaskId) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === activeTaskId
            ? {
                ...t,
                status: "pending",
                messages: [
                  ...t.messages,
                  {
                    id: `msg-${Date.now()}-stop`,
                    role: "system",
                    content: runId
                      ? `Sent cancel RPC to sidecar (run ${runId}).`
                      : "Run stopped by user.",
                    timestamp: new Date().toLocaleTimeString(),
                  },
                ],
              }
            : t,
        ),
      );
    }
    showToast("Stopped active run.");
  };

  const handleAskSubmit = (prompt: string) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const firstKey = byokKeys[0];
    handleAskSend({
      prompt: trimmed,
      includePageContext: true,
      confirmationMode: asidePrefs.defaultPermissionMode === "guard" ? "ask_first" : "skip",
      permissionMode: asidePrefs.defaultPermissionMode,
      effortMode: asidePrefs.defaultEffort,
      followUpMode: asidePrefs.followUpMode,
      provider: firstKey?.provider ?? "ollama",
      model: firstKey?.defaultModel ?? "qwen2.5:7b",
      projectId: null,
      incognito: false,
    });
  };

  const openNewTabForUrl = (url: string, title?: string) => {
    const newTab: Tab = {
      id: `tab-${Date.now()}`,
      title: title || url,
      url,
      active: true,
      agent: false,
    };
    setTabs((prev) => [...prev.map((t) => ({ ...t, active: false })), newTab]);
    setActiveTabId(newTab.id);
    setShowNewTab(false);
  };

  const handleSelectNavTab = (tab: NavTab) => {
    if (tab === "settings") {
      setSettingsOpen(true);
      return;
    }
    setShowNewTab(false);
    setPrevNonSettingsTab(tab);
    setActiveTab(tab);
    setNavHistory((prev) => {
      const trimmed = prev.slice(0, navHistIdx + 1);
      if (trimmed[trimmed.length - 1] === tab) return trimmed;
      return [...trimmed, tab];
    });
    setNavHistIdx((idx) => (navHistory[idx] === tab ? idx : idx + 1));
    // If currently on a web/newtab tab, jump active tab to internal workspace view
    if (activeTabObj && (/^https?:\/\//i.test(activeTabObj.url) || activeTabObj.url === "about:newtab")) {
      const internalUrl = `glide://${tab}`;
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTabObj.id
            ? { ...t, url: internalUrl, title: tab === "console" ? "Live Console" : tab.charAt(0).toUpperCase() + tab.slice(1) }
            : t,
        ),
      );
    }
  };

  const handleCloseSettings = () => {
    setSettingsOpen(false);
  };

  const activeTabHist = activeTabObj?.history ?? (activeTabObj ? [activeTabObj.url] : []);
  const activeTabHistIdx = activeTabObj?.historyIdx ?? Math.max(0, activeTabHist.length - 1);
  const canGoBack = isWebTab || showNewTab ? activeTabHistIdx > 0 : navHistIdx > 0;
  const canGoForward =
    isWebTab || showNewTab
      ? activeTabHistIdx < activeTabHist.length - 1
      : navHistIdx < navHistory.length - 1;

  const handleNavBack = () => {
    if (isWebTab || showNewTab) {
      if (!activeTabObj || activeTabHistIdx <= 0) return;
      const nextIdx = activeTabHistIdx - 1;
      const nextUrl = activeTabHist[nextIdx];
      setShowNewTab(nextUrl === "about:newtab");
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTabObj.id
            ? {
                ...t,
                url: nextUrl,
                title: nextUrl === "about:newtab" ? "New Tab" : nextUrl.replace(/^https?:\/\/(www\.)?/, "").split("/")[0],
                historyIdx: nextIdx,
              }
            : t,
        ),
      );
      return;
    }
    if (navHistIdx <= 0) return;
    const nextIdx = navHistIdx - 1;
    setNavHistIdx(nextIdx);
    setShowNewTab(false);
    setActiveTab(navHistory[nextIdx]);
  };

  const handleNavForward = () => {
    if (isWebTab || showNewTab) {
      if (!activeTabObj || activeTabHistIdx >= activeTabHist.length - 1) return;
      const nextIdx = activeTabHistIdx + 1;
      const nextUrl = activeTabHist[nextIdx];
      setShowNewTab(nextUrl === "about:newtab");
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTabObj.id
            ? {
                ...t,
                url: nextUrl,
                title: nextUrl === "about:newtab" ? "New Tab" : nextUrl.replace(/^https?:\/\/(www\.)?/, "").split("/")[0],
                historyIdx: nextIdx,
              }
            : t,
        ),
      );
      return;
    }
    if (navHistIdx >= navHistory.length - 1) return;
    const nextIdx = navHistIdx + 1;
    setNavHistIdx(nextIdx);
    setShowNewTab(false);
    setActiveTab(navHistory[nextIdx]);
  };

  const NAV_SHORTCUTS: Array<{ id: NavTab; label: string }> = [
    { id: "console", label: "Console" },
    { id: "profiles", label: "Profiles" },
    { id: "routines", label: "Routines" },
    { id: "vault", label: "Vault" },
    { id: "settings", label: "Settings" },
  ];

  const renderPage = (tab: NavTab) => {
    if (tab === "console") {
      return (
        <LiveConsolePage
          profiles={profiles}
          byokKeys={byokKeys}
          metrics={metrics}
          runs={runs}
          logs={logs}
          appSettings={appSettings}
          projects={projects}
          bookmarks={bookmarks}
          onClearLogs={() => setLogs([])}
          onTaskFinished={() => void refreshAll()}
        />
      );
    }
    if (tab === "profiles") {
      return <ProfilesPage profiles={profiles} onRefresh={() => void refreshAll()} />;
    }
    if (tab === "routines") {
      return (
        <RoutinesPage
          workflows={workflows}
          profiles={profiles}
          onRefresh={() => void refreshAll()}
        />
      );
    }
    if (tab === "vault") {
      return (
        <VaultTriggersPage
          credentials={credentials}
          byokKeys={byokKeys}
          auditLogs={auditLogs}
          triggerSettings={triggerSettings}
          onRefresh={() => void refreshAll()}
        />
      );
    }
    if (tab === "settings") {
      return (
        <SettingsPage
          appSettings={appSettings ?? DEFAULT_APP_SETTINGS}
          projects={projects}
          workflows={workflows}
          tasks={tasks}
          metrics={metrics}
          asidePrefs={asidePrefs}
          onUpdateAsidePrefs={updateAsidePrefs}
          onNavigateTab={handleSelectNavTab}
          layoutMode={layoutMode}
          themeMode={themeMode}
          zoomLevel={zoomLevel}
          setLayoutMode={setLayoutMode}
          setThemeMode={setThemeMode}
          setZoomLevel={setZoomLevel}
          onSettingsSaved={setAppSettings}
          onRefreshAll={() => void refreshAll()}
          onOpenOnboarding={() => setOnboardingOpen(true)}
          onClose={handleCloseSettings}
        />
      );
    }
    return null;
  };

  const isSettingsModal = false;

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={{ backgroundColor: "var(--aside-bg)", color: "var(--aside-text)" }}
      data-theme={themeMode === "system" ? (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : themeMode}
    >
      {/* San Francisco layout: horizontal tab strip at very top (matches Aside screenshot) */}
      {layoutMode === "san-francisco" && (
        <TabBar
          tabs={tabs}
          activeTabId={activeTabId}
          runs={runs}
          splitMode={splitMode}
          onSetSplitMode={setSplitMode}
          onOpenMiniAside={(tab) => {
            if (asidePrefs.miniAsideEnabled) {
              setMiniAside({ url: tab.url, title: tab.title });
            }
          }}
          onExpandActivity={() => setActivityModalOpen(true)}
          onFocusRun={() => {
            setShowNewTab(false);
            handleSelectNavTab("console");
          }}
          onOpenSettings={() => {
            setVaultPopoverOpen(false);
            setExtensionsPopoverOpen(false);
            setProfileMenuOpen((o) => !o);
          }}
          onSelectTab={(id) => {
            setActiveTabId(id);
            const selected = tabs.find((t) => t.id === id);
            if (selected?.url === "glide://settings") {
              setSettingsOpen(true);
            } else if (selected?.url === "about:newtab") {
              setShowNewTab(true);
            } else {
              setShowNewTab(false);
              if (selected?.url.startsWith("glide://")) {
                const sub = selected.url.replace("glide://", "");
                if (sub === "console" || sub === "profiles" || sub === "routines" || sub === "vault") {
                  setActiveTab(sub);
                }
              } else if (activeTab === "settings") {
                setActiveTab(prevNonSettingsTab);
              }
            }
          }}
          onCloseTab={(id) => {
            const closing = tabs.find((t) => t.id === id);
            setTabs((prev) => {
              const next = prev.filter((t) => t.id !== id);
              if (activeTabId === id && next.length > 0) {
                setActiveTabId(next[0].id);
                setShowNewTab(next[0].url === "about:newtab");
                if (closing?.url === "glide://settings") {
                  setActiveTab(prevNonSettingsTab);
                }
              }
              return next;
            });
          }}
          onNewTab={() => {
            const newTab: Tab = {
              id: `tab-${Date.now()}`,
              title: "New Tab",
              url: "about:newtab",
              active: true,
              agent: false,
            };
            setTabs((prev) => [...prev.map((t) => ({ ...t, active: false })), newTab]);
            setActiveTabId(newTab.id);
            setShowNewTab(true);
          }}
        />
      )}

      {/* Browser navigation toolbar directly beneath tab strip (matches Aside screenshot) */}
      <BrowserNav
        query={pageQuery}
        setQuery={setPageQuery}
        mode={pageMode}
        setMode={setPageMode}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => {
          setSidebarOpen((o) => !o);
        }}
        isWebTab={isWebTab}
        activeUrl={activeTabObj?.url ?? null}
        onPopOut={(url) => {
          const label = `web-${Date.now()}`;
          void tauriBridge
            .createWebviewWindow(label, url, activeTabObj?.title ?? url)
            .catch(() => {
              window.open(url, "_blank");
            });
        }}
        onOpenExternal={(url) => {
          void tauriBridge
            .openUrlInBrowser(profiles[0]?.id ?? "default", url, false)
            .catch(() => {
              window.open(url, "_blank");
            });
        }}
        onOpenAskPanel={() => {
          setProfileMenuOpen(false);
          setVaultPopoverOpen(false);
          setExtensionsPopoverOpen(false);
          setAskAsideOpen((o) => !o);
        }}
        onNavigate={handlePageNavigate}
        onBack={handleNavBack}
        onForward={handleNavForward}
        onRefresh={() => void refreshAll()}
        onOpenVault={() => {
          setProfileMenuOpen(false);
          setExtensionsPopoverOpen(false);
          setVaultPopoverOpen((o) => !o);
        }}
        onToggleAskAside={() => {
          setProfileMenuOpen(false);
          setVaultPopoverOpen(false);
          setExtensionsPopoverOpen((o) => !o);
        }}
      />

      <div className="relative flex flex-1 overflow-hidden">
        {/* Left sidebar (San Francisco): clean collapsible inline rail — closed by default on New Tab & web browsing like Aside/Chrome */}
        {sidebarOpen && layoutMode === "san-francisco" && (
          <Sidebar
            activeTab={activeTab}
            onSelectTab={handleSelectNavTab}
            engineStatus={engineStatus}
            engineProgress={engineProgress}
            metrics={metrics}
            onCheckEngine={handleCheckEngine}
            onOpenQuickLauncher={() => setQuickLauncherOpen(true)}
            onCollapse={() => setSidebarOpen(false)}
            updateAvailableVersion={
              updateInfo?.updateAvailable ? updateInfo.latestVersion : null
            }
            onSelectUpdate={() => setUpdateDismissed(false)}
            onOpenFeedback={() => {
              setFeedbackStatus(null);
              setFeedbackOpen(true);
            }}
          />
        )}

        {/* New York layout: vertical tabs + tasks sidebar on left */}
        {!isSettingsModal && sidebarOpen && layoutMode === "new-york" && (
          <TaskSidebar
            tasks={tasks}
            projects={projects}
            tabs={tabs}
            activeTabId={activeTabId}
            runs={runs}
            sidebarOrder={asidePrefs.sidebarOrder}
            hiddenSections={asidePrefs.hiddenSidebarSections}
            onNewTask={startNewTask}
            onSelectTask={(id) => {
              setActiveTaskId(id);
              setTasks((prev) =>
                prev.map((t) => (t.id === id ? { ...t, unread: false } : t)),
              );
              setAskAsideOpen(true);
            }}
            onPinTask={(id) =>
              setTasks((prev) =>
                prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t)),
              )
            }
            onRenameTask={(id, title) =>
              setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, title } : t)))
            }
            onToggleUnread={(id) =>
              setTasks((prev) =>
                prev.map((t) => (t.id === id ? { ...t, unread: !t.unread } : t)),
              )
            }
            onArchiveTask={(id) =>
              setTasks((prev) =>
                prev.map((t) => (t.id === id ? { ...t, archived: !t.archived } : t)),
              )
            }
            onDeleteTask={(id) => {
              setTasks((prev) => prev.filter((t) => t.id !== id));
              if (activeTaskId === id) setActiveTaskId(null);
              void tauriBridge.deleteTask(id).catch(() => {});
            }}
            onMoveToProject={(id, projectId) =>
              setTasks((prev) =>
                prev.map((t) => (t.id === id ? { ...t, projectId } : t)),
              )
            }
            onSelectTab={(id) => {
              setActiveTabId(id);
              const selected = tabs.find((t) => t.id === id);
              setShowNewTab(selected?.url === "about:newtab");
            }}
            onCloseTab={(id) => {
              setTabs((prev) => {
                const next = prev.filter((t) => t.id !== id);
                if (activeTabId === id && next.length > 0) {
                  setActiveTabId(next[0].id);
                  setShowNewTab(next[0].url === "about:newtab");
                }
                return next;
              });
            }}
            onNewTab={() => {
              const newTab: Tab = {
                id: `tab-${Date.now()}`,
                title: "New Tab",
                url: "about:newtab",
                active: true,
                agent: false,
              };
              setTabs((prev) => [...prev.map((t) => ({ ...t, active: false })), newTab]);
              setActiveTabId(newTab.id);
              setShowNewTab(true);
            }}
            onExpandActivity={() => setActivityModalOpen(true)}
            onFocusRun={() => {
              setShowNewTab(false);
              setActiveTab("console");
            }}
            onOpenProjects={() => {
              setSettingsOpen(true);
            }}
            workspaceName={appSettings?.userDisplayName || "Personal"}
            onOpenSettings={() => handleSelectNavTab("settings")}
          />
        )}

        {/* Main content area (supports Split View side-by-side & stacked) */}
        <main
          onContextMenu={(e) => {
            const target = e.target as HTMLElement | null;
            if (target?.closest("input, textarea, select")) return;
            e.preventDefault();
            setContextMenu({
              x: e.clientX,
              y: e.clientY,
              selectedText: window.getSelection()?.toString().trim() ?? "",
            });
          }}
          style={{ backgroundColor: "var(--aside-bg)", zoom: zoomLevel !== 100 ? zoomLevel / 100 : undefined }}
          className={`flex-1 overflow-hidden ${
            splitMode === "side-by-side"
              ? "flex flex-row"
              : splitMode === "stacked"
                ? "flex flex-col"
                : isWebTab || isSettingsModal
                  ? "flex flex-col overflow-y-auto"
                  : "overflow-y-auto p-6"
          }`}
        >
          <div
            className={
              isWebTab
                ? "flex flex-1 flex-col min-h-0"
                : isSettingsModal
                  ? "flex-1 flex items-center justify-center"
                  : splitMode === "none"
                    ? "mx-auto max-w-7xl"
                    : "overflow-y-auto p-5"
            }
            style={
              splitMode === "side-by-side"
                ? { width: `${splitRatio}%` }
                : splitMode === "stacked"
                  ? { height: `${splitRatio}%` }
                  : undefined
            }
          >
            {layoutMode === "new-york" && (
              <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/60 p-1.5">
                {NAV_SHORTCUTS.map((n) => (
                  <Button
                    key={n.id}
                    size="sm"
                    variant={!showNewTab && activeTab === n.id ? "primary" : "ghost"}
                    onClick={() => handleSelectNavTab(n.id)}
                  >
                    {n.label}
                  </Button>
                ))}
              </div>
            )}
            {showNewTab && (
              <div className="mb-6">
                <NewTabPage
                  mode={pageMode}
                  setMode={setPageMode}
                  projects={projects}
                  byokKeys={byokKeys}
                  onOpenVault={() => handleSelectNavTab("vault")}
                  onSearch={(q) => {
                    setShowNewTab(false);
                    handleSearchSubmit(q);
                  }}
                  onAsk={(p, opts) => {
                    if (opts) {
                      handleAskSend({
                        prompt: opts.prompt,
                        includePageContext: true,
                        confirmationMode: opts.confirmationMode,
                        permissionMode: opts.confirmationMode === "ask_first" ? "guard" : "full_access",
                        effortMode: asidePrefs.defaultEffort,
                        followUpMode: asidePrefs.followUpMode,
                        provider: opts.provider,
                        model: opts.model,
                        projectId: opts.projectId,
                        incognito: false,
                      });
                    } else {
                      handleAskSubmit(p);
                    }
                  }}
                />
              </div>
            )}
            {!isWebTab && (
              <>
                {updateInfo?.updateAvailable && !updateDismissed && (
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-100 backdrop-blur-sm">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ArrowUpCircle className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold">
                          Glide v{updateInfo.latestVersion} Available (Current: v{updateInfo.currentVersion})
                        </div>
                        <div className="truncate text-[11px] text-cyan-200/80">
                          {updateInfo.releaseNotes}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        icon={<ExternalLink className="h-3.5 w-3.5" />}
                        onClick={() =>
                          void tauriBridge.openUrlInBrowser(
                            profiles[0]?.id ?? "default",
                            updateInfo.downloadUrl,
                            false,
                          )
                        }
                      >
                        Download Update
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setUpdateDismissed(true)}
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                )}
                {handoffs.length > 0 && (
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 backdrop-blur-sm">
                    <div className="min-w-0">
                      <div className="font-semibold">
                        Cloud→Local Handoff Pending ({handoffs[0].reason})
                      </div>
                      <div className="truncate font-mono text-[11px] text-amber-200/80">
                        {handoffs[0].currentUrl} · {handoffs[0].prompt}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        icon={<ExternalLink className="h-3.5 w-3.5" />}
                        onClick={async () => {
                          const id = handoffs[0].id;
                          setHandoffs((prev) => prev.filter((h) => h.id !== id));
                          await tauriBridge.resumeHandoff(id);
                        }}
                      >
                        Resume Locally
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          const id = handoffs[0].id;
                          setHandoffs((prev) => prev.filter((h) => h.id !== id));
                          await tauriBridge.dismissHandoff(id);
                        }}
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                )}
                {!showNewTab && !isWebTab && renderPage(activeTab)}
              </>
            )}
            {!showNewTab && isWebTab && activeTabObj && (
              <WebView
                tabId={activeTabObj.id}
                src={activeTabObj.url}
                suspended={
                  settingsOpen ||
                  askAsideOpen ||
                  profileMenuOpen ||
                  vaultPopoverOpen ||
                  extensionsPopoverOpen ||
                  activityModalOpen ||
                  quickLauncherOpen ||
                  onboardingOpen ||
                  activeHitl !== null ||
                  lassoOpen ||
                  peekUrl !== null ||
                  feedbackOpen ||
                  contextMenu !== null
                }
                onTitleChange={(title) =>
                  setTabs((prev) =>
                    prev.map((t) => (t.id === activeTabObj.id ? { ...t, title } : t)),
                  )
                }
                onOpenNativeWindow={(url) => {
                  const label = `web-${Date.now()}`;
                  void tauriBridge
                    .createWebviewWindow(label, url, activeTabObj.title)
                    .catch(() => {
                      window.open(url, "_blank");
                    });
                }}
                onOpenExternal={(url) => {
                  void tauriBridge
                    .openUrlInBrowser(profiles[0]?.id ?? "default", url, false)
                    .catch(() => {
                      window.open(url, "_blank");
                    });
                }}
              />
            )}
          </div>

          {splitMode !== "none" && (
            <>
              <div
                title="Drag to resize split view"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const isRow = splitMode === "side-by-side";
                  const startPos = isRow ? e.clientX : e.clientY;
                  const startRatio = splitRatio;
                  const onMove = (ev: MouseEvent) => {
                    const delta = (isRow ? ev.clientX : ev.clientY) - startPos;
                    const total = isRow ? window.innerWidth : window.innerHeight;
                    setSplitRatio(Math.min(80, Math.max(20, startRatio + (delta / total) * 100)));
                  };
                  const onUp = () => {
                    window.removeEventListener("mousemove", onMove);
                    window.removeEventListener("mouseup", onUp);
                  };
                  window.addEventListener("mousemove", onMove);
                  window.addEventListener("mouseup", onUp);
                }}
                className={
                  splitMode === "side-by-side"
                    ? "w-1.5 shrink-0 cursor-col-resize bg-[var(--aside-border)] hover:bg-[var(--aside-accent)] transition-colors"
                    : "h-1.5 shrink-0 cursor-row-resize bg-[var(--aside-border)] hover:bg-[var(--aside-accent)] transition-colors"
                }
              />
              <div
                className="overflow-y-auto p-5"
                style={{
                  backgroundColor: "var(--aside-panel)",
                  ...(splitMode === "side-by-side"
                    ? { width: `${100 - splitRatio}%` }
                    : { height: `${100 - splitRatio}%` }),
                }}
              >
                <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs">
                  <select
                    aria-label="Secondary split pane view"
                    value={secondaryTab}
                    onChange={(e) => setSecondaryTab(e.target.value as NavTab)}
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
                  >
                    {NAV_SHORTCUTS.map((n) => (
                      <option key={n.id} value={n.id}>
                        Split Pane: {n.label}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<X className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setActiveTab(secondaryTab);
                      setSplitMode("none");
                    }}
                  >
                    Detach to Tab
                  </Button>
                </div>
                {renderPage(secondaryTab)}
              </div>
            </>
          )}
        </main>
      </div>

      {/* Independent floating Settings modal (never hijacks browser tabs) */}
      {settingsOpen && (
        <SettingsPage
          appSettings={appSettings ?? DEFAULT_APP_SETTINGS}
          projects={projects}
          workflows={workflows}
          tasks={tasks}
          metrics={metrics}
          asidePrefs={asidePrefs}
          onUpdateAsidePrefs={updateAsidePrefs}
          onNavigateTab={(t) => {
            setSettingsOpen(false);
            handleSelectNavTab(t);
          }}
          layoutMode={layoutMode}
          themeMode={themeMode}
          zoomLevel={zoomLevel}
          setLayoutMode={setLayoutMode}
          setThemeMode={setThemeMode}
          setZoomLevel={setZoomLevel}
          onSettingsSaved={setAppSettings}
          onRefreshAll={() => void refreshAll()}
          onOpenOnboarding={() => setOnboardingOpen(true)}
          onClose={handleCloseSettings}
        />
      )}

      {/* Ask Aside side panel (right overlay) */}
      <AskAsidePanel
        open={askAsideOpen}
        onClose={() => setAskAsideOpen(false)}
        pageTitle={activeTabObj?.title ?? null}
        pageUrl={activeTabObj?.url ?? null}
        activeTask={activeTaskObj}
        tabs={tabs}
        projects={projects}
        byokKeys={byokKeys}
        initialPrompt={askInitialPrompt}
        defaultFollowUpMode={asidePrefs.followUpMode}
        defaultPermissionMode={asidePrefs.defaultPermissionMode}
        defaultEffort={asidePrefs.defaultEffort}
        onSend={handleAskSend}
        onStop={handleAskStop}
        onOpenSettings={() => {
          setAskAsideOpen(false);
          handleSelectNavTab("settings");
        }}
        onHitlDecision={(approvalId, approved) => {
          setHitlQueue((prev) => prev.filter((h) => h.approvalId !== approvalId));
          setTasks((prev) =>
            prev.map((t) => ({
              ...t,
              messages: t.messages.map((m) =>
                m.card?.kind === "hitl_approval" && m.card.approvalId === approvalId
                  ? { ...m, card: { ...m.card, resolved: approved ? "approved" : "denied" } }
                  : m,
              ),
            })),
          );
          void tauriBridge.resolveHitlApproval(approvalId, approved).catch(() => {});
        }}
        onHandoffAction={(handoffId, action) => {
          setHandoffs((prev) => prev.filter((h) => h.id !== handoffId));
          setTasks((prev) =>
            prev.map((t) => ({
              ...t,
              messages: t.messages.map((m) =>
                m.card?.kind === "handoff" && m.card.handoffId === handoffId
                  ? { ...m, card: { ...m.card, resolved: action === "resume" ? "resumed" : "dismissed" } }
                  : m,
              ),
            })),
          );
          if (action === "resume") {
            void tauriBridge.resumeHandoff(handoffId).catch(() => {});
          } else {
            void tauriBridge.dismissHandoff(handoffId).catch(() => {});
          }
        }}
        onVaultDecision={(messageId, allowed) => {
          setTasks((prev) =>
            prev.map((t) => ({
              ...t,
              messages: t.messages.map((m) =>
                m.id === messageId && m.card?.kind === "vault_access"
                  ? { ...m, card: { ...m.card, resolved: allowed ? "allowed" : "denied" } }
                  : m,
              ),
            })),
          );
        }}
        onOpenVault={() => {
          setAskAsideOpen(false);
          handleSelectNavTab("vault");
        }}
        onDraftCopy={(body) => {
          void navigator.clipboard?.writeText(body).catch(() => {});
          showToast("Copied draft to clipboard.");
        }}
        isRunning={isAgentRunning}
        queuedCount={followUpQueue.length}
      />

      {/* Page Right-Click Context Menu */}
      <PageContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        onCapture={(mode) => {
          showToast(
            mode === "screen"
              ? "Screen capture requested (use Win+Shift+S or Lasso for region)."
              : mode === "full_page"
                ? "Full-page capture queued for current tab."
                : "Opening selection Lasso capture...",
          );
          if (mode === "selection") setLassoOpen(true);
        }}
        onTranslatePage={() =>
          handleAskSubmit("Translate this page into clear English and preserve key headings.")
        }
        onTranslateSelection={(text) =>
          handleAskSubmit(`Translate this selected text to English:\n\n${text}`)
        }
        onAskAside={(prompt) => {
          if (prompt) setAskInitialPrompt(prompt);
          setAskAsideOpen(true);
        }}
        onCopyUrl={copyCurrentUrl}
        onOpenLasso={() => setLassoOpen(true)}
      />

      {/* Selection Floating Action Bar */}
      <SelectionActionBar
        enabled={asidePrefs.selectionBarEnabled}
        actions={asidePrefs.selectionActions}
        onAction={(action, text) => {
          if (action === "Copy") {
            void navigator.clipboard?.writeText(text).catch(() => {});
            showToast("Copied selected text.");
          } else if (action === "Summarize") {
            handleAskSubmit(`Summarize this selection concisely:\n\n${text}`);
          } else if (action === "Translate") {
            handleAskSubmit(`Translate this selection to English:\n\n${text}`);
          } else {
            setAskInitialPrompt(text);
            setAskAsideOpen(true);
          }
        }}
      />

      {/* Lasso Overlay */}
      <LassoOverlay
        open={lassoOpen}
        onClose={() => setLassoOpen(false)}
        onRunAction={(action, region) => {
          if (action === "ask") {
            setAskInitialPrompt(`Analyze the captured region (${Math.round(region.w)}×${Math.round(region.h)}px).`);
            setAskAsideOpen(true);
          } else if (action === "copy") {
            void navigator.clipboard?.writeText(`Region ${Math.round(region.x)},${Math.round(region.y)} ${Math.round(region.w)}x${Math.round(region.h)}`).catch(() => {});
            showToast("Copied lasso region coordinates.");
          } else if (action === "search") {
            showToast("Lasso region queued for visual search.");
          } else {
            showToast(`Captured region ${Math.round(region.w)}×${Math.round(region.h)}px.`);
          }
        }}
      />

      {/* Peek Preview & Mini Aside */}
      <PeekModal
        url={peekUrl}
        onClose={() => setPeekUrl(null)}
        onOpenAsTab={(url) => openNewTabForUrl(url)}
        onOpenExternal={(url) =>
          void tauriBridge.openUrlInBrowser(profiles[0]?.id ?? "default", url, false)
        }
      />
      <MiniAsideWindow
        url={miniAside?.url ?? null}
        title={miniAside?.title ?? ""}
        onClose={() => setMiniAside(null)}
        onOpenAsTab={(url) => openNewTabForUrl(url, miniAside?.title)}
        onOpenExternal={(url) =>
          void tauriBridge.openUrlInBrowser(profiles[0]?.id ?? "default", url, false)
        }
      />

      {/* Real-time Floating Agent Live Preview with Colorful Animated Cursor */}
      <AgentLivePreviewDock
        runs={runs}
        logs={logs}
        frames={latestFrames}
        onExpand={() => setActivityModalOpen(true)}
        onFocusRun={() => {
          setShowNewTab(false);
          setActiveTab("console");
        }}
      />

      {/* Expanded Agent Activity Modal */}
      <AgentActivityModal
        open={activityModalOpen}
        onClose={() => setActivityModalOpen(false)}
        runs={runs}
        logs={logs}
        frames={latestFrames}
        onFocusRun={() => {
          setShowNewTab(false);
          setActiveTab("console");
        }}
      />

      {/* Enterprise Toolbar Popovers (Profile, Dual-Pane Vault, Extensions) */}
      <ProfilePopover
        open={profileMenuOpen}
        onClose={() => setProfileMenuOpen(false)}
        profiles={profiles}
        activeProfileId={activeProfileId || profiles[0]?.id || "default"}
        metrics={metrics}
        onSelectProfile={(id) => {
          setActiveProfileId(id);
          const found = profiles.find((p) => p.id === id);
          if (found) showToast(`Active profile: ${found.name}`);
        }}
        onNavigate={(tab) => handleSelectNavTab(tab)}
        onOpenIncognito={() => {
          void tauriBridge
            .openUrlInBrowser(activeProfileId || profiles[0]?.id || "default", "https://duckduckgo.com", true)
            .catch(() => showToast("Incognito window requested."));
        }}
        onOpenFeedback={() => {
          setFeedbackStatus(null);
          setFeedbackOpen(true);
        }}
      />
      <VaultPopover
        open={vaultPopoverOpen}
        onClose={() => setVaultPopoverOpen(false)}
        credentials={credentials}
        onManageVault={() => handleSelectNavTab("vault")}
        onOpenSite={(url) => openNewTabForUrl(url)}
      />
      <ExtensionsPopover
        open={extensionsPopoverOpen}
        onClose={() => setExtensionsPopoverOpen(false)}
        skillsJson={appSettings?.skillsJson}
        onOpenCapabilities={() => handleSelectNavTab("settings")}
        onOpenAskAside={() => setAskAsideOpen(true)}
      />

      {/* Lightweight Toast */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[90] rounded-xl border border-cyan-500/40 bg-zinc-950/95 px-4 py-2 text-xs text-cyan-200 shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}

      <Modal
        open={activeHitl !== null}
        onClose={() => void handleHitlDecision(false)}
        lightDismiss={false}
        title="HITL Safety Gate — Approval Required"
        description="Guard Mode intercepted a potentially irreversible or financial action before execution."
        footer={
          <>
            <Button variant="danger" onClick={() => void handleHitlDecision(false)}>
              Deny & Abort
            </Button>
            <Button onClick={() => void handleHitlDecision(true)}>
              Approve Action
            </Button>
          </>
        }
      >
        {activeHitl && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200 backdrop-blur-sm">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <div className="font-semibold">{activeHitl.actionSummary}</div>
                <div className="mt-0.5 font-mono text-[11px] text-amber-300/80">
                  {activeHitl.targetUrl || "Target URL pending"}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-zinc-400">Matched triggers:</span>
              {activeHitl.matchedKeywords.map((kw) => (
                <Badge key={kw} tone="amber">
                  {kw}
                </Badge>
              ))}
            </div>
            <div className="font-mono text-[11px] text-zinc-500">
              Approval ID: {activeHitl.approvalId} · Run: {activeHitl.runId}
            </div>
          </div>
        )}
      </Modal>

      {appSettings && (
        <OnboardingWizard
          open={onboardingOpen}
          appSettings={appSettings}
          onComplete={(updated) => {
            setAppSettings(updated);
            setOnboardingOpen(false);
            void refreshAll();
          }}
          onClose={() => setOnboardingOpen(false)}
        />
      )}

      <Modal
        open={quickLauncherOpen}
        onClose={() => setQuickLauncherOpen(false)}
        title="Glide Mini Popup (Ctrl+K)"
        description="Jump to any URL, replay a 0-token routine, or fire an autonomous task."
      >
        <div className="space-y-4 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const val = quickInput.trim();
              if (!val) return;
              setQuickLauncherOpen(false);
              setQuickInput("");
              if (/^https?:\/\//i.test(val) || /^[a-z0-9.-]+\.[a-z]{2,}/i.test(val)) {
                const url = /^https?:\/\//i.test(val) ? val : `https://${val}`;
                await tauriBridge.openUrlInBrowser(profiles[0]?.id ?? "default", url, false);
              } else {
                const firstKey = byokKeys[0];
                await tauriBridge.runTask({
                  profileId: profiles[0]?.id ?? "default",
                  prompt: val,
                  provider: firstKey?.provider ?? "ollama",
                  model: firstKey?.defaultModel ?? "qwen2.5:7b",
                  saveAsRoutine: true,
                });
              }
              void refreshAll();
            }}
            className="flex gap-2"
          >
            <div className="flex-1">
              <Input
                label="URL or Quick Task"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="https://stripe.com or 'Extract latest invoices'"
                autoFocus
              />
            </div>
            <div className="flex items-end">
              <Button type="submit">Go</Button>
            </div>
          </form>

          {workflows.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-zinc-400">
                Instant 0-Token Replays
              </div>
              <div className="flex flex-wrap gap-1.5">
                {workflows.slice(0, 6).map((w) => (
                  <Button
                    key={w.id}
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setQuickLauncherOpen(false);
                      void tauriBridge.replayWorkflow(w.id, "auto").then(() => refreshAll());
                    }}
                  >
                    {w.name}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        title="Send Feedback to Glide"
        description="Includes app version, OS/arch, and your coarse opt-in geography/demography."
        footer={
          <>
            <Button variant="ghost" onClick={() => setFeedbackOpen(false)}>
              Close
            </Button>
            <Button
              type="submit"
              form="feedback-form"
              loading={feedbackSending}
            >
              Send Feedback
            </Button>
          </>
        }
      >
        <form
          id="feedback-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setFeedbackSending(true);
            setFeedbackStatus(null);
            try {
              const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
              const msg = await tauriBridge.submitFeedback(
                feedbackCategory,
                feedbackMessage,
                tz,
                navigator.language || "en-US",
              );
              setFeedbackStatus(msg);
              setFeedbackMessage("");
            } catch (err) {
              setFeedbackStatus(err instanceof Error ? err.message : String(err));
            } finally {
              setFeedbackSending(false);
            }
          }}
          className="space-y-3.5"
        >
          <Select
            label="Category"
            value={feedbackCategory}
            onChange={(e) => setFeedbackCategory(e.target.value)}
            options={[
              { value: "feature", label: "Feature Request" },
              { value: "bug", label: "Bug / Selector Drift" },
              { value: "vault", label: "DPAPI Vault / Autofill" },
              { value: "performance", label: "Performance" },
            ]}
          />
          <Textarea
            label="Details"
            rows={4}
            value={feedbackMessage}
            onChange={(e) => setFeedbackMessage(e.target.value)}
            placeholder="Describe what worked, broke, or should be automated next..."
            required
          />
          {feedbackStatus && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 backdrop-blur-sm">
              {feedbackStatus}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}

export default App;
