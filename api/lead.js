// Public intake for elgestudio.net. LG CRM is retired.
// Sends every lead to the studio inbox, which FounderOS watches through
// Gmail, so leads are seen and worked inside FounderOS.
// Requires RESEND_API_KEY in the Vercel project env. Never put the key here.
const ALLOWED_ORIGIN = "https://elgestudio.net";
const TO = "landyngrant@elgestudio.net";
const FROM = "Elge Studio Website <leads@elgestudio.net>";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (req.headers.origin && req.headers.origin !== ALLOWED_ORIGIN) {
    return res.status(403).json({ error: "Origin not allowed" });
  }
  const { formId, data } = req.body || {};
  if (!formId || !Array.isArray(data)) return res.status(400).json({ error: "Bad request" });
  const fields = Object.fromEntries(data.map((d) => [d.label, String(d.value || "").slice(0, 1000)]));
  if (fields._gotcha) return res.status(200).json({ ok: true });
  if (!fields.Email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fields.Email)) {
    return res.status(400).json({ error: "Email is required" });
  }
  if (!process.env.RESEND_API_KEY) return res.status(500).json({ error: "Intake not configured" });
  const lines = data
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
    return res.status(502).json({ error: "Email send failed", detail: detail.slice(0, 300) });
  }
  return res.status(200).json({ ok: true });
}
