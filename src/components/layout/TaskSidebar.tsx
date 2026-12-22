import { useState, type ReactNode } from "react";
import {
  Activity,
  Archive,
  Folder,
  Globe,
  MailOpen,
  Maximize2,
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge, Button, type BadgeTone } from "@/components/ui";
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
}: TaskSidebarProps) {
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const query = search.trim().toLowerCase();
  const visibleTasks = tasks.filter((t) => {
    if (!showArchived && t.archived) return false;
    if (!query) return true;
    return t.title.toLowerCase().includes(query) || t.prompt.toLowerCase().includes(query);
  });

  const pinnedTasks = visibleTasks.filter((t) => t.pinned);
  const recentTasks = visibleTasks.filter((t) => !t.pinned);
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

  const renderSection = (id: SidebarSectionId): ReactNode => {
    if (!isVisible(id)) return null;

    if (id === "new_task") {
      return (
        <div key={id} className="border-b border-zinc-800/40 p-3 space-y-2">
          <Button
            size="md"
            className="w-full"
            icon={<MessageSquarePlus className="h-4 w-4" />}
            onClick={onNewTask}
          >
            New task
          </Button>
          <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="flex-1 bg-transparent text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
          <p className="text-[10px] text-zinc-500">
            Ctrl+Shift+E · Right-click any task for actions
          </p>
        </div>
      );
    }

    if (id === "tabs") {
      return (
        <div key={id} className="border-b border-zinc-800/40 px-3 py-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Tabs ({tabs.length})
            </span>
            <button
              type="button"
              onClick={onNewTab}
              className="inline-flex items-center gap-0.5 text-[10px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> New
            </button>
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {tabs.map((tab) => (
              <div
                key={tab.id}
                className={`group flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-[11px] cursor-pointer transition-colors ${
                  tab.id === activeTabId
                    ? "border-cyan-500/40 bg-cyan-500/10 text-zinc-100"
                    : "border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                }`}
                onClick={() => onSelectTab(tab.id)}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  {tab.agent ? (
                    <Activity className="h-3 w-3 shrink-0 text-cyan-400 animate-pulse" />
                  ) : (
                    <Globe className="h-3 w-3 shrink-0 text-zinc-500" />
                  )}
                  <span className="truncate">{tab.title}</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                  aria-label={`Close ${tab.title}`}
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
        <div key={id} className="px-3 py-2">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Pinned
          </div>
          <div className="space-y-1">
            {pinnedTasks.map((task) => renderTaskRow(task))}
          </div>
        </div>
      );
    }

    if (id === "recent") {
      return (
        <div key={id} className="px-3 py-2 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Recent tasks
            </span>
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="text-[10px] text-zinc-500 hover:text-zinc-200 cursor-pointer"
            >
              {showArchived ? "Hide archived" : "Archived"}
            </button>
          </div>
          <div className="space-y-1">
            {recentTasks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800 px-3 py-3 text-center text-[11px] text-zinc-500">
                {query ? "No matching tasks." : "No tasks yet. Click New task or ask in Ask Aside."}
              </div>
            ) : (
              recentTasks.map((task) => renderTaskRow(task))
            )}
          </div>
        </div>
      );
    }

    if (id === "projects") {
      return (
        <div key={id} className="border-t border-zinc-800/40 px-3 py-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Projects
            </span>
            <button
              type="button"
              onClick={onOpenProjects}
              className="text-[10px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Manage
            </button>
          </div>
          {projects.length === 0 ? (
            <p className="text-[10px] text-zinc-500">No projects yet.</p>
          ) : (
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {projects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={onOpenProjects}
                  className="flex w-full items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/40 px-2 py-1 text-left hover:border-zinc-700 cursor-pointer"
                >
                  <Folder className="h-3 w-3 shrink-0 text-cyan-400" />
                  <span className="truncate text-[11px] text-zinc-300">{project.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (id === "activity") {
      const activeCount = runs.filter((r) => r.status === "running").length;
      return (
        <div key={id} className="border-t border-zinc-800/40 p-3">
          <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/40 px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-zinc-200">
              <Activity className={`h-3.5 w-3.5 text-cyan-400 ${activeCount > 0 ? "animate-pulse" : ""}`} />
              Agent Activity {activeCount > 0 ? `(${activeCount})` : ""}
            </span>
            <button
              type="button"
              onClick={onExpandActivity}
              className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-cyan-300 cursor-pointer"
              title="Expand Agent Activity"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
          {runs.length > 0 && (
            <div className="mt-1.5 space-y-1 max-h-28 overflow-y-auto">
              {runs.slice(0, 3).map((r) => (
                <button
                  key={r.runId}
                  type="button"
                  onClick={() => onFocusRun(r)}
                  className="flex w-full items-center gap-2 rounded-lg border border-zinc-800/50 bg-zinc-950 p-1.5 text-left hover:border-cyan-500/40 cursor-pointer"
                >
                  <Globe className="h-3 w-3 shrink-0 text-zinc-500" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10px] font-medium text-zinc-300">
                      {r.profileName}
                    </div>
                    <div className="truncate text-[9px] text-zinc-500">{r.status} · {r.prompt}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  const renderTaskRow = (task: TaskItem) => {
    const project = projects.find((p) => p.id === task.projectId);
    const isRenaming = renamingId === task.id;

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
        className="group flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900/40 px-2.5 py-1.5 text-left transition-colors cursor-pointer hover:border-zinc-700 hover:bg-zinc-800/60"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            {task.unread && (
              <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" title="Unread" />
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
                className="w-full rounded border border-cyan-500/50 bg-zinc-950 px-1.5 py-0.5 text-xs text-zinc-100"
              />
            ) : (
              <span className="truncate text-xs font-medium text-zinc-200">{task.title}</span>
            )}
            {task.pinned && !isRenaming && <Pin className="h-3 w-3 text-amber-400 shrink-0" />}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Badge tone={STATUS_BADGE_TONES[task.archived ? "archived" : task.status]} className="text-[9px] px-1.5 py-0">
              {task.archived ? "archived" : task.status}
            </Badge>
            {project && <span className="truncate text-[9px] text-zinc-500">· {project.name}</span>}
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            setContextMenu({ task, x: rect.left, y: rect.bottom + 4 });
          }}
          className="h-6 w-6 rounded-md text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer flex items-center justify-center"
          title="Task actions"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-zinc-800/50 bg-zinc-950/80 backdrop-blur-md z-10 overflow-y-auto">
      {sidebarOrder.map((sec) => renderSection(sec))}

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
            className="fixed w-52 rounded-xl border border-zinc-800 bg-zinc-950/95 p-1.5 shadow-2xl text-xs text-zinc-200"
            style={{
              left: Math.min(contextMenu.x, window.innerWidth - 220),
              top: Math.min(contextMenu.y, window.innerHeight - 280),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
              onClick={() => {
                onPinTask(contextMenu.task.id);
                setContextMenu(null);
              }}
            >
              <Pin className="h-3.5 w-3.5 text-amber-400" />
              {contextMenu.task.pinned ? "Unpin" : "Pin"}
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
              onClick={() => {
                startRename(contextMenu.task);
                setContextMenu(null);
              }}
            >
              <Pencil className="h-3.5 w-3.5 text-cyan-400" />
              Rename
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
              onClick={() => {
                onToggleUnread(contextMenu.task.id);
                setContextMenu(null);
              }}
            >
              <MailOpen className="h-3.5 w-3.5 text-zinc-400" />
              {contextMenu.task.unread ? "Mark as read" : "Mark as unread"}
            </button>

            {projects.length > 0 && (
              <>
                <div className="my-1 border-t border-zinc-800" />
                <div className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-zinc-500">
                  Move to project
                </div>
                {projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1 hover:bg-zinc-800 cursor-pointer"
                    onClick={() => {
                      onMoveToProject(contextMenu.task.id, p.id);
                      setContextMenu(null);
                    }}
                  >
                    <Folder className="h-3 w-3 text-cyan-400" />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
                {contextMenu.task.projectId && (
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1 text-zinc-400 hover:bg-zinc-800 cursor-pointer"
                    onClick={() => {
                      onMoveToProject(contextMenu.task.id, null);
                      setContextMenu(null);
                    }}
                  >
                    Remove from project
                  </button>
                )}
              </>
            )}

            <div className="my-1 border-t border-zinc-800" />
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-zinc-800 cursor-pointer"
              onClick={() => {
                onArchiveTask(contextMenu.task.id);
                setContextMenu(null);
              }}
            >
              <Archive className="h-3.5 w-3.5 text-zinc-400" />
              {contextMenu.task.archived ? "Unarchive" : "Archive"}
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-rose-300 hover:bg-rose-500/10 cursor-pointer"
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
