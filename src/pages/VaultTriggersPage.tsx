import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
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
  type AuditLog,
  type ByokKeySummary,
  type CredentialAccessPolicy,
  type CredentialSummary,
  type LlmProvider,
  type MemoryEntry,
  type RotateCredentialResult,
  type TriggerSettings,
} from "@/lib/tauri-bridge";

interface VaultTriggersPageProps {
  credentials: CredentialSummary[];
  byokKeys: ByokKeySummary[];
  auditLogs: AuditLog[];
  triggerSettings: TriggerSettings | null;
  onRefresh: () => void;
}

export function VaultTriggersPage({
  credentials,
  byokKeys,
  auditLogs,
  triggerSettings,
  onRefresh,
}: VaultTriggersPageProps) {
  const [credModalOpen, setCredModalOpen] = useState(false);
  const [domain, setDomain] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [label, setLabel] = useState("");
  const [accessPolicy, setAccessPolicy] = useState<CredentialAccessPolicy>("allow");
  const [totpSecret, setTotpSecret] = useState("");
  const [rotateTarget, setRotateTarget] = useState<CredentialSummary | null>(null);
  const [rotateFetchOtp, setRotateFetchOtp] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [rotateResult, setRotateResult] = useState<RotateCredentialResult | null>(null);
  const [rotateError, setRotateError] = useState<string | null>(null);
  const [copiedRotatedPw, setCopiedRotatedPw] = useState(false);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvContent, setCsvContent] = useState("");
  const [csvMessage, setCsvMessage] = useState<string | null>(null);

  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [provider, setProvider] = useState<LlmProvider>("openai");
  const [apiKey, setApiKey] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [defaultModel, setDefaultModel] = useState("");

  const [mcpEnabled, setMcpEnabled] = useState(triggerSettings?.mcpEnabled ?? true);
  const [mcpHost, setMcpHost] = useState(triggerSettings?.mcpHost ?? "127.0.0.1");
  const [mcpPort, setMcpPort] = useState(String(triggerSettings?.mcpPort ?? 41920));
  const [telegramEnabled, setTelegramEnabled] = useState(
    triggerSettings?.telegramEnabled ?? false,
  );
  const [telegramChatId, setTelegramChatId] = useState(
    triggerSettings?.telegramAllowedChatId ?? "",
  );
  const [telegramToken, setTelegramToken] = useState("");
  const [slackEnabled, setSlackEnabled] = useState(
    triggerSettings?.slackEnabled ?? false,
  );
  const [slackAppToken, setSlackAppToken] = useState("");
  const [slackBotToken, setSlackBotToken] = useState("");
  const [discordEnabled, setDiscordEnabled] = useState(
    triggerSettings?.discordEnabled ?? false,
  );
  const [discordChannelId, setDiscordChannelId] = useState(
    triggerSettings?.discordAllowedChannelId ?? "",
  );
  const [discordBotToken, setDiscordBotToken] = useState("");
  const [imapEnabled, setImapEnabled] = useState(triggerSettings?.imapEnabled ?? false);
  const [imapHost, setImapHost] = useState(triggerSettings?.imapHost ?? "");
  const [imapPort, setImapPort] = useState(String(triggerSettings?.imapPort ?? 993));
  const [imapUsername, setImapUsername] = useState(triggerSettings?.imapUsername ?? "");
  const [imapPassword, setImapPassword] = useState("");
  const [copiedMcp, setCopiedMcp] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [syncPassphrase, setSyncPassphrase] = useState("");
  const [syncBundleJson, setSyncBundleJson] = useState("");
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [memoryQuery, setMemoryQuery] = useState("");
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [memoryScope, setMemoryScope] = useState("global");
  const [memoryContent, setMemoryContent] = useState("");
  const [memorySaving, setMemorySaving] = useState(false);

  const loadMemories = useCallback(async (query: string) => {
    try {
      const list = query.trim()
        ? await tauriBridge.searchMemories(query, 30)
        : await tauriBridge.listMemories();
      setMemories(list);
    } catch {
      // Ignore outside Tauri runtime
    }
  }, []);

  useEffect(() => {
    void loadMemories("");
  }, [loadMemories]);

  useEffect(() => {
    if (!triggerSettings) return;
    setMcpEnabled(triggerSettings.mcpEnabled);
    setMcpHost(triggerSettings.mcpHost);
    setMcpPort(String(triggerSettings.mcpPort));
    setTelegramEnabled(triggerSettings.telegramEnabled);
    setTelegramChatId(triggerSettings.telegramAllowedChatId ?? "");
    setSlackEnabled(triggerSettings.slackEnabled);
    setDiscordEnabled(triggerSettings.discordEnabled);
    setDiscordChannelId(triggerSettings.discordAllowedChannelId ?? "");
    setImapEnabled(triggerSettings.imapEnabled);
    setImapHost(triggerSettings.imapHost ?? "");
    setImapPort(String(triggerSettings.imapPort || 993));
    setImapUsername(triggerSettings.imapUsername ?? "");
  }, [triggerSettings]);

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        "glide-http": {
          url: `http://${mcpHost}:${mcpPort}/mcp`,
          transport: "http",
        },
        "glide-stdio": {
          command: "glide.exe",
          args: ["mcp"],
        },
      },
    },
    null,
    2,
  );

  const handleSaveCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    await tauriBridge.saveCredential({
      domain,
      username,
      password,
      label: label.trim() || null,
      accessPolicy,
      totpSecret: totpSecret.trim() || null,
    });
    setPassword("");
    setDomain("");
    setUsername("");
    setLabel("");
    setAccessPolicy("allow");
    setTotpSecret("");
    setCredModalOpen(false);
    onRefresh();
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setCsvMessage(null);
    try {
      const count = await tauriBridge.importCredentialsCsv(csvContent);
      setCsvMessage(`Encrypted & imported ${count} credential(s) into DPAPI Vault.`);
      setCsvContent("");
      onRefresh();
    } catch (err) {
      setCsvMessage(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSaveByokKey = async (e: React.FormEvent) => {
    e.preventDefault();
    await tauriBridge.saveByokKey({
      provider,
      apiKey,
      endpoint: endpoint.trim() || undefined,
      defaultModel: defaultModel.trim() || undefined,
    });
    setApiKey("");
    setEndpoint("");
    setDefaultModel("");
    setKeyModalOpen(false);
    onRefresh();
  };

  const handleSaveTriggers = async (e: React.FormEvent) => {
    e.preventDefault();
    await tauriBridge.saveTriggerSettings({
      mcpHost,
      mcpPort: Number(mcpPort) || 41920,
      mcpEnabled,
      telegramEnabled,
      telegramAllowedChatId: telegramChatId.trim() || null,
      hasTelegramToken: triggerSettings?.hasTelegramToken ?? false,
      telegramBotToken: telegramToken.trim() || null,
      slackEnabled,
      hasSlackTokens: triggerSettings?.hasSlackTokens ?? false,
      slackAppToken: slackAppToken.trim() || null,
      slackBotToken: slackBotToken.trim() || null,
      discordEnabled,
      hasDiscordToken: triggerSettings?.hasDiscordToken ?? false,
      discordAllowedChannelId: discordChannelId.trim() || null,
      discordBotToken: discordBotToken.trim() || null,
      imapEnabled,
      imapHost: imapHost.trim() || null,
      imapPort: Number(imapPort) || 993,
      imapUsername: imapUsername.trim() || null,
      hasImapPassword: triggerSettings?.hasImapPassword ?? false,
      imapPassword: imapPassword.trim() || null,
    });
    setTelegramToken("");
    setSlackAppToken("");
    setSlackBotToken("");
    setDiscordBotToken("");
    setImapPassword("");
    setStatusMsg("Trigger settings encrypted & saved.");
    onRefresh();
  };

  const handleExportSync = async () => {
    setSyncStatus(null);
    try {
      const json = await tauriBridge.exportSyncBundle(syncPassphrase);
      setSyncBundleJson(json);
      setSyncStatus("Exported Argon2id + XChaCha20-Poly1305 encrypted sync bundle.");
      onRefresh();
    } catch (err) {
      setSyncStatus(err instanceof Error ? err.message : String(err));
    }
  };

  const handleImportSync = async () => {
    setSyncStatus(null);
    try {
      const sum = await tauriBridge.importSyncBundle(syncBundleJson, syncPassphrase);
      setSyncStatus(
        `Merged ${sum.profilesMerged} profiles, ${sum.workflowsMerged} routines, ${sum.credentialsMerged} logins, ${sum.memoriesMerged} memories.`,
      );
      await loadMemories(memoryQuery);
      onRefresh();
    } catch (err) {
      setSyncStatus(err instanceof Error ? err.message : String(err));
    }
  };

  const copyMcpConfig = async () => {
    await navigator.clipboard.writeText(mcpSnippet);
    setCopiedMcp(true);
    setTimeout(() => setCopiedMcp(false), 1800);
  };

  const openMemoryEditor = async (scope: string) => {
    setMemoryScope(scope);
    try {
      const text = await tauriBridge.readMemory(scope);
      setMemoryContent(text);
    } catch {
      setMemoryContent("");
    }
    setMemoryModalOpen(true);
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemorySaving(true);
    try {
      await tauriBridge.writeMemory(memoryScope, memoryContent);
      setMemoryModalOpen(false);
      await loadMemories(memoryQuery);
    } finally {
      setMemorySaving(false);
    }
  };

  const memoryColumns: DataColumn<MemoryEntry>[] = [
    {
      key: "scope",
      header: "Scope",
      render: (m) => (
        <Badge tone={m.scope === "global" ? "cyan" : "neutral"}>{m.scope}.md</Badge>
      ),
    },
    {
      key: "title",
      header: "Title",
      render: (m) => <span className="font-medium text-zinc-200">{m.title}</span>,
    },
    {
      key: "preview",
      header: "Preview",
      render: (m) => (
        <span className="block max-w-md truncate text-zinc-400">
          {m.contentPreview || "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (m) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Edit ${m.scope}.md`}
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => void openMemoryEditor(m.scope)}
          />
          {m.scope !== "global" && (
            <Button
              size="sm"
              variant="danger"
              aria-label={`Delete ${m.scope}.md`}
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={async () => {
                await tauriBridge.deleteMemory(m.scope);
                await loadMemories(memoryQuery);
              }}
            />
          )}
        </div>
      ),
    },
  ];

  const credColumns: DataColumn<CredentialSummary>[] = [
    {
      key: "domain",
      header: "Domain",
      render: (c) => (
        <div>
          <div className="font-semibold text-zinc-100">{c.domain}</div>
          {c.label && <div className="text-[10px] text-zinc-500">{c.label}</div>}
        </div>
      ),
    },
    {
      key: "username",
      header: "Username / Email",
      render: (c) => <span className="font-mono text-zinc-300">{c.username}</span>,
    },
    {
      key: "secret",
      header: "Policy & Protection",
      render: (c) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="emerald" dot>
            DPAPI
          </Badge>
          {c.hasTotp && (
            <Badge tone="violet">2FA TOTP</Badge>
          )}
          <Badge
            tone={
              c.accessPolicy === "ask_first"
                ? "amber"
                : c.accessPolicy === "blocked"
                  ? "rose"
                  : "cyan"
            }
          >
            {c.accessPolicy === "ask_first"
              ? "Ask first"
              : c.accessPolicy === "blocked"
                ? "Blocked"
                : "Allow"}
          </Badge>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (c) => (
        <div className="flex justify-end gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Rotate password for ${c.domain}`}
            title="Rotate Password (HITL + Email OTP)"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => {
              setRotateTarget(c);
              setRotateResult(null);
              setRotateError(null);
              setCopiedRotatedPw(false);
            }}
          >
            Rotate
          </Button>
          <Button
            size="sm"
            variant="danger"
            aria-label={`Delete credential for ${c.domain}`}
            icon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={async () => {
              await tauriBridge.deleteCredential(c.id);
              onRefresh();
            }}
          />
        </div>
      ),
    },
  ];

  const byokColumns: DataColumn<ByokKeySummary>[] = [
    {
      key: "provider",
      header: "Provider",
      render: (k) => (
        <Badge tone="cyan" className="uppercase">
          {k.provider}
        </Badge>
      ),
    },
    {
      key: "model",
      header: "Default Model",
      render: (k) => <span className="font-mono text-zinc-200">{k.defaultModel}</span>,
    },
    {
      key: "hint",
      header: "Key Hint",
      render: (k) => <span className="font-mono text-zinc-400">{k.maskedHint}</span>,
    },
    {
      key: "actions",
      header: "Remove",
      align: "right",
      render: (k) => (
        <Button
          size="sm"
          variant="danger"
          aria-label={`Delete ${k.provider} key`}
          icon={<Trash2 className="h-3.5 w-3.5" />}
          onClick={async () => {
            await tauriBridge.deleteByokKey(k.provider);
            onRefresh();
          }}
        />
      ),
    },
  ];

  const auditColumns: DataColumn<AuditLog>[] = [
    {
      key: "time",
      header: "Timestamp",
      render: (a) => (
        <span className="font-mono text-[11px] text-zinc-400">
          {new Date(a.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      render: (a) => <Badge tone="neutral">{a.actor}</Badge>,
    },
    {
      key: "action",
      header: "Action",
      render: (a) => (
        <Badge tone={a.action.includes("decrypt") ? "amber" : "cyan"}>
          {a.action}
        </Badge>
      ),
    },
    {
      key: "target",
      header: "Target",
      render: (a) => <span className="font-mono text-zinc-200">{a.target}</span>,
    },
    {
      key: "details",
      header: "Details",
      render: (a) => <span className="text-zinc-400">{a.details ?? "—"}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card
          title={
            <span className="inline-flex items-center gap-2">
              <Lock className="h-4 w-4 text-emerald-400" />
              Blind Autofill Credential Vault
            </span>
          }
          subtitle="Encrypted via Windows DPAPI. Plaintext passwords never enter LLM prompts or sidecar logs."
          actions={
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Upload className="h-3.5 w-3.5" />}
                onClick={() => {
                  setCsvMessage(null);
                  setCsvModalOpen(true);
                }}
              >
                Import CSV
              </Button>
              <Button
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setCredModalOpen(true)}
              >
                Add Login
              </Button>
            </div>
          }
        >
          <DataTable
            caption="DPAPI encrypted site credentials"
            columns={credColumns}
            rows={credentials}
            rowKey={(c) => c.id}
            maxHeightClass="max-h-64"
            emptyMessage="No site logins stored. Add one to enable // AUTOFILL:<domain>."
          />
        </Card>

        <Card
          title={
            <span className="inline-flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-cyan-400" />
              BYOK API Keys (DPAPI)
            </span>
          }
          subtitle="Bring your own OpenAI, Gemini, or Anthropic key. Local Ollama requires no key."
          actions={
            <Button
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setKeyModalOpen(true)}
            >
              Add Key
            </Button>
          }
        >
          <DataTable
            caption="BYOK LLM provider keys"
            columns={byokColumns}
            rows={byokKeys}
            rowKey={(k) => k.provider}
            maxHeightClass="max-h-64"
            emptyMessage="No BYOK cloud keys saved. Local Ollama remains available offline."
          />
        </Card>
      </div>

      <Card
        title={
          <span className="inline-flex items-center gap-2">
            <Radio className="h-4 w-4 text-violet-400" />
            MCP Server (127.0.0.1:41920) & Telegram Bot Triggers
          </span>
        }
        subtitle="Connect Claude Desktop / Cursor / IDE clients over local JSON-RPC 2.0 or trigger routines remotely via Telegram."
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={handleSaveTriggers} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="MCP Host"
                value={mcpHost}
                onChange={(e) => setMcpHost(e.target.value)}
              />
              <Input
                label="MCP Port"
                value={mcpPort}
                onChange={(e) => setMcpPort(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={mcpEnabled}
                onChange={(e) => setMcpEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
              />
              Enable Local HTTP MCP Server (list_profiles, run_task, replay_workflow)
            </label>

            <div className="border-t border-zinc-800 pt-3 space-y-3">
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={telegramEnabled}
                  onChange={(e) => setTelegramEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Enable Telegram Bot Long-Polling Trigger
              </label>
              <Input
                label="Telegram Bot Token (DPAPI Encrypted)"
                type="password"
                value={telegramToken}
                onChange={(e) => setTelegramToken(e.target.value)}
                placeholder={
                  triggerSettings?.hasTelegramToken
                    ? "•••••••• (stored in DPAPI — enter to replace)"
                    : "123456:ABC-DEF..."
                }
              />
              <Input
                label="Allowed Telegram Chat ID (Recommended)"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="e.g. 987654321"
                hint="Restricts remote command execution to your personal Telegram chat ID."
              />
            </div>

            <div className="border-t border-zinc-800 pt-3 space-y-3">
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={slackEnabled}
                  onChange={(e) => setSlackEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Enable Slack Socket Mode (Outbound WSS + Interactive HITL Buttons)
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  label="Slack App Token (xapp-)"
                  type="password"
                  value={slackAppToken}
                  onChange={(e) => setSlackAppToken(e.target.value)}
                  placeholder={triggerSettings?.hasSlackTokens ? "••••••••" : "xapp-1-..."}
                />
                <Input
                  label="Slack Bot Token (xoxb-)"
                  type="password"
                  value={slackBotToken}
                  onChange={(e) => setSlackBotToken(e.target.value)}
                  placeholder={triggerSettings?.hasSlackTokens ? "••••••••" : "xoxb-..."}
                />
              </div>
            </div>

            <div className="border-t border-zinc-800 pt-3 space-y-3">
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={discordEnabled}
                  onChange={(e) => setDiscordEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Enable Discord Gateway Bot (Outbound WSS · !glide / /glide)
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  label="Discord Bot Token"
                  type="password"
                  value={discordBotToken}
                  onChange={(e) => setDiscordBotToken(e.target.value)}
                  placeholder={triggerSettings?.hasDiscordToken ? "••••••••" : "Bot token"}
                />
                <Input
                  label="Allowed Channel ID (Optional)"
                  value={discordChannelId}
                  onChange={(e) => setDiscordChannelId(e.target.value)}
                  placeholder="Channel ID"
                />
              </div>
            </div>

            <div className="border-t border-zinc-800 pt-3 space-y-3">
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={imapEnabled}
                  onChange={(e) => setImapEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Enable IMAPS Email OTP Listener (Auto-reads 6-8 digit verification codes)
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  label="IMAP Host"
                  value={imapHost}
                  onChange={(e) => setImapHost(e.target.value)}
                  placeholder="imap.gmail.com"
                />
                <Input
                  label="IMAP Port"
                  value={imapPort}
                  onChange={(e) => setImapPort(e.target.value)}
                  placeholder="993"
                />
                <Input
                  label="IMAP Username / Email"
                  value={imapUsername}
                  onChange={(e) => setImapUsername(e.target.value)}
                  placeholder="bot@example.com"
                />
                <Input
                  label="IMAP App Password"
                  type="password"
                  value={imapPassword}
                  onChange={(e) => setImapPassword(e.target.value)}
                  placeholder={triggerSettings?.hasImapPassword ? "••••••••" : "App password"}
                />
              </div>
            </div>

            {statusMsg && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                {statusMsg}
              </div>
            )}

            <Button type="submit">Save Trigger Config</Button>
          </form>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-300">
                Copy-Paste MCP Client Config
              </span>
              <Button
                size="sm"
                variant="secondary"
                icon={
                  copiedMcp ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )
                }
                onClick={copyMcpConfig}
              >
                {copiedMcp ? "Copied" : "Copy JSON"}
              </Button>
            </div>
            <pre className="rounded-lg border border-zinc-800 bg-zinc-950 p-3.5 font-mono text-[11px] text-cyan-200 overflow-x-auto">
              {mcpSnippet}
            </pre>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-[11px] text-zinc-400 space-y-1.5">
              <div className="font-semibold text-zinc-200">CLI, Webhook & Telegram:</div>
              <div className="font-mono text-[10px] text-cyan-300">
                glide.exe exec &quot;...&quot; --profile default --guard · glide.exe repl · glide.exe mcp
              </div>
              <div className="font-mono text-[10px] text-violet-300">
                POST http://{mcpHost}:{mcpPort}/webhook/trigger
              </div>
              <div>
                <code className="text-cyan-300">/profiles</code> ·{" "}
                <code className="text-cyan-300">/routines</code> ·{" "}
                <code className="text-cyan-300">/replay &lt;id&gt;</code> ·{" "}
                <code className="text-cyan-300">/approve &lt;id&gt;</code> ·{" "}
                <code className="text-cyan-300">/deny &lt;id&gt;</code>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Card
        title={
          <span className="inline-flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-cyan-400" />
            Local Markdown + SQLite FTS5 Memory
          </span>
        }
        subtitle="Human-editable .md context indexed with FTS5 BM25 and automatically injected into cold exploration & self-healing."
        actions={
          <Button
            size="sm"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => {
              setMemoryScope("");
              setMemoryContent("# Site Memory\n\n- ");
              setMemoryModalOpen(true);
            }}
          >
            New Memory
          </Button>
        }
      >
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-56">
            <Input
              label="FTS5 Full-Text Search"
              value={memoryQuery}
              onChange={(e) => {
                const next = e.target.value;
                setMemoryQuery(next);
                void loadMemories(next);
              }}
              placeholder="Search site quirks, selectors, or global rules..."
            />
          </div>
          <Button
            variant="secondary"
            icon={<Search className="h-3.5 w-3.5" />}
            onClick={() => void loadMemories(memoryQuery)}
          >
            Search
          </Button>
        </div>
        <DataTable
          caption="Indexed Markdown memories"
          columns={memoryColumns}
          rows={memories}
          rowKey={(m) => m.scope}
          maxHeightClass="max-h-60"
          emptyMessage="No matching Markdown memory files."
        />
      </Card>

      <Card
        title="Zero-Knowledge Cross-Device E2EE Sync"
        subtitle="Argon2id + XChaCha20-Poly1305 encrypted export/import across Windows, macOS, and headless Linux daemons — no cloud custody."
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-56">
              <Input
                label="Sync Passphrase (min 8 chars)"
                type="password"
                value={syncPassphrase}
                onChange={(e) => setSyncPassphrase(e.target.value)}
                placeholder="Enter strong E2EE passphrase"
              />
            </div>
            <Button variant="secondary" onClick={() => void handleExportSync()}>
              Export E2EE Bundle
            </Button>
            <Button onClick={() => void handleImportSync()}>
              Decrypt &amp; Merge Bundle
            </Button>
          </div>
          <Textarea
            label="Encrypted .glide-sync Bundle JSON"
            rows={4}
            className="font-mono text-[11px]"
            value={syncBundleJson}
            onChange={(e) => setSyncBundleJson(e.target.value)}
            placeholder='{"version":1,"kdf":"argon2id","cipher":"xchacha20poly1305",...}'
          />
          {syncStatus && (
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
              {syncStatus}
            </div>
          )}
        </div>
      </Card>

      <Card
        title="Credential & Trigger Audit Log"
        subtitle="Immutable SQLite log of every DPAPI decrypt, blind autofill turn, MCP call, and Telegram command."
      >
        <DataTable
          caption="Security audit log"
          columns={auditColumns}
          rows={auditLogs}
          rowKey={(a) => String(a.id)}
          maxHeightClass="max-h-72"
        />
      </Card>

      <Modal
        open={credModalOpen}
        onClose={() => setCredModalOpen(false)}
        title="Store Encrypted Site Credential"
        description="Encrypted immediately with Windows CryptProtectData before writing to SQLite."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCredModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="cred-form">
              Encrypt & Save
            </Button>
          </>
        }
      >
        <form id="cred-form" onSubmit={handleSaveCredential} className="space-y-3.5">
          <Input
            label="Domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="github.com"
            required
          />
          <Input
            label="Username / Email"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Input
            label="Label (Optional)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Work account"
          />
          <Input
            label="2FA TOTP Secret (Optional Base32 / otpauth://)"
            type="password"
            value={totpSecret}
            onChange={(e) => setTotpSecret(e.target.value)}
            placeholder="JBSWY3DPEHPK3PXP"
          />
          <Select
            label="Site Access Policy"
            value={accessPolicy}
            onChange={(e) => setAccessPolicy(e.target.value as CredentialAccessPolicy)}
            options={[
              { value: "allow", label: "Allow (Blind Autofill automatically)" },
              { value: "ask_first", label: "Ask first (Require HITL approval before DPAPI decrypt)" },
              { value: "blocked", label: "Blocked (Never autofill for agents)" },
            ]}
          />
        </form>
      </Modal>

      <Modal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        title="One-Click Password Manager Import (CSV)"
        description="Import Chrome, 1Password, or Bitwarden CSV exports directly into Windows DPAPI Vault."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCsvModalOpen(false)}>
              Close
            </Button>
            <Button type="submit" form="csv-import-form">
              Encrypt & Import
            </Button>
          </>
        }
      >
        <form id="csv-import-form" onSubmit={handleImportCsv} className="space-y-3.5">
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-zinc-300">Select CSV File (Optional)</span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then((txt) => setCsvContent(txt));
              }}
              className="block w-full text-xs text-zinc-300 file:mr-3 file:rounded-md file:border file:border-zinc-700 file:bg-zinc-800 file:px-3 file:py-1.5 file:text-xs file:text-zinc-200"
            />
          </label>
          <Textarea
            label="Or Paste CSV Content"
            rows={7}
            className="font-mono text-[11px]"
            value={csvContent}
            onChange={(e) => setCsvContent(e.target.value)}
            placeholder="name,url,username,password&#10;GitHub,https://github.com,user@example.com,..."
            required
          />
          {csvMessage && (
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
              {csvMessage}
            </div>
          )}
        </form>
      </Modal>

      <Modal
        open={keyModalOpen}
        onClose={() => setKeyModalOpen(false)}
        title="Store BYOK Provider Key"
        description="Encrypted with Windows DPAPI and loaded only on demand by Rust."
        footer={
          <>
            <Button variant="ghost" onClick={() => setKeyModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="byok-form">
              Encrypt & Save
            </Button>
          </>
        }
      >
        <form id="byok-form" onSubmit={handleSaveByokKey} className="space-y-3.5">
          <Select
            label="Provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value as LlmProvider)}
            options={[
              { value: "openai", label: "OpenAI" },
              { value: "gemini", label: "Google Gemini" },
              { value: "anthropic", label: "Anthropic" },
              { value: "openrouter", label: "OpenRouter" },
              { value: "deepseek", label: "DeepSeek" },
              { value: "groq", label: "Groq" },
              { value: "cohere", label: "Cohere" },
              { value: "mistral", label: "Mistral" },
              { value: "perplexity", label: "Perplexity" },
              { value: "xai", label: "xAI" },
              { value: "together", label: "Together AI" },
            ]}
          />
          <Input
            label="API Key"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            required
          />
          <Input
            label="Custom Base Endpoint (Optional)"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder="Leave blank for official OpenAI-compatible URL"
          />
          <Input
            label="Default Model (Optional)"
            value={defaultModel}
            onChange={(e) => setDefaultModel(e.target.value)}
            placeholder="e.g. gpt-4o-mini or gemini-2.5-flash"
          />
        </form>
      </Modal>

      <Modal
        open={memoryModalOpen}
        onClose={() => setMemoryModalOpen(false)}
        title={memoryScope ? `Edit Memory: ${memoryScope}.md` : "Create Site Memory"}
        description="Saved to %LOCALAPPDATA%\\Glide\\memory\\<scope>.md and indexed in SQLite FTS5."
        footer={
          <>
            <Button variant="ghost" onClick={() => setMemoryModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="memory-form" loading={memorySaving}>
              Save Memory
            </Button>
          </>
        }
      >
        <form id="memory-form" onSubmit={handleSaveMemory} className="space-y-3.5">
          <Input
            label="Scope (global or domain)"
            value={memoryScope}
            onChange={(e) => setMemoryScope(e.target.value)}
            placeholder="github.com"
            required
          />
          <Textarea
            label="Markdown Notes"
            rows={8}
            className="font-mono text-[11px]"
            value={memoryContent}
            onChange={(e) => setMemoryContent(e.target.value)}
            required
          />
        </form>
      </Modal>

      <Modal
        open={rotateTarget !== null}
        onClose={() => setRotateTarget(null)}
        title={rotateTarget ? `Rotate Password: ${rotateTarget.domain}` : "Rotate Password"}
        description="Generates a 20-char CSPRNG password, encrypts via DPAPI, and logs vault_rotate."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRotateTarget(null)}>
              Close
            </Button>
            {!rotateResult && rotateTarget && (
              <Button
                loading={rotating}
                onClick={async () => {
                  setRotating(true);
                  setRotateError(null);
                  try {
                    const res = await tauriBridge.rotateCredential(
                      rotateTarget.id,
                      rotateFetchOtp,
                    );
                    setRotateResult(res);
                    onRefresh();
                  } catch (err) {
                    setRotateError(err instanceof Error ? err.message : String(err));
                  } finally {
                    setRotating(false);
                  }
                }}
              >
                Confirm Rotate Now
              </Button>
            )}
          </>
        }
      >
        {rotateTarget && (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2">
              <div className="font-semibold text-zinc-200">{rotateTarget.domain}</div>
              <div className="font-mono text-[11px] text-zinc-400">
                {rotateTarget.username}
              </div>
            </div>

            {!rotateResult && (
              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rotateFetchOtp}
                  onChange={(e) => setRotateFetchOtp(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
                />
                Check IMAPS inbox for emailed verification code during rotation
              </label>
            )}

            {rotateError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">
                {rotateError}
              </div>
            )}

            {rotateResult && (
              <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                <div className="font-semibold text-emerald-300">
                  DPAPI credential rotated & encrypted
                </div>
                <div className="flex items-center justify-between gap-2 rounded bg-zinc-950 px-2.5 py-1.5 font-mono text-[11px] text-zinc-100">
                  <span className="truncate">{rotateResult.generatedPassword}</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={
                      copiedRotatedPw ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )
                    }
                    onClick={async () => {
                      await navigator.clipboard.writeText(rotateResult.generatedPassword);
                      setCopiedRotatedPw(true);
                      setTimeout(() => setCopiedRotatedPw(false), 1800);
                    }}
                  >
                    {copiedRotatedPw ? "Copied" : "Copy"}
                  </Button>
                </div>
                {rotateResult.emailOtpCode && (
                  <div className="text-[11px] text-cyan-300">
                    Fetched Emailed OTP Code:{" "}
                    <span className="font-mono font-bold">
                      {rotateResult.emailOtpCode}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
