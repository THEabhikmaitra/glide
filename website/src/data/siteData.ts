export interface NavItem {
  label: string;
  description: string;
  href: string;
  previewKey?: "browser" | "vault" | "agents" | "cli" | "privacy";
}

export const FEATURES_MENU: NavItem[] = [
  {
    label: "Browser & 0-Token Replay",
    description: "Compile work once, replay at $0 forever.",
    href: "/features/browser-agent",
    previewKey: "browser",
  },
  {
    label: "DPAPI Blind Vault",
    description: "Autofill passwords without exposing secrets.",
    href: "/features/vault",
    previewKey: "vault",
  },
  {
    label: "Multi-Bot & HITL",
    description: "Run isolated profiles with safety gates.",
    href: "/features/agents",
    previewKey: "agents",
  },
  {
    label: "CLI & MCP",
    description: "Spawn Glide via stdio or HTTP 41920.",
    href: "/developers",
    previewKey: "cli",
  },
  {
    label: "Security & Privacy",
    description: "Local-first SQLite, DPAPI & offline Ollama.",
    href: "/privacy",
    previewKey: "privacy",
  },
];

export const USE_CASES_MENU: NavItem[] = [
  {
    label: "Operations",
    description: "Automate vendor portals & invoice pulls.",
    href: "/use-cases/operations",
  },
  {
    label: "Hiring Teams",
    description: "Coordinate candidate packets & onboarding.",
    href: "/use-cases/hiring",
  },
  {
    label: "Sales & Leads",
    description: "Extract verified leads & CRM updates.",
    href: "/use-cases/sales",
  },
  {
    label: "Developers",
    description: "Wire browser checks into CI, CLI & MCP.",
    href: "/use-cases/developers",
  },
  {
    label: "Researchers",
    description: "Capture pricing pages & structured tables.",
    href: "/use-cases/researchers",
  },
];

export const RESOURCES_MENU: NavItem[] = [
  {
    label: "Download",
    description: "Get Glide for Windows x64 or ARM64.",
    href: "/download",
  },
  {
    label: "Blog",
    description: "Architecture notes, guides & comparisons.",
    href: "/blog",
  },
  {
    label: "Changelog",
    description: "See every release in Glide.",
    href: "/changelog",
  },
  {
    label: "Docs",
    description: "Setup, CLI flags, DPAPI & MCP guides.",
    href: "/docs",
  },
  {
    label: "About",
    description: "Why we built a 0-token Windows AI browser.",
    href: "/about",
  },
];

export const TRUSTED_STACK_ITEMS = [
  "Tauri v2 + Rust",
  "Patchright + CloakBrowser",
  "Windows DPAPI",
  "SQLite FTS5",
  "Local Ollama",
  "OpenAI / Gemini / Claude",
  "Model Context Protocol",
  "Telegram / Slack / Discord",
];

export const APP_TILES = [
  { name: "GitHub", abbr: "GH", bg: "bg-zinc-900 text-white" },
  { name: "Stripe", abbr: "S", bg: "bg-indigo-600 text-white" },
  { name: "Linear", abbr: "LN", bg: "bg-slate-900 text-indigo-300" },
  { name: "Notion", abbr: "N", bg: "bg-white text-zinc-900 border border-zinc-200" },
  { name: "Gmail", abbr: "M", bg: "bg-rose-500 text-white" },
  { name: "Slack", abbr: "SL", bg: "bg-fuchsia-700 text-white" },
  { name: "Rippling", abbr: "RP", bg: "bg-amber-500 text-zinc-950" },
  { name: "Salesforce", abbr: "SF", bg: "bg-sky-500 text-white" },
  { name: "Sheets", abbr: "GS", bg: "bg-emerald-600 text-white" },
  { name: "Vercel", abbr: "▲", bg: "bg-black text-white" },
  { name: "Cloudflare", abbr: "CF", bg: "bg-orange-500 text-white" },
  { name: "AWS", abbr: "AWS", bg: "bg-slate-800 text-amber-300" },
  { name: "Jira", abbr: "JR", bg: "bg-blue-600 text-white" },
  { name: "Figma", abbr: "FG", bg: "bg-violet-600 text-white" },
  { name: "HubSpot", abbr: "HS", bg: "bg-orange-600 text-white" },
  { name: "LinkedIn", abbr: "in", bg: "bg-sky-700 text-white" },
  { name: "Telegram", abbr: "TG", bg: "bg-sky-500 text-white" },
  { name: "Discord", abbr: "DC", bg: "bg-indigo-500 text-white" },
  { name: "Ollama", abbr: "OL", bg: "bg-zinc-950 text-cyan-300" },
  { name: "Shopify", abbr: "SH", bg: "bg-lime-600 text-white" },
  { name: "Airtable", abbr: "AT", bg: "bg-yellow-400 text-zinc-950" },
  { name: "Chase", abbr: "CH", bg: "bg-blue-800 text-white" },
  { name: "Carta", abbr: "CT", bg: "bg-teal-700 text-white" },
  { name: "Loom", abbr: "LM", bg: "bg-indigo-600 text-white" },
];

