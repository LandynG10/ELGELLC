// Public intake for elgestudio.net. LG CRM is retired.
// Sends every lead to the studio inbox, which FounderOS watches through
// Gmail, so leads are seen and worked inside FounderOS.
// Requires RESEND_API_KEY in the Vercel project env. Never put the key here.
const ALLOWED_ORIGIN = "https://elgestudio.net";
const TO = "landyngrant@elgestudio.net";
const FROM = "Elge Studio Website <leads@elgestudio.net>";
const WINDOW_MS = 10 * 60 * 1000;
const MAX_POSTS_PER_WINDOW = 5;
const hits = new Map();

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim().slice(0, 64);
  }
  return String(req.socket?.remoteAddress || "unknown").slice(0, 64);
}

function rateLimited(req, now = Date.now()) {
  const ip = clientIp(req);
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_POSTS_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 1000) {
    for (const [key, times] of hits) {
      if (!times.some((t) => now - t < WINDOW_MS)) hits.delete(key);
    }
  }
  return false;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (req.headers.origin && req.headers.origin !== ALLOWED_ORIGIN) {
    return res.status(403).json({ error: "Origin not allowed" });
  }
  if (rateLimited(req)) {
    return res.status(429).json({ error: "Too many requests" });
  }
  const { formId, data, turnstileToken } = req.body || {};
  if (
    typeof formId !== "string" ||
    !/^[A-Za-z0-9_-]{1,64}$/.test(formId) ||
    !Array.isArray(data) ||
    data.length > 30
  ) {
    return res.status(400).json({ error: "Bad request" });
  }

  // Turnstile: enforced only when secret set AND TURNSTILE_ENFORCE=1, so
  // forms keep working until keys are proven live. Never log the secret.
  if (process.env.TURNSTILE_SECRET_KEY && process.env.TURNSTILE_ENFORCE === "1") {
    if (typeof turnstileToken !== "string" || !turnstileToken) {
      return res.status(400).json({ error: "Bot check required" });
    }
    const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: turnstileToken, remoteip: clientIp(req) }),
    }).catch(() => null);
    const verdict = check ? await check.json().catch(() => null) : null;
    if (!verdict || verdict.success !== true) {
      return res.status(400).json({ error: "Bot check failed" });
    }
  }
  const clean = [];
  for (const item of data) {
    if (!item || typeof item !== "object") {
      return res.status(400).json({ error: "Bad request" });
    }
    const label = String(item.label || "").replace(/[\r\n]+/g, " ").trim().slice(0, 80);
    const value = String(item.value || "").slice(0, 1000);
    if (!label) return res.status(400).json({ error: "Bad request" });
    clean.push({ label, value });
  }
  const fields = Object.fromEntries(clean.map((d) => [d.label, d.value]));
  if (fields._gotcha) return res.status(200).json({ ok: true });
  if (!fields.Email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fields.Email)) {
    return res.status(400).json({ error: "Email is required" });
  }
  if (!process.env.RESEND_API_KEY) return res.status(500).json({ error: "Intake not configured" });
  const lines = clean
    .filter((d) => d.label !== "_gotcha" && d.value)
    .map((d) => `${d.label}: ${d.value}`)
    .join("\n");
  const send = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM,
      to: [TO],
      reply_to: fields.Email,
      subject: `New Elge lead: ${formId}`,
      text: `New lead from elgestudio.net\n\n${lines}\n\nWork this lead in FounderOS.`,
    }),
  });
  if (!send.ok) {
    const detail = await send.text().catch(() => "");
    console.error("Resend lead send failed", send.status, detail.slice(0, 300));
    return res.status(502).json({ error: "Email send failed" });
  }
  return res.status(200).json({ ok: true });
}
