import { useState } from "react";
import {
  ArrowRight,
  Cpu,
  KeyRound,
  Lock,
  Pause,
  Play,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { BrandIcon } from "@/components/BrandIcons";
import { InteractiveBrowserMockup } from "@/components/InteractiveBrowserMockup";
import { APP_TILES, TRUSTED_STACK_ITEMS } from "@/data/siteData";

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [benchMode, setBenchMode] = useState<"tokens" | "latency">("tokens");
  const [gridPaused, setGridPaused] = useState(false);

  const row1 = APP_TILES.slice(0, 8);
  const row2 = APP_TILES.slice(8, 16);
  const row3 = APP_TILES.slice(16, 24);

  return (
    <div>
      {/* Hero */}
      <section className="glide-hairline-grid relative overflow-hidden bg-gradient-to-b from-sky-50/85 via-white to-white pt-14 pb-16 sm:pt-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <a
              href="/blog/glide-0-2-virtual-desktop-2fa-api-promotion"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/blog/glide-0-2-virtual-desktop-2fa-api-promotion");
              }}
              className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3.5 py-1 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:border-sky-300"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
              Glide v0.2 — Virtual Desktop + TOTP 2FA + 0-Token Replay
              <ArrowRight className="h-3 w-3 text-slate-400" />
            </a>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-[#08182c] sm:text-5xl md:text-6xl">
              The 0-human AI browser that compiles work to $0 replays.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
              Glide explores sites once via compact{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-[#08182c]">
                ariaSnapshot()
              </code>{" "}
              trees, compiles Patchright scripts and XHR/GraphQL APIs into SQLite, and replays
              every run locally at zero token cost.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href="/download"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("/download");
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[#08182c] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-slate-900/15 transition-colors hover:bg-slate-800"
              >
                Download for Windows
              </a>
              <a
                href="/features/browser-agent"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("/features/browser-agent");
                }}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-[#08182c] transition-colors hover:bg-slate-50"
              >
                How 0-Token Replay Works
              </a>
            </div>
          </div>

          <div className="mt-12">
            <InteractiveBrowserMockup />
          </div>
        </div>
      </section>

      {/* Stack Marquee */}
      <section className="border-y border-slate-100 bg-slate-50/50 py-8 overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Built on a native Windows local-first stack
          </h2>
        </div>
        <div className="relative mt-5 flex overflow-hidden">
          <div className="flex shrink-0 items-center gap-10 whitespace-nowrap animate-glide-ticker px-4">
            {[...TRUSTED_STACK_ITEMS, ...TRUSTED_STACK_ITEMS].map((item, i) => (
              <span
                key={`${item}-${i}`}
                className="font-mono text-sm font-semibold text-slate-500"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 3D App Grid & 3 Pillar Cards */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-[#08182c] sm:text-4xl">
              Unlimited sites and context. Zero connectors required.
            </h2>
            <p className="mt-4 text-base text-slate-600">
              Because Glide runs inside real isolated Chromium profiles with residential proxies,
              it operates every dashboard, internal portal, and SaaS app you already use.
            </p>
          </div>

          <div
            className={`glide-3d-grid mt-12 overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-b from-slate-50/90 via-white to-white px-4 py-8 shadow-xs sm:px-6 ${
              gridPaused ? "glide-paused" : ""
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="font-mono text-[11px] text-slate-400">
                24+ native browser targets · isolated cookies &amp; proxies
              </span>
              <button
                type="button"
                onClick={() => setGridPaused((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
              >
                {gridPaused ? (
                  <>
                    <Play className="h-3 w-3" /> Play grid
                  </>
                ) : (
                  <>
                    <Pause className="h-3 w-3" /> Pause grid
                  </>
                )}
              </button>
            </div>

            <div
              aria-label="Applications and portals Glide automates"
              className="glide-3d-plane mx-auto max-w-4xl space-y-3 pb-2"
            >
              {[
                { items: row1, cls: "animate-glide-row-a", offset: 0 },
                { items: row2, cls: "animate-glide-row-b", offset: 8 },
                { items: row3, cls: "animate-glide-row-a", offset: 16 },
              ].map((row, rIdx) => (
                <div
                  key={rIdx}
                  className={`grid grid-cols-4 gap-3 sm:grid-cols-8 ${row.cls}`}
                >
                  {row.items.map((tile, tIdx) => (
                    <div
                      key={tile.name}
                      style={{
                        animationDelay: `${((row.offset + tIdx) % 8) * 180}ms`,
                      }}
                      className="animate-glide-tile group flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white/95 p-3 shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:border-sky-300 hover:shadow-md"
                    >
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${tile.bg}`}
                      >
                        <BrandIcon name={tile.name} className="h-5 w-5" />
                      </div>
                      <span className="mt-1.5 text-[10px] font-medium text-slate-500 group-hover:text-[#08182c]">
                        {tile.name}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="glide-squircle border border-slate-200 bg-slate-50/70 p-6">
              <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-mono text-slate-400">
                  // AUTOFILL:portal.example.com
                </div>
                <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-mono text-slate-700">ops@company.com</span>
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] text-emerald-800">
                    DPAPI
                  </span>
                </div>
              </div>
              <h3 className="text-base font-bold text-[#08182c]">
                Blind DPAPI Sign-in
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Decrypts credentials in Rust for a single DOM turn and wipes memory immediately.
              </p>
            </div>

            <div className="glide-squircle border border-slate-200 bg-slate-50/70 p-6">
              <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 font-mono text-[11px]">
                <div className="text-indigo-600">GET /api/v2/invoices → 200 OK</div>
                <div className="mt-1 text-slate-500">
                  Captured by network_sniffer.ts
                </div>
                <div className="mt-2 inline-block rounded bg-sky-100 px-2 py-0.5 text-sky-800">
                  Direct HTTP Replay: 0 tokens
                </div>
              </div>
              <h3 className="text-base font-bold text-[#08182c]">
                XHR &amp; GraphQL Capture
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Records successful JSON endpoints alongside Patchright steps for instant API replay.
              </p>
            </div>

            <div className="glide-squircle border border-slate-200 bg-slate-50/70 p-6">
              <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 font-mono text-[11px]">
                <div className="text-slate-700"># Site Memory: billing.md</div>
                <div className="mt-1 text-slate-500">
                  - Wait for tbody tr before CSV export
                </div>
                <div className="mt-2 text-emerald-700">
                  Heartbeat: 0 9 * * * (off-screen)
                </div>
              </div>
              <h3 className="text-base font-bold text-[#08182c]">
                Markdown Memory &amp; Cron
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Inspect or edit <code className="font-mono">global.md</code> and per-domain notes
                indexed in SQLite FTS5.
              </p>
            </div>
          </div>

          {/* 0-Token Efficiency Block */}
          <div className="mt-14 grid grid-cols-1 items-center gap-8 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:grid-cols-2">
            <div>
              <h3 className="text-2xl font-bold text-[#08182c]">
                Compile once. Replay at 0 tokens forever.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Standard agents re-parse full screenshots or DOM trees every run. Glide uses{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">
                  ariaSnapshot()
                </code>{" "}
                only on cold exploration or UI drift, then executes cached Patchright JS or direct
                API replays with zero LLM calls.
              </p>
              <div className="mt-5 flex items-center gap-3">
                <a
                  href="/features/browser-agent"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate("/features/browser-agent");
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-600 hover:text-sky-700"
                >
                  Explore the 0-token compiler <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Recurring Run Profile (Per Execution)
                </span>
                <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setBenchMode("tokens")}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      benchMode === "tokens"
                        ? "bg-[#08182c] text-white"
                        : "text-slate-600"
                    }`}
                  >
                    LLM Tokens
                  </button>
                  <button
                    type="button"
                    onClick={() => setBenchMode("latency")}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      benchMode === "latency"
                        ? "bg-[#08182c] text-white"
                        : "text-slate-600"
                    }`}
                  >
                    Replay Model
                  </button>
                </div>
              </div>

              {benchMode === "tokens" ? (
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="flex justify-between font-medium">
                      <span>Glide Warm Replay (DOM / API)</span>
                      <span className="font-mono text-emerald-700">0 tokens</span>
                    </div>
                    <div className="mt-1 h-2.5 w-full rounded-full bg-slate-200">
                      <div className="h-full w-2 rounded-full bg-emerald-500" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-600">
                      <span>Glide Cold Compile (ariaSnapshot YAML)</span>
                      <span className="font-mono">~1,850 tokens once</span>
                    </div>
                    <div className="mt-1 h-2.5 w-full rounded-full bg-slate-200">
                      <div className="h-full w-1/3 rounded-full bg-sky-500" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-600">
                      <span>Un-cached Vision Loop (Every Run)</span>
                      <span className="font-mono">12,000+ tokens / run</span>
                    </div>
                    <div className="mt-1 h-2.5 w-full rounded-full bg-slate-200">
                      <div className="h-full w-full rounded-full bg-slate-400" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 font-mono text-xs text-slate-700">
                  <div className="flex justify-between rounded-lg bg-white p-2.5 border border-slate-200">
                    <span>0-Token API Replay</span>
                    <span className="text-emerald-700">Direct fetch() · 0 LLM</span>
                  </div>
                  <div className="flex justify-between rounded-lg bg-white p-2.5 border border-slate-200">
                    <span>0-Token DOM Replay</span>
                    <span className="text-sky-700">Cached Patchright JS · 0 LLM</span>
                  </div>
                  <div className="flex justify-between rounded-lg bg-white p-2.5 border border-slate-200">
                    <span>UI Drift Self-Healer</span>
                    <span className="text-indigo-700">Auto-recompiles via ariaSnapshot()</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Vault Section */}
      <section className="border-t border-slate-100 bg-slate-50/70 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-[#08182c] sm:text-4xl">
              Keeps your credentials safe, and autofills for you.
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Secrets are encrypted with Windows DPAPI, decrypted only for a single DOM injection
              turn, and logged in SQLite.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="glide-squircle border border-slate-200 bg-white p-6">
              <Lock className="h-6 w-6 text-sky-600" />
              <h3 className="mt-4 text-base font-bold text-[#08182c]">
                Secrets stay invisible to AI
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                LLMs emit <code className="font-mono text-xs">// AUTOFILL:domain</code>. Rust
                decrypts via <code className="font-mono text-xs">CryptUnprotectData</code> and
                frees with <code className="font-mono text-xs">LocalFree</code>.
              </p>
            </div>
            <div className="glide-squircle border border-slate-200 bg-white p-6 transition-shadow hover:shadow-md">
              <div className="flex items-center justify-between">
                <KeyRound className="h-6 w-6 text-indigo-600" />
                <div className="flex items-center gap-1.5 text-slate-500">
                  <BrandIcon name="1Password" className="h-4 w-4 text-sky-600" />
                  <BrandIcon name="Bitwarden" className="h-4 w-4 text-blue-600" />
                  <BrandIcon name="Chrome" className="h-4 w-4 text-slate-700" />
                </div>
              </div>
              <h3 className="mt-4 text-base font-bold text-[#08182c]">
                1-Click CSV Migration
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Import Chrome, 1Password, or Bitwarden CSV exports directly into DPAPI Vault with
                per-site <code className="font-mono text-xs">Allow</code> /{" "}
                <code className="font-mono text-xs">Ask first</code> policies.
              </p>
            </div>
            <div className="glide-squircle border border-slate-200 bg-white p-6">
              <ShieldCheck className="h-6 w-6 text-emerald-600" />
              <h3 className="mt-4 text-base font-bold text-[#08182c]">
                A record of every access
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Every DPAPI decrypt, HITL approval, MCP call, and remote trigger is appended to an
                immutable SQLite audit table.
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200/70 bg-gradient-to-r from-sky-50 via-white to-indigo-50 p-6">
            <div>
              <h3 className="text-lg font-bold text-[#08182c]">
                Glide DPAPI Vault — Built for 0-Human Agents
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Site-level access policies, zeroized plaintext buffers, and 1-click CSV import.
              </p>
            </div>
            <a
              href="/features/vault"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/features/vault");
              }}
              className="rounded-full bg-[#08182c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Inspect Vault Security →
            </a>
          </div>
        </div>
      </section>

      {/* Developers / MCP / Local-First Section */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-[#08182c] sm:text-4xl">
              Give your coding agents a real Windows browser.
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Spawn Glide from Claude Code, Cursor, or Codex over stdio MCP, call{" "}
              <code className="font-mono text-sm">127.0.0.1:41920</code>, or message it from
              Telegram, Slack, and Discord.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="glide-squircle border border-slate-200 bg-slate-950 p-6 text-slate-100">
              <Terminal className="h-6 w-6 text-sky-400" />
              <h3 className="mt-4 text-base font-bold">CLI &amp; Stdio MCP</h3>
              <p className="mt-1.5 text-sm text-slate-400">
                Run <code className="font-mono text-sky-300">glide.exe exec</code>, interactive{" "}
                <code className="font-mono text-sky-300">repl</code>, or{" "}
                <code className="font-mono text-sky-300">glide.exe mcp</code> directly.
              </p>
            </div>

            <div className="glide-squircle border border-slate-200 bg-white p-6">
              <Cpu className="h-6 w-6 text-indigo-600" />
              <h3 className="mt-4 text-base font-bold text-[#08182c]">
                BYOK or 100% Offline Ollama
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Unified OpenAI-compatible router auto-discovers local Ollama models or uses your
                encrypted OpenAI, Gemini, or Anthropic key.
              </p>
            </div>

            <div className="glide-squircle border border-slate-200 bg-white p-6">
              <Zap className="h-6 w-6 text-amber-500" />
              <h3 className="mt-4 text-base font-bold text-[#08182c]">
                Event-Driven Heartbeat + HITL
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Wakes on exact cron ticks without busy polling and gates payments or deletes behind
                desktop/Telegram human approval.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Sky CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="rounded-3xl bg-gradient-to-br from-sky-200/80 via-sky-100 to-indigo-100 px-6 py-16 text-center shadow-inner">
          <h2 className="text-3xl font-bold tracking-tight text-[#08182c] sm:text-4xl">
            Hand off your work now.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-700">
            Free, local-first Windows automation powered by Rust, Tauri v2, Patchright, and
            0-token replay.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <a
              href="/download"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/download");
              }}
              className="rounded-full bg-[#08182c] px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Download for Windows
            </a>
            <a
              href="/developers"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/developers");
              }}
              className="rounded-full border border-slate-300 bg-white/80 px-6 py-3 text-sm font-semibold text-[#08182c] hover:bg-white"
            >
              Read CLI &amp; MCP Docs
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
