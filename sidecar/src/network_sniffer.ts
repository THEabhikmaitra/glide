import type { BrowserContext, Page, Response } from "patchright";

export interface CapturedApiEndpoint {
  url: string;
  method: string;
  headers: Record<string, string>;
  requestBody: string | null;
  status: number;
  contentType: string;
  isGraphQL: boolean;
  operationName: string | null;
  sampleKeys: string[];
  capturedAt: string;
}

const SKIP_HEADER_PREFIXES = ["sec-", "cookie", "content-length", "host", "connection"];

function sanitizeHeaders(raw: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    const lower = k.toLowerCase();
    if (SKIP_HEADER_PREFIXES.some((p) => lower.startsWith(p))) continue;
    if (lower === "accept" || lower === "content-type" || lower === "authorization" || lower.startsWith("x-")) {
      out[k] = v;
    }
  }
  return out;
}

export class NetworkSniffer {
  private endpoints: Map<string, CapturedApiEndpoint> = new Map();
  private listener: ((res: Response) => void) | null = null;
  private attachedPage: Page | null = null;

  attach(page: Page): void {
    this.attachedPage = page;
    this.listener = (res: Response) => {
      void this.handleResponse(res);
    };
    page.on("response", this.listener);
  }

  detach(): void {
    if (this.attachedPage && this.listener) {
      this.attachedPage.off("response", this.listener);
    }
    this.listener = null;
    this.attachedPage = null;
  }

  private async handleResponse(res: Response): Promise<void> {
    try {
      const req = res.request();
      const rType = req.resourceType();
      if (rType !== "xhr" && rType !== "fetch") return;

      const status = res.status();
      if (status < 200 || status >= 300) return;

      const headers = res.headers();
      const ct = headers["content-type"] ?? "";
      if (!ct.includes("application/json") && !ct.includes("graphql")) return;

      const url = res.url();
      const method = req.method();
      const postData = req.postData() ?? null;

      let isGraphQL = url.toLowerCase().includes("graphql");
      let operationName: string | null = null;
      if (postData) {
        try {
          const parsedBody = JSON.parse(postData) as Record<string, unknown>;
          if (typeof parsedBody.query === "string") {
            isGraphQL = true;
          }
          if (typeof parsedBody.operationName === "string") {
            operationName = parsedBody.operationName;
          }
        } catch {
          // Not JSON request body
        }
      }

      let sampleKeys: string[] = [];
      try {
        const json = (await res.json()) as unknown;
        if (json && typeof json === "object" && !Array.isArray(json)) {
          sampleKeys = Object.keys(json as Record<string, unknown>).slice(0, 12);
        } else if (Array.isArray(json) && json.length > 0 && typeof json[0] === "object" && json[0] !== null) {
          sampleKeys = Object.keys(json[0] as Record<string, unknown>).slice(0, 12);
        }
      } catch {
        // Ignore unparseable body
      }

      const key = `${method}:${url}:${operationName ?? ""}`;
      this.endpoints.set(key, {
        url,
        method,
        headers: sanitizeHeaders(req.headers()),
        requestBody: postData,
        status,
        contentType: ct,
        isGraphQL,
        operationName,
        sampleKeys,
        capturedAt: new Date().toISOString(),
      });
    } catch {
      // Never crash execution on response sniffing
    }
  }

  exportCapturedJson(): string | null {
    const list = Array.from(this.endpoints.values());
    if (list.length === 0) return null;
    return JSON.stringify(list, null, 2);
  }
}

export async function replayCapturedApi(
  capturedApiJson: string,
  context?: BrowserContext,
): Promise<{ ok: boolean; results: Array<{ url: string; status: number; data: unknown }> }> {
  const endpoints = JSON.parse(capturedApiJson) as CapturedApiEndpoint[];
  if (!Array.isArray(endpoints) || endpoints.length === 0) {
    return { ok: false, results: [] };
  }

  const results: Array<{ url: string; status: number; data: unknown }> = [];
  for (const ep of endpoints) {
    if (context) {
      const resp = await context.request.fetch(ep.url, {
        method: ep.method,
        headers: ep.headers,
        data:
          ep.method !== "GET" && ep.method !== "HEAD" && ep.requestBody
            ? ep.requestBody
            : undefined,
        timeout: 15_000,
      });
      if (!resp.ok()) {
        return { ok: false, results };
      }
      const data = await resp.json().catch(async () => resp.text());
      results.push({ url: ep.url, status: resp.status(), data });
    } else {
      const resp = await fetch(ep.url, {
        method: ep.method,
        headers: ep.headers,
        body:
          ep.method !== "GET" && ep.method !== "HEAD" && ep.requestBody
            ? ep.requestBody
            : undefined,
      });
      if (!resp.ok) {
        return { ok: false, results };
      }
      const data = await resp.json().catch(async () => resp.text());
      results.push({ url: ep.url, status: resp.status, data });
    }
  }

  return { ok: true, results };
}
