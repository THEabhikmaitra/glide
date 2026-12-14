export interface Env {
  DB: D1Database;
  LATEST_VERSION: string;
  DOWNLOAD_BASE_URL: string;
  ADMIN_TOKEN?: string;
  DISCORD_WEBHOOK_URL?: string;
}

interface CfGeo {
  country?: string;
  continent?: string;
  region?: string;
  timezone?: string;
}

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS,
    },
  });
}

function resolveCoarseGeo(request: Request, body?: Record<string, unknown>) {
  const cf = ((request as Request & { cf?: CfGeo }).cf ?? {}) as CfGeo;
  const fallbackRegion =
    typeof body?.userRegion === "string" && body.userRegion.trim()
      ? body.userRegion.trim().toUpperCase().slice(0, 8)
      : "Unknown";
  const country = (cf.country || fallbackRegion || "XX").toUpperCase();
  const continent = (cf.continent || inferContinent(country)).toUpperCase();
  const region = cf.region || fallbackRegion || "Unknown";
  const timezone =
    cf.timezone ||
    (typeof body?.timezone === "string" && body.timezone.trim()) ||
    "UTC";

  return { country, continent, region, timezone };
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

function safeStr(v: unknown, fallback: string, maxLen = 96): string {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, maxLen) : fallback;
}

