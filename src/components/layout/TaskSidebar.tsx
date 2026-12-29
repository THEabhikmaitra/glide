import { useState, type ReactNode } from "react";
import {
  Activity,
  Archive,
  Check,
  ChevronDown,
  ChevronRight,
  Folder,
  Globe,
  ListFilter,
  MailOpen,
  Maximize2,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui";
import type { BotRunRecord, Project } from "@/lib/tauri-bridge";
import type { SidebarSectionId, TaskItem } from "@/lib/workspace-state";
import type { Tab } from "./TabBar";

export interface TaskSidebarProps {
  tasks: TaskItem[];
  projects: Project[];
  tabs: Tab[];
  activeTabId: string | null;
  runs: BotRunRecord[];
  sidebarOrder: SidebarSectionId[];
  hiddenSections: SidebarSectionId[];
  workspaceName?: string;
  onNewTask: () => void;
  onSelectTask: (id: string) => void;
  onPinTask: (id: string) => void;
  onRenameTask: (id: string, title: string) => void;
  onToggleUnread: (id: string) => void;
  onArchiveTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onMoveToProject: (id: string, projectId: string | null) => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  onExpandActivity: () => void;
  onFocusRun: (run: BotRunRecord) => void;
  onOpenProjects: () => void;
  onOpenSettings?: () => void;
  onMarkAllRead?: () => void;
}

const STATUS_BADGE_TONES: Record<TaskItem["status"], BadgeTone> = {
  running: "cyan",
  completed: "emerald",
  pending: "amber",
  archived: "neutral",
};

interface ContextMenuState {
  task: TaskItem;
  x: number;
  y: number;
}

export function TaskSidebar({
  tasks,
  projects,
  tabs,
  activeTabId,
  runs,
  sidebarOrder,
  hiddenSections,
  workspaceName = "Personal",
  onNewTask,
  onSelectTask,
  onPinTask,
  onRenameTask,
  onToggleUnread,
  onArchiveTask,
  onDeleteTask,
  onMoveToProject,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onExpandActivity,
  onFocusRun,
  onOpenProjects,
  onOpenSettings,
  onMarkAllRead,
}: TaskSidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [density, setDensity] = useState<"compact" | "comfortable">("compact");
  const [taskLimit, setTaskLimit] = useState<10 | 20 | 50 | "all">(20);
  const [filterOpen, setFilterOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const query = search.trim().toLowerCase();
  const filteredTasks = tasks.filter((t) => {
    if (!showArchived && t.archived) return false;
    if (!query) return true;
    return t.title.toLowerCase().includes(query) || t.prompt.toLowerCase().includes(query);
  });

  const pinnedTasks = filteredTasks.filter((t) => t.pinned);
  const recentRaw = filteredTasks.filter((t) => !t.pinned);
  const recentTasks = taskLimit === "all" ? recentRaw : recentRaw.slice(0, taskLimit);
  const isVisible = (id: SidebarSectionId) => !hiddenSections.includes(id);

  const startRename = (task: TaskItem) => {
    setRenamingId(task.id);
    setRenameValue(task.title);
  };

  const commitRename = (id: string) => {
    const trimmed = renameValue.trim();
    if (trimmed) onRenameTask(id, trimmed);
    setRenamingId(null);
  };

  const markAllRead = () => {
    if (onMarkAllRead) {
      onMarkAllRead();
      return;
    }
    for (const t of tasks) {
      if (t.unread) onToggleUnread(t.id);
    }
  };

  const renderSection = (id: SidebarSectionId): ReactNode => {
    if (!isVisible(id)) return null;

    if (id === "new_task") {
      return (
        <div key={id} className="px-2.5 pt-2.5 pb-1 space-y-1.5">
          {/* Calm header row: Tasks + Filter icon (matches Screenshot 5) */}
          <div className="relative flex items-center justify-between px-1.5 pb-0.5">
            <span className="text-[12px] font-medium text-[var(--aside-text-muted)]">
              Tasks
            </span>
            <button
              type="button"
              onClick={() => setFilterOpen((o) => !o)}
              aria-label="Task view options"
              aria-expanded={filterOpen}
              aria-haspopup="menu"
              className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
            >
              <ListFilter className="h-3.5 w-3.5" />
            </button>

            {filterOpen && (
              <>
                <div className="fixed inset-0 z-[55]" onClick={() => setFilterOpen(false)} />
                <div
                  role="menu"
                  aria-label="Task display options"
                  className="absolute left-0 top-7 z-[60] w-48 aside-popover py-1.5 text-[12px]"
                  style={{ color: "var(--aside-text)" }}
                >
                  <div className="px-3 py-1 text-[10.5px] font-medium text-[var(--aside-text-dim)]">
                    View
                  </div>
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => setDensity((d) => (d === "compact" ? "comfortable" : "compact"))}
                    className="flex w-full items-center justify-between px-3 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
                  >
                    <span>Density</span>
                    <span className="inline-flex items-center gap-0.5 text-[11px] text-[var(--aside-text-muted)] capitalize">
                      {density}
                      <ChevronRight className="h-3 w-3" />
                    </span>
                  </button>

                  <div className="my-1 border-t" style={{ borderColor: "var(--aside-border)" }} />
                  <div className="px-3 py-1 text-[10.5px] font-medium text-[var(--aside-text-dim)]">
                    Show
                  </div>
                  {([10, 20, 50] as const).map((n) => (
                    <button
                      key={n}
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setTaskLimit(n);
                        setFilterOpen(false);
                      }}
                      className="flex w-full items-center justify-between px-3 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
                    >
                      <span className="tabular-nums">{n} tasks</span>
                      {taskLimit === n && <Check className="h-3.5 w-3.5" />}
                    </button>
                  ))}

                  <div className="my-1 border-t" style={{ borderColor: "var(--aside-border)" }} />
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setTaskLimit("all");
                      setFilterOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
                  >
                    <span>View all</span>
                    {taskLimit === "all" && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setShowArchived((v) => !v);
                      setFilterOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
                  >
                    <span>Archived tasks</span>
                    {showArchived && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      markAllRead();
                      setFilterOpen(false);
                    }}
                    className="flex w-full items-center px-3 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
                  >
                    Mark all as read
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onNewTask}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] font-medium text-[var(--aside-text)] hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
          >
            <SquarePen className="h-4 w-4 text-[var(--aside-text-muted)]" />
            <span>New task</span>
          </button>

          {searchOpen && (
            <div
              className="flex items-center gap-1.5 rounded-full border px-2.5 py-1"
              style={{
                borderColor: "var(--aside-border)",
                backgroundColor: "var(--aside-surface)",
              }}
            >
              <Search className="h-3.5 w-3.5 text-[var(--aside-text-dim)] shrink-0" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks..."
                aria-label="Search tasks"
                className="flex-1 bg-transparent text-[11.5px] focus:outline-none min-w-0"
              />
            </div>
          )}
        </div>
      );
    }

    if (id === "tabs") {
      return (
        <div
          key={id}
          className="border-t mx-2.5 mt-1 pt-2 pb-1"
          style={{ borderColor: "var(--aside-border)" }}
        >
          <div className="flex items-center justify-between px-1 mb-1">
            <span className="text-[10.5px] font-medium text-[var(--aside-text-dim)]">
              Tabs ({tabs.length})
            </span>
            <button
              type="button"
              onClick={onNewTab}
              className="inline-flex items-center gap-0.5 text-[10.5px] text-[var(--aside-accent)] hover:underline cursor-pointer"
            >
              <Plus className="h-3 w-3" /> New
            </button>
          </div>
          <div className="space-y-0.5 max-h-36 overflow-y-auto">
            {tabs.map((tab) => (
              <div
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`group flex items-center justify-between gap-1.5 rounded-lg px-2 py-1 text-[12px] cursor-pointer transition-colors ${
                  tab.id === activeTabId
                    ? "bg-[var(--aside-pill-active)] text-[var(--aside-text)] font-medium"
                    : "text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)]"
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  {tab.agent ? (
                    <Activity className="h-3 w-3 shrink-0 text-[var(--aside-accent)] animate-pulse" />
                  ) : (
                    <Globe className="h-3 w-3 shrink-0 text-[var(--aside-text-dim)]" />
                  )}
                  <span className="truncate">{tab.title}</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  aria-label={`Close ${tab.title}`}
                  className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-[var(--aside-text-dim)] hover:text-rose-500 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (id === "pinned" && pinnedTasks.length > 0) {
      return (
        <div key={id} className="px-2.5 py-1.5">
          <div className="px-1.5 mb-1 text-[10.5px] font-medium text-[var(--aside-text-dim)]">
            Pinned
          </div>
          <div className="space-y-0.5">{pinnedTasks.map((task) => renderTaskRow(task))}</div>
        </div>
      );
    }

    if (id === "recent") {
      return (
        <div key={id} className="px-2.5 py-1.5 flex-1 overflow-y-auto">
          {recentTasks.length > 0 && (
            <div className="px-1.5 mb-1 text-[10.5px] font-medium text-[var(--aside-text-dim)]">
              Recent
            </div>
          )}
          <div className="space-y-0.5">
            {recentTasks.length === 0 ? (
              <div className="px-2 py-4 text-center text-[11px] text-[var(--aside-text-dim)]">
                {query ? "No matching tasks." : "No tasks yet."}
              </div>
            ) : (
              recentTasks.map((task) => renderTaskRow(task))
            )}
          </div>
        </div>
      );
    }

    if (id === "projects" && projects.length > 0) {
      return (
        <div
          key={id}
          className="border-t mx-2.5 py-2"
          style={{ borderColor: "var(--aside-border)" }}
        >
          <div className="flex items-center justify-between px-1 mb-1">
            <span className="text-[10.5px] font-medium text-[var(--aside-text-dim)]">
              Projects
            </span>
            <button
              type="button"
              onClick={onOpenProjects}
              className="text-[10.5px] text-[var(--aside-accent)] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          <div className="space-y-0.5 max-h-28 overflow-y-auto">
            {projects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={onOpenProjects}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-[12px] text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer"
              >
                <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--aside-text-dim)]" />
                <span className="truncate">{project.name}</span>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (id === "activity" && runs.length > 0) {
      const activeCount = runs.filter((r) => r.status === "running").length;
      return (
        <div
          key={id}
          className="border-t mx-2.5 py-2"
          style={{ borderColor: "var(--aside-border)" }}
        >
          <div className="flex items-center justify-between px-1 mb-1">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[var(--aside-text-muted)]">
              <Activity className={`h-3 w-3 text-[var(--aside-accent)] ${activeCount > 0 ? "animate-pulse" : ""}`} />
              Activity {activeCount > 0 ? `(${activeCount})` : ""}
            </span>
            <button
              type="button"
              onClick={onExpandActivity}
              aria-label="Expand Agent Activity"
              className="rounded p-0.5 text-[var(--aside-text-dim)] hover:text-[var(--aside-text)] cursor-pointer"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
          <div className="space-y-0.5 max-h-24 overflow-y-auto">
            {runs.slice(0, 3).map((r) => (
              <button
                key={r.runId}
                type="button"
                onClick={() => onFocusRun(r)}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-[11px] hover:bg-[var(--aside-row-hover)] cursor-pointer"
              >
                <span className="truncate font-medium">{r.profileName}</span>
                <span className="text-[10px] text-[var(--aside-text-dim)] shrink-0">{r.status}</span>
              </button>
            ))}
          </div>
        </div>
      );
    }

    return null;
  };

  const renderTaskRow = (task: TaskItem) => {
    const isRenaming = renamingId === task.id;
    const py = density === "compact" ? "py-1.5" : "py-2.5";

    return (
      <div
        key={task.id}
        role="button"
        tabIndex={0}
        onClick={() => !isRenaming && onSelectTask(task.id)}
        onKeyDown={(e) => {
          if (!isRenaming && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onSelectTask(task.id);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setContextMenu({ task, x: e.clientX, y: e.clientY });
        }}
        className={`group flex items-center justify-between gap-2 rounded-lg px-2 ${py} text-left transition-colors cursor-pointer hover:bg-[var(--aside-row-hover)]`}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            {task.unread && (
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" aria-label="Unread" />
            )}
            {isRenaming ? (
              <input
                type="text"
                autoFocus
                value={renameValue}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={() => commitRename(task.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitRename(task.id);
                  if (e.key === "Escape") setRenamingId(null);
                }}
                className="w-full rounded border px-1.5 py-0.5 text-xs"
                style={{
                  borderColor: "var(--aside-accent)",
                  backgroundColor: "var(--aside-surface)",
                }}
              />
            ) : (
              <span className="truncate text-[12.5px] font-medium text-[var(--aside-text)]">
                {task.title}
              </span>
            )}
            {task.pinned && !isRenaming && <Pin className="h-3 w-3 text-amber-500 shrink-0" />}
          </div>
          {density === "comfortable" && (
            <div className="mt-0.5 flex items-center gap-1.5">
              <Badge
                tone={STATUS_BADGE_TONES[task.archived ? "archived" : task.status]}
                className="text-[9px] px-1.5 py-0"
              >
                {task.archived ? "archived" : task.status}
              </Badge>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            setContextMenu({ task, x: rect.left, y: rect.bottom + 4 });
          }}
          aria-label={`Actions for ${task.title}`}
          className="h-6 w-6 rounded-md text-[var(--aside-text-dim)] opacity-0 group-hover:opacity-100 hover:bg-[var(--aside-pill-active)] hover:text-[var(--aside-text)] cursor-pointer flex items-center justify-center"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  return (
    <aside
      aria-label="Tasks sidebar"
      className="relative flex h-full w-56 shrink-0 flex-col border-r z-10"
      style={{
        backgroundColor: "var(--aside-sidebar-bg)",
        borderColor: "var(--aside-border)",
        color: "var(--aside-text)",
      }}
    >
      <div className="flex flex-1 flex-col overflow-y-auto">
        {sidebarOrder.map((sec) => renderSection(sec))}
      </div>

      {/* Bottom Workspace Switcher pill + Search icon (matches Screenshot 2 & 5) */}
      <div
        className="relative flex items-center justify-between gap-2 px-2.5 py-2 border-t shrink-0"
        style={{ borderColor: "var(--aside-border)" }}
      >
        <button
          type="button"
          onClick={() => setWorkspaceOpen((o) => !o)}
          aria-label="Switch workspace"
          aria-expanded={workspaceOpen}
          aria-haspopup="menu"
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-semibold hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
          style={{ backgroundColor: "var(--aside-track-bg)" }}
        >
          <span>{workspaceName.charAt(0).toUpperCase()}</span>
          <ChevronDown className="h-3 w-3 text-[var(--aside-text-muted)]" />
        </button>

        <button
          type="button"
          onClick={() => setSearchOpen((o) => !o)}
          aria-label="Toggle task search"
          aria-pressed={searchOpen}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
        >
          <Search className="h-3.5 w-3.5" />
        </button>

        {workspaceOpen && (
          <>
            <div className="fixed inset-0 z-[55]" onClick={() => setWorkspaceOpen(false)} />
            <div
              role="menu"
              aria-label="Workspace switcher"
              className="absolute bottom-11 left-2 z-[60] w-52 aside-popover py-1.5 text-[12px]"
              style={{ color: "var(--aside-text)" }}
            >
              <div className="px-3 py-1 text-[10.5px] font-medium text-[var(--aside-text-dim)]">
                Workspace
              </div>
              <div className="flex items-center justify-between px-3 py-1.5 font-medium">
                <span className="inline-flex items-center gap-2">
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold"
                    style={{ backgroundColor: "var(--aside-track-bg)" }}
                  >
                    {workspaceName.charAt(0).toUpperCase()}
                  </span>
                  {workspaceName}
                </span>
                <Check className="h-3.5 w-3.5" />
              </div>
              <div className="my-1 border-t" style={{ borderColor: "var(--aside-border)" }} />
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setWorkspaceOpen(false);
                  onOpenSettings?.();
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" />
                Settings
              </button>
            </div>
          </>
        )}
      </div>

      {/* Right-click context menu */}
      {contextMenu && (
        <div
          className="fixed inset-0 z-[75]"
          onClick={() => setContextMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu(null);
          }}
        >
          <div
            role="menu"
            className="fixed w-52 aside-popover p-1.5 text-xs"
            style={{
              left: Math.min(contextMenu.x, window.innerWidth - 220),
              top: Math.min(contextMenu.y, window.innerHeight - 280),
              color: "var(--aside-text)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              role="menuitem"
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
              onClick={() => {
                onPinTask(contextMenu.task.id);
                setContextMenu(null);
              }}
            >
              <Pin className="h-3.5 w-3.5 text-amber-500" />
              {contextMenu.task.pinned ? "Unpin" : "Pin"}
            </button>
            <button
              role="menuitem"
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
              onClick={() => {
                startRename(contextMenu.task);
                setContextMenu(null);
              }}
            >
              <Pencil className="h-3.5 w-3.5 text-blue-500" />
              Rename
            </button>
            <button
              role="menuitem"
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
              onClick={() => {
                onToggleUnread(contextMenu.task.id);
                setContextMenu(null);
              }}
            >
              <MailOpen className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" />
              {contextMenu.task.unread ? "Mark as read" : "Mark as unread"}
            </button>

            {projects.length > 0 && (
              <>
                <div className="my-1 border-t" style={{ borderColor: "var(--aside-border)" }} />
                <div className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[var(--aside-text-dim)]">
                  Move to project
                </div>
                {projects.map((p) => (
                  <button
                    key={p.id}
                    role="menuitem"
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1 hover:bg-[var(--aside-row-hover)] cursor-pointer"
                    onClick={() => {
                      onMoveToProject(contextMenu.task.id, p.id);
                      setContextMenu(null);
                    }}
                  >
                    <Folder className="h-3 w-3 text-blue-500" />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
              </>
            )}

            <div className="my-1 border-t" style={{ borderColor: "var(--aside-border)" }} />
            <button
              role="menuitem"
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--aside-row-hover)] cursor-pointer"
              onClick={() => {
                onArchiveTask(contextMenu.task.id);
                setContextMenu(null);
              }}
            >
              <Archive className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" />
              {contextMenu.task.archived ? "Unarchive" : "Archive"}
            </button>
            <button
              role="menuitem"
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-rose-600 hover:bg-rose-500/10 cursor-pointer"
              onClick={() => {
                onDeleteTask(contextMenu.task.id);
                setContextMenu(null);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete permanently
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
