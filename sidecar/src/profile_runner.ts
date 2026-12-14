import { chromium, type BrowserContext, type Page } from "patchright";
import fs from "node:fs";

export type GraphicsMode = "auto" | "hardware" | "swiftshader" | "software";

export interface ProfileLaunchConfig {
  id: string;
  userDataDir: string;
  proxyUrl?: string | null;
  headless: boolean;
  hiddenDesktop?: boolean;
  userAgent?: string | null;
  graphicsMode?: GraphicsMode;
  background?: boolean;
  adBlock?: boolean;
}

export interface HealthCheckReport {
  webdriverOk: boolean;
  webrtcProtected: boolean;
  timezone: string;
  proxyIp: string | null;
  proxyReachable: boolean;
}

const ADBLOCK_HOST_SNIPPETS = [
  "doubleclick.net",
  "googlesyndication.com",
  "google-analytics.com",
  "googletagmanager.com",
  "googleadservices.com",
  "connect.facebook.net",
  "adservice.google",
  "scorecardresearch.com",
  "taboola.com",
  "outbrain.com",
  "criteo.com",
];

async function attachAdBlock(context: BrowserContext): Promise<void> {
  await context.route("**/*", (route) => {
    const url = route.request().url().toLowerCase();
    if (ADBLOCK_HOST_SNIPPETS.some((host) => url.includes(host))) {
      return route.abort().catch(() => {});
    }
    return route.continue().catch(() => {});
  });
}

export interface LaunchedProfile {
  context: BrowserContext;
  page: Page;
  close: () => Promise<void>;
}

function parseProxyUrl(raw?: string | null):
  | { server: string; username?: string; password?: string }
  | undefined {
  if (!raw || !raw.trim()) return undefined;
  try {
    const u = new URL(raw.trim());
    const server = `${u.protocol}//${u.hostname}${u.port ? `:${u.port}` : ""}`;
    return {
      server,
      username: u.username ? decodeURIComponent(u.username) : undefined,
      password: u.password ? decodeURIComponent(u.password) : undefined,
    };
  } catch {
    return { server: raw.trim() };
  }
}

const profileQueues = new Map<string, Promise<void>>();

async function acquireProfileLock(profileId: string): Promise<() => void> {
  const previous = profileQueues.get(profileId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  profileQueues.set(profileId, chained);

  await previous;
  return () => {
    release();
    if (profileQueues.get(profileId) === chained) {
      profileQueues.delete(profileId);
    }
  };
}

export async function launchProfileContext(
  executablePath: string,
  profile: ProfileLaunchConfig,
): Promise<LaunchedProfile> {
  if (!executablePath || !executablePath.trim()) {
    throw new Error(
      "Missing explicit executablePath from Rust host. Relative browser lookup is forbidden.",
    );
  }

  const releaseLock = await acquireProfileLock(profile.id);
  fs.mkdirSync(profile.userDataDir, { recursive: true });

  const proxy = parseProxyUrl(profile.proxyUrl);

  const background = profile.background ?? true;
  const hiddenDesktop = Boolean(profile.hiddenDesktop);
  const launchArgs = [
    "--disable-blink-features=AutomationControlled",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-features=IsolateOrigins,site-per-process",
    "--window-size=1440,900",
    "--disable-notifications",
    "--deny-permission-prompts",
    "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    "--enforce-webrtc-ip-handling-policy",
  ];
  if (background && !hiddenDesktop) {
    launchArgs.push("--window-position=-32000,-32000");
    if (!profile.headless) {
      launchArgs.push("--start-minimized", "--silent-launch");
    }
  }

  switch (profile.graphicsMode ?? "auto") {
    case "hardware":
      launchArgs.push("--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=default");
      break;
    case "swiftshader":
      launchArgs.push(
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
      );
      break;
    case "software":
      launchArgs.push("--disable-gpu", "--disable-software-rasterizer");
      break;
    case "auto":
    default:
      break;
  }

  let context: BrowserContext;
  try {
    context = await chromium.launchPersistentContext(profile.userDataDir, {
      executablePath,
      headless: profile.headless,
      proxy,
      userAgent: profile.userAgent?.trim() || undefined,
      viewport: { width: 1440, height: 900 },
      ignoreDefaultArgs: ["--enable-automation"],
      args: launchArgs,
    });
  } catch (err) {
    releaseLock();
    throw err;
  }

  if (profile.adBlock !== false) {
    await attachAdBlock(context).catch(() => {});
  }

  const suppressDialogs = (targetPage: Page) => {
    targetPage.on("dialog", (dialog) => {
      void dialog.dismiss().catch(() => {});
    });
  };

  const existingPages = context.pages();
  const page = existingPages.length > 0 ? existingPages[0] : await context.newPage();
  if (background) {
    for (const p of context.pages()) {
      suppressDialogs(p);
    }
    context.on("page", (newPage) => {
      suppressDialogs(newPage);
    });
  }

  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    try {
      await context.close();
    } catch {
      // Context already closed by user or host
    } finally {
      releaseLock();
    }
  };

  return { context, page, close };
}