function safeInt(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

function isAdminAuthorized(request: Request, env: Env): boolean {
  if (!env.ADMIN_TOKEN) return true;
  const auth = request.headers.get("Authorization") ?? "";
  return auth === `Bearer ${env.ADMIN_TOKEN}`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    // 1. In-App Update Feed (/update/latest.json)
    if (path === "/update/latest.json" && request.method === "GET") {
      const geo = resolveCoarseGeo(request);
      const currentVer = url.searchParams.get("current") || "unknown";
      const os = url.searchParams.get("os") || "windows";
      await env.DB.prepare(
        "INSERT INTO update_checks (ts, current_version, latest_version, os, country) VALUES (?1, ?2, ?3, ?4, ?5)",
      )
        .bind(now, currentVer.slice(0, 32), env.LATEST_VERSION, os.slice(0, 32), geo.country)
        .run()
        .catch(() => {});

      const v = env.LATEST_VERSION || "0.2.0";
      return jsonResponse({
        version: v,
        pub_date: "2026-12-15T00:00:00Z",
        notes:
          "Win32 CreateDesktopW isolated runner, RFC 6238 TOTP & IMAPS 2FA, decoy/iframe Blind Autofill, retired-model fallback & 300ms API promotion.",
        download_url: `${env.DOWNLOAD_BASE_URL}/v${v}/Glide_${v}_x64-setup.exe`,
        platforms: {
          "windows-x86_64": {
            url: `${env.DOWNLOAD_BASE_URL}/v${v}/Glide_${v}_x64-setup.exe`,
          },
          "windows-aarch64": {
            url: `${env.DOWNLOAD_BASE_URL}/v${v}/Glide_${v}_arm64-setup.exe`,
          },
        },
      });
    }

    // 2. Installer Download Redirect + Geo Hit Counter (/dl/:target)
    if (path.startsWith("/dl/") && request.method === "GET") {
      const geo = resolveCoarseGeo(request);
      const target = path.slice("/dl/".length);
      const os = target.includes("mac") ? "macos" : target.includes("linux") ? "linux" : "windows";
      const arch = target.includes("arm64") ? "aarch64" : "x86_64";
      const v = env.LATEST_VERSION || "0.2.0";

      await env.DB.prepare(
        "INSERT INTO downloads (ts, os, arch, version, channel, country, continent, region, timezone) VALUES (?1, ?2, ?3, ?4, 'stable', ?5, ?6, ?7, ?8)",
      )
        .bind(now, os, arch, v, geo.country, geo.continent, geo.region, geo.timezone)
        .run();

      const dest = `${env.DOWNLOAD_BASE_URL}/v${v}/Glide_${v}_${arch === "aarch64" ? "arm64" : "x64"}-setup.exe`;
      return Response.redirect(dest, 302);
    }

    // 3. Opt-in Active Install Heartbeat (/ping) — Geography & Demography
    if (path === "/ping" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const installId = safeStr(body.installId, "", 80);
      if (!installId) return jsonResponse({ error: "installId required" }, 400);

      const geo = resolveCoarseGeo(request, body);
      const appVersion = safeStr(body.appVersion, "0.1.0", 32);
      const os = safeStr(body.os, "windows", 32);
      const arch = safeStr(body.arch, "x86_64", 32);
      const osLocale = safeStr(body.osLocale, "en-US", 32);
      const roleSegment = safeStr(body.userRoleSegment, "Unspecified", 48);
      const teamSizeBucket = safeStr(body.teamSizeBucket, "Unspecified", 24);
      const primaryUseCase = safeStr(body.primaryUseCase, "Unspecified", 64);

      await env.DB.batch([
        env.DB.prepare(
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
        ).bind(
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
        ),
        env.DB.prepare(
          `INSERT OR REPLACE INTO daily_active (day, install_id, app_version, country, role_segment)
           VALUES (?1, ?2, ?3, ?4, ?5)`,
        ).bind(today, installId, appVersion, geo.country, roleSegment),
      ]);

      return jsonResponse({ ok: true, country: geo.country, continent: geo.continent });
    }

    // 4. Crash Telemetry (/crash)
    if (path === "/crash" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const geo = resolveCoarseGeo(request, body);
      await env.DB.prepare(
        "INSERT INTO crashes (ts, app_version, os, arch, source, error_message, stack_summary, country) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
      )
        .bind(
          now,
          safeStr(body.appVersion, "0.1.0", 32),
          safeStr(body.os, "windows", 32),
          safeStr(body.arch, "x86_64", 32),
          safeStr(body.source, "unknown", 32),
          safeStr(body.errorMessage, "Unknown error", 500),
          safeStr(body.stackSummary, "", 1500),
          geo.country,
        )
        .run();
      return jsonResponse({ ok: true });
    }

    // 5. User Feedback Inbox (/feedback)
    if (path === "/feedback" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const message = safeStr(body.message, "", 2000);
      if (!message) return jsonResponse({ error: "Feedback message required" }, 400);

      const geo = resolveCoarseGeo(request, body);
      const id = `fb_${crypto.randomUUID().slice(0, 8)}`;
      const category = safeStr(body.category, "general", 32);
      const appVersion = safeStr(body.appVersion, "0.1.0", 32);
      const os = safeStr(body.os, "windows", 32);
      const roleSegment = safeStr(body.userRoleSegment, "Unspecified", 48);

      await env.DB.prepare(
        "INSERT INTO feedback (id, ts, install_id, category, message, app_version, os, country, role_segment, timezone, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'open')",
      )
        .bind(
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
        )
        .run();

      if (env.DISCORD_WEBHOOK_URL) {
        await fetch(env.DISCORD_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `[Glide ${appVersion} | ${geo.country} | ${roleSegment}] (${category}): ${message}`,
          }),
        }).catch(() => {});
      }

      return jsonResponse({ ok: true, id });
    }

    // 6. Developer Fleet Stats API (/api/fleet/stats)
    if (path === "/api/fleet/stats" && request.method === "GET") {
      if (!isAdminAuthorized(request, env)) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      const [
        totals,
        dlCount,
        dauRes,
        wauRes,
        mauRes,
        countries,
        continents,
        timezones,
        roles,
        teamSizes,
        useCases,
        locales,
        versions,
        recentCrashes,
        recentFeedback,
      ] = await Promise.all([
        env.DB.prepare(
          "SELECT COUNT(*) as total_installs, COALESCE(SUM(tokens_saved), 0) as tokens_saved, COALESCE(SUM(zero_token_runs), 0) as zero_runs FROM install_pings",
        ).first(),
        env.DB.prepare("SELECT COUNT(*) as downloads FROM downloads").first(),
        env.DB.prepare("SELECT COUNT(DISTINCT install_id) as c FROM daily_active WHERE day = ?1")
          .bind(today)
          .first(),
        env.DB.prepare(
          "SELECT COUNT(DISTINCT install_id) as c FROM daily_active WHERE day >= date('now', '-7 days')",
        ).first(),
        env.DB.prepare(
          "SELECT COUNT(DISTINCT install_id) as c FROM daily_active WHERE day >= date('now', '-30 days')",
        ).first(),
        env.DB.prepare(
          "SELECT country as label, COUNT(*) as count FROM install_pings GROUP BY country ORDER BY count DESC LIMIT 15",
        ).all(),
        env.DB.prepare(
          "SELECT continent as label, COUNT(*) as count FROM install_pings GROUP BY continent ORDER BY count DESC",
        ).all(),
        env.DB.prepare(
          "SELECT timezone as label, COUNT(*) as count FROM install_pings GROUP BY timezone ORDER BY count DESC LIMIT 10",
        ).all(),
        env.DB.prepare(
          "SELECT role_segment as label, COUNT(*) as count FROM install_pings GROUP BY role_segment ORDER BY count DESC",
        ).all(),
        env.DB.prepare(
          "SELECT team_size_bucket as label, COUNT(*) as count FROM install_pings GROUP BY team_size_bucket ORDER BY count DESC",
        ).all(),
        env.DB.prepare(
          "SELECT primary_use_case as label, COUNT(*) as count FROM install_pings GROUP BY primary_use_case ORDER BY count DESC",
        ).all(),
        env.DB.prepare(
          "SELECT os_locale as label, COUNT(*) as count FROM install_pings GROUP BY os_locale ORDER BY count DESC LIMIT 10",
        ).all(),
        env.DB.prepare(
          "SELECT app_version as label, COUNT(*) as count FROM install_pings GROUP BY app_version ORDER BY count DESC",
        ).all(),
        env.DB.prepare(
          "SELECT id, ts, app_version, os, source, error_message, country FROM crashes ORDER BY id DESC LIMIT 20",
        ).all(),
        env.DB.prepare(
          "SELECT id, ts, category, message, app_version, os, country, role_segment, status FROM feedback ORDER BY ts DESC LIMIT 30",
        ).all(),
      ]);

      const totalInstalls = Number((totals as { total_installs?: number } | null)?.total_installs ?? 0);
      const crashList = recentCrashes.results ?? [];
      const crashFreeRate =
        totalInstalls > 0
          ? Number(Math.max(0, 100 - (crashList.length / Math.max(1, totalInstalls)) * 100).toFixed(2))
          : 100;

      return jsonResponse({
        kpis: {
          totalDownloads: Number((dlCount as { downloads?: number } | null)?.downloads ?? 0),
          totalInstalls,
          dau: Number((dauRes as { c?: number } | null)?.c ?? 0),
          wau: Number((wauRes as { c?: number } | null)?.c ?? 0),
          mau: Number((mauRes as { c?: number } | null)?.c ?? 0),
          crashFreeRate,
          tokensSaved: Number((totals as { tokens_saved?: number } | null)?.tokens_saved ?? 0),
          zeroTokenRuns: Number((totals as { zero_runs?: number } | null)?.zero_runs ?? 0),
        },
        geography: {
          countries: countries.results ?? [],
          continents: continents.results ?? [],
          timezones: timezones.results ?? [],
        },
        demography: {
          roles: roles.results ?? [],
          teamSizes: teamSizes.results ?? [],
          useCases: useCases.results ?? [],
          locales: locales.results ?? [],
        },
        versions: versions.results ?? [],
        crashes: crashList,
        feedback: recentFeedback.results ?? [],
      });
    }

    if (path.startsWith("/api/fleet/feedback/") && request.method === "PATCH") {
      if (!isAdminAuthorized(request, env)) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }
      const id = path.slice("/api/fleet/feedback/".length);
      const body = (await request.json().catch(() => ({}))) as { status?: string };
      const status = body.status === "resolved" ? "resolved" : "open";
      await env.DB.prepare("UPDATE feedback SET status = ?1 WHERE id = ?2").bind(status, id).run();
      return jsonResponse({ ok: true, id, status });
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
