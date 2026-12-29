/**
 * Optional Agent Browser Protocol (ABP) adapter for deterministic cold LLM
 * exploration (freeze JS & rendering between agent turns).
 *
 * Primary default engine remains Chrome for Testing + Patchright. ABP is
 * strictly opt-in and runs against a user-started or bundled ABP endpoint
 * (default: http://127.0.0.1:9229).
 */

export const DEFAULT_ABP_ENDPOINT = "http://127.0.0.1:9229";

export interface AbpHealthResult {
  available: boolean;
  endpoint: string;
  version?: string;
  error?: string;
}

export type AbpAction =
  | { type: "navigate"; url: string }
  | { type: "click"; x: number; y: number }
  | { type: "type"; text: string }
  | { type: "press"; key: string }
  | { type: "scroll"; deltaX?: number; deltaY: number }
  | { type: "snapshot" };

export interface AbpStepResult {
  ok: boolean;
  frozen: boolean;
  url?: string;
  screenshotBase64?: string;
  events?: Array<Record<string, unknown>>;
  error?: string;
}

export function normalizeAbpEndpoint(raw?: string | null): string {
  const trimmed = (raw ?? "").trim() || DEFAULT_ABP_ENDPOINT;
  return trimmed.replace(/\/+$/, "");
}

export async function checkAbpHealth(
  endpoint?: string | null,
  timeoutMs = 2500,
): Promise<AbpHealthResult> {
  const base = normalizeAbpEndpoint(endpoint);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${base}/health`, {
      method: "GET",
      signal: controller.signal,
    });
    if (!resp.ok) {
      return {
        available: false,
        endpoint: base,
        error: `HTTP ${resp.status}`,
      };
    }
    let version: string | undefined;
    try {
      const json = (await resp.json()) as { version?: string };
      if (typeof json.version === "string") version = json.version;
    } catch {
      // Plain-text OK health responses are valid too.
    }
    return { available: true, endpoint: base, version };
  } catch (err) {
    return {
      available: false,
      endpoint: base,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

export class AbpSessionClient {
  readonly endpoint: string;
  private readonly timeoutMs: number;

  constructor(endpoint?: string | null, timeoutMs = 15_000) {
    this.endpoint = normalizeAbpEndpoint(endpoint);
    this.timeoutMs = timeoutMs;
  }

  async step(action: AbpAction): Promise<AbpStepResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const resp = await fetch(`${this.endpoint}/step`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...action, freezeAfterAction: true }),
        signal: controller.signal,
      });
      if (!resp.ok) {
        return {
          ok: false,
          frozen: false,
          error: `ABP step failed with HTTP ${resp.status}`,
        };
      }
      const data = (await resp.json()) as Partial<AbpStepResult>;
      return {
        ok: data.ok !== false,
        frozen: data.frozen ?? true,
        url: data.url,
        screenshotBase64: data.screenshotBase64,
        events: Array.isArray(data.events) ? data.events : [],
        error: data.error,
      };
    } catch (err) {
      return {
        ok: false,
        frozen: false,
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