export interface BlogPost {
  slug: string;
  category: "Announcement" | "Guides" | "Engineering" | "Use cases";
  date: string;
  title: string;
  excerpt: string;
  readTime: string;
  body: string[];
  codeSample?: string;
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "glide-0-2-virtual-desktop-2fa-api-promotion",
    category: "Announcement",
    date: "Dec 15, 2026",
    title: "Glide 0.2: Hidden Win32 Desktops, 2FA OTPs, Iframe Vault & Retired-Model Fallback",
    excerpt:
      "Spawn headed stealth browsers inside an isolated CreateDesktopW station, auto-fill TOTP & IMAPS 2FA codes across iframes, and promote 0-token APIs to 300ms.",
    readTime: "5 min read",
    body: [
      "Autonomous 0-human workflows break in three predictable places: headless fingerprinting detection, 2FA OTP walls or decoy/iframe login fields, and retired LLM model snapshots.",
      "Glide 0.2 introduces Win32 CreateDesktopW Virtual Desktop isolation ('GlideHiddenBotDesktop') so headed CloakBrowser windows GPU-render silently without ever touching or focusing your primary Windows desktop.",
      "Our DPAPI Vault now stores encrypted TOTP secrets (RFC 6238), polls IMAPS mailboxes over TLS for emailed verification codes, filters 1px/aria-hidden decoy traps, pierces payment/login iframes, supports HITL password rotation, and promotes verified XHR/GraphQL APIs with pre-flight webdriver/WebRTC/proxy health checks.",
    ],
  },
  {
    slug: "glide-0-token-replay-architecture",
    category: "Announcement",
    date: "Dec 15, 2026",
    title: "Introducing Glide: The 0-Token Autonomous Windows Browser",
    excerpt:
      "Compile autonomous Patchright + XHR/GraphQL routines once, then replay every scheduled run at $0 LLM cost with Windows DPAPI protection.",
    readTime: "4 min read",
    body: [
      "Most AI browser agents re-read screenshots and DOM trees from scratch on every single run. That burns thousands of tokens per task and slows down recurring workflows.",
      "Glide flips the execution model into two phases. On the cold run, your chosen BYOK model (OpenAI, Gemini, Anthropic) or offline local Ollama model inspects a compact YAML accessibility tree via locator('body').ariaSnapshot() and emits deterministic Patchright steps while sniffing XHR/GraphQL JSON responses.",
      "Every subsequent manual click, cron heartbeat tick, MCP call, or Telegram trigger bypasses the LLM completely—replaying either the cached JS routine or direct API requests in ~1.2 seconds at 0 tokens.",
    ],
    codeSample: `// Stored in SQLite workflows.cached_js_script (0 tokens on replay)
await page.goto('https://portal.example.com/invoices', { waitUntil: 'domcontentloaded' });
if (await page.locator('input[type="password"]').isVisible()) {
  // AUTOFILL:portal.example.com
  await page.getByRole('button', { name: /sign in/i }).click();
}
const rows = await page.locator('table tbody tr').evaluateAll((trs) =>
  trs.map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.innerText.trim()))
);
return { count: rows.length, rows };`,
  },
  {
    slug: "windows-dpapi-blind-autofill",
    category: "Engineering",
    date: "Dec 14, 2026",
    title: "How Glide Keeps Passwords Invisible to LLMs Using Windows DPAPI",
    excerpt:
      "Inside src-tauri/src/vault.rs: CryptProtectData, RAII LocalFree guards, zeroize memory wiping, and per-site HITL access policies.",
    readTime: "5 min read",
    body: [
      "Agents cannot automate real work if they stall at login walls—yet passing plaintext credentials inside LLM prompts or browser logs is unacceptable.",
      "Glide encrypts every credential and BYOK key in Rust using Windows DPAPI (CryptProtectData / CryptUnprotectData) bound to the current Windows user account. A RAII Drop guard guarantees LocalFree is called on every output blob while plaintext buffers are immediately zeroized.",
      "When an LLM or cached routine emits // AUTOFILL:<domain>, the sidecar requests credentials over a private stdio JSON-RPC channel for that single turn, injects them directly into DOM locators, and clears local variables immediately. Sensitive domains can also enforce 'Ask first' HITL confirmation before DPAPI decryption even happens.",
    ],
  },
  {
    slug: "xhr-graphql-dual-mode-replay",
    category: "Guides",
    date: "Dec 12, 2026",
    title: "Dual-Mode 0-Token Replay: DOM Scripts + XHR/GraphQL API Capture",
    excerpt:
      "Why sniffing successful JSON endpoints during cold exploration makes recurring data extraction 10x faster than DOM scraping alone.",
    readTime: "4 min read",
    body: [
      "During cold LLM exploration, Glide attaches a passive response listener in sidecar/src/network_sniffer.ts that records 2xx XHR, Fetch, and GraphQL JSON payloads alongside sanitized request metadata.",
      "In 0-Token Routines, you can choose Auto, DOM JS, or direct API replay. If a backend endpoint responds cleanly, Glide fetches fresh JSON directly without rendering full pages; if an auth cookie expires or an endpoint shifts, Glide seamlessly falls back to the cached Patchright DOM routine and self-heals via ariaSnapshot().",
    ],
  },
  {
    slug: "running-glide-with-local-ollama-and-mcp",
    category: "Guides",
    date: "Dec 10, 2026",
    title: "100% Offline Automation with Ollama + Claude Code / Cursor via MCP",
    excerpt:
      "Wire glide.exe mcp (stdio) or 127.0.0.1:41920 (HTTP JSON-RPC) into your coding agent while keeping every token and cookie local.",
    readTime: "3 min read",
    body: [
      "Glide includes automatic Ollama model discovery against http://localhost:11434/api/tags so cold exploration works with zero cloud spend.",
      "External coding tools like Claude Code, Cursor, or Codex can attach either over stdio (`glide.exe mcp`) or local HTTP JSON-RPC (`http://127.0.0.1:41920/mcp`), exposing list_profiles, run_task, replay_workflow, read_memory, and write_memory.",
    ],
  },
  {
    slug: "silent-background-viewports-and-hitl-guard",
    category: "Engineering",
    date: "Dec 8, 2026",
    title: "Non-Focus-Stealing 1440×900 Bots & Guard Mode HITL Safety Gates",
    excerpt:
      "How Glide runs parallel profiles off-screen without stealing Windows focus and pauses before payments, sends, or deletions.",
    readTime: "4 min read",
    body: [
      "Background automation should never hijack your active Windows keyboard focus or pop unexpected alert boxes onto your screen.",
      "Glide locks background contexts to a deterministic 1440×900 viewport positioned off-screen with dialog auto-dismissal and per-profile lock queues. When Guard Mode is enabled, destructive or financial actions (pay, checkout, send, delete, transfer) pause and emit an approval card to both the Glide desktop modal and Telegram.",
    ],
  },
  {
    slug: "glide-vs-aside-technical-comparison",
    category: "Guides",
    date: "Dec 6, 2026",
    title: "Glide vs Aside 2.0: Native Windows Stack, 0-Token Replay & BYOK",
    excerpt:
      "A detailed architectural breakdown comparing Glide's Tauri v2 + Patchright + DPAPI stack with cloud-subscription AI browsers.",
    readTime: "6 min read",
    body: [
      "Aside pioneered the agentic browser category with Vault, local Markdown memory, and CLI/MCP triggers. Glide takes that blueprint and builds an open, local-first Windows powerhouse in Tauri v2 + Rust.",
      "Where hosted browsers charge $20–$200/mo tiers and meter weekly credits, Glide gives you unlimited 0-token replays, full BYOK + offline Ollama support, Windows DPAPI hardware/OS encryption, and editable per-domain Markdown memory with zero subscription lock-in.",
    ],
  },
];

