import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Head, one, PAGE, Pager, Pill, type Params } from "@/components/admin/bits";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
import { formatMoney } from "@/lib/money";
export const metadata: Metadata = { title: "Customers" };
/** One row per email address, so guests who never registered are included. */
export default async function Customers({ searchParams }: { searchParams: Params }) {
  await requireStaff("customers"); const s = await searchParams, q = one(s.q).trim(), page = Math.max(1, Math.floor(+one(s.page)) || 1), like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await sql<{ email: string; name: string; account: boolean; leaving: boolean; orders: number; spent: number; test: number; n: number }[]>`with e as (select email from users where role = 'customer' and disabled_at is null union select email from orders)
    select e.email, coalesce(nullif(u.full_name, ''), (select full_name from orders where email = e.email order by created_at desc limit 1), '') name, u.id is not null account, u.deletion_requested_at is not null leaving, (select count(*)::int from orders where email = e.email and paid_at is not null) orders,
      (select coalesce(sum(o.total_minor - coalesce((select sum(amount_minor) from refunds where order_id = o.id), 0)), 0)::bigint from orders o where o.email = e.email and o.paid_at is not null and o.mode = 'live') spent, (select count(*)::int from orders where email = e.email and mode = 'sandbox' and paid_at is not null) test, count(*) over ()::int n
    from e left join users u on u.email = e.email where ${q ? sql`(e.email ilike ${like} or u.full_name ilike ${like} or exists (select 1 from orders o where o.email = e.email and (o.full_name ilike ${like} or o.phone ilike ${like})))` : sql`true`} order by leaving desc, spent desc, orders desc, e.email limit ${PAGE} offset ${(page - 1) * PAGE}`;
  return <><Head title="Customers" note="Spend counts live orders only, after refunds." /><form className="mb-6 flex items-end gap-3"><label className="flex-1">Search<input className="field" type="search" name="q" defaultValue={q} placeholder="Name, email or phone" /></label><button className="btn">Show</button></form>
    {rows.length ? <table className="a-table"><thead><tr><th>Customer</th><th className="max-sm:hidden">Account</th><th className="num">Orders</th><th className="num">Spent</th></tr></thead><tbody>{rows.map((c) => <tr key={c.email}><td><Link className="a-link break-all" href={`/admin/customers/${encodeURIComponent(c.email)}`}>{c.name || c.email}</Link><span className="block break-all text-mute">{c.email}</span>{c.leaving && <Pill s="failed">Asked for deletion</Pill>}</td><td className="max-sm:hidden">{c.account ? "Registered" : "Guest"}</td><td className="num">{c.orders}{c.test > 0 && <span className="block text-mute">{c.test} test</span>}</td><td className="num">{formatMoney(c.spent)}</td></tr>)}</tbody></table> : <Empty>{q ? "Nobody matches." : "Customers appear here once they register or order."}</Empty>}<Pager page={page} total={rows[0]?.n ?? 0} base="/admin/customers" params={{ q }} /></>;
}
