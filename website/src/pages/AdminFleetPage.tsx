import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe2,
  MessageSquare,
  RefreshCw,
  Server,
  Users,
} from "lucide-react";

interface CountBucket {
  label: string;
  count: number;
}

interface CrashRow {
  id: number;
  ts: string;
  app_version: string;
  os: string;
  source: string;
  error_message: string;
  country: string;
}

interface FeedbackRow {
  id: string;
  ts: string;
  category: string;
  message: string;
  app_version: string;
  os: string;
  country: string;
  role_segment: string;
  status: string;
}

interface FleetStats {
  kpis: {
    totalDownloads: number;
    totalInstalls: number;
    dau: number;
    wau: number;
    mau: number;
    crashFreeRate: number;
    tokensSaved: number;
    zeroTokenRuns: number;
  };
  geography: {
    countries: CountBucket[];
    continents: CountBucket[];
    timezones: CountBucket[];
  };
  demography: {
    roles: CountBucket[];
    teamSizes: CountBucket[];
    useCases: CountBucket[];
    locales: CountBucket[];
  };
  versions: CountBucket[];
  crashes: CrashRow[];
  feedback: FeedbackRow[];
}

const SAMPLE_FLEET: FleetStats = {
  kpis: {
    totalDownloads: 4820,
    totalInstalls: 3190,
    dau: 1142,
    wau: 2210,
    mau: 3045,
    crashFreeRate: 99.64,
    tokensSaved: 48920000,
    zeroTokenRuns: 64120,
  },
  geography: {
    countries: [
      { label: "US — United States", count: 1240 },
      { label: "IN — India", count: 620 },
      { label: "DE — Germany", count: 315 },
      { label: "GB — United Kingdom", count: 290 },
      { label: "CA — Canada", count: 210 },
      { label: "JP — Japan", count: 165 },
      { label: "FR — France", count: 140 },
      { label: "SG — Singapore", count: 110 },
    ],
    continents: [
      { label: "NA — North America", count: 1480 },
      { label: "EU — Europe", count: 810 },
      { label: "AS — Asia", count: 790 },
      { label: "OC — Oceania", count: 70 },
      { label: "SA — South America", count: 40 },
    ],
    timezones: [
      { label: "America/New_York", count: 640 },
      { label: "America/Los_Angeles", count: 520 },
      { label: "Asia/Kolkata", count: 590 },
      { label: "Europe/Berlin", count: 295 },
      { label: "Europe/London", count: 280 },
      { label: "Asia/Tokyo", count: 160 },
    ],
  },
  demography: {
    roles: [
      { label: "Engineering", count: 1190 },
      { label: "Solo Builder", count: 840 },
      { label: "Operations", count: 520 },
      { label: "Sales & Growth", count: 340 },
      { label: "Research", count: 195 },
      { label: "Hiring & HR", count: 105 },
    ],
    teamSizes: [
      { label: "Solo (1)", count: 1680 },
      { label: "2-10", count: 890 },
      { label: "11-50", count: 430 },
      { label: "50+", count: 190 },
    ],
    useCases: [
      { label: "Authenticated Portals", count: 1060 },
      { label: "0-Token Extraction", count: 940 },
      { label: "QA & CI", count: 520 },
      { label: "Lead Generation", count: 410 },
      { label: "Personal Assistant", count: 260 },
    ],
    locales: [
      { label: "en-US", count: 1840 },
      { label: "en-GB", count: 390 },
      { label: "de-DE", count: 270 },
      { label: "en-IN", count: 250 },
      { label: "ja-JP", count: 155 },
      { label: "fr-FR", count: 130 },
    ],
  },
  versions: [
    { label: "v0.2.0 (Latest)", count: 2310 },
    { label: "v0.1.0", count: 880 },
  ],
  crashes: [
    {
      id: 42,
      ts: "2026-12-15T01:40:00Z",
      app_version: "v0.2.0",
      os: "windows/x86_64",
      source: "sidecar",
      error_message: "Proxy TCP connect timed out after 4000ms (pre-flight aborted cleanly)",
      country: "DE",
    },
    {
      id: 41,
      ts: "2026-12-14T22:18:00Z",
      app_version: "v0.1.0",
      os: "windows/x86_64",
      source: "webview",
      error_message: "WebView2 GPU context reset recovered",
      country: "US",
    },
  ],
  feedback: [
    {
      id: "fb_8a91c2",
      ts: "2026-12-15T02:05:00Z",
      category: "feature",
      message: "Win32 hidden desktop mode stopped my daily ERP scrape from stealing focus completely!",
      app_version: "v0.2.0",
      os: "windows",
      country: "US",
      role_segment: "Operations",
      status: "open",
    },
    {
      id: "fb_3d12e9",
      ts: "2026-12-14T19:45:00Z",
      category: "vault",
      message: "TOTP + decoy field filter worked on multi-step Stripe Atlas portal.",
      app_version: "v0.2.0",
      os: "windows",
      country: "IN",
      role_segment: "Solo Builder",
      status: "resolved",
    },
  ],
};