export interface UseCaseDetail {
  slug: string;
  title: string;
  tagline: string;
  summary: string;
  workflows: Array<{
    name: string;
    trigger: string;
    result: string;
  }>;
  samplePrompt: string;
  sampleScript: string;
}

export const USE_CASES: Record<string, UseCaseDetail> = {
  operations: {
    slug: "operations",
    title: "Glide for Operations",
    tagline: "Keep vendor renewals, invoice pulls, and approval queues running at $0/run.",
    summary:
      "Operations teams repeat the same portal logins and CSV downloads every week. Compile each portal once in Glide, store credentials in Windows DPAPI, and let Heartbeat cron run them silently in the background.",
    workflows: [
      {
        name: "Month-end invoice collector",
        trigger: "Cron: 0 9 1 * *",
        result: "Logs in via DPAPI blind autofill, intercepts /api/invoices JSON, exports clean summary.",
      },
      {
        name: "Vendor renewal audit",
        trigger: "Cron: 0 8 * * 1",
        result: "Checks upcoming SaaS billing dates across portals and posts digest to Slack/Telegram.",
      },
      {
        name: "Guard-gated payout review",
        trigger: "Manual / MCP",
        result: "Stages batch approvals and pauses at HITL Guard before final submit.",
      },
    ],
    samplePrompt:
      "Sign into our billing portal, open Invoices, and extract all unpaid invoice IDs and totals.",
    sampleScript: `await page.goto('https://billing.vendor.internal/invoices');
if (await page.locator('input[type="password"]').isVisible()) {
  // AUTOFILL:billing.vendor.internal
  await page.getByRole('button', { name: 'Sign in' }).click();
}
await page.locator('table tbody tr').first().waitFor();
return await page.locator('table tbody tr').evaluateAll((rows) =>
  rows.map((r) => Array.from(r.querySelectorAll('td')).map((c) => c.innerText.trim()))
);`,
  },
  hiring: {
    slug: "hiring",
    title: "Glide for Hiring Teams",
    tagline: "Prepare candidate packets and onboarding checklists across HR portals.",
    summary:
      "Gather ATS profiles, GitHub links, and onboarding form statuses across multiple isolated browser profiles without mixing recruiter sessions.",
    workflows: [
      {
        name: "Daily interview packet",
        trigger: "Cron: 30 8 * * 1-5",
        result: "Collects today's candidates, resumes, and notes into a structured JSON brief.",
      },
      {
        name: "Onboarding tool audit",
        trigger: "Manual / Telegram",
        result: "Verifies seat provisioning across identity and workspace portals with Guard Mode.",
      },
      {
        name: "Offboarding check",
        trigger: "Guard Mode HITL",
        result: "Flags active sessions and waits for human click before revoking access.",
      },
    ],
    samplePrompt:
      "Open the hiring pipeline, filter candidates in Final Round, and list names with interview links.",
    sampleScript: `await page.goto('https://ats.example.com/pipeline');
await page.getByRole('tab', { name: 'Final Round' }).click();
return await page.locator('[data-candidate-card]').evaluateAll((cards) =>
  cards.map((c) => ({ name: c.getAttribute('data-name'), url: c.querySelector('a')?.href }))
);`,
  },
  sales: {
    slug: "sales",
    title: "Glide for Sales & Leads",
    tagline: "Extract clean prospect tables and pre-call research without bot flags.",
    summary:
      "Run separate residential-proxy profiles per territory, capture XHR directory responses directly, and keep CRM records fresh with zero recurring token burn.",
    workflows: [
      {
        name: "Directory lead extractor",
        trigger: "0-Token API Replay",
        result: "Replays captured GraphQL/XHR search endpoint directly into JSON.",
      },
      {
        name: "Pre-call account brief",
        trigger: "CLI: glide exec",
        result: "Pulls pricing page updates, changelog notes, and job openings before demos.",
      },
      {
        name: "CRM hygiene sync",
        trigger: "Guard Mode",
        result: "Stages contact updates and pauses before writing batch changes.",
      },
    ],
    samplePrompt:
      "Search the partner directory for DevTools companies in North America and return company + domain.",
    sampleScript: `await page.goto('https://directory.example.com/partners');
await page.getByLabel('Category').selectOption('DevTools');
await page.getByRole('button', { name: 'Apply' }).click();
return await page.locator('.partner-row').evaluateAll((els) =>
  els.map((e) => ({ name: e.querySelector('h3')?.textContent?.trim(), site: e.querySelector('a')?.href }))
);`,
  },
  developers: {
    slug: "developers",
    title: "Glide for Developers",
    tagline: "Give Claude Code, Cursor, and CI scripts a real stealth Windows browser.",
    summary:
      "Spawn Glide from the terminal via `glide.exe exec`, `glide.exe repl`, or `glide.exe mcp` (stdio & HTTP 41920) to verify authenticated staging apps, capture network traces, and run regression checks.",
    workflows: [
      {
        name: "Staging auth smoke check",
        trigger: "MCP: run_task",
        result: "Logs in using DPAPI test account and verifies dashboard API 200 status.",
      },
      {
        name: "CI failure evidence grab",
        trigger: "CLI: glide exec",
        result: "Inspects private build logs and summarizes failing test trace.",
      },
      {
        name: "PR UI verification",
        trigger: "MCP: replay_workflow",
        result: "Replays compiled Patchright check in 1.2s at 0 LLM tokens.",
      },
    ],
    samplePrompt:
      "Open staging.app.local, sign in with DPAPI credentials, and verify /api/health returns ok.",
    sampleScript: `await page.goto('https://staging.app.local/login');
// AUTOFILL:staging.app.local
await page.getByRole('button', { name: 'Continue' }).click();
await page.waitForURL('**/dashboard');
return { url: page.url(), title: await page.title() };`,
  },
  researchers: {
    slug: "researchers",
    title: "Glide for Researchers",
    tagline: "Monitor pricing pages, changelogs, and tables with auditable Markdown memory.",
    summary:
      "Track live competitor pages, extract multi-row tables via `ariaSnapshot()`, and store site-specific extraction quirks in human-editable `<domain>.md` files.",
    workflows: [
      {
        name: "Pricing diff tracker",
        trigger: "Cron: 0 7 * * *",
        result: "Extracts plan names and prices daily at 0 tokens.",
      },
      {
        name: "Docs & changelog watcher",
        trigger: "Cron: 0 */6 * * *",
        result: "Detects new release entries and appends concise summaries.",
      },
      {
        name: "Table normalization",
        trigger: "0-Token DOM Replay",
        result: "Parses complex comparison grids into typed JSON arrays.",
      },
    ],
    samplePrompt:
      "Open the target pricing page, switch to Yearly billing, and extract all tier prices and bullets.",
    sampleScript: `await page.goto('https://example.com/pricing');
await page.getByRole('tab', { name: /yearly/i }).click();
return await page.locator('[data-pricing-tier]').evaluateAll((tiers) =>
  tiers.map((t) => t.textContent?.trim())
);`,
  },
};

