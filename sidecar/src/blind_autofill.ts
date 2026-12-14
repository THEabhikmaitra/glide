import type { Frame, Locator, Page } from "patchright";

export interface VaultCredentialResponse {
  found: boolean;
  username?: string;
  password?: string;
  totpCode?: string | null;
}

export interface EmailOtpResponse {
  found: boolean;
  code?: string;
}

export type HostRpcCaller = (
  method: string,
  params: Record<string, unknown>,
) => Promise<unknown>;

function sanitizeDomain(input: string): string {
  return input
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .toLowerCase();
}

const USERNAME_SELECTOR = [
  'input[autocomplete="username"]',
  'input[type="email"]',
  'input[name*="email" i]',
  'input[name*="user" i]',
  'input[id*="email" i]',
  'input[id*="user" i]',
  'input[type="text"]',
].join(", ");

const PASSWORD_SELECTOR = 'input[type="password"]';

const OTP_LOCATOR_SELECTOR = [
  'input[autocomplete="one-time-code"]',
  'input[name*="totp" i]',
  'input[name*="otp" i]',
  'input[name*="2fa" i]',
  'input[id*="totp" i]',
  'input[id*="otp" i]',
  'input[id*="2fa" i]',
  'input[placeholder*="6-digit" i]',
].join(", ");

const DECOY_ATTR_PATTERN = /(honeypot|decoy|bot[-_]?trap|fake[-_]?|dummy)/i;

async function pickRealVisibleLocator(
  scope: Page | Frame,
  selector: string,
): Promise<Locator | null> {
  const group = scope.locator(selector);
  const count = Math.min(await group.count().catch(() => 0), 12);
  for (let i = 0; i < count; i++) {
    const candidate = group.nth(i);
    if (!(await candidate.isVisible().catch(() => false))) continue;
    if (!(await candidate.isEnabled().catch(() => true))) continue;

    const meta = await candidate
      .evaluate((el) => {
        const inp = el as HTMLInputElement;
        const style = window.getComputedStyle(inp);
        const rect = inp.getBoundingClientRect();
        return {
          ariaHidden: inp.getAttribute("aria-hidden") === "true",
          tabIndex: inp.getAttribute("tabindex"),
          readOnly: inp.readOnly,
          nameId: `${inp.name || ""} ${inp.id || ""} ${inp.className || ""}`,
          opacity: parseFloat(style.opacity || "1"),
          visibility: style.visibility,
          width: rect.width,
          height: rect.height,
          left: rect.left,
          top: rect.top,
        };
      })
      .catch(() => null);

    if (!meta) continue;
    if (meta.ariaHidden || meta.readOnly || meta.tabIndex === "-1") continue;
    if (DECOY_ATTR_PATTERN.test(meta.nameId)) continue;
    if (meta.visibility === "hidden" || meta.opacity <= 0.05) continue;
    // Skip 1x1 tracking/Expedia-style decoy inputs and far off-screen traps
    if (meta.width < 12 || meta.height < 12) continue;
    if (meta.left < -100 || meta.top < -100) continue;

    return candidate;
  }
  return null;
}

async function findNonDecoyAcrossFrames(
  page: Page,
  selector: string,
): Promise<{ scope: Page | Frame; locator: Locator } | null> {
  const direct = await pickRealVisibleLocator(page, selector);
  if (direct) return { scope: page, locator: direct };

  for (const frame of page.frames()) {
    if (frame === page.mainFrame()) continue;
    const inFrame = await pickRealVisibleLocator(frame, selector);
    if (inFrame) return { scope: frame, locator: inFrame };
  }
  return null;
}

export async function performBlindAutofill(
  page: Page,
  domainInput: string,
  runId: string,
  callHost: HostRpcCaller,
  opts?: { autoSubmit?: boolean },
): Promise<boolean> {
  const domain = sanitizeDomain(domainInput || page.url());
  if (!domain) {
    throw new Error("Blind autofill requires a valid target domain.");
  }

  let creds = (await callHost("vault/getCredential", {
    domain,
    runId,
  })) as VaultCredentialResponse | null;

  if (!creds || !creds.found || !creds.username || !creds.password) {
    return false;
  }

  let username: string | null = creds.username;
  let password: string | null = creds.password;
  let totpCode: string | null = creds.totpCode ?? null;
  let emailOtp: string | null = null;
  creds = null;

  try {
    const userMatch = await findNonDecoyAcrossFrames(page, USERNAME_SELECTOR);
    if (userMatch) {
      await userMatch.locator.fill(username);
    }

    const passMatch = await findNonDecoyAcrossFrames(page, PASSWORD_SELECTOR);
    if (passMatch) {
      await passMatch.locator.fill(password);
      if (opts?.autoSubmit) {
        await passMatch.locator.press("Enter").catch(() => {});
        await page.waitForTimeout(1200);
      }
    }

    // Automatic 2FA TOTP / Email OTP injection across main page & child iframes
    const otpMatch = await findNonDecoyAcrossFrames(page, OTP_LOCATOR_SELECTOR);
    if (otpMatch) {
      let codeToFill = totpCode;
      if (!codeToFill) {
        const otpResp = (await callHost("vault/getEmailOtp", {
          domain,
          runId,
        }).catch(() => null)) as EmailOtpResponse | null;
        if (otpResp?.found && otpResp.code) {
          emailOtp = otpResp.code;
          codeToFill = emailOtp;
        }
      }
      if (codeToFill) {
        await otpMatch.locator.fill(codeToFill);
        if (opts?.autoSubmit) {
          await otpMatch.locator.press("Enter").catch(() => {});
        }
      }
    }

    return true;
  } finally {
    // Wipe credential & OTP references immediately after DOM injection
    username = "";
    password = "";
    totpCode = "";
    emailOtp = "";
    username = null;
    password = null;
    totpCode = null;
    emailOtp = null;
  }
}

export function extractAutofillDomains(script: string): string[] {
  const domains: string[] = [];
  const regex = /\/\/\s*AUTOFILL:([^\s\r\n]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(script)) !== null) {
    if (match[1]) {
      domains.push(match[1].trim());
    }
  }
  return domains;
}