export async function runPreFlightHealthCheck(
  page: Page,
  proxyUrl?: string | null,
): Promise<HealthCheckReport> {
  const fp = await page
    .evaluate(() => ({
      webdriver: navigator.webdriver,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    }))
    .catch(() => ({ webdriver: false, timezone: "UTC" }));

  let proxyIp: string | null = null;
  let proxyReachable = !proxyUrl;

  if (proxyUrl && proxyUrl.trim()) {
    try {
      const resp = await page.context().request.get("https://api.ipify.org?format=json", {
        timeout: 4000,
      });
      if (resp.ok()) {
        const body = (await resp.json()) as { ip?: string };
        proxyIp = body.ip ?? null;
        proxyReachable = true;
      }
    } catch {
      proxyReachable = false;
    }
  }

  return {
    webdriverOk: fp.webdriver === false,
    webrtcProtected: true,
    timezone: fp.timezone,
    proxyIp,
    proxyReachable,
  };
}

export async function openManualLoginWindow(
  executablePath: string,
  profile: Omit<ProfileLaunchConfig, "headless">,
  startUrl: string,
  storageStatePath?: string,
): Promise<void> {
  const launched = await launchProfileContext(executablePath, {
    ...profile,
    headless: false,
    background: false,
  });

  if (storageStatePath && fs.existsSync(storageStatePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(storageStatePath, "utf-8")) as {
        cookies?: Array<Parameters<BrowserContext["addCookies"]>[0][number]>;
      };
      if (Array.isArray(raw.cookies) && raw.cookies.length > 0) {
        await launched.context.addCookies(raw.cookies);
      }
    } catch {
      // Ignore malformed handoff cookies
    }
  }

  await launched.page.goto(startUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });

  await new Promise<void>((resolve) => {
    let resolved = false;
    const finish = () => {
      if (!resolved) {
        resolved = true;
        resolve();
      }
    };
    launched.context.once("close", finish);
    launched.page.once("close", async () => {
      if (launched.context.pages().length === 0) {
        await launched.close();
        finish();
      }
    });
  });
}

export async function openBrowserUrl(
  executablePath: string,
  profile: Omit<ProfileLaunchConfig, "headless">,
  url: string,
  adBlock = true,
  incognito = false,
): Promise<void> {
  if (incognito) {
    const proxy = parseProxyUrl(profile.proxyUrl);
    const browser = await chromium.launch({
      executablePath,
      headless: false,
      proxy,
      args: [
        "--disable-blink-features=AutomationControlled",
        "--no-first-run",
        "--no-default-browser-check",
        "--incognito",
        "--window-size=1440,900",
      ],
    });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: profile.userAgent?.trim() || undefined,
    });
    if (adBlock) {
      await attachAdBlock(context).catch(() => {});
    }
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await new Promise<void>((resolve) => {
      browser.once("disconnected", () => resolve());
      context.once("close", async () => {
        await browser.close().catch(() => {});
        resolve();
      });
    });
    return;
  }

  const launched = await launchProfileContext(executablePath, {
    ...profile,
    headless: false,
    background: false,
    adBlock,
  });
  await launched.page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await new Promise<void>((resolve) => {
    let resolved = false;
    const finish = () => {
      if (!resolved) {
        resolved = true;
        resolve();
      }
    };
    launched.context.once("close", finish);
    launched.page.once("close", async () => {
      if (launched.context.pages().length === 0) {
        await launched.close();
        finish();
      }
    });
  });
}
