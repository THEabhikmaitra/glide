import { useCallback, useEffect, useState } from "react";
import { BookOpen, Clock, Code2, Play, Plus, Save, Trash2, Zap } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  Select,
  Textarea,
  type DataColumn,
} from "@/components/ui";
import {
  tauriBridge,
  type MemoryEntry,
  type Profile,
  type SafetyMode,
  type Workflow,
} from "@/lib/tauri-bridge";

interface RoutinesPageProps {
  workflows: Workflow[];
  profiles: Profile[];
  onRefresh: () => void;
}

export function RoutinesPage({
  workflows,
  profiles,
  onRefresh,
}: RoutinesPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Workflow | null>(null);
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [profileId, setProfileId] = useState(profiles[0]?.id ?? "default");
  const [startUrl, setStartUrl] = useState("");
  const [cronSchedule, setCronSchedule] = useState("");
  const [cachedJsScript, setCachedJsScript] = useState("");
  const [capturedApiJson, setCapturedApiJson] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [safetyMode, setSafetyMode] = useState<SafetyMode>("autonomous");
  const [saving, setSaving] = useState(false);
  const [replayingId, setReplayingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [subView, setSubView] = useState<"routines" | "memory">("routines");
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [activeScope, setActiveScope] = useState<string>("global");
  const [memoryContent, setMemoryContent] = useState<string>("");
  const [newScopeInput, setNewScopeInput] = useState<string>("");
  const [savingMemory, setSavingMemory] = useState(false);

  const loadMemories = useCallback(async (preferredScope?: string) => {
    try {
      const list = await tauriBridge.listMemories();
      setMemories(list);
      const target = preferredScope ?? activeScope;
      const content = await tauriBridge.readMemory(target);
      setActiveScope(target);
      setMemoryContent(content);
    } catch {
      // Ignore outside Tauri runtime
    }
  }, [activeScope]);

  useEffect(() => {
    if (subView === "memory") {
      void loadMemories();
    }
  }, [subView, loadMemories]);

  const handleSelectScope = async (scope: string) => {
    setActiveScope(scope);
    try {
      const text = await tauriBridge.readMemory(scope);
      setMemoryContent(text);
    } catch {
      setMemoryContent("");
    }
  };

  const handleSaveMemory = async () => {
    setSavingMemory(true);
    try {
      await tauriBridge.writeMemory(activeScope, memoryContent);
      setBanner(`Saved ${activeScope}.md to %LOCALAPPDATA%\\Glide\\memory\\ and SQLite index.`);
      await loadMemories(activeScope);
    } catch (err) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingMemory(false);
    }
  };

  const handleCreateScope = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newScopeInput.trim();
    if (!cleaned) return;
    await tauriBridge.writeMemory(
      cleaned,
      `# Site Memory: ${cleaned}\n\n- Add site quirks or selector rules here.\n`,
    );
    setNewScopeInput("");
    await loadMemories(cleaned);
  };

  const handleDeleteScope = async (scope: string) => {
    if (scope === "global") return;
    await tauriBridge.deleteMemory(scope);
    await loadMemories("global");
  };

  const openCreate = () => {
    setEditing(null);
    setName("");
    setPrompt("");
    setProfileId(profiles[0]?.id ?? "default");
    setStartUrl("https://example.com");
    setCronSchedule("");
    setCachedJsScript("");
    setCapturedApiJson("");
    setEnabled(true);
    setSafetyMode("autonomous");
    setModalOpen(true);
  };

  const openInspect = (wf: Workflow) => {
    setEditing(wf);
    setName(wf.name);
    setPrompt(wf.prompt);
    setProfileId(wf.profileId);
    setStartUrl(wf.startUrl);
    setCronSchedule(wf.cronSchedule ?? "");
    setCachedJsScript(wf.cachedJsScript ?? "");
    setCapturedApiJson(wf.capturedApiJson ?? "");
    setEnabled(wf.enabled);
    setSafetyMode(wf.safetyMode);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await tauriBridge.upsertWorkflow({
        id: editing?.id,
        name,
        prompt,
        profileId,
        startUrl,
        cronSchedule: cronSchedule.trim() || null,
        cachedJsScript: cachedJsScript.trim() || null,
        capturedApiJson: capturedApiJson.trim() || null,
        enabled,
        safetyMode,
      });
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleReplay = async (wf: Workflow, mode: "auto" | "dom" | "api") => {
    setReplayingId(wf.id);
    setBanner(null);
    try {
      const res = await tauriBridge.replayWorkflow(wf.id, mode);
      setBanner(
        res.success
          ? `Routine '${wf.name}' completed via ${res.mode} (${res.tokensUsed} tokens used, ${res.tokensSaved} saved).`
          : `Routine '${wf.name}' failed: ${res.error ?? "unknown error"}`,
      );
      onRefresh();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setReplayingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    await tauriBridge.deleteWorkflow(id);
    onRefresh();
  };

  const columns: DataColumn<Workflow>[] = [
    {
      key: "name",
      header: "Routine",
      render: (w) => (
        <div>
          <div className="font-semibold text-zinc-100">{w.name}</div>
          <div className="max-w-xs truncate text-[11px] text-zinc-400">
            {w.startUrl}
          </div>
        </div>
      ),
    },
    {
      key: "modes",
      header: "0-Token Artifacts",
      render: (w) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={w.cachedJsScript ? "cyan" : "neutral"}>
            {w.cachedJsScript ? "DOM JS" : "No DOM"}
          </Badge>
          <Badge tone={w.capturedApiJson ? "violet" : "neutral"}>
            {w.capturedApiJson ? "XHR/GraphQL" : "No API"}
          </Badge>
          {w.apiPromoted && (
            <Badge tone="emerald" dot>
              API Promoted
            </Badge>
          )}
          {w.lastDurationMs != null && (
            <Badge tone="neutral">{w.lastDurationMs}ms</Badge>
          )}
        </div>
      ),
    },
    {
      key: "cron",
      header: "Schedule",
      render: (w) =>
        w.cronSchedule ? (
          <Badge tone="amber" dot>
            <Clock className="h-3 w-3" />
            {w.cronSchedule}
          </Badge>
        ) : (
          <span className="text-zinc-500">Manual / Trigger</span>
        ),
    },
    {
      key: "saved",
      header: "Tokens Saved",
      align: "right",
      render: (w) => (
        <span className="font-mono font-semibold text-emerald-400">
          {w.tokensSaved.toLocaleString()}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status & Guard",
      render: (w) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge
            tone={
              w.lastStatus === "0-token-ok" || w.lastStatus === "compiled"
                ? "emerald"
                : w.lastStatus === "failed"
                  ? "rose"
                  : "neutral"
            }
          >
            {w.lastStatus ?? "ready"}
          </Badge>
          {w.safetyMode === "guard" && <Badge tone="violet">Guard</Badge>}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Replay & Edit",
      align: "right",
      render: (w) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            size="sm"
            loading={replayingId === w.id}
            icon={<Play className="h-3.5 w-3.5" />}
            onClick={() => handleReplay(w, "auto")}
          >
            Auto
          </Button>
          {w.capturedApiJson && (
            <Button
              size="sm"
              variant="secondary"
              loading={replayingId === w.id}
              icon={<Zap className="h-3.5 w-3.5" />}
              onClick={() => handleReplay(w, "api")}
            >
              API
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Inspect ${w.name}`}
            icon={<Code2 className="h-3.5 w-3.5" />}
            onClick={() => openInspect(w)}
          />
          <Button
            size="sm"
            variant="danger"
            aria-label={`Delete ${w.name}`}
            icon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => handleDelete(w.id)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={subView === "routines" ? "primary" : "secondary"}
          icon={<Zap className="h-3.5 w-3.5" />}
          onClick={() => setSubView("routines")}
        >
          0-Token Routines
        </Button>
        <Button
          size="sm"
          variant={subView === "memory" ? "primary" : "secondary"}
          icon={<BookOpen className="h-3.5 w-3.5" />}
          onClick={() => setSubView("memory")}
        >
          Agent Memory (.md)
        </Button>
      </div>

      {subView === "routines" ? (
        <Card
          title="0-Token Compiled Routines"
          subtitle="Inspect or edit cached Patchright JS scripts and captured XHR/GraphQL API endpoints, configure cron schedules, and trigger instant replays."
          actions={
            <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              New Routine
            </Button>
          }
        >
          {banner && (
            <div className="mb-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
              {banner}
            </div>
          )}
          <DataTable
            caption="Compiled 0-token routines"
            columns={columns}
            rows={workflows}
            rowKey={(w) => w.id}
            emptyMessage="No 0-token routines compiled yet. Run a task in Live Console to compile one automatically."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card
            title="Markdown Memory Files"
            subtitle="Stored in %LOCALAPPDATA%\Glide\memory\ and indexed in SQLite."
          >
            <div className="space-y-3">
              <form onSubmit={handleCreateScope} className="flex gap-2">
                <input
                  type="text"
                  value={newScopeInput}
                  onChange={(e) => setNewScopeInput(e.target.value)}
                  placeholder="domain.com"
                  className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/70 focus:outline-none"
                />
                <Button size="sm" type="submit" icon={<Plus className="h-3.5 w-3.5" />}>
                  Add
                </Button>
              </form>

              <div className="space-y-1.5">
                {memories.map((m) => (
                  <div
                    key={m.scope}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                      activeScope === m.scope
                        ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-100"
                        : "border-zinc-800 bg-zinc-950/60 text-zinc-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleSelectScope(m.scope)}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div className="font-mono font-semibold">{m.scope}.md</div>
                      <div className="truncate text-[10px] text-zinc-500">{m.title}</div>
                    </button>
                    {m.scope !== "global" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${m.scope}.md`}
                        icon={<Trash2 className="h-3.5 w-3.5 text-rose-400" />}
                        onClick={() => void handleDeleteScope(m.scope)}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card
            className="lg:col-span-2"
            title={`Editing ${activeScope}.md`}
            subtitle="Injected into LLM cold exploration and UI drift self-healing prompts."
            actions={
              <Button
                size="sm"
                loading={savingMemory}
                icon={<Save className="h-3.5 w-3.5" />}
                onClick={() => void handleSaveMemory()}
              >
                Save Markdown
              </Button>
            }
          >
            {banner && (
              <div className="mb-3 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
                {banner}
              </div>
            )}
            <Textarea
              label="Markdown Content"
              rows={14}
              className="font-mono text-xs"
              value={memoryContent}
              onChange={(e) => setMemoryContent(e.target.value)}
            />
          </Card>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Routine: ${editing.name}` : "Create 0-Token Routine"}
        description="Use 5-field cron (e.g. '*/15 * * * *') or 6-field cron for autonomous background execution."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="routine-form" loading={saving}>
              Save Routine
            </Button>
          </>
        }
      >
        <form id="routine-form" onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Routine Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Select
              label="Profile"
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              options={profiles.map((p) => ({ value: p.id, label: p.name }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Start URL"
              value={startUrl}
              onChange={(e) => setStartUrl(e.target.value)}
              required
            />
            <Input
              label="Cron Schedule (Optional)"
              value={cronSchedule}
              onChange={(e) => setCronSchedule(e.target.value)}
              placeholder="*/30 * * * *"
            />
          </div>
          <Textarea
            label="Task Prompt (Used for UI Drift Self-Healing)"
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            required
          />
          <Textarea
            label="Compiled Patchright JS (0-Token DOM Replay)"
            rows={6}
            className="font-mono text-[11px]"
            value={cachedJsScript}
            onChange={(e) => setCachedJsScript(e.target.value)}
            placeholder="// AUTOFILL:example.com&#10;await page.getByRole('button', { name: 'Sign in' }).click();"
          />
          <Textarea
            label="Captured XHR / GraphQL API JSON (0-Token Direct Replay)"
            rows={5}
            className="font-mono text-[11px]"
            value={capturedApiJson}
            onChange={(e) => setCapturedApiJson(e.target.value)}
            placeholder="[]"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Safety Gate"
              value={safetyMode}
              onChange={(e) => setSafetyMode(e.target.value as SafetyMode)}
              options={[
                { value: "autonomous", label: "Autonomous (0-Human)" },
                { value: "guard", label: "Guard Mode (HITL Approval)" },
              ]}
            />
            <label className="flex items-center gap-2 pt-5 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
              />
              Routine enabled for cron & remote triggers
            </label>
          </div>
        </form>
      </Modal>
    </div>
  );
}
