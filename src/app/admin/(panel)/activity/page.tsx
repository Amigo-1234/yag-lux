import type { Metadata } from "next";
import { Empty, Head, one, PAGE, Pager, type Params } from "@/components/admin/bits";
import { when } from "@/components/order-view";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
export const metadata: Metadata = { title: "Activity" };
export default async function Activity({ searchParams }: { searchParams: Params }) {
  await requireStaff("audit"); const page = Math.max(1, Math.floor(+one((await searchParams).page)) || 1), rows = await sql<{ id: string; actor_email: string; action: string; entity: string; entity_id: string | null; details: object | null; created_at: Date; n: number }[]>`select a.*, count(*) over ()::int n from audit_logs a order by id desc limit ${PAGE} offset ${(page - 1) * PAGE}`;
  return <><Head title="Activity" note="Every change made in the admin. This record cannot be edited here." />{rows.length ? <table className="a-table"><thead><tr><th>What</th><th>Who and when</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><b>{r.action.replace(/[._]/g, " ").replace(/^./, (c) => c.toUpperCase())}</b><span className="block break-all text-mute">{r.details ? Object.entries(r.details).filter(([, v]) => v != null).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join(", ") : r.entity_id}</span></td><td><span className="break-all">{r.actor_email}</span><span className="block text-mute">{when(r.created_at)}</span></td></tr>)}</tbody></table> : <Empty>Nothing yet.</Empty>}<Pager page={page} total={rows[0]?.n ?? 0} base="/admin/activity" params={{}} /></>;
}
