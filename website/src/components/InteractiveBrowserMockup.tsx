import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";

type MockView = "feed" | "invoice-detail" | "price-detail";

export function InteractiveBrowserMockup() {
  const [paused, setPaused] = useState(false);
  const [view, setView] = useState<MockView>("feed");
  const [composerMode, setComposerMode] = useState<"Compile" | "Replay" | "Ask">(
    "Compile",
  );
  const [feedTab, setFeedTab] = useState<"tasks" | "routines">("tasks");
  const [guardOn, setGuardOn] = useState(true);

  return (
    <div className={paused ? "glide-paused" : ""}>
      <div className="mb-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
        >
          {paused ? (
            <>
              <Play className="h-3 w-3" /> Play illustration
            </>
          ) : (
            <>
              <Pause className="h-3 w-3" /> Pause illustration
            </>
          )}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/10">
        {/* Window Chrome */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/90 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            <span className="ml-3 rounded-md border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[11px] text-slate-500">
              {view === "feed"
                ? "glide://live-console"
                : view === "invoice-detail"
                  ? "glide://run/invoice-sync"
                  : "glide://run/pricing-diff"}
            </span>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700">
              <Zap className="h-3 w-3" /> 14,800 tokens saved
            </span>
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 font-mono text-[10px] text-sky-300">
              1440×900 stealth
            </span>
          </div>
        </div>

        <div className="grid min-h-[420px] grid-cols-1 md:grid-cols-12">
          {/* Left Sidebar */}
          <div className="border-b border-slate-200 bg-slate-50/70 p-3 md:col-span-3 md:border-r md:border-b-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Profiles
            </div>
            <div className="mt-1.5 space-y-1">
              {[
                { name: "Default Autonomous", active: true, badge: "0-Human" },
                { name: "Ops-US-Proxy", active: false, badge: "SOCKS5" },
                { name: "Finance-Guard", active: false, badge: "HITL" },
              ].map((p) => (
                <div
                  key={p.name}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                    p.active
                      ? "bg-white font-semibold text-[#08182c] shadow-xs border border-slate-200"
                      : "text-slate-600"
                  }`}
                >
                  <span className="truncate">{p.name}</span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {p.badge}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              0-Token Routines
            </div>
            <div className="mt-1.5 space-y-1 text-xs">
              <button
                type="button"
                onClick={() => setView("feed")}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                  view === "feed"
                    ? "bg-sky-50 font-semibold text-sky-800"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                Live Console
              </button>
              <button
                type="button"
                onClick={() => setView("invoice-detail")}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                  view === "invoice-detail"
                    ? "bg-sky-50 font-semibold text-sky-800"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span className="truncate">Portal Invoice Sync</span>
              </button>
              <button
                type="button"
                onClick={() => setView("price-detail")}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                  view === "price-detail"
                    ? "bg-sky-50 font-semibold text-sky-800"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <Globe className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span className="truncate">Competitor Price Diff</span>
              </button>
            </div>
          </div>

          {/* Main Interactive Workspace */}
          <div className="p-5 md:col-span-9">
            {view === "feed" ? (
              <div className="space-y-5">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <div className="text-xs text-slate-400">
                    Give Glide a task or click{" "}
                    <code className="rounded bg-slate-100 px-1 text-slate-700">
                      @global.md
                    </code>{" "}
                    for memory
                  </div>
                  <div className="mt-2 font-medium text-sm text-[#08182c]">
                    Log into vendor portal, open Invoices, and capture the /api/invoices JSON feed.
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(["Compile", "Replay", "Ask"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setComposerMode(m)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                            composerMode === m
                              ? "bg-[#08182c] text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setGuardOn((g) => !g)}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                          guardOn
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <ShieldAlert className="h-3 w-3" />
                        {guardOn ? "Guard HITL" : "Autonomous"}
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="rounded-md border border-slate-200 px-2 py-0.5 font-mono">
                        ollama / qwen2.5:7b
                      </span>
                      <button
                        type="button"
                        onClick={() => setView("invoice-detail")}
                        className="rounded-md bg-sky-500 px-3 py-1 font-semibold text-white hover:bg-sky-600 cursor-pointer"
                      >
                        Inspect Run →
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFeedTab("tasks")}
                        className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                          feedTab === "tasks"
                            ? "bg-[#08182c] text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        Concurrent Bots
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedTab("routines")}
                        className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                          feedTab === "routines"
                            ? "bg-[#08182c] text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        0-Token Routines
                      </button>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      Click any card to inspect trace
                    </span>
                  </div>

                  {feedTab === "tasks" ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => setView("invoice-detail")}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-left transition-all hover:border-sky-300 hover:bg-white cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-700">
                          <span className="h-2 w-2 rounded-full bg-sky-500 animate-glide-pulse" />
                          Running · Profile #1
                        </div>
                        <div className="mt-1.5 text-xs font-semibold text-[#08182c]">
                          Portal Invoice Sync
                        </div>
                        <div className="mt-2 space-y-1 font-mono text-[10px] text-slate-500">
                          <div>✓ DPAPI // AUTOFILL:vendor</div>
                          <div>✓ Sniffed GET /api/invoices</div>
                          <div className="text-emerald-700">✓ 0 tokens on replay</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setView("price-detail")}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-left transition-all hover:border-indigo-300 hover:bg-white cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          0-Token API · 1.1s
                        </div>
                        <div className="mt-1.5 text-xs font-semibold text-[#08182c]">
                          Competitor Price Diff
                        </div>
                        <div className="mt-2 space-y-1 font-mono text-[10px] text-slate-500">
                          <div>✓ Direct GraphQL replay</div>
                          <div>✓ 1,850 tokens saved</div>
                          <div>✓ Synced to research.md</div>
                        </div>
                      </button>

                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-left">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-700">
                          <Clock className="h-3.5 w-3.5" />
                          Heartbeat · 0 9 * * *
                        </div>
                        <div className="mt-1.5 text-xs font-semibold text-[#08182c]">
                          Morning Lead Brief
                        </div>
                        <div className="mt-2 space-y-1 font-mono text-[10px] text-slate-500">
                          <div>• 1440×900 off-screen</div>
                          <div>• Guard Mode enabled</div>
                          <div>• Telegram digest ready</div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
                      <div className="flex items-center justify-between">
                        <span>wf_invoice_sync · DOM + XHR/GraphQL</span>
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">
                          0 tok · 7,400 saved
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>wf_price_diff · Direct API Replay</span>
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">
                          0 tok · 5,550 saved
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4 animate-glide-fade-up">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setView("feed")}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      ← Back
                    </button>
                    <h4 className="text-sm font-bold text-[#08182c]">
                      {view === "invoice-detail"
                        ? "Portal Invoice Sync (DPAPI + 0-Token Replay)"
                        : "Competitor Price Diff (Direct GraphQL Replay)"}
                    </h4>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                    0 tokens on replay
                  </span>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="flex items-center gap-2 text-slate-600">
                    <Terminal className="h-3.5 w-3.5 text-sky-600" />
                    <span>
                      Loaded{" "}
                      <code className="font-mono text-slate-900">global.md</code> +{" "}
                      <code className="font-mono text-slate-900">
                        {view === "invoice-detail" ? "vendor.internal.md" : "pricing.md"}
                      </code>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Lock className="h-3.5 w-3.5 text-emerald-600" />
                    <span>
                      {view === "invoice-detail"
                        ? "Rust DPAPI decrypted credential for single-turn DOM injection & zeroized buffer"
                        : "Session cookies reused from isolated userDataDir profile"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Zap className="h-3.5 w-3.5 text-indigo-600" />
                    <span>
                      {view === "invoice-detail"
                        ? "Compiled Patchright JS + captured GET /api/invoices endpoint saved to SQLite"
                        : "Replayed captured GraphQL PricingQuery directly in 1.1s without LLM"}
                    </span>
                  </div>
                </div>

                <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] text-sky-200">
                  {view === "invoice-detail"
                    ? `// Compiled 0-token Patchright routine (SQLite)
await page.goto('https://vendor.internal/invoices');
if (await page.locator('input[type="password"]').isVisible()) {
  // AUTOFILL:vendor.internal
  await page.getByRole('button', { name: 'Sign in' }).click();
}
const res = await page.waitForResponse((r) => r.url().includes('/api/invoices'));
return await res.json();`
                    : `// Direct 0-token XHR/GraphQL API replay (network_sniffer.ts)
POST https://example.com/graphql [operationName: "PricingPlans"]
Status: 200 OK · Duration: 1.1s · LLM Tokens Used: 0`}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
