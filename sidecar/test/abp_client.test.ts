import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ABP_ENDPOINT,
  normalizeAbpEndpoint,
  checkAbpHealth,
} from "../src/abp_client.ts";

test("normalizeAbpEndpoint uses default and trims trailing slashes", () => {
  assert.equal(normalizeAbpEndpoint(), DEFAULT_ABP_ENDPOINT);
  assert.equal(normalizeAbpEndpoint("   "), DEFAULT_ABP_ENDPOINT);
  assert.equal(
    normalizeAbpEndpoint("http://127.0.0.1:9333///"),
    "http://127.0.0.1:9333",
  );
});

test("checkAbpHealth handles unreachable endpoint gracefully", async () => {
  const res = await checkAbpHealth("http://127.0.0.1:1", 300);
  assert.equal(res.available, false);
  assert.equal(res.endpoint, "http://127.0.0.1:1");
  assert.ok(typeof res.error === "string" && res.error.length > 0);
});
