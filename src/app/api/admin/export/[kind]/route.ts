import { audit, can, currentUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { sql } from "@/lib/db";
export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params, u = await currentUser(), need = ({ products: "products", orders: "orders", subscribers: "customers" } as const)[kind as "orders"];
  if (!need || !u || !can(u.role, need)) return new Response("Not allowed", { status: 403 });
  let rows: Record<string, unknown>[] = [], cols: string[] = [];
  if (kind === "products") { cols = ["sku", "product", "colour", "size", "price", "price_confirmed", "stock", "stock_status", "status"]; rows = await sql`select v.sku, p.name product, c.name colour, v.size, round(p.price_minor / 100.0, 2) price, case when p.price_status = 'confirmed' then 'yes' else 'no' end price_confirmed, v.stock, v.stock_status, p.status from variants v join products p on p.id = v.product_id join product_colours c on c.id = v.colour_id where v.active order by p.name, c.sort, v.sort`; }
  if (kind === "orders") { cols = ["number", "mode", "created_at", "full_name", "email", "phone", "items", "total", "currency", "payment_status", "fulfilment_status", "address"]; rows = await sql`select o.number, o.mode, o.created_at, o.full_name, o.email, o.phone, (select string_agg(quantity || ' x ' || product_name || ' (' || colour_name || ', ' || size_label || ')', '; ') from order_items where order_id = o.id) items, round(o.total_minor / 100.0, 2) total, o.currency, o.payment_status, o.fulfilment_status, concat_ws(', ', o.shipping_address->>'line1', o.shipping_address->>'city', o.shipping_address->>'state', o.shipping_address->>'country') address from orders o order by o.created_at desc limit 20000`; }
  if (kind === "subscribers") { cols = ["email", "consented_at", "consent_text"]; rows = await sql`select email, consented_at, consent_text from newsletter_subscribers where unsubscribed_at is null order by created_at desc`; }
  await audit(u, `${kind}.export`, kind, null, { rows: rows.length });
  return new Response("\uFEFF" + toCsv(rows, cols), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="yaglux-${kind}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
