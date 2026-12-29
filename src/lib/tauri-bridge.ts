import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export type LlmProvider =
  | "openai"
  | "gemini"
  | "anthropic"
  | "openrouter"
  | "deepseek"
  | "lmstudio"
  | "ollama"
  | "groq"
  | "cohere"
  | "mistral"
  | "perplexity"
  | "xai"
  | "together";
export type SafetyMode = "autonomous" | "guard";
export type GraphicsMode = "auto" | "hardware" | "swiftshader" | "software";

export interface EngineStatus {
  ready: boolean;
  source:
    | "cloakbrowser"
    | "chrome_for_testing"
    | "chromium"
    | "brave"
    | "system_edge"
    | "system_chrome"
    | "missing";
  executablePath: string | null;
  engineDir: string;
  version?: string | null;
  abpAvailable?: boolean;
  abpEndpoint?: string | null;
}

export interface EngineProgressEvent {
  stage: string;
  percent: number;
  message: string;
}

export interface Profile {
  id: string;
  name: string;
  proxyUrl: string | null;
  headless: boolean;
  hiddenDesktop: boolean;
  userAgent: string | null;
  safetyMode: SafetyMode;
  graphicsMode: GraphicsMode;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface UpsertProfileInput {
  id?: string;
  name: string;
  proxyUrl?: string | null;
  headless: boolean;
  hiddenDesktop?: boolean;
  userAgent?: string | null;
  safetyMode?: SafetyMode;
  graphicsMode?: GraphicsMode;
}

export interface Workflow {
  id: string;
  name: string;
  prompt: string;
  profileId: string;
  startUrl: string;
  cachedJsScript: string | null;
  capturedApiJson: string | null;
  apiPromoted: boolean;
  lastDurationMs: number | null;
  cronSchedule: string | null;
  enabled: boolean;
  safetyMode: SafetyMode;
  tokensSaved: number;
  lastRunAt: string | null;
  lastStatus: string | null;
  createdAt: string;
}

export interface UpsertWorkflowInput {
  id?: string;
  name: string;
  prompt: string;
  profileId: string;
  startUrl: string;
  cachedJsScript?: string | null;
  capturedApiJson?: string | null;
  cronSchedule?: string | null;
  enabled: boolean;
  safetyMode?: SafetyMode;
}

export interface MemoryEntry {
  scope: string;
  title: string;
  filePath: string;
  contentPreview: string;
  updatedAt: string;
}

export interface HitlRequestEvent {
  approvalId: string;
  runId: string;
  actionSummary: string;
  matchedKeywords: string[];
  targetUrl: string;
  requestedAt: string;
}

export type CredentialAccessPolicy = "allow" | "ask_first" | "blocked";

export interface CredentialSummary {
  id: string;
  domain: string;
  username: string;
  label: string | null;
  accessPolicy: CredentialAccessPolicy;
  hasTotp: boolean;
  updatedAt: string;
}

export interface SaveCredentialInput {
  id?: string;
  domain: string;
  username: string;
  password: string;
  label?: string | null;
  accessPolicy?: CredentialAccessPolicy;
  totpSecret?: string | null;
}

export interface RotateCredentialResult {
  summary: CredentialSummary;
  generatedPassword: string;
  emailOtpCode: string | null;
}

export interface ByokKeySummary {
  provider: LlmProvider;
  endpoint: string;
  defaultModel: string;
  maskedHint: string;
  updatedAt: string;
}

export interface SaveByokKeyInput {
  provider: LlmProvider;
  apiKey: string;
  endpoint?: string;
  defaultModel?: string;
}

export interface AuditLog {
  id: number;
  actor: string;
  action: string;
  target: string;
  details: string | null;
  createdAt: string;
}

export interface TriggerSettings {
  mcpHost: string;
  mcpPort: number;
  mcpEnabled: boolean;
  telegramEnabled: boolean;
  telegramAllowedChatId: string | null;
  hasTelegramToken: boolean;
  telegramBotToken?: string | null;
  slackEnabled: boolean;
  hasSlackTokens: boolean;
  slackAppToken?: string | null;
  slackBotToken?: string | null;
  discordEnabled: boolean;
  hasDiscordToken: boolean;
  discordAllowedChannelId: string | null;
  discordBotToken?: string | null;
  imapEnabled: boolean;
  imapHost: string | null;
  imapPort: number;
  imapUsername: string | null;
  hasImapPassword: boolean;
  imapPassword?: string | null;
}

export interface HandoffRecord {
  id: string;
  runId: string;
  profileId: string;
  startUrl: string;
  currentUrl: string;
  prompt: string;
  reason: string;
  stateJson: string;
  status: string;
  createdAt: string;
}

export interface SyncImportSummary {
  profilesMerged: number;
  workflowsMerged: number;
  credentialsMerged: number;
  memoriesMerged: number;
  tasksMerged?: number;
}

export interface RunTaskInput {
  profileId: string;
  prompt: string;
  startUrl?: string;
  provider: LlmProvider;
  model: string;
  workflowName?: string;
  saveAsRoutine?: boolean;
  headlessOverride?: boolean;
  safetyModeOverride?: SafetyMode;
}

export interface TaskStartedEvent {
  runId: string;
  profileId: string;
  profileName: string;
  prompt: string;
  provider: string;
  model: string;
  kind: string;
  startedAt: string;
}

export interface TaskLogEvent {
  runId: string;
  timestamp: string;
  level: "info" | "warn" | "error" | "success";
  source: "rust" | "sidecar" | "llm" | "network";
  message: string;
}

export interface TaskFrameEvent {
  runId: string;
  timestamp: string;
  imageBase64: string;
  url: string;
  cursorX: number;
  cursorY: number;
  action?: string;
}

export interface SqliteTaskRecord {
  id: string;
  title: string;
  prompt: string;
  status: "running" | "completed" | "pending" | "archived";
  pinned: boolean;
  unread?: boolean;
  archived?: boolean;
  projectId?: string | null;
  folderPath?: string | null;
  permissionMode?: string | null;
  effortMode?: string | null;
  incognito?: boolean;
  updatedAt: string;
  messages: Array<{
    id: string;
    role: "user" | "assistant" | "system";
    content: string;
    timestamp: string;
    card?: Record<string, unknown>;
  }>;
}

export interface BotRunRecord {
  runId: string;
  profileId: string;
  profileName: string;
  prompt: string;
  provider: string;
  model: string;
  kind: string;
  status: "running" | "success" | "failed";
  startedAt: string;
  result?: TaskRunResult;
}

export interface TaskRunResult {
  runId: string;
  success: boolean;
  mode: "0-token-dom" | "0-token-api" | "llm-guided" | "manual-login";
  tokensUsed: number;
  tokensSaved: number;
  apiPromoted?: boolean;
  durationMs?: number;
  output: unknown;
  cachedJsScript: string | null;
  capturedApiJson: string | null;
  error: string | null;
  workflowId: string | null;
}

export interface AppSettings {
  onboardingCompleted: boolean;
  userDisplayName: string | null;
  defaultSearchEngine: "google" | "duckduckgo" | "brave";
  newTabDefaultMode: "search" | "ask";
  adblockEnabled: boolean;
  completionSound: boolean;
  autoCleanupTabsMin: number;
  autofillEnabled: boolean;
  autoSubmitAfterAutofill: boolean;
  turnOffAutofillIncognito: boolean;
  excludedDomains: string[];
  skillsJson: string;
  mcpConnectorsJson: string;
  sandboxAllowedDirs: string[];
  defaultModelTier: "normal" | "instant";
  lightProvider: string | null;
  lightModel: string | null;
  lassoPresetsJson: string;
  hasRecoveryKey: boolean;
  installId?: string;
  telemetryEnabled: boolean;
  telemetryEndpoint: string;
  updateFeedUrl: string;
  userRegion: string | null;
  userRoleSegment: string | null;
  teamSizeBucket: string | null;
  primaryUseCase: string | null;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseNotes: string;
  downloadUrl: string;
  pubDate: string | null;
  checkedAt: string;
}

export interface DetectedBrowser {
  id: string;
  name: string;
  userDataDir: string;
  bookmarkCount: number;
  hasHistory: boolean;
}

export interface BrowserImportResult {
  browserId: string;
  bookmarksImported: number;
}

export interface DetectedAgent {
  id: string;
  name: string;
  configDir: string;
  installed: boolean;
}

export interface RecoveryKeyBundle {
  words: string[];
  fileName: string;
  fileContent: string;
}

export interface Project {
  id: string;
  name: string;
  folderPath: string | null;
  startUrl: string | null;
  notes: string | null;
  createdAt: string;
}

export interface UpsertProjectInput {
  id?: string;
  name: string;
  folderPath?: string | null;
  startUrl?: string | null;
  notes?: string | null;
}

export interface BookmarkEntry {
  id: string;
  title: string;
  url: string;
  source: string;
  createdAt: string;
}

export interface HistoryEntry {
  id: number;
  title: string;
  url: string;
  visitedAt: string;
}

export interface GlideMetrics {
  totalTokensSaved: number;
  totalZeroTokenRuns: number;
  totalWorkflows: number;
  totalProfiles: number;
}

export const tauriBridge = {
  // Engine
  getEngineStatus: () => invoke<EngineStatus>("get_engine_status"),
  ensureEngine: () => invoke<EngineStatus>("ensure_engine"),

  // Profiles
  listProfiles: () => invoke<Profile[]>("list_profiles"),
  upsertProfile: (input: UpsertProfileInput) =>
    invoke<Profile>("upsert_profile", { input }),
  deleteProfile: (id: string) => invoke<void>("delete_profile", { id }),
  launchManualLogin: (profileId: string, startUrl?: string) =>
    invoke<void>("launch_manual_login", { profileId, startUrl: startUrl ?? null }),

  // Workflows / 0-Token Routines
  listWorkflows: () => invoke<Workflow[]>("list_workflows"),
  upsertWorkflow: (input: UpsertWorkflowInput) =>
    invoke<Workflow>("upsert_workflow", { input }),
  deleteWorkflow: (id: string) => invoke<void>("delete_workflow", { id }),
  replayWorkflow: (
    workflowId: string,
    mode: "auto" | "dom" | "api" = "auto",
  ) => invoke<TaskRunResult>("replay_workflow", { workflowId, mode }),

  // Live Tasks, HITL & Models
  runTask: (input: RunTaskInput) => invoke<TaskRunResult>("run_task", { input }),
  cancelTask: (runId?: string) =>
    invoke<unknown>("cancel_task", { runId: runId ?? null }),
  listTasks: () => invoke<SqliteTaskRecord[]>("list_tasks"),
  upsertTask: (input: SqliteTaskRecord) =>
    invoke<SqliteTaskRecord>("upsert_task", { input }),
  deleteTask: (id: string) => invoke<void>("delete_task", { id }),
  resolveHitlApproval: (approvalId: string, approved: boolean) =>
    invoke<void>("resolve_hitl_approval", { approvalId, approved }),
  listOllamaModels: (endpoint?: string) =>
    invoke<string[]>("list_ollama_models", { endpoint: endpoint ?? null }),
  listOpenAiCompatibleModels: (endpoint: string, apiKey?: string) =>
    invoke<string[]>("list_openai_compatible_models", { endpoint, apiKey: apiKey ?? null }),
  getMetrics: () => invoke<GlideMetrics>("get_metrics"),

  // Markdown + FTS5 Memory
  listMemories: () => invoke<MemoryEntry[]>("list_memories"),
  searchMemories: (query: string, limit = 20) =>
    invoke<MemoryEntry[]>("search_memories", { query, limit }),
  readMemory: (scope: string) => invoke<string>("read_memory", { scope }),
  writeMemory: (scope: string, content: string) =>
    invoke<string>("write_memory", { scope, content }),
  deleteMemory: (scope: string) => invoke<void>("delete_memory", { scope }),

  // Vault & Triggers
  listCredentials: () => invoke<CredentialSummary[]>("list_credentials"),
  saveCredential: (input: SaveCredentialInput) =>
    invoke<CredentialSummary>("save_credential", { input }),
  rotateCredential: (id: string, fetchEmailOtp = false) =>
    invoke<RotateCredentialResult>("rotate_credential", { id, fetchEmailOtp }),
  importCredentialsCsv: (csvContent: string) =>
    invoke<number>("import_credentials_csv", { csvContent }),
  deleteCredential: (id: string) => invoke<void>("delete_credential", { id }),

  listByokKeys: () => invoke<ByokKeySummary[]>("list_byok_keys"),
  saveByokKey: (input: SaveByokKeyInput) =>
    invoke<ByokKeySummary>("save_byok_key", { input }),
  deleteByokKey: (provider: LlmProvider) =>
    invoke<void>("delete_byok_key", { provider }),

  listAuditLogs: (limit = 100) =>
    invoke<AuditLog[]>("list_audit_logs", { limit }),

  getTriggerSettings: () => invoke<TriggerSettings>("get_trigger_settings"),
  saveTriggerSettings: (input: TriggerSettings) =>
    invoke<TriggerSettings>("save_trigger_settings", { input }),

  // Zero-Knowledge E2EE Sync & Cloud<->Local Handoff
  exportSyncBundle: (passphrase: string, targetPath?: string) =>
    invoke<string>("export_sync_bundle", {
      passphrase,
      targetPath: targetPath ?? null,
    }),
  importSyncBundle: (bundleJson: string, passphrase: string) =>
    invoke<SyncImportSummary>("import_sync_bundle", { bundleJson, passphrase }),
  listHandoffs: () => invoke<HandoffRecord[]>("list_handoffs"),
  resumeHandoff: (handoffId: string) =>
    invoke<HandoffRecord>("resume_handoff", { handoffId }),
  dismissHandoff: (handoffId: string) =>
    invoke<void>("dismiss_handoff", { handoffId }),

  // Settings, Importer, Projects, Bookmarks, History & Browser Launch
  getAppSettings: () => invoke<AppSettings>("get_app_settings"),
  saveAppSettings: (input: AppSettings) =>
    invoke<AppSettings>("save_app_settings", { input }),
  checkForUpdates: () => invoke<UpdateCheckResult>("check_for_updates"),
  sendTelemetryPing: (timezone: string, osLocale: string) =>
    invoke<boolean>("send_telemetry_ping", { timezone, osLocale }),
  submitFeedback: (
    category: string,
    message: string,
    timezone: string,
    osLocale: string,
  ) =>
    invoke<string>("submit_feedback", { category, message, timezone, osLocale }),
  detectLocalBrowsers: () => invoke<DetectedBrowser[]>("detect_local_browsers"),
  importBrowserBookmarks: (browserId: string) =>
    invoke<BrowserImportResult>("import_browser_bookmarks", { browserId }),
  detectLocalAgents: () => invoke<DetectedAgent[]>("detect_local_agents"),
  installAgentIntegration: (agentId: string) =>
    invoke<DetectedAgent>("install_agent_integration", { agentId }),
  generateVaultRecoveryKey: () =>
    invoke<RecoveryKeyBundle>("generate_vault_recovery_key"),
  exportCredentialsJson: () => invoke<string>("export_credentials_json"),
  clearVaultData: () => invoke<void>("clear_vault_data"),
  listProjects: () => invoke<Project[]>("list_projects"),
  upsertProject: (input: UpsertProjectInput) =>
    invoke<Project>("upsert_project", { input }),
  deleteProject: (id: string) => invoke<void>("delete_project", { id }),
  listBookmarks: () => invoke<BookmarkEntry[]>("list_bookmarks"),
  saveBookmark: (title: string, url: string) =>
    invoke<BookmarkEntry>("save_bookmark", { title, url }),
  listHistory: (query?: string, limit = 50) =>
    invoke<HistoryEntry[]>("list_history", { query: query ?? null, limit }),
  clearBrowsingHistory: () => invoke<void>("clear_browsing_history"),
  openUrlInBrowser: (profileId: string, url: string, incognito = false) =>
    invoke<void>("open_url_in_browser", { profileId, url, incognito }),
  upsertChildWebview: (
    label: string,
    url: string,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => invoke<string>("upsert_child_webview", { label, url, x, y, width, height }),
  hideChildWebview: (label: string) =>
    invoke<void>("hide_child_webview", { label }),
  closeChildWebview: (label: string) =>
    invoke<void>("close_child_webview", { label }),
  createWebviewWindow: (label: string, url: string, title?: string) =>
    invoke<string>("create_webview_window", { label, url, title: title ?? null }),
  focusWebviewWindow: (label: string) =>
    invoke<void>("focus_webview_window", { label }),
  closeWebviewWindow: (label: string) =>
    invoke<void>("close_webview_window", { label }),

  // Events
  onEngineProgress: (
    handler: (payload: EngineProgressEvent) => void,
  ): Promise<UnlistenFn> =>
    listen<EngineProgressEvent>("glide://engine-progress", (e) =>
      handler(e.payload),
    ),

  onTaskStarted: (
    handler: (payload: TaskStartedEvent) => void,
  ): Promise<UnlistenFn> =>
    listen<TaskStartedEvent>("glide://task-started", (e) =>
      handler(e.payload),
    ),

  onTaskLog: (handler: (payload: TaskLogEvent) => void): Promise<UnlistenFn> =>
    listen<TaskLogEvent>("glide://task-log", (e) => handler(e.payload)),

  onTaskFrame: (
    handler: (payload: TaskFrameEvent) => void,
  ): Promise<UnlistenFn> =>
    listen<TaskFrameEvent>("glide://task-frame", (e) => handler(e.payload)),

  onTaskCompleted: (
    handler: (payload: TaskRunResult) => void,
  ): Promise<UnlistenFn> =>
    listen<TaskRunResult>("glide://task-completed", (e) => handler(e.payload)),

  onWorkflowUpdated: (
    handler: (payload: Workflow) => void,
  ): Promise<UnlistenFn> =>
    listen<Workflow>("glide://workflow-updated", (e) => handler(e.payload)),

  onHitlRequest: (
    handler: (payload: HitlRequestEvent) => void,
  ): Promise<UnlistenFn> =>
    listen<HitlRequestEvent>("glide://hitl-request", (e) => handler(e.payload)),

  onHandoffRequested: (
    handler: (payload: HandoffRecord) => void,
  ): Promise<UnlistenFn> =>
    listen<HandoffRecord>("glide://handoff-requested", (e) =>
      handler(e.payload),
    ),

  onUpdateAvailable: (
    handler: (payload: UpdateCheckResult) => void,
  ): Promise<UnlistenFn> =>
    listen<UpdateCheckResult>("glide://update-available", (e) =>
      handler(e.payload),
    ),
};
