import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import leadHandler from "../api/lead.js";
import websiteHandler from "../api/leads/website.js";

const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url)));

function res() {
  const r = {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(k, v) { r.headers[k] = v; },
    status(c) { r.statusCode = c; return r; },
    json(o) { r.body = o; return r; },
    end() { return r; },
  };
  return r;
}

test("vercel.json redirects root only, permanently, to os.elgestudio.net", () => {
  assert.equal(vercel.redirects.length, 1);
  const [r] = vercel.redirects;
  assert.equal(r.source, "/");
  assert.equal(r.destination, "https://os.elgestudio.net");
  assert.equal(r.permanent, true);
});

test("no catch-all or wildcard redirect exists", () => {
  for (const r of vercel.redirects) {
    assert.ok(!r.source.includes("*") && !r.source.includes(":"), `broad source: ${r.source}`);
  }
  assert.ok(!vercel.routes, "legacy catch-all routes must not exist");
});

test("/api/leads/website serves the identical intake handler as /api/lead", () => {
  assert.equal(websiteHandler, leadHandler);
});

test("intake rejects empty POST body with a validation error, not a redirect", async () => {
  const r = await websiteHandler({ method: "POST", headers: {}, body: {} }, res());
  assert.equal(r.statusCode, 400);
  assert.equal(r.body.error, "Bad request");
  assert.equal(r.headers.Location, undefined);
});

test("intake rejects a POST with no Email field", async () => {
  const r = await websiteHandler(
    { method: "POST", headers: {}, body: { formId: "f", data: [{ label: "Name", value: "A" }] } },
    res()
  );
  assert.equal(r.statusCode, 400);
  assert.equal(r.body.error, "Email is required");
});

test("honeypot submissions succeed without sending", async () => {
  const r = await websiteHandler(
    { method: "POST", headers: {}, body: { formId: "f", data: [{ label: "_gotcha", value: "x" }] } },
    res()
  );
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.body, { ok: true });
});

test("non-POST methods are rejected", async () => {
  const r = await websiteHandler({ method: "GET", headers: {} }, res());
  assert.equal(r.statusCode, 405);
});