export const PRICING_TIERS = [
  {
    name: "Community / Local",
    subtitle: "For individuals automating on Windows",
    monthly: "$0",
    yearly: "$0",
    period: "forever",
    highlight: false,
    bullets: [
      "Win32 Virtual Desktop (CreateDesktopW) headed isolation",
      "DPAPI Vault + RFC 6238 TOTP & IMAPS Email OTP",
      "Decoy-filtered & iframe-piercing Blind Autofill + rotation",
      "Pre-flight webdriver, WebRTC & proxy IP health checks",
      "Unlimited 0-token DOM & promoted XHR/GraphQL replays",
      "Offline Ollama + BYOK w/ retired-model auto-fallback",
      "CLI (exec / repl / mcp) & HTTP MCP (41920)",
    ],
    cta: "Download for Windows",
    href: "/download",
  },
  {
    name: "BYOK + Local Stack",
    subtitle: "Pay only your own model provider (or $0 offline)",
    monthly: "$0",
    yearly: "$0",
    period: "to Glide",
    highlight: true,
    bullets: [
      "Cold exploration compiles routines once",
      "0 LLM tokens consumed on every warm replay",
      "Self-healing fallback only on UI drift",
      "Guard Mode HITL gates on sensitive actions",
      "Editable Markdown memory (global.md + <domain>.md)",
      "Zero telemetry & zero vendor lock-in",
    ],
    cta: "Inspect Architecture",
    href: "/features/browser-agent",
  },
  {
    name: "Teams & Self-Hosted",
    subtitle: "For ops & engineering teams deploying internally",
    monthly: "Custom",
    yearly: "Custom",
    period: "license",
    highlight: false,
    bullets: [
      "Encrypted AES-256-GCM sync bundle workflows",
      "Shared routine packs & domain memory repos",
      "Signed Windows MSI / EXE enterprise packaging",
      "Custom CloakBrowser engine mirror URLs",
      "Audit log export & policy hardening review",
      "Direct engineering onboarding",
    ],
    cta: "View Security Spec",
    href: "/privacy",
  },
];

