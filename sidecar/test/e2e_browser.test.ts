import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { launchProfileContext, runPreFlightHealthCheck } from "../src/profile_runner.ts";
import { NetworkSniffer, replayCapturedApi } from "../src/network_sniffer.ts";
import { executeSandboxedScript } from "../src/safety.ts";
import { performBlindAutofill } from "../src/blind_autofill.ts";

function findLocalBrowser(): string | null {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ];
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

describe("live Patchright + Chrome E2E integration", () => {
  it("runs explicit executablePath, 1440x900 ariaSnapshot, blind autofill, and 0-token API replay", async (t) => {
    const exe = findLocalBrowser();
    if (!exe) {
      t.skip("No local Chrome/Edge binary found");
      return;
    }

    const server = http.createServer((req, res) => {
      if (req.url === "/iframe-pass") {
        res.writeHead(200, { "content-type": "text/html" });
        res.end(`
          <!doctype html>
          <html><body>
            <input type="password" id="frame-pass" aria-label="Frame Password" />
          </body></html>
        `);
        return;
      }
      if (req.url === "/decoy-and-iframe") {
        res.writeHead(200, { "content-type": "text/html" });
        res.end(`
          <!doctype html>
          <html><body>
            <input type="email" id="honeypot" name="honeypot" style="width:1px;height:1px;opacity:0" />
            <input type="email" id="real-email" aria-label="Real Email" />
            <iframe src="/iframe-pass" width="320" height="80"></iframe>
          </body></html>
        `);
        return;
      }
      if (req.url === "/api/items") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ items: [{ id: 1, title: "Glide E2E" }] }));
        return;
      }
      res.writeHead(200, { "content-type": "text/html" });
      res.end(`
        <!doctype html>
        <html>
          <body>
            <h1>Glide Login</h1>
            <form>
              <input type="email" name="email" aria-label="Email" />
              <input type="password" name="password" aria-label="Password" />
              <input type="text" name="totp" autocomplete="one-time-code" aria-label="2FA Code" />
              <button type="button" id="load">Load Data</button>
            </form>
            <div id="out"></div>
            <script>
              document.getElementById('load').addEventListener('click', async () => {
                const r = await fetch('/api/items');
                const j = await r.json();
                document.getElementById('out').textContent = j.items[0].title;
              });
            </script>
          </body>
        </html>
      `);
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "glide-e2e-"));

    const sniffer = new NetworkSniffer();
    const launched = await launchProfileContext(exe, {
      id: "e2e_test",
      userDataDir: tempDir,
      headless: true,
      background: true,
    });
    sniffer.attach(launched.page);

    try {
      const health = await runPreFlightHealthCheck(launched.page);
      assert.equal(health.webdriverOk, true);
      assert.equal(health.webrtcProtected, true);
      assert.equal(health.proxyReachable, true);
      assert.ok(health.timezone.length > 0);

      await launched.page.goto(baseUrl, { waitUntil: "domcontentloaded" });
      const vp = launched.page.viewportSize();
      assert.deepEqual(vp, { width: 1440, height: 900 });

      const ariaYaml = await launched.page.locator("body").ariaSnapshot();
      assert.match(ariaYaml, /heading "Glide Login"/);

      const script = [
        "// AUTOFILL:127.0.0.1",
        "await page.getByRole('button', { name: 'Load Data' }).click();",
        "await page.locator('#out').waitFor({ state: 'visible' });",
        "return { text: await page.locator('#out').textContent(), passVal: await page.locator('input[type=\"password\"]').inputValue(), totpVal: await page.locator('input[name=\"totp\"]').inputValue() };",
      ].join("\n");

      const out = (await executeSandboxedScript(launched.page, script, {
        autofill: (domain) =>
          performBlindAutofill(launched.page, domain, "e2e_run", async (method) => {
            assert.equal(method, "vault/getCredential");
            return {
              found: true,
              username: "bot@glide.local",
              password: "s3cr3t-value",
              totpCode: "654321",
            };
          }),
        log: () => {},
      })) as { text: string; passVal: string; totpVal: string };

      assert.equal(out.text, "Glide E2E");
      assert.equal(out.passVal, "s3cr3t-value");
      assert.equal(out.totpVal, "654321");

      await launched.page.waitForTimeout(300);
      const capturedJson = sniffer.exportCapturedJson();
      assert.ok(capturedJson, "Expected XHR/fetch endpoint captured");

      const replayRes = await replayCapturedApi(capturedJson, launched.context);
      assert.equal(replayRes.ok, true);
      assert.equal(replayRes.results.length, 1);
      assert.deepEqual(replayRes.results[0].data, {
        items: [{ id: 1, title: "Glide E2E" }],
      });

      // Verify decoy-field filtering (1x1 honeypot skipped) + 1-field iframe password fill
      await launched.page.goto(`${baseUrl}/decoy-and-iframe`, { waitUntil: "domcontentloaded" });
      await launched.page.locator("iframe").waitFor({ state: "visible" });
      await performBlindAutofill(launched.page, "127.0.0.1", "e2e_decoy", async () => ({
        found: true,
        username: "bot@glide.local",
        password: "iframe-password-ok",
      }));
      assert.equal(await launched.page.locator("#honeypot").inputValue(), "");
      assert.equal(await launched.page.locator("#real-email").inputValue(), "bot@glide.local");
      const framePass = await launched.page.frameLocator("iframe").locator("#frame-pass").inputValue();
      assert.equal(framePass, "iframe-password-ok");
    } finally {
      sniffer.detach();
      await launched.close();
      server.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
