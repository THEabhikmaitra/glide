import { Database } from "bun:sqlite";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.GLIDE_SERVER_PORT || 41950);
const DATA_DIR = process.env.GLIDE_DATA_DIR || "/opt/glide/data";
const WEB_DIR = process.env.GLIDE_WEB_DIR || "/opt/glide/website-dist";
const DOWNLOADS_DIR = process.env.GLIDE_DOWNLOADS_DIR || "/opt/glide/downloads";
const ADMIN_TOKEN = process.env.GLIDE_ADMIN_TOKEN || "";
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL || "";
const LATEST_VERSION = process.env.GLIDE_VERSION || "0.2.0";

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, "fleet.db"), { create: true });
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS downloads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    os TEXT NOT NULL,
    arch TEXT NOT NULL,
    version TEXT NOT NULL,
    channel TEXT NOT NULL,
    country TEXT NOT NULL,
    continent TEXT NOT NULL,
    region TEXT NOT NULL,
    timezone TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS install_pings (
    install_id TEXT PRIMARY KEY,
    first_seen TEXT NOT NULL,
    last_seen TEXT NOT NULL,
    app_version TEXT NOT NULL,
    os TEXT NOT NULL,
    arch TEXT NOT NULL,
    os_locale TEXT NOT NULL,
    country TEXT NOT NULL,
    continent TEXT NOT NULL,
    region TEXT NOT NULL,
    timezone TEXT NOT NULL,
    role_segment TEXT NOT NULL,
    team_size_bucket TEXT NOT NULL,
    primary_use_case TEXT NOT NULL,
    tokens_saved INTEGER NOT NULL DEFAULT 0,
    zero_token_runs INTEGER NOT NULL DEFAULT 0,
    active_profiles INTEGER NOT NULL DEFAULT 0,
    active_routines INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS daily_active (
    day TEXT NOT NULL,
    install_id TEXT NOT NULL,
    app_version TEXT NOT NULL,
    country TEXT NOT NULL,
    role_segment TEXT NOT NULL,
    PRIMARY KEY (day, install_id)
  );
  CREATE TABLE IF NOT EXISTS update_checks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    current_version TEXT NOT NULL,
    latest_version TEXT NOT NULL,
    os TEXT NOT NULL,
    country TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS crashes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    app_version TEXT NOT NULL,
    os TEXT NOT NULL,
    arch TEXT NOT NULL,
    source TEXT NOT NULL,
    error_message TEXT NOT NULL,
    stack_summary TEXT NOT NULL,
    country TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS feedback (
    id TEXT PRIMARY KEY,
    ts TEXT NOT NULL,
    install_id TEXT NOT NULL,
    category TEXT NOT NULL,
    message TEXT NOT NULL,
    app_version TEXT NOT NULL,
    os TEXT NOT NULL,
    country TEXT NOT NULL,
    role_segment TEXT NOT NULL,
    timezone TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open'
  );
`);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

function inferContinent(country: string): string {
  if (["US", "CA", "MX"].includes(country)) return "NA";
  if (["BR", "AR", "CL", "CO", "PE"].includes(country)) return "SA";
  if (["GB", "DE", "FR", "NL", "ES", "IT", "PL", "SE", "CH", "UA"].includes(country)) return "EU";
  if (["IN", "JP", "SG", "KR", "ID", "VN", "TH", "AE", "IL"].includes(country)) return "AS";
  if (["AU", "NZ"].includes(country)) return "OC";
  if (["ZA", "NG", "EG", "KE"].includes(country)) return "AF";
  return "Unknown";
}

function resolveCoarseGeo(req: Request, body?: Record<string, unknown>) {
  // Never store raw client IP; read coarse CF edge headers or opt-in region/timezone
  const cfCountry = req.headers.get("cf-ipcountry") || "";
  const cfRegion = req.headers.get("cf-region") || "";
  const cfContinent = req.headers.get("cf-ipcontinent") || "";
  const bodyRegion = typeof body?.userRegion === "string" ? body.userRegion.trim() : "";
  const country = (cfCountry || bodyRegion || "XX").toUpperCase().slice(0, 8);
  const continent = (cfContinent || inferContinent(country)).toUpperCase();
  const region = (cfRegion || bodyRegion || "Unknown").slice(0, 64);
  const timezone =
    req.headers.get("cf-timezone") ||
    (typeof body?.timezone === "string" && body.timezone.trim()) ||
    "UTC";
  return { country, continent, region, timezone };
}

function safeStr(v: unknown, fallback: string, maxLen = 96): string {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, maxLen) : fallback;
}

function safeInt(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

function isAuthorized(req: Request): boolean {
  if (!ADMIN_TOKEN) return true;
  return (req.headers.get("Authorization") || "") === `Bearer ${ADMIN_TOKEN}`;
}

function contentTypeFor(filePath: string): string {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".svg")) return "image/svg+xml";
  if (filePath.endsWith(".json")) return "application/json; charset=utf-8";
  if (filePath.endsWith(".png")) return "image/png";
  if (filePath.endsWith(".ico")) return "image/x-icon";
  if (filePath.endsWith(".msi")) return "application/x-msi";
  if (filePath.endsWith(".exe")) return "application/vnd.microsoft.portable-executable";
  return "application/octet-stream";
}

Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(req) {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(req.url);
    const reqPath = url.pathname;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    // 1. Update check manifest
    if (reqPath === "/update/latest.json" && req.method === "GET") {
      const geo = resolveCoarseGeo(req);
      const currentVer = url.searchParams.get("current") || "unknown";
      const os = url.searchParams.get("os") || "windows";
      db.query(
        "INSERT INTO update_checks (ts, current_version, latest_version, os, country) VALUES (?1, ?2, ?3, ?4, ?5)",
      ).run(now, currentVer.slice(0, 32), LATEST_VERSION, os.slice(0, 32), geo.country);

      return json({
        version: LATEST_VERSION,
        pub_date: "2026-12-15T00:00:00Z",
        notes:
          "Win32 CreateDesktopW isolated runner, RFC 6238 TOTP & IMAPS 2FA, decoy/iframe Blind Autofill, retired-model fallback & 300ms API promotion.",
        download_url: `https://glide.zelmu.com/downloads/Glide_${LATEST_VERSION}_x64-setup.exe`,
        platforms: {
          "windows-x86_64": {
            url: `https://glide.zelmu.com/downloads/Glide_${LATEST_VERSION}_x64-setup.exe`,
          },
          "windows-x86_64-msi": {
            url: `https://glide.zelmu.com/downloads/Glide_${LATEST_VERSION}_x64_en-US.msi`,
          },
        },
      });
    }

    // 2. Download redirect / counter
    if (reqPath.startsWith("/dl/") && req.method === "GET") {
      const geo = resolveCoarseGeo(req);
      const target = reqPath.slice("/dl/".length);
      const isMsi = target.includes("msi");
      db.query(
        "INSERT INTO downloads (ts, os, arch, version, channel, country, continent, region, timezone) VALUES (?1, 'windows', 'x86_64', ?2, 'stable', ?3, ?4, ?5, ?6)",
      ).run(now, LATEST_VERSION, geo.country, geo.continent, geo.region, geo.timezone);

      const fileName = isMsi
        ? `Glide_${LATEST_VERSION}_x64_en-US.msi`
        : `Glide_${LATEST_VERSION}_x64-setup.exe`;
      return Response.redirect(`https://glide.zelmu.com/downloads/${fileName}`, 302);
    }

    // 3. Direct installer downloads
    if (reqPath.startsWith("/downloads/") && (req.method === "GET" || req.method === "HEAD")) {
      const fileName = path.basename(reqPath);
      const fullPath = path.join(DOWNLOADS_DIR, fileName);
      if (!fs.existsSync(fullPath)) {
        return json({ error: `Installer not found: ${fileName}` }, 404);
      }
      if (req.method === "GET") {
        const geo = resolveCoarseGeo(req);
        db.query(
          "INSERT INTO downloads (ts, os, arch, version, channel, country, continent, region, timezone) VALUES (?1, 'windows', 'x86_64', ?2, 'stable', ?3, ?4, ?5, ?6)",
        ).run(now, LATEST_VERSION, geo.country, geo.continent, geo.region, geo.timezone);
      }
      const file = Bun.file(fullPath);
      return new Response(req.method === "HEAD" ? null : file, {
        status: 200,
        headers: {
          "Content-Type": contentTypeFor(fullPath),
          "Content-Length": String(file.size),
          "Content-Disposition": `attachment; filename="${fileName}"`,
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    // 4. Opt-in active install ping (geography + demography)
    if (reqPath === "/ping" && req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const installId = safeStr(body.installId, "", 80);
      if (!installId) return json({ error: "installId required" }, 400);

      const geo = resolveCoarseGeo(req, body);
      const appVersion = safeStr(body.appVersion, LATEST_VERSION, 32);
      const os = safeStr(body.os, "windows", 32);
      const arch = safeStr(body.arch, "x86_64", 32);
      const osLocale = safeStr(body.osLocale, "en-US", 32);
      const roleSegment = safeStr(body.userRoleSegment, "Unspecified", 48);
      const teamSizeBucket = safeStr(body.teamSizeBucket, "Unspecified", 24);
      const primaryUseCase = safeStr(body.primaryUseCase, "Unspecified", 64);

      db.query(
        `INSERT INTO install_pings (
          install_id, first_seen, last_seen, app_version, os, arch, os_locale,
          country, continent, region, timezone, role_segment, team_size_bucket,
          primary_use_case, tokens_saved, zero_token_runs, active_profiles, active_routines
        ) VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)
        ON CONFLICT(install_id) DO UPDATE SET
          last_seen = excluded.last_seen,
          app_version = excluded.app_version,
          os = excluded.os,
          arch = excluded.arch,
          os_locale = excluded.os_locale,
          country = excluded.country,
          continent = excluded.continent,
          region = excluded.region,
          timezone = excluded.timezone,
          role_segment = excluded.role_segment,
          team_size_bucket = excluded.team_size_bucket,
          primary_use_case = excluded.primary_use_case,
          tokens_saved = excluded.tokens_saved,
          zero_token_runs = excluded.zero_token_runs,
          active_profiles = excluded.active_profiles,
          active_routines = excluded.active_routines`,
      ).run(
        installId,
        now,
        appVersion,
        os,
        arch,
        osLocale,
        geo.country,
        geo.continent,
        geo.region,
        geo.timezone,
        roleSegment,
        teamSizeBucket,
        primaryUseCase,
        safeInt(body.tokensSaved),
        safeInt(body.zeroTokenRuns),
        safeInt(body.activeProfiles),
        safeInt(body.activeRoutines),
      );

      db.query(
        "INSERT OR REPLACE INTO daily_active (day, install_id, app_version, country, role_segment) VALUES (?1, ?2, ?3, ?4, ?5)",
      ).run(today, installId, appVersion, geo.country, roleSegment);

      return json({ ok: true, country: geo.country, continent: geo.continent });
    }

    // 5. Crash reports
    if (reqPath === "/crash" && req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const geo = resolveCoarseGeo(req, body);
      db.query(
        "INSERT INTO crashes (ts, app_version, os, arch, source, error_message, stack_summary, country) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
      ).run(
        now,
        safeStr(body.appVersion, LATEST_VERSION, 32),
        safeStr(body.os, "windows", 32),
        safeStr(body.arch, "x86_64", 32),
        safeStr(body.source, "unknown", 32),
        safeStr(body.errorMessage, "Unknown error", 500),
        safeStr(body.stackSummary, "", 1500),
        geo.country,
      );
      return json({ ok: true });
    }

    // 6. User feedback
    if (reqPath === "/feedback" && req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const message = safeStr(body.message, "", 2000);
      if (!message) return json({ error: "Feedback message required" }, 400);

      const geo = resolveCoarseGeo(req, body);
      const id = `fb_${crypto.randomUUID().slice(0, 8)}`;
      const category = safeStr(body.category, "general", 32);
      const appVersion = safeStr(body.appVersion, LATEST_VERSION, 32);
      const os = safeStr(body.os, "windows", 32);
      const roleSegment = safeStr(body.userRoleSegment, "Unspecified", 48);

      db.query(
        "INSERT INTO feedback (id, ts, install_id, category, message, app_version, os, country, role_segment, timezone, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'open')",
      ).run(
        id,
        now,
        safeStr(body.installId, "anonymous", 80),
        category,
        message,
        appVersion,
        os,
        geo.country,
        roleSegment,
        geo.timezone,
      );

      if (DISCORD_WEBHOOK_URL) {
        void fetch(DISCORD_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `[Glide ${appVersion} | ${geo.country} | ${roleSegment}] (${category}): ${message}`,
          }),
        }).catch(() => {});
      }

      return json({ ok: true, id });
    }

    // 7. Fleet stats API
    if (reqPath === "/api/fleet/stats" && req.method === "GET") {
      if (!isAuthorized(req)) return json({ error: "Unauthorized" }, 401);

      const totals = db
        .query(
          "SELECT COUNT(*) as total_installs, COALESCE(SUM(tokens_saved), 0) as tokens_saved, COALESCE(SUM(zero_token_runs), 0) as zero_runs FROM install_pings",
        )
        .get() as { total_installs: number; tokens_saved: number; zero_runs: number };
      const dlRow = db.query("SELECT COUNT(*) as downloads FROM downloads").get() as {
        downloads: number;
      };
      const dauRow = db
        .query("SELECT COUNT(DISTINCT install_id) as c FROM daily_active WHERE day = ?1")
        .get(today) as { c: number };
      const wauRow = db
        .query("SELECT COUNT(DISTINCT install_id) as c FROM daily_active WHERE day >= date('now', '-7 days')")
        .get() as { c: number };
      const mauRow = db
        .query("SELECT COUNT(DISTINCT install_id) as c FROM daily_active WHERE day >= date('now', '-30 days')")
        .get() as { c: number };

      const crashes = db
        .query(
          "SELECT id, ts, app_version, os, source, error_message, country FROM crashes ORDER BY id DESC LIMIT 20",
        )
        .all();
      const feedback = db
        .query(
          "SELECT id, ts, category, message, app_version, os, country, role_segment, status FROM feedback ORDER BY ts DESC LIMIT 30",
        )
        .all();

      const totalInstalls = Number(totals?.total_installs ?? 0);
      const crashFreeRate =
        totalInstalls > 0
          ? Number(Math.max(0, 100 - (crashes.length / Math.max(1, totalInstalls)) * 100).toFixed(2))
          : 100;

      return json({
        kpis: {
          totalDownloads: Number(dlRow?.downloads ?? 0),
          totalInstalls,
          dau: Number(dauRow?.c ?? 0),
          wau: Number(wauRow?.c ?? 0),
          mau: Number(mauRow?.c ?? 0),
          crashFreeRate,
          tokensSaved: Number(totals?.tokens_saved ?? 0),
          zeroTokenRuns: Number(totals?.zero_runs ?? 0),
        },
        geography: {
          countries: db
            .query("SELECT country as label, COUNT(*) as count FROM install_pings GROUP BY country ORDER BY count DESC LIMIT 15")
            .all(),
          continents: db
            .query("SELECT continent as label, COUNT(*) as count FROM install_pings GROUP BY continent ORDER BY count DESC")
            .all(),
          timezones: db
            .query("SELECT timezone as label, COUNT(*) as count FROM install_pings GROUP BY timezone ORDER BY count DESC LIMIT 10")
            .all(),
        },
        demography: {
          roles: db
            .query("SELECT role_segment as label, COUNT(*) as count FROM install_pings GROUP BY role_segment ORDER BY count DESC")
            .all(),
          teamSizes: db
            .query("SELECT team_size_bucket as label, COUNT(*) as count FROM install_pings GROUP BY team_size_bucket ORDER BY count DESC")
            .all(),
          useCases: db
            .query("SELECT primary_use_case as label, COUNT(*) as count FROM install_pings GROUP BY primary_use_case ORDER BY count DESC")
            .all(),
          locales: db
            .query("SELECT os_locale as label, COUNT(*) as count FROM install_pings GROUP BY os_locale ORDER BY count DESC LIMIT 10")
            .all(),
        },
        versions: db
          .query("SELECT app_version as label, COUNT(*) as count FROM install_pings GROUP BY app_version ORDER BY count DESC")
          .all(),
        crashes,
        feedback,
      });
    }

    if (reqPath.startsWith("/api/fleet/feedback/") && req.method === "PATCH") {
      if (!isAuthorized(req)) return json({ error: "Unauthorized" }, 401);
      const id = reqPath.slice("/api/fleet/feedback/".length);
      const body = (await req.json().catch(() => ({}))) as { status?: string };
      const status = body.status === "resolved" ? "resolved" : "open";
      db.query("UPDATE feedback SET status = ?1 WHERE id = ?2").run(status, id);
      return json({ ok: true, id, status });
    }

    if (reqPath === "/health") {
      return json({ ok: true, service: "glide-web-and-fleet", version: LATEST_VERSION });
    }

    // 8. Public SPA Website (website/dist)
    const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
    const candidate = path.join(WEB_DIR, rel);
    const resolved = fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(WEB_DIR, "index.html");

    if (!fs.existsSync(resolved)) {
      return new Response("Glide website dist not deployed yet.", { status: 404 });
    }

    const file = Bun.file(resolved);
    return new Response(file, {
      status: 200,
      headers: {
        "Content-Type": contentTypeFor(resolved),
        "Cache-Control": resolved.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      },
    });
  },
});

console.log(`Glide OCI Server listening on http://127.0.0.1:${PORT} (v${LATEST_VERSION})`);
