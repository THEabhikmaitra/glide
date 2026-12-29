export type LayoutMode = "san-francisco" | "new-york";
export type ThemeMode = "system" | "light" | "dark";
export type SplitMode = "none" | "side-by-side" | "stacked";
export type FollowUpMode = "after_task" | "right_away";
export type PermissionMode = "read_only" | "guard" | "full_access";
export type EffortMode = "standard" | "deep" | "ultrabrowse";
export type EngineMode = "chromium_cft" | "abp";

export type SidebarSectionId =
  | "new_task"
  | "tabs"
  | "pinned"
  | "recent"
  | "projects"
  | "activity";

export type TaskInteractiveCard =
  | {
      kind: "hitl_approval";
      approvalId: string;
      runId: string;
      actionSummary: string;
      matchedKeywords: string[];
      targetUrl: string;
      resolved?: "approved" | "denied";
    }
  | {
      kind: "vault_access";
      domain: string;
      username?: string;
      policy?: string;
      resolved?: "allowed" | "denied";
    }
  | {
      kind: "handoff";
      handoffId: string;
      reason: string;
      currentUrl: string;
      resolved?: "resumed" | "dismissed";
    }
  | {
      kind: "draft_preview";
      title: string;
      body: string;
      target?: string;
      status?: "draft" | "copied" | "sent";
    };

export interface TaskMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  card?: TaskInteractiveCard;
}

export interface TaskItem {
  id: string;
  title: string;
  prompt: string;
  status: "running" | "completed" | "pending" | "archived";
  pinned: boolean;
  unread?: boolean;
  archived?: boolean;
  projectId?: string | null;
  folderPath?: string | null;
  permissionMode?: PermissionMode;
  effortMode?: EffortMode;
  incognito?: boolean;
  updatedAt: string;
  messages: TaskMessage[];
}

export interface AsidePrefs {
  sidebarOrder: SidebarSectionId[];
  hiddenSidebarSections: SidebarSectionId[];
  followUpMode: FollowUpMode;
  defaultEffort: EffortMode;
  defaultPermissionMode: PermissionMode;
  engineMode: EngineMode;
  abpEndpoint: string;
  abpFallbackToPatchright: boolean;
  contextAwarenessEnabled: boolean;
  notifyOnComplete: boolean;
  notifyOnHitl: boolean;
  notifyOnRoutine: boolean;
  peekEnabled: boolean;
  miniAsideEnabled: boolean;
  lassoEnabled: boolean;
  lassoShortcut: string;
  selectionBarEnabled: boolean;
  selectionActions: string[];
  shortcuts: Record<string, string>;
}

export const DEFAULT_SIDEBAR_ORDER: SidebarSectionId[] = [
  "new_task",
  "tabs",
  "pinned",
  "recent",
  "projects",
  "activity",
];

export const SIDEBAR_SECTION_LABELS: Record<SidebarSectionId, string> = {
  new_task: "New Task",
  tabs: "Browser Tabs (New York)",
  pinned: "Pinned Tasks",
  recent: "Recent Tasks",
  projects: "Projects",
  activity: "Agent Activity",
};

export const DEFAULT_SHORTCUTS: Record<string, string> = {
  ask_aside: "Ctrl+E",
  new_task: "Ctrl+Shift+E",
  toggle_sidebar: "Ctrl+S",
  split_side_by_side: "Ctrl+Shift+\\",
  split_stacked: "Ctrl+Shift+-",
  copy_url: "Ctrl+Shift+C",
  quick_launcher: "Ctrl+K",
  lasso: "Ctrl+Shift+L",
};

export const DEFAULT_ASIDE_PREFS: AsidePrefs = {
  sidebarOrder: DEFAULT_SIDEBAR_ORDER,
  hiddenSidebarSections: [],
  followUpMode: "after_task",
  defaultEffort: "standard",
  defaultPermissionMode: "guard",
  engineMode: "chromium_cft",
  abpEndpoint: "http://127.0.0.1:9229",
  abpFallbackToPatchright: true,
  contextAwarenessEnabled: true,
  notifyOnComplete: true,
  notifyOnHitl: true,
  notifyOnRoutine: true,
  peekEnabled: true,
  miniAsideEnabled: true,
  lassoEnabled: true,
  lassoShortcut: "Ctrl+Shift+L",
  selectionBarEnabled: true,
  selectionActions: ["Summarize", "Translate", "Ask Glide"],
  shortcuts: DEFAULT_SHORTCUTS,
};

const PREFS_KEY = "glide_aside_prefs_v1";
const TASKS_KEY = "glide_aside_tasks_v1";

export function loadAsidePrefs(): AsidePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_ASIDE_PREFS;
    const parsed = JSON.parse(raw) as Partial<AsidePrefs>;
    const order =
      Array.isArray(parsed.sidebarOrder) && parsed.sidebarOrder.length > 0
        ? Array.from(new Set([...parsed.sidebarOrder, ...DEFAULT_SIDEBAR_ORDER]))
        : DEFAULT_SIDEBAR_ORDER;
    return {
      ...DEFAULT_ASIDE_PREFS,
      ...parsed,
      sidebarOrder: order,
      hiddenSidebarSections: Array.isArray(parsed.hiddenSidebarSections)
        ? parsed.hiddenSidebarSections
        : [],
      selectionActions:
        Array.isArray(parsed.selectionActions) && parsed.selectionActions.length > 0
          ? parsed.selectionActions.map((a) => (a === "Ask Aside" ? "Ask Glide" : a))
          : DEFAULT_ASIDE_PREFS.selectionActions,
      shortcuts: {
        ...DEFAULT_SHORTCUTS,
        ...(parsed.shortcuts ?? {}),
      },
    };
  } catch {
    return DEFAULT_ASIDE_PREFS;
  }
}

export function saveAsidePrefs(prefs: AsidePrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function matchesShortcut(e: KeyboardEvent, combo?: string): boolean {
  if (!combo) return false;
  const parts = combo
    .toLowerCase()
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  const wantMod = parts.includes("ctrl") || parts.includes("cmd") || parts.includes("meta");
  const wantShift = parts.includes("shift");
  const wantAlt = parts.includes("alt");
  const keyPart = parts.find((p) => !["ctrl", "cmd", "meta", "shift", "alt"].includes(p));
  if (!keyPart) return false;
  if (wantMod !== (e.ctrlKey || e.metaKey)) return false;
  if (wantShift !== e.shiftKey) return false;
  if (wantAlt !== e.altKey) return false;
  return e.key.toLowerCase() === keyPart;
}

export function loadTasks(): TaskItem[] {
  try {
    const raw = localStorage.getItem(TASKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TaskItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTasks(tasks: TaskItem[]): void {
  try {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage errors
  }
}
