import "server-only";
import { sql } from "./db";
import { formatMoney } from "./money";
import { getSettings, siteUrl } from "./settings";

/** True once real messages can leave. Until then they are only stored for staff to read. */
export const emailOn = () => !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
type OrderMail = { number: string; access_token: string; full_name: string; currency: string; subtotal_minor: number; discount_minor: number; shipping_minor: number; gift_minor: number; tax_minor: number; total_minor: number; mode: string; items: { product_name: string; colour_name: string; size_label: string; quantity: number; unit_price_minor: number }[]; shipment?: { courier: string; tracking_number: string; tracking_url: string } | null };
type Msg = { subject: string; heading: string; body: string; cta?: { label: string; href: string }; note?: string };
const track = (o: OrderMail) => `${siteUrl()}/track-order/${o.access_token}`;
const lines = (o: OrderMail) => `<table width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border-top:1px solid #ddd">${o.items.map((i) => `<tr><td style="padding:12px 0;border-bottom:1px solid #ddd">${esc(i.product_name)}<br><span style="color:#666;font-size:14px">${esc(i.colour_name)}, ${esc(i.size_label)}, qty ${i.quantity}</span></td><td align="right" style="padding:12px 0;border-bottom:1px solid #ddd">${formatMoney(i.unit_price_minor * i.quantity, o.currency)}</td></tr>`).join("")}
${([["Subtotal", o.subtotal_minor], ["Discount", -o.discount_minor], ["Delivery", o.shipping_minor], ["Gift wrap", o.gift_minor], ["Tax", o.tax_minor]] as const).filter(([l, v]) => v || l === "Subtotal" || l === "Delivery").map(([l, v]) => `<tr><td style="padding:6px 0;color:#666">${l}</td><td align="right" style="padding:6px 0">${formatMoney(v, o.currency)}</td></tr>`).join("")}
<tr><td style="padding:10px 0;font-weight:bold">Total</td><td align="right" style="padding:10px 0;font-weight:bold">${formatMoney(o.total_minor, o.currency)}</td></tr></table>`;
const orderMsg = (subject: (o: OrderMail) => string, heading: string, body: (o: OrderMail) => string, withItems = false) => (o: OrderMail): Msg => ({
  subject: `${o.mode === "sandbox" ? "[Test] " : ""}${subject(o)}`, heading, body: `<p>Hi ${esc(o.full_name.split(" ")[0])},</p><p>${body(o)}</p>${withItems ? lines(o) : ""}`, cta: { label: "Track your order", href: track(o) },
});
export const templates = {
  welcome: (d: { name: string }): Msg => ({ subject: "Welcome to YAG LUX", heading: "You’re in.", body: `<p>Hi ${esc(d.name.split(" ")[0])}, your account is ready. Your orders, addresses and saved pieces all live there.</p>`, cta: { label: "Shop the collection", href: `${siteUrl()}/shop` } }),
  verify_email: (d: { url: string }): Msg => ({ subject: "Confirm your email", heading: "Confirm your email.", body: "<p>Tap below to confirm this is your address. The link works for 24 hours.</p>", cta: { label: "Confirm email", href: d.url }, note: "If you did not create an account, ignore this email." }),
  reset_password: (d: { url: string }): Msg => ({ subject: "Reset your password", heading: "Reset your password.", body: "<p>Choose a new password with the link below. It works once, for one hour.</p>", cta: { label: "Choose a new password", href: d.url }, note: "If you did not ask for this, your password has not changed." }),
  order_confirmation: orderMsg((o) => `Order ${o.number} confirmed`, "Order confirmed.", (o) => `We have your order <b>${esc(o.number)}</b>. We will email you when it ships.`, true),
  order_received: orderMsg((o) => `Order ${o.number} is waiting for payment`, "Order saved.", (o) => `We have saved your order <b>${esc(o.number)}</b>. Send it to us on WhatsApp from your order page and we will reply with how to pay.`, true),
  payment_confirmation: orderMsg((o) => `Payment received for ${o.number}`, "Payment received.", (o) => `Your payment of <b>${formatMoney(o.total_minor, o.currency)}</b> went through.`),
  order_processing: orderMsg((o) => `We are preparing ${o.number}`, "We’re on it.", () => "Your order is being prepared."),
  order_shipped: orderMsg((o) => `${o.number} is on its way`, "On its way.", (o) => `Your order has shipped${o.shipment?.courier ? ` with ${esc(o.shipment.courier)}` : ""}.${o.shipment?.tracking_number ? ` Tracking number: <b>${esc(o.shipment.tracking_number)}</b>.` : ""}`),
  order_delivered: orderMsg((o) => `${o.number} was delivered`, "Delivered.", () => "Your order is marked as delivered. If something is not right, reply through the contact page and we will sort it out."),
  order_cancelled: orderMsg((o) => `${o.number} was cancelled`, "Order cancelled.", () => "Your order has been cancelled. If you have paid, we will be in touch about your refund."),
  refund_confirmation: (o: OrderMail & { refund_minor: number }): Msg => orderMsg((x) => `Refund for ${x.number}`, "Refund recorded.", () => `We have refunded <b>${formatMoney(o.refund_minor, o.currency)}</b>. Your bank decides how quickly it shows in your account.`)(o),
  restock: (d: { product: string; colour: string; size: string; url: string }): Msg => ({ subject: `${d.product} is back in ${d.size}`, heading: "It’s back.", body: `<p>${esc(d.product)} in ${esc(d.colour)}, ${esc(d.size)} is in stock again. This is a one-time alert, and we cannot hold the piece for you.</p>`, cta: { label: "Get it", href: d.url } }),
  new_collection: (d: { name: string; tagline: string; url: string; unsubscribe?: string }): Msg => ({ subject: `${d.name} is live`, heading: `${esc(d.name)}.`, body: `<p>${esc(d.tagline)}</p><p>The collection is live now.</p>`, cta: { label: "See the drop", href: d.url }, note: d.unsubscribe ? `<a href="${d.unsubscribe}" style="color:#666">Unsubscribe</a>` : undefined }),
  newsletter_welcome: (d: { unsubscribe: string }): Msg => ({ subject: "You’re on the list", heading: "You’re on the list.", body: "<p>You will hear from us about new drops, restocks and releases.</p>", note: `Changed your mind? <a href="${d.unsubscribe}" style="color:#666">Unsubscribe</a>` }),
  admin_new_order: (o: OrderMail): Msg => ({ subject: `${o.mode === "sandbox" ? "[Test] " : ""}New order ${o.number}, ${formatMoney(o.total_minor, o.currency)}`, heading: "New order.", body: `<p>${esc(o.full_name)} placed order <b>${esc(o.number)}</b>.</p>${lines(o)}`, cta: { label: "Open in admin", href: `${siteUrl()}/admin/orders/${o.number}` } }),
  low_stock: (d: { items: { sku: string; name: string; left: number }[] }): Msg => ({ subject: "Low stock", heading: "Running low.", body: `<ul>${d.items.map((i) => `<li>${esc(i.name)} (${esc(i.sku)}): ${i.left} left</li>`).join("")}</ul>`, cta: { label: "Open inventory", href: `${siteUrl()}/admin/inventory` } }),
};
export type TemplateName = keyof typeof templates;

