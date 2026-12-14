import { useCallback, useEffect, useState } from "react";
import { ArrowUpCircle, ExternalLink, ShieldAlert } from "lucide-react";
import { Sidebar, type NavTab } from "@/components/layout/Sidebar";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { Badge, Button, Input, Modal, Select, Textarea } from "@/components/ui";
import { LiveConsolePage } from "@/pages/LiveConsolePage";
import { ProfilesPage } from "@/pages/ProfilesPage";
import { RoutinesPage } from "@/pages/RoutinesPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { VaultTriggersPage } from "@/pages/VaultTriggersPage";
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

    const unlisteners: Array<() => void> = [];
    void (async () => {
      try {
        unlisteners.push(
          await tauriBridge.onEngineProgress((evt) => {
            setEngineProgress(evt);
            if (evt.stage === "ready" || evt.stage === "fallback") {
              void tauriBridge.getEngineStatus().then(setEngineStatus);
            }
          }),
        );
        unlisteners.push(
          await tauriBridge.onTaskStarted((evt) => {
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
        unlisteners.push(
          await tauriBridge.onTaskLog((evt) => {
            setLogs((prev) => [...prev.slice(-499), evt]);
          }),
        );
        unlisteners.push(
          await tauriBridge.onTaskCompleted((res) => {
            if (appSettings?.completionSound !== false) {
              playCompletionChime();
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
        unlisteners.push(
          await tauriBridge.onWorkflowUpdated(() => {
            void refreshAll();
          }),
        );
        unlisteners.push(
          await tauriBridge.onHitlRequest((evt) => {
            if (appSettings?.completionSound !== false) {
              playCompletionChime();
            }
            setHitlQueue((prev) => [...prev, evt]);
          }),
        );
        unlisteners.push(
          await tauriBridge.onHandoffRequested((rec) => {
            setHandoffs((prev) => [rec, ...prev.filter((h) => h.id !== rec.id)]);
          }),
        );
        unlisteners.push(
          await tauriBridge.onUpdateAvailable((info) => {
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
      for (const unlisten of unlisteners) {
        unlisten();
      }
    };
  }, [refreshAll, appSettings?.completionSound]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickLauncherOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        engineStatus={engineStatus}
        engineProgress={engineProgress}
        metrics={metrics}
        onCheckEngine={handleCheckEngine}
        onOpenQuickLauncher={() => setQuickLauncherOpen(true)}
        updateAvailableVersion={updateInfo?.updateAvailable ? updateInfo.latestVersion : null}
        onSelectUpdate={() => setUpdateDismissed(false)}
        onOpenFeedback={() => {
          setFeedbackStatus(null);
          setFeedbackOpen(true);
        }}
      />
      <main className="flex-1 overflow-y-auto bg-[radial-gradient(ellipse_at_top,_rgba(34,211,238,0.06),_transparent_55%)] p-6">
        <div className="mx-auto max-w-7xl">
          {updateInfo?.updateAvailable && !updateDismissed && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-100">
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
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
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
          {activeTab === "console" && (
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
          )}
          {activeTab === "profiles" && (
            <ProfilesPage profiles={profiles} onRefresh={() => void refreshAll()} />
          )}
          {activeTab === "routines" && (
            <RoutinesPage
              workflows={workflows}
              profiles={profiles}
              onRefresh={() => void refreshAll()}
            />
          )}
          {activeTab === "vault" && (
            <VaultTriggersPage
              credentials={credentials}
              byokKeys={byokKeys}
              auditLogs={auditLogs}
              triggerSettings={triggerSettings}
              onRefresh={() => void refreshAll()}
            />
          )}
          {activeTab === "settings" && appSettings && (
            <SettingsPage
              appSettings={appSettings}
              projects={projects}
              onSettingsSaved={setAppSettings}
              onRefreshAll={() => void refreshAll()}
              onOpenOnboarding={() => setOnboardingOpen(true)}
            />
          )}
        </div>
      </main>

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
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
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
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              {feedbackStatus}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}

export default App;
