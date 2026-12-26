import "server-only";
import { sql } from "./db";
import { paystackMode } from "./paystack";
import { getSettings, paysByWhatsApp } from "./settings";
export type Check = { label: string; ok: boolean; detail: string; href?: string };
/** Everything that must be true before real money can be taken. Enforced again when the store is switched to live. */
export async function launchChecks(): Promise<Check[]> {
  const [s, [n]] = await Promise.all([getSettings(), sql<{ active: number; unpriced: number; demo_stock: number; no_images: number; rates: number; demo_rates: number }[]>`select (select count(*)::int from products where status = 'active') active, (select count(*)::int from products where status = 'active' and price_status <> 'confirmed') unpriced,
    (select count(*)::int from variants v join products p on p.id = v.product_id where p.status = 'active' and v.active and v.stock_status <> 'confirmed') demo_stock, (select count(*)::int from products p where p.status = 'active' and not exists (select 1 from product_images i where i.product_id = p.id)) no_images,
    (select count(*)::int from shipping_methods m join shipping_zones z on z.id = m.zone_id where m.active and z.active and m.rate_status = 'confirmed' and m.rate_minor is not null) rates, (select count(*)::int from shipping_methods m join shipping_zones z on z.id = m.zone_id where m.active and z.active and m.rate_status <> 'confirmed') demo_rates`]);
  const b = s.business, missing = [!b.email && "business email", !(b.whatsapp || b.phone) && "phone or WhatsApp", !b.address && "address"].filter(Boolean), [c] = await sql<{ value: { shipping?: string; returns?: string; terms?: string } }[]>`select value from content where key = 'policies'`, pol = (["shipping", "returns", "terms"] as const).filter((k) => !c?.value[k]);
  return [
    { label: "Real prices confirmed", ok: n.active > 0 && !n.unpriced, detail: n.unpriced ? `${n.unpriced} of ${n.active} active products still have demo or missing prices` : "Every active product has a confirmed price", href: "/admin/products/prices" },
    { label: "Stock counted", ok: n.active > 0 && !n.demo_stock, detail: n.demo_stock ? `${n.demo_stock} sizes still have demo stock` : "Every size has a confirmed count", href: "/admin/inventory" },
    { label: "Product photos", ok: !n.no_images, detail: n.no_images ? `${n.no_images} active products have no photo` : "Every active product has photos", href: "/admin/products" },
    { label: "Delivery rates set", ok: n.rates > 0 && !n.demo_rates, detail: n.demo_rates ? `${n.demo_rates} rates are still demo` : n.rates ? "All active rates are confirmed" : "No confirmed rates", href: "/admin/rates" },
    { label: "Business details", ok: !missing.length, detail: missing.length ? `Missing: ${missing.join(", ")}` : "Complete", href: "/admin/settings" },
    { label: "Policies written", ok: !pol.length, detail: pol.length ? `Missing: ${pol.join(", ")}` : "Delivery, returns and terms are published", href: "/admin/content" },
    paysByWhatsApp(s) ? { label: "Taking payment", ok: true, detail: "Orders finish on WhatsApp and staff confirm each payment", href: "/admin/settings" } : { label: "Live payment key", ok: paystackMode() === "live", detail: paystackMode() === "live" ? "Paystack live key found" : paystackMode() === "test" ? "Paystack is using a test key" : "Add PAYSTACK_SECRET_KEY on the server" },
    { label: "Email sending", ok: !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM, detail: process.env.RESEND_API_KEY ? "Configured" : "Add RESEND_API_KEY and EMAIL_FROM on the server" },
    { label: "Owner approval", ok: s.launch.owner_approved, detail: s.launch.owner_approved ? "Approved by the owner" : "The owner has not approved launch yet" },
  ];
}