export function renderEmail(m: Msg) {
  return `<!doctype html><html lang="en"><body style="margin:0;background:#e9e9e6"><table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#f7f7f5;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#090909">
<tr><td style="background:#090909;padding:20px 32px"><img src="${siteUrl()}/brand/yl-patch.png" width="58" alt="YAG LUX" style="display:block"></td></tr>
<tr><td style="padding:36px 32px 12px"><h1 style="margin:0 0 16px;font-size:38px;line-height:1;font-weight:900;letter-spacing:-1px">${m.heading}</h1>${m.body}</td></tr>
${m.cta ? `<tr><td style="padding:8px 32px 32px"><a href="${esc(m.cta.href)}" style="display:inline-block;background:#d3131b;color:#fff;text-decoration:none;font-weight:bold;padding:15px 26px">${esc(m.cta.label)}</a></td></tr>` : ""}
${m.note ? `<tr><td style="padding:0 32px 28px;color:#666;font-size:14px">${m.note}</td></tr>` : ""}
<tr><td style="border-top:1px solid #ddd;padding:18px 32px;color:#666;font-size:13px">YAG LUX, <a href="${siteUrl()}" style="color:#666">${siteUrl().replace(/^https?:\/\//, "")}</a></td></tr></table></td></tr></table></body></html>`;
}
/**
 * Sends through Resend when RESEND_API_KEY and EMAIL_FROM are set. Otherwise the message is stored with status
 * "preview" so staff can read it at /admin/emails; it is never reported as sent.
 */
export async function sendEmail<K extends TemplateName>(template: K, to: string, data: Parameters<(typeof templates)[K]>[0], dedupeKey?: string) {
  if (!to) return "skipped" as const;
  const msg = (templates[template] as (d: typeof data) => Msg)(data), html = renderEmail(msg);
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  const [row] = await sql<{ id: string }[]>`insert into emails (template, to_email, subject, html, status, dedupe_key) values (${template}, ${to}, ${msg.subject}, ${html}, 'preview', ${dedupeKey ?? null}) on conflict (dedupe_key) do nothing returning id`;
  if (!row) return "duplicate" as const;
  if (!key || !from) return "preview" as const;
  try {
    const { business } = await getSettings();
    const r = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(8000), headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": row.id }, body: JSON.stringify({ from, to, subject: msg.subject, html, ...(business.email && { reply_to: business.email }) }) });
    const b = (await r.json()) as { id?: string; message?: string };
    if (!r.ok) throw new Error(b.message ?? `Resend ${r.status}`);
    await sql`update emails set status = 'sent', provider_id = ${b.id ?? null} where id = ${row.id}`;
    return "sent" as const;
  } catch (e) {
    await sql`update emails set status = 'failed', error = ${(e as Error).message} where id = ${row.id}`;
    return "failed" as const;
  }
}
