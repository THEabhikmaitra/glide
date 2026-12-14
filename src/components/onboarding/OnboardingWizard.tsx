import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Globe,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { Badge, Button, Input, Modal, Select } from "@/components/ui";
import {
  tauriBridge,
  type AppSettings,
  type DetectedAgent,
  type DetectedBrowser,
  type LlmProvider,
  type RecoveryKeyBundle,
} from "@/lib/tauri-bridge";

interface OnboardingWizardProps {
  open: boolean;
  appSettings: AppSettings;
  onComplete: (updated: AppSettings) => void;
  onClose: () => void;
}

export function OnboardingWizard({
  open,
  appSettings,
  onComplete,
  onClose,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState(appSettings.userDisplayName ?? "");
  const [browsers, setBrowsers] = useState<DetectedBrowser[]>([]);
  const [importedBrowsers, setImportedBrowsers] = useState<Record<string, number>>({});
  const [agents, setAgents] = useState<DetectedAgent[]>([]);

  const [provider, setProvider] = useState<LlmProvider>("ollama");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("qwen2.5:7b");
  const [keySaved, setKeySaved] = useState(false);

  const [recoveryBundle, setRecoveryBundle] = useState<RecoveryKeyBundle | null>(null);
  const [recoveryConfirmed, setRecoveryConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setStatusMsg(null);
    void Promise.all([
      tauriBridge.detectLocalBrowsers().then(setBrowsers).catch(() => {}),
      tauriBridge.detectLocalAgents().then(setAgents).catch(() => {}),
    ]);
  }, [open]);

  const handleImportBrowser = async (browserId: string) => {
    setBusy(true);
    try {
      const res = await tauriBridge.importBrowserBookmarks(browserId);
      setImportedBrowsers((prev) => ({
        ...prev,
        [browserId]: res.bookmarksImported,
      }));
      setStatusMsg(`Imported ${res.bookmarksImported} bookmark(s) from ${browserId}.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProvider = async () => {
    if (provider === "ollama" || provider === "lmstudio") {
      setKeySaved(true);
      setStatusMsg(`Configured local ${provider} (${model}).`);
      return;
    }
    if (!apiKey.trim()) {
      setStatusMsg("Enter an API key or choose Local Ollama / LM Studio.");
      return;
    }
    setBusy(true);
    try {
      await tauriBridge.saveByokKey({
        provider,
        apiKey: apiKey.trim(),
        defaultModel: model.trim() || undefined,
      });
      setApiKey("");
      setKeySaved(true);
      setStatusMsg(`Encrypted ${provider} key with Windows DPAPI.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateRecovery = async () => {
    setBusy(true);
    try {
      const bundle = await tauriBridge.generateVaultRecoveryKey();
      setRecoveryBundle(bundle);
      const blob = new Blob([bundle.fileContent], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = bundle.fileName;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`Downloaded ${bundle.fileName}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleInstallAgent = async (agentId: string) => {
    setBusy(true);
    try {
      const updated = await tauriBridge.installAgentIntegration(agentId);
      setAgents((prev) => prev.map((a) => (a.id === agentId ? updated : a)));
      setStatusMsg(`Installed glide-browser skill into ${updated.name}.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFinish = async () => {
    setBusy(true);
    try {
      const saved = await tauriBridge.saveAppSettings({
        ...appSettings,
        onboardingCompleted: true,
        userDisplayName: displayName.trim() || null,
      });
      onComplete(saved);
    } catch {
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const titles = [
    "Welcome to Glide — 0-Human AI Browser",
    "Import Bookmarks from Your Browser",
    "Connect AI Model or Local Ollama",
    "Set Up DPAPI Vault & Recovery Key",
    "Let Your Local Coding Agents Browse",
  ];

  return (
    <Modal
      open={open}
      onClose={handleFinish}
      title={titles[step]}
      description={`Step ${step + 1} of 5 · Local-first, DPAPI encrypted, 0-token replay ready.`}
      footer={
        <>
          {step > 0 && (
            <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          )}
          <Button variant="secondary" onClick={handleFinish} loading={busy}>
            {step === 4 ? "Launch Glide" : "Skip Setup"}
          </Button>
          {step < 4 && (
            <Button
              onClick={() => setStep((s) => s + 1)}
              disabled={step === 3 && recoveryBundle !== null && !recoveryConfirmed}
            >
              Next
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4 text-xs">
        {step === 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <div className="mt-2 font-semibold text-zinc-100">Windows DPAPI Vault</div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Data stays on your PC. Blind autofill injects credentials without exposing secrets to AI.
                </p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                <div className="mt-2 font-semibold text-zinc-100">0-Token Replay</div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Cold runs compile Patchright JS + XHR/GraphQL APIs into SQLite for \$0 replays.
                </p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
                <Globe className="h-4 w-4 text-violet-400" />
                <div className="mt-2 font-semibold text-zinc-100">Stealth & AdBlock</div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Isolated 1440×900 non-focus-stealing contexts with built-in ad & tracker shield.
                </p>
              </div>
            </div>
            <Input
              label="Operator / Workspace Name (Optional)"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Ops-Workstation"
            />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <p className="text-zinc-400">
              Detected local Chromium browsers. Import bookmarks into Glide&apos;s omnibox search.
            </p>
            {browsers.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800 p-4 text-center text-zinc-500">
                No local Chrome, Edge, or Brave profiles detected. You can continue directly.
              </div>
            ) : (
              <div className="space-y-2">
                {browsers.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="font-semibold text-zinc-100">{b.name}</div>
                      <div className="text-[11px] text-zinc-400">
                        {b.bookmarkCount} bookmarks detected
                      </div>
                    </div>
                    {importedBrowsers[b.id] !== undefined ? (
                      <Badge tone="emerald">
                        Imported {importedBrowsers[b.id]}
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy}
                        onClick={() => void handleImportBrowser(b.id)}
                      >
                        Import Bookmarks
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="AI Provider"
                value={provider}
                onChange={(e) => {
                  const p = e.target.value as LlmProvider;
                  setProvider(p);
                  setKeySaved(false);
                  if (p === "ollama") setModel("qwen2.5:7b");
                  else if (p === "lmstudio") setModel("local-model");
                  else if (p === "openai") setModel("gpt-4o-mini");
                  else if (p === "gemini") setModel("gemini-2.5-flash");
                  else if (p === "anthropic") setModel("claude-3-5-sonnet-latest");
                  else if (p === "openrouter") setModel("anthropic/claude-3.5-sonnet");
                  else if (p === "deepseek") setModel("deepseek-chat");
                }}
                options={[
                  { value: "ollama", label: "Ollama (Local Offline)" },
                  { value: "lmstudio", label: "LM Studio (Local Offline)" },
                  { value: "openai", label: "OpenAI (BYOK)" },
                  { value: "gemini", label: "Google Gemini (BYOK)" },
                  { value: "anthropic", label: "Anthropic Claude (BYOK)" },
                  { value: "openrouter", label: "OpenRouter (BYOK)" },
                  { value: "deepseek", label: "DeepSeek (BYOK)" },
                ]}
              />
              <Input
                label="Default Model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            </div>
            {provider !== "ollama" && provider !== "lmstudio" && (
              <Input
                label="API Key (DPAPI Encrypted)"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-... or AIza..."
              />
            )}
            <div className="flex items-center justify-between">
              <Button
                size="sm"
                loading={busy}
                onClick={() => void handleSaveProvider()}
              >
                {keySaved ? "Saved ✓" : "Save Provider"}
              </Button>
              {keySaved && (
                <Badge tone="emerald">
                  <CheckCircle2 className="h-3 w-3" /> Ready
                </Badge>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <p className="text-zinc-400">
              Generate a 12-word recovery key for your local Windows DPAPI vault and save it offline.
            </p>
            <Button
              icon={<KeyRound className="h-3.5 w-3.5" />}
              loading={busy}
              onClick={() => void handleGenerateRecovery()}
            >
              {recoveryBundle ? "Regenerate & Download Key" : "Generate & Download Recovery Key (.txt)"}
            </Button>

            {recoveryBundle && (
              <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3">
                <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-cyan-200">
                  {recoveryBundle.words.map((w, idx) => (
                    <div key={`${w}-${idx}`} className="rounded bg-zinc-900 px-2 py-1">
                      <span className="text-zinc-500">{idx + 1}.</span> {w}
                    </div>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recoveryConfirmed}
                    onChange={(e) => setRecoveryConfirmed(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                  />
                  I stored my recovery key somewhere safe
                </label>
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <p className="text-zinc-400">
              Install the <code className="text-cyan-300">glide-browser</code> skill into your local coding agents so they can invoke <code className="text-cyan-300">glide.exe mcp</code> or <code className="text-cyan-300">glide.exe exec</code>.
            </p>
            {agents.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800 p-4 text-center text-zinc-500">
                No local ~/.claude, ~/.codex, ~/.cursor, or Hermes folders detected.
              </div>
            ) : (
              <div className="space-y-2">
                {agents.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <Terminal className="h-4 w-4 text-cyan-400" />
                      <div>
                        <div className="font-semibold text-zinc-100">{a.name}</div>
                        <div className="font-mono text-[10px] text-zinc-500">{a.configDir}</div>
                      </div>
                    </div>
                    {a.installed ? (
                      <Badge tone="emerald">Installed</Badge>
                    ) : (
                      <Button
                        size="sm"
                        icon={<Download className="h-3.5 w-3.5" />}
                        loading={busy}
                        onClick={() => void handleInstallAgent(a.id)}
                      >
                        Install Skill
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {statusMsg && (
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-[11px] text-cyan-200">
            {statusMsg}
          </div>
        )}
      </div>
    </Modal>
  );
}
