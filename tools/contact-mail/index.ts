// Supabase Edge Function: contact-mail
// The "Leave your details" form on ncgraphics.site posts here; the enquiry is emailed to the business inbox
// (reply-to = the visitor, so a reply goes straight to them). Nothing is stored.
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

  const user = Deno.env.get("GMAIL_USER")!;
  const when = new Date().toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" });
  const rows: [string, string][] = [["Name", name], ["Phone", phone], ["Email", email], ["Organisation", org], ["Interested in", need]];
  const wa = phone ? `https://wa.me/${phone.replace(/[^\d+]/g, "").replace(/^0/, "44").replace(/^\+/, "")}` : "";
  const html = `<!doctype html><html><body style="margin:0;background:#061317;font-family:Arial,Helvetica,sans-serif;color:#e6f2f2">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0e242b;border:1px solid #1d4a52;border-radius:16px">
<tr><td style="padding:26px 28px 6px"><div style="color:#2BB3B8;font-size:12px;letter-spacing:3px">NC GRAPHICS · NEW ENQUIRY</div>
<h1 style="margin:10px 0 4px;font-size:22px;color:#fff">${esc(name)}${org ? ` · ${esc(org)}` : ""}</h1><div style="color:#86a7a8;font-size:13px">${when}</div></td></tr>
<tr><td style="padding:12px 28px"><table width="100%" cellpadding="0" cellspacing="0">${rows.filter((r) => r[1]).map(([k, v]) =>
    `<tr><td style="padding:7px 0;color:#86a7a8;font-size:13px;width:120px">${k}</td><td style="padding:7px 0;color:#fff;font-size:15px">${esc(v)}</td></tr>`).join("")}</table></td></tr>
${msg ? `<tr><td style="padding:6px 28px 14px"><div style="background:#061317;border-radius:10px;padding:14px 16px;color:#e6f2f2;font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(msg)}</div></td></tr>` : ""}
<tr><td style="padding:8px 28px 26px">${wa ? `<a href="${wa}" style="display:inline-block;padding:11px 18px;background:#25D366;color:#fff;border-radius:10px;font-weight:bold;text-decoration:none;margin-right:8px">WhatsApp ${esc(name.split(" ")[0])}</a>` : ""}${email ? `<a href="mailto:${esc(email)}" style="display:inline-block;padding:11px 18px;background:#EE4A3F;color:#fff;border-radius:10px;font-weight:bold;text-decoration:none">Reply by email</a>` : ""}</td></tr>
</table></td></tr></table></body></html>`;
  const text = rows.filter((r) => r[1]).map(([k, v]) => `${k}: ${v}`).join("\n") + (msg ? `\n\n${msg}` : "") + `\n\n${when}`;

  try {
    const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: Deno.env.get("GMAIL_APP_PASSWORD")! } });
    await tx.sendMail({
      from: `"NC Graphics website" <${user}>`, to: user, ...(email ? { replyTo: `"${name.replace(/"/g, "")}" <${email}>` } : {}),
      subject: `New enquiry: ${name}${need ? ` · ${need}` : ""}`, text, html,
    });
    if (email) {
      // confirmation to the visitor
      const first = esc(name.split(" ")[0]);
      const chtml = `<!doctype html><html><body style="margin:0;background:#061317;font-family:Arial,Helvetica,sans-serif;color:#e6f2f2">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#0e242b;border:1px solid #1d4a52;border-radius:16px">
<tr><td style="padding:30px 30px 8px"><div style="color:#2BB3B8;font-size:12px;letter-spacing:3px">NC GRAPHICS</div>
<h1 style="margin:12px 0 0;font-size:24px;color:#fff">Thank you, ${first}!</h1></td></tr>
<tr><td style="padding:10px 30px 6px;font-size:15.5px;line-height:1.7;color:#d6e8e8">We've received your message${need ? ` about <b style="color:#fff">${esc(need.toLowerCase())}</b>` : ""}.<br>
We'll get back to you <b style="color:#fff">within 3 business days</b> with a clear plan and a fixed quote.</td></tr>
<tr><td style="padding:10px 30px 6px;font-size:15px;line-height:1.7;color:#d6e8e8" dir="rtl" align="right">תודה! קיבלנו את הפנייה שלך, ונחזור אליך <b style="color:#fff">תוך 3 ימי עסקים</b>.</td></tr>
<tr><td style="padding:16px 30px 6px;font-size:14px;color:#86a7a8">Need us sooner? WhatsApp <a href="https://wa.me/447435952083" style="color:#2BB3B8">+44 7435 952083</a></td></tr>
<tr><td style="padding:16px 30px 30px"><a href="https://ncgraphics.site" style="display:inline-block;padding:12px 20px;background:#EE4A3F;color:#fff;border-radius:10px;font-weight:bold;text-decoration:none">ncgraphics.site</a></td></tr>
</table><p style="color:#5f7f80;font-size:12px;margin-top:14px">NC Graphics · Websites, systems &amp; design · London</p></td></tr></table></body></html>`;
      try {
        await tx.sendMail({
          from: `"NC Graphics" <${user}>`, to: email, replyTo: user,
          subject: "We've received your message – NC Graphics",
          text: `Thank you, ${name.split(" ")[0]}!\n\nWe've received your message${need ? ` about ${need.toLowerCase()}` : ""}. We'll get back to you within 3 business days with a clear plan and a fixed quote.\n\nתודה! קיבלנו את הפנייה שלך, ונחזור אליך תוך 3 ימי עסקים.\n\nNeed us sooner? WhatsApp +44 7435 952083\n\nNC Graphics · ncgraphics.site`,
          html: chtml,
        });
      } catch (e) { console.error("confirm", e); }
    }
  } catch (e) { console.error(e); return json({ error: "send" }, 502); }
  return json({ ok: true });
});
