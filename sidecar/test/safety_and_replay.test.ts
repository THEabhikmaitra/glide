import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  executeSandboxedScript,
  preprocessBlindAutofill,
  validateScriptSafety,
} from "../src/safety.ts";

describe("sidecar safety sandbox", () => {
  it("blocks dangerous Node/prototype escapes", () => {
    const badScripts = [
      "process.exit(1);",
      "globalThis.fetch('https://evil.test');",
      "const fs = require('node:fs');",
      "await import('node:child_process');",
      "eval('1+1');",
      "new Function('return process')();",
      "({}).__proto__.polluted = true;",
      "Reflect.get({}, 'x');",
    ];

    for (const s of badScripts) {
      assert.throws(() => validateScriptSafety(s), /Sandbox blocked/);
    }
  });

  it("allows safe DOM selector strings and AUTOFILL comments", () => {
    const safe = [
      "// AUTOFILL:github.com",
      "await page.getByRole('button', { name: 'Process payment' }).click();",
      "return { ok: true, label: 'require verification' };",
    ].join("\n");

    assert.doesNotThrow(() => validateScriptSafety(safe));
    const transformed = preprocessBlindAutofill(safe);
    assert.match(transformed, /await autofill\("github\.com"\);/);
  });

  it("isolates runtime globals inside node:vm while exposing page & autofill", async () => {
    const calls: string[] = [];
    const fakePage = {
      url: () => "https://example.com",
      waitForTimeout: async (ms: number) => {
        calls.push(`wait:${ms}`);
      },
    };

    const result = await executeSandboxedScript(
      fakePage as never,
      [
        "// AUTOFILL:example.com",
        "log('step-ok');",
        "await wait(10);",
        "const procVal = this?.['pro' + 'cess'];",
        "const reqVal = this?.['req' + 'uire'];",
        "return { procUndefined: procVal === undefined, reqUndefined: reqVal === undefined, url: page.url() };",
      ].join("\n"),
      {
        autofill: async (domain) => {
          calls.push(`autofill:${domain}`);
          return true;
        },
        log: (msg) => {
          calls.push(`log:${msg}`);
        },
      },
    );

    assert.deepEqual(JSON.parse(JSON.stringify(result)), {
      procUndefined: true,
      reqUndefined: true,
      url: "https://example.com",
    });
    assert.deepEqual(calls, ["autofill:example.com", "log:step-ok", "wait:10"]);
  });
});