export const CHANGELOG_ENTRIES = [
  {
    version: "v0.2.0 — 0-Human Autonomy & Dec 2026 Vault/Model Upgrades",
    date: "Dec 15, 2026",
    highlights: [
      "Win32 Virtual Desktop Runner (`CreateDesktopW`): spawns non-headless bot profiles inside hidden `GlideHiddenBotDesktop` without stealing user focus.",
      "2FA TOTP & IMAPS Email OTP Listener: stores encrypted Base32/`otpauth://` TOTP seeds in Windows DPAPI and polls IMAPS over TLS for 6-digit login codes.",
      "Decoy-Filtered & 1-Field Iframe Autofill + Password Rotation: skips 1px/off-screen/`aria-hidden` honeypots, pierces payment/login iframes, and adds 1-click CSPRNG password rotation with email OTP fetch.",
      "XHR/GraphQL API Promotion + Live Cookies: promotes captured JSON endpoints to primary ~300ms replay path with `context.request` live-cookie fallback and per-run timing badges.",
      "Pre-Flight Proxy & Fingerprint Health Check: asserts `navigator.webdriver === false`, WebRTC non-proxied UDP protection, timezone consistency, and egress proxy IP before running tasks.",
      "Retired Model Auto-Fallback & Summary Model Picker: seamlessly migrates deprecated OpenAI/Anthropic/Gemini model IDs, offers 1-click provider switching, and adds quick URL copy.",
    ],
  },
  {
    version: "v0.1.0 — Aside 2.0 Parity + 0-Token Release",
    date: "Dec 15, 2026",
    highlights: [
      "Dual-Mode 0-Token Replay: cached Patchright JS scripts + sniffed XHR/GraphQL API direct replay.",
      "Windows DPAPI Vault (`CryptProtectData` / `LocalFree` RAII / `zeroize`) with per-site access policies (`allow`, `ask_first`, `blocked`) and 1-click Chrome/1Password/Bitwarden CSV import.",
      "Multi-Bot Concurrency: non-blocking dashboard runs with per-`runId` stream filtering and per-profile lock queues.",
      "Silent Background Execution: fixed `1440×900` viewport, off-screen positioning, and JS dialog suppression.",
      "Guard Mode HITL Safety Gates: pauses destructive/financial actions (`pay`, `checkout`, `send`, `delete`, `transfer`) for desktop modal or Telegram `/approve` confirmation.",
      "Editable Markdown Memory (`global.md` + `<domain>.md`) indexed in SQLite FTS5 + `@scope` composer chips.",
      "Native CLI (`glide.exe exec`, `glide.exe repl`, `glide.exe mcp`) + HTTP MCP (`127.0.0.1:41920`) + Event-Driven Heartbeat scheduler.",
    ],
  },
];
