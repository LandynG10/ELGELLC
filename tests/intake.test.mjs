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

function post(ip, body) {
  return websiteHandler(
    { method: "POST", headers: { "x-forwarded-for": ip }, body, socket: {} },
    res()
  );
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
  const r = await post("10.0.0.1", {});
  assert.equal(r.statusCode, 400);
  assert.equal(r.body.error, "Bad request");
  assert.equal(r.headers.Location, undefined);
});

test("intake rejects a POST with no Email field", async () => {
  const r = await post("10.0.0.2", { formId: "f", data: [{ label: "Name", value: "A" }] });
  assert.equal(r.statusCode, 400);
  assert.equal(r.body.error, "Email is required");
});

test("honeypot submissions succeed without sending", async () => {
  const r = await post("10.0.0.3", { formId: "f", data: [{ label: "_gotcha", value: "x" }] });
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.body, { ok: true });
});

test("non-POST methods are rejected", async () => {
  const r = await websiteHandler({ method: "GET", headers: {} }, res());
  assert.equal(r.statusCode, 405);
});

test("bad formId is rejected before subject use", async () => {
  const r = await post("10.0.0.4", {
    formId: "bad\nsubject",
    data: [{ label: "Email", value: "a@b.com" }],
  });
  assert.equal(r.statusCode, 400);
});

test("oversized field list and broken field items are rejected", async () => {
  const big = await post("10.0.0.5", {
    formId: "contact",
    data: Array(31).fill({ label: "Email", value: "a@b.com" }),
  });
  assert.equal(big.statusCode, 400);
  const broken = await post("10.0.0.6", { formId: "contact", data: [null] });
  assert.equal(broken.statusCode, 400);
});

test("valid lead sends once with values capped in email body", async () => {
  process.env.RESEND_API_KEY = "test-only";
  const originalFetch = global.fetch;
  let calls = 0;
  let sentBody = null;
  global.fetch = async (url, opts) => {
    calls++;
    sentBody = JSON.parse(opts.body);
    return { ok: true, status: 200, text: async () => "{}" };
  };
  try {
    const r = await post("10.0.0.7", {
      formId: "contact",
      data: [
        { label: "Email", value: "a@b.com" },
        { label: "Message", value: "x".repeat(5000) },
      ],
    });
    assert.equal(r.statusCode, 200);
    assert.equal(calls, 1);
    assert.ok(sentBody.text.length < 1200);
  } finally {
    global.fetch = originalFetch;
  }
});

test("upstream failure returns no detail to visitor", async () => {
  process.env.RESEND_API_KEY = "test-only";
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: false,
    status: 422,
    text: async () => "upstream secret detail",
  });
  try {
    const r = await post("10.0.0.8", {
      formId: "contact",
      data: [{ label: "Email", value: "a@b.com" }],
    });
    assert.equal(r.statusCode, 502);
    assert.deepEqual(r.body, { error: "Email send failed" });
  } finally {
    global.fetch = originalFetch;
  }
});

test("sixth post in window is rate limited", async () => {
  for (let i = 0; i < 5; i++) {
    const r = await post("10.0.0.9", {
      formId: "contact",
      data: [{ label: "_gotcha", value: "x" }],
    });
    assert.equal(r.statusCode, 200);
  }
  const r = await post("10.0.0.9", {
    formId: "contact",
    data: [{ label: "Email", value: "a@b.com" }],
  });
  assert.equal(r.statusCode, 429);
});