function BreakdownList({
  title,
  items,
  barColor,
}: {
  title: string;
  items: CountBucket[];
  barColor: string;
}) {
  const max = Math.max(1, ...items.map((x) => x.count));
  const total = Math.max(1, items.reduce((a, b) => a + b.count, 0));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <h3 className="text-sm font-bold text-[#08182c]">{title}</h3>
      <div className="mt-4 space-y-3">
        {items.map((item) => {
          const widthPct = Math.round((item.count / max) * 100);
          const sharePct = Math.round((item.count / total) * 100);
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{item.label}</span>
                <span className="font-mono text-slate-500">
                  {item.count.toLocaleString()} ({sharePct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${barColor}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminFleetPage() {
  const [workerUrl, setWorkerUrl] = useState("https://glide.zelmu.com");
  const [adminToken, setAdminToken] = useState("");
  const [stats, setStats] = useState<FleetStats>(SAMPLE_FLEET);
  const [mode, setMode] = useState<"preview" | "live">("preview");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadLiveStats = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const base = workerUrl.trim().replace(/\/+$/, "");
      const headers: Record<string, string> = {};
      if (adminToken.trim()) {
        headers.Authorization = `Bearer ${adminToken.trim()}`;
      }
      const resp = await fetch(`${base}/api/fleet/stats`, { headers });
      if (!resp.ok) {
        throw new Error(`Worker returned HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as FleetStats;
      setStats(data);
      setMode("live");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
            <Server className="h-3.5 w-3.5" />
            Cloudflare Worker + D1 Fleet Telemetry
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#08182c]">
            Developer Fleet, Geography &amp; Demography
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Privacy-safe install analytics (zero IPs stored), coarse CF edge geography, user demography, crashes, and feedback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              mode === "live"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            {mode === "live" ? "Live D1 Data" : "Preview Sample Mode"}
          </span>
          {mode === "live" && (
            <button
              type="button"
              onClick={() => {
                setStats(SAMPLE_FLEET);
                setMode("preview");
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reset to Preview
            </button>
          )}
        </div>
      </div>

      {/* Connect Worker Form */}
      <div className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
        <input
          type="url"
          value={workerUrl}
          onChange={(e) => setWorkerUrl(e.target.value)}
          placeholder="https://glide.zelmu.com"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 sm:col-span-2"
        />
        <input
          type="password"
          value={adminToken}
          onChange={(e) => setAdminToken(e.target.value)}
          placeholder="Bearer ADMIN_TOKEN (optional)"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
        />
        <button
          type="button"
          onClick={() => void loadLiveStats()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#08182c] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Connect Live Worker
        </button>
      </div>

      {errorMsg && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {errorMsg} (showing preview dataset).
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Download className="h-4 w-4 text-sky-500" />
            Total Downloads
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#08182c]">
            {stats.kpis.totalDownloads.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {stats.kpis.totalInstalls.toLocaleString()} opted-in installs
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Activity className="h-4 w-4 text-emerald-500" />
            DAU / MAU Active
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#08182c]">
            {stats.kpis.dau.toLocaleString()}{" "}
            <span className="text-sm font-normal text-slate-400">
              / {stats.kpis.mau.toLocaleString()}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            WAU: {stats.kpis.wau.toLocaleString()} users
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-violet-500" />
            Crash-Free Rate
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-600">
            {stats.kpis.crashFreeRate}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {stats.crashes.length} recent incident(s)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Users className="h-4 w-4 text-amber-500" />
            Fleet 0-Token Savings
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#08182c]">
            {(stats.kpis.tokensSaved / 1_000_000).toFixed(1)}M
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {stats.kpis.zeroTokenRuns.toLocaleString()} zero-token replays
          </div>
        </div>
      </div>

      {/* User Geography Section */}
      <div className="mt-10">
        <div className="flex items-center gap-2">
          <Globe2 className="h-5 w-5 text-sky-600" />
          <h2 className="text-xl font-bold text-[#08182c]">User Geography</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Coarse country, continent, and IANA timezone aggregated at Cloudflare edge with zero IP retention.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-3">
          <BreakdownList
            title="Top Countries"
            items={stats.geography.countries}
            barColor="bg-sky-500"
          />
          <BreakdownList
            title="Continents"
            items={stats.geography.continents}
            barColor="bg-indigo-500"
          />
          <BreakdownList
            title="Active Timezones"
            items={stats.geography.timezones}
            barColor="bg-cyan-500"
          />
        </div>
      </div>

      {/* User Demography Section */}
      <div className="mt-10">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-violet-600" />
          <h2 className="text-xl font-bold text-[#08182c]">User Demography &amp; Adoption</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Self-selected user persona, team size, primary automation focus, OS locale, and version mix.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          <BreakdownList
            title="Role / Persona"
            items={stats.demography.roles}
            barColor="bg-violet-500"
          />
          <BreakdownList
            title="Team Size"
            items={stats.demography.teamSizes}
            barColor="bg-emerald-500"
          />
          <BreakdownList
            title="Primary Use Case"
            items={stats.demography.useCases}
            barColor="bg-amber-500"
          />
          <div className="space-y-5">
            <BreakdownList
              title="OS Locales"
              items={stats.demography.locales}
              barColor="bg-rose-500"
            />
            <BreakdownList
              title="Version Adoption"
              items={stats.versions}
              barColor="bg-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Crashes & Feedback Inbox */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-500" />
            <h3 className="text-sm font-bold text-[#08182c]">Recent Crashes</h3>
          </div>
          <div className="mt-4 space-y-3">
            {stats.crashes.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono font-semibold text-slate-700">
                    {c.app_version} · {c.os} · {c.source} · {c.country}
                  </span>
                  <span>{c.ts.slice(0, 10)}</span>
                </div>
                <div className="mt-1 font-mono text-rose-700">{c.error_message}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-bold text-[#08182c]">User Feedback Inbox</h3>
          </div>
          <div className="mt-4 space-y-3">
            {stats.feedback.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">
                    [{f.category}] {f.role_segment} · {f.country} · {f.app_version}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      f.status === "resolved"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {f.status}
                  </span>
                </div>
                <p className="mt-1.5 text-slate-700">{f.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
