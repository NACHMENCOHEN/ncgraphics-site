// Supabase Edge Function: contact-mail
// The "Leave your details" form on ncgraphics.site posts here. The enquiry is saved in public.enquiries
// (enquiries.sql, readable only by the owner in the dashboard), then emailed to the business inbox
// (reply-to = the visitor, so a reply goes straight to them).
// Never emails the address typed in the form: anyone could type a stranger's address and use this Gmail to send spam.
// The site itself shows the thank-you message.
// Secrets needed: GMAIL_USER, GMAIL_APP_PASSWORD (already set for wheel-mail). "Verify JWT" must be OFF.
import nodemailer from "npm:nodemailer@6.9.14";

const cors = {
  "Access-Control-Allow-Origin": "https://ncgraphics.site",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

// Simple brake: 5 messages an hour per visitor, 40 an hour in total (per running instance, so not exact).
const HOUR = 3_600_000, hits: { ip: string; at: number }[] = [];
function tooMany(ip: string) {
  const now = Date.now();
  while (hits.length && now - hits[0].at > HOUR) hits.shift();
  if (hits.length >= 40 || hits.filter((h) => h.ip === ip).length >= 5) return true;
  hits.push({ ip, at: now });
  return false;
}

// WhatsApp link only when the country is certain: an international prefix (+ or 00), or a UK mobile (07... / 447...).
// Anything else returns "" and the email shows the number exactly as it was typed.
function waLink(phone: string) {
  const p = phone.replace(/\(0\)/g, "").replace(/[^\d+]/g, "");
  const intl = p.match(/^(?:\+|00)([1-9]\d{7,14})$/);
  if (intl) return `https://wa.me/${intl[1]}`;
  const uk = p.match(/^(?:0|44)(7[1-57-9]\d{8})$/);
  return uk ? `https://wa.me/44${uk[1]}` : "";
}

// Saving uses the server key that Supabase gives every function; it never reaches the browser.
// A failed save is only logged: the email must still go out.
async function db(method: string, query: string, body: unknown) {
  try {
    const keys = Deno.env.get("SUPABASE_SECRET_KEYS"), old = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const key = (keys && JSON.parse(keys).default) || old;
    const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/enquiries${query}`, {
      method, body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
      headers: { apikey: key, ...(key === old ? { Authorization: `Bearer ${key}` } : {}), "Content-Type": "application/json", Prefer: "return=representation" },
    });
    if (!r.ok) { console.error("enquiries", method, r.status); return null; }
    return (await r.json())[0] ?? null;
  } catch (e) { console.error("enquiries", method, (e as Error).name); return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "body" }, 400); }
  if (clip(b.website, 200)) return json({ ok: true }); // honeypot: bots fill the hidden field

  const name = clip(b.name, 100), phone = clip(b.phone, 40), email = clip(b.email, 150).toLowerCase();
  const org = clip(b.org, 150), need = clip(b.need, 80), msg = clip(b.message, 3000);
  if (!name) return json({ error: "name" }, 400);
  if (!phone && !email) return json({ error: "contact" }, 400);
  if (email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return json({ error: "email" }, 400);

  if (tooMany((req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim())) return json({ error: "busy" }, 429);

  const saved = await db("POST", "", { name, org: org || null, phone: phone || null, email: email || null, need: need || null, message: msg || null });

  const user = Deno.env.get("GMAIL_USER")!;
  const when = new Date().toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" });
  const rows: [string, string][] = [["Name", name], ["Phone", phone], ["Email", email], ["Organisation", org], ["Interested in", need]];
  const wa = waLink(phone);
  const html = `<!doctype html><html><body style="margin:0;background:#061317;font-family:Arial,Helvetica,sans-serif;color:#e6f2f2">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0e242b;border:1px solid #1d4a52;border-radius:16px">
<tr><td style="padding:26px 28px 6px"><div style="color:#2BB3B8;font-size:12px;letter-spacing:3px">NC GRAPHICS · NEW ENQUIRY</div>
<h1 style="margin:10px 0 4px;font-size:22px;color:#fff">${esc(name)}${org ? ` · ${esc(org)}` : ""}</h1><div style="color:#86a7a8;font-size:13px">${when}</div></td></tr>
<tr><td style="padding:12px 28px"><table width="100%" cellpadding="0" cellspacing="0">${rows.filter((r) => r[1]).map(([k, v]) =>
    `<tr><td style="padding:7px 0;color:#86a7a8;font-size:13px;width:120px">${k}</td><td style="padding:7px 0;color:#fff;font-size:15px">${esc(v)}</td></tr>`).join("")}</table></td></tr>
${msg ? `<tr><td style="padding:6px 28px 14px"><div style="background:#061317;border-radius:10px;padding:14px 16px;color:#e6f2f2;font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(msg)}</div></td></tr>` : ""}
<tr><td style="padding:8px 28px 26px">${wa ? `<a href="${wa}" style="display:inline-block;padding:11px 18px;background:#25D366;color:#fff;border-radius:10px;font-weight:bold;text-decoration:none;margin-right:8px">WhatsApp ${esc(name.split(" ")[0])}</a>` : phone ? `<span style="display:inline-block;padding:10px 17px;border:1px solid #1d4a52;color:#fff;border-radius:10px;font-weight:bold;margin-right:8px">${esc(phone)}</span>` : ""}${email ? `<a href="mailto:${esc(email)}" style="display:inline-block;padding:11px 18px;background:#EE4A3F;color:#fff;border-radius:10px;font-weight:bold;text-decoration:none">Reply by email</a>` : ""}</td></tr>
</table></td></tr></table></body></html>`;
  const text = rows.filter((r) => r[1]).map(([k, v]) => `${k}: ${v}`).join("\n") + (msg ? `\n\n${msg}` : "") + `\n\n${when}`;

  try {
    const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: Deno.env.get("GMAIL_APP_PASSWORD")! } });
    await tx.sendMail({
      from: `"NC Graphics website" <${user}>`, to: user, ...(email ? { replyTo: `"${name.replace(/"/g, "")}" <${email}>` } : {}),
      subject: `New enquiry: ${name}${need ? ` · ${need}` : ""}`, text, html,
    });
  } catch (e) { console.error(e); return json({ error: "send" }, 502); }
  if (saved) await db("PATCH", `?id=eq.${saved.id}`, { mailed_at: new Date().toISOString() });
  return json({ ok: true });
});
