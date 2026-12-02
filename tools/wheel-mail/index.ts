// Supabase Edge Function: wheel-mail
// Emails a Chanukah Wheel winner their discount (BCC to the business inbox).
// Secrets needed: GMAIL_USER, GMAIL_APP_PASSWORD. "Verify JWT" must be OFF.
import nodemailer from "npm:nodemailer@6.9.14";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://ncgraphics.site",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let email = "";
  try { email = String((await req.json()).email || "").trim().toLowerCase(); } catch { return json({ error: "body" }, 400); }
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) return json({ error: "email" }, 400);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: r } = await db.from("wheel_spins").select("*").ilike("email", email).maybeSingle();
  if (!r || r.prize <= 0) return json({ sent: false });
  const total = r.prize + (r.bonus || 0);
  if (r.mailed_total === total) return json({ sent: false, already: true });

  const user = Deno.env.get("GMAIL_USER")!;
  const when = new Date(r.created_at).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" });
  const breakdown = r.bonus ? `${r.prize}% + ${r.bonus}% bonus` : `${r.prize}%`;
  const html = `<!doctype html><html><body style="margin:0;background:#0a0f1e;font-family:Arial,Helvetica,sans-serif;color:#eef2ff">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0f1e;padding:32px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#121a36;border:1px solid #6b5a2e;border-radius:18px">
<tr><td style="padding:34px 30px 10px;text-align:center">
<div style="color:#d9b866;font-size:13px;letter-spacing:3px">NC GRAPHICS · CHANUKAH WHEEL</div>
<h1 style="margin:14px 0 6px;font-size:28px;color:#ffffff">Congratulations! 🎉</h1>
<p style="margin:0;color:#aab4d4;font-size:15px">You won a discount on a new website.</p>
</td></tr>
<tr><td style="padding:18px 30px;text-align:center">
<div style="color:#aab4d4;font-size:14px">${breakdown}</div>
<div style="font-size:54px;font-weight:bold;color:#f3dc93;line-height:1.1">${total}% OFF</div>
<div style="display:inline-block;margin-top:14px;padding:8px 18px;border:1px solid #d9b866;border-radius:8px;font-family:Courier New,monospace;font-size:20px;letter-spacing:2px;color:#ffffff">${r.code}</div>
<div style="margin-top:10px;color:#8a95b8;font-size:13px">Won ${when}</div>
</td></tr>
<tr><td style="padding:10px 30px 30px;color:#cdd4ea;font-size:15px;line-height:1.6;text-align:center">
To use it, simply <b>reply to this email</b> or WhatsApp us on <b>+44 7586 259995</b> and mention your code.<br>
Valid on new website orders enquired by 12 December 2026.
<div style="margin-top:22px"><a href="https://ncgraphics.site" style="display:inline-block;padding:12px 22px;background:#d9b866;color:#0a0f1e;border-radius:10px;font-weight:bold;text-decoration:none">Visit ncgraphics.site</a></div>
</td></tr></table>
<p style="color:#5d678a;font-size:12px;margin-top:16px">Chanukah Sameach from NC Graphics · Websites, systems &amp; design · London</p>
</td></tr></table></body></html>`;

  const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: Deno.env.get("GMAIL_APP_PASSWORD")! } });
  await tx.sendMail({
    from: `"NC Graphics" <${user}>`, to: email, bcc: user, replyTo: user,
    subject: `🎉 You won ${total}% off your new website – code ${r.code}`,
    text: `Congratulations! You won ${total}% off (${breakdown}) a new website on the NC Graphics Chanukah Wheel.\nCode: ${r.code}\nWon: ${when}\n\nReply to this email or WhatsApp +44 7586 259995 with your code. Valid on new website orders enquired by 12 December 2026.\n\nNC Graphics · ncgraphics.site`,
    html,
  });
  await db.from("wheel_spins").update({ mailed_total: total }).eq("id", r.id);
  return json({ sent: true });
});
