import { useEffect, useState } from "react";
import { Check, Minus, ShieldCheck, Terminal, X } from "lucide-react";

interface FeaturePageProps {
  route: string;
  onNavigate: (path: string) => void;
}

type PrivacyTab =
  | "overview"
  | "encryption"
  | "isolation"
  | "control"
  | "verification";

export function FeaturePages({ route, onNavigate }: FeaturePageProps) {
  const deriveTab = (r: string): PrivacyTab => {
    const sub = r.replace("/privacy/", "");
    if (
      sub === "encryption" ||
      sub === "isolation" ||
      sub === "control" ||
      sub === "verification"
    ) {
      return sub;
    }
    return "overview";
  };

  const [privacyTab, setPrivacyTab] = useState<PrivacyTab>(() => deriveTab(route));

  useEffect(() => {
    if (route === "/privacy" || route.startsWith("/privacy/")) {
      setPrivacyTab(deriveTab(route));
    }
  }, [route]);

  if (route === "/features/vault") {
    const rows = [
      ["Free & local-first (no subscription)", "Yes", "No", "Yes"],
      ["Agents autofill without seeing passwords", "Yes", "No", "No"],
      ["Windows DPAPI + RAII LocalFree + zeroize", "Yes", "Partial", "No"],
      ["Per-site access policy (Allow / Ask first / Blocked)", "Yes", "No", "No"],
      ["Immutable SQLite audit log of every decrypt", "Yes", "No", "No"],
      ["1-click Chrome / 1Password / Bitwarden CSV import", "Yes", "Yes", "Yes"],
    ];

    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
            DPAPI Blind Vault
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#08182c]">
            The password vault built for 0-human agents.
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Stored in <code className="font-mono text-sm">glide.db</code> encrypted with Windows{" "}
            <code className="font-mono text-sm">CryptProtectData</code>. Plaintext passwords are
            never included in LLM prompts, sidecar logs, or compiled routines.
          </p>
        </div>

        <div className="mt-12 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Capability</th>
                <th className="px-5 py-3.5 text-[#08182c]">Glide DPAPI Vault</th>
                <th className="px-5 py-3.5">Extension Managers</th>
                <th className="px-5 py-3.5">Browser Built-in</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(([cap, g, ext, br]) => (
                <tr key={cap}>
                  <td className="px-5 py-3.5 font-medium text-[#08182c]">{cap}</td>
                  {[g, ext, br].map((val, idx) => (
                    <td key={idx} className="px-5 py-3.5">
                      {val === "Yes" ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : val === "Partial" ? (
                        <Minus className="h-4 w-4 text-amber-500" />
                      ) : (
                        <X className="h-4 w-4 text-slate-300" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (route === "/features/agents") {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 space-y-10">
        <div className="max-w-2xl">
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Multi-Bot &amp; HITL
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#08182c]">
            Concurrent background bots with human safety gates.
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Launch multiple isolated profiles simultaneously in off-screen 1440×900 viewports.
            Profiles lock independently so distinct accounts run in parallel without stealing
            Windows focus.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 p-6">
            <h2 className="text-base font-bold text-[#08182c]">1440×900 Off-Screen</h2>
            <p className="mt-2 text-sm text-slate-600">
              Suppresses OS focus-stealing and auto-dismisses JS alert/confirm dialogs on
              background tabs.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-6">
            <h2 className="text-base font-bold text-[#08182c]">Guard Mode HITL</h2>
            <p className="mt-2 text-sm text-slate-600">
              Pauses before executing clicks or API requests matching financial or destructive
              keywords (<code className="font-mono text-xs">pay</code>,{" "}
              <code className="font-mono text-xs">checkout</code>,{" "}
              <code className="font-mono text-xs">send</code>,{" "}
              <code className="font-mono text-xs">delete</code>).
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-6">
            <h2 className="text-base font-bold text-[#08182c]">Event-Driven Heartbeat</h2>
            <p className="mt-2 text-sm text-slate-600">
              Rust sleeps until the exact next cron schedule or wakes immediately when routines are
              updated.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (route === "/developers") {
    const faqs = [
      [
        "How do I invoke Glide from the CLI?",
        'Use `glide.exe exec "<goal>" --profile default --guard`, start an interactive session with `glide.exe repl`, or spawn stdio MCP via `glide.exe mcp`.',
      ],
      [
        "Which MCP transports are supported?",
        "Both stdio (`glide.exe mcp`) for Claude Code / Cursor / Codex and local HTTP JSON-RPC 2.0 on `http://127.0.0.1:41920/mcp`.",
      ],
      [
        "Which tools does Glide MCP expose?",
        "`list_profiles`, `run_task`, `replay_workflow`, `read_memory`, and `write_memory`.",
      ],
      [
        "Does the TypeScript sidecar access SQLite directly?",
        "No. Only Rust (`src-tauri/src/db.rs`) writes to SQLite. The sidecar communicates strictly via newline-delimited JSON-RPC over stdin/stdout.",
      ],
      [
        "Can I run Glide 100% offline?",
        "Yes. Select Local Ollama (`http://localhost:11434/v1`) with automatic `/api/tags` discovery and point `GLIDE_ENGINE_URL` or local system Edge/Chrome for the browser engine.",
      ],
    ];

    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 space-y-10">
        <div className="max-w-2xl">
          <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-sky-300">
            CLI &amp; MCP
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#08182c]">
            Give Claude Code, Cursor, and Codex a real browser.
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Connect external coding agents via stdio or HTTP MCP while credentials, cookies, and
            0-token routines remain isolated in Glide.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 font-mono text-xs text-sky-200">
          <div className="flex items-center gap-2 text-slate-400 mb-3">
            <Terminal className="h-4 w-4 text-sky-400" />
            mcpServers configuration
          </div>
          <pre className="overflow-x-auto">{`{
  "mcpServers": {
    "glide-stdio": { "command": "glide.exe", "args": ["mcp"] },
    "glide-http": { "url": "http://127.0.0.1:41920/mcp", "transport": "http" }
  }
}`}</pre>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-[#08182c]">Developer FAQ</h2>
          {faqs.map(([q, a]) => (
            <div key={q} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-sm font-bold text-[#08182c]">{q}</div>
              <p className="mt-1.5 text-sm text-slate-600">{a}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (route === "/privacy" || route.startsWith("/privacy/")) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 space-y-10">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Security &amp; Privacy
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#08182c]">
            Local-first Windows security at every layer.
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Every secret, cookie, and Markdown memory file stays on your machine by default.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(["overview", "encryption", "isolation", "control", "verification"] as const).map(
            (t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setPrivacyTab(t);
                  onNavigate(t === "overview" ? "/privacy" : `/privacy/${t}`);
                }}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                  privacyTab === t
                    ? "bg-[#08182c] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t}
              </button>
            ),
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-700 space-y-2">
          {privacyTab === "overview" && (
            <p>
              Glide runs a single-writer SQLite database in{" "}
              <code className="font-mono text-xs">%LOCALAPPDATA%\Glide\glide.db</code>. No cloud
              telemetry, no hosted credential relay, and full support for offline Ollama models.
            </p>
          )}
          {privacyTab === "encryption" && (
            <p>
              `src-tauri/src/vault.rs` wraps Windows `CryptProtectData` and `CryptUnprotectData`
              with `CRYPTPROTECT_UI_FORBIDDEN`, RAII `LocalFree` cleanup, and `zeroize` buffer
              wiping. Optional cross-machine sync exports use AES-256-GCM + PBKDF2-HMAC-SHA256.
            </p>
          )}
          {privacyTab === "isolation" && (
            <p>
              Each profile launches an isolated persistent browser `userDataDir` with separate
              cookies, storage, proxy settings, and an explicit `executablePath` resolved by Rust.
            </p>
          )}
          {privacyTab === "control" && (
            <p>
              Set `Autonomous` or `Guard Mode` per profile or routine, plus per-credential policies
              (`allow`, `ask_first`, `blocked`) enforced before DPAPI decryption.
            </p>
          )}
          {privacyTab === "verification" && (
            <p>
              All DPAPI decrypts, blind autofill requests, HITL approvals, cron triggers, and MCP
              calls append immutable records into SQLite `audit_logs`.
            </p>
          )}
        </div>
      </div>
    );
  }

  // Default: /features/browser-agent
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 space-y-10">
      <div className="max-w-2xl">
        <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
          Browser &amp; 0-Token Replay
        </span>
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#08182c]">
          Dual-mode compilation: Patchright DOM + XHR/GraphQL API replay.
        </h1>
        <p className="mt-3 text-base text-slate-600">
          On cold runs, Glide extracts compact YAML accessibility trees via{" "}
          <code className="font-mono text-sm">page.locator(&apos;body&apos;).ariaSnapshot()</code>{" "}
          (never deprecated <code className="font-mono text-sm">accessibility.snapshot()</code>) and
          compiles deterministic steps alongside sniffed JSON APIs.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <a
          href="/download"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("/download");
          }}
          className="rounded-full bg-[#08182c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Download for Windows
        </a>
        <a
          href="/blog/glide-0-token-replay-architecture"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("/blog/glide-0-token-replay-architecture");
          }}
          className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#08182c] hover:bg-slate-50"
        >
          Read Architecture Deep-Dive
        </a>
      </div>
    </div>
  );
}
