import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, Head, one, PAGE, Pager, Pill, type Params } from "@/components/admin/bits";
import { when } from "@/components/order-view";
import { REF_LABEL, resource } from "@/lib/admin-resources";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
import { formatMoney } from "@/lib/money";
type P = { params: Promise<{ resource: string }>; searchParams: Params };
export const generateMetadata = async ({ params }: P): Promise<Metadata> => ({ title: resource((await params).resource)?.title ?? "Admin" });
function show(v: unknown, c: { name: string; money?: boolean }, refs: Map<string, string>) {
  if (typeof v === "boolean") return v ? "Yes" : "No"; if (v instanceof Date) return when(v); if (c.money) return v == null ? "Not set" : formatMoney(v as number); if (v == null || v === "") return "None"; if (Array.isArray(v)) return v.length ? v.map((x) => (x === "*" ? "Everywhere else" : x)).join(", ") : "All";
  if (refs.has(String(v))) return refs.get(String(v)); if (c.name === "status" || c.name === "rate_status") return v === "demo" ? <Pill s="pending">Demo</Pill> : <Pill s={String(v)}>{v === "confirmed" ? "Confirmed" : undefined}</Pill>; return String(v).replace(/^(percent|fixed|free_shipping|return|exchange)$/, (m) => ({ percent: "Percent", fixed: "Amount", free_shipping: "Free delivery", return: "Return", exchange: "Exchange" })[m]!);
}
export default async function List({ params, searchParams }: P) {
  const r = resource((await params).resource); if (!r) notFound(); await requireStaff(r.permission); const page = Math.max(1, Math.floor(+one((await searchParams).page)) || 1);
  const rows = await sql`select *, count(*) over ()::int n from ${sql(r.table)} order by ${sql.unsafe(r.order)} limit ${PAGE} offset ${(page - 1) * PAGE}`, refs = new Map<string, string>(); // r.order comes from the config file, never from the request
  for (const c of r.columns) { const t = REF_LABEL[c.name], ids = [...new Set(rows.map((x) => x[c.name]).filter(Boolean))]; if (t && ids.length) for (const x of await sql`select id, ${sql(t.label)} l from ${sql(t.table)} where id in ${sql(ids)}`) refs.set(x.id, x.l); }
  return <><Head title={r.title} note={r.note}>{r.key === "subscribers" && <a className="btn btn-line" href="/api/admin/export/subscribers" download>Export CSV</a>}{r.create && <Link className="btn" href={`/admin/${r.key}/new`}>Add {r.one}</Link>}</Head>
    {rows.length ? <table className="a-table"><thead><tr>{r.columns.map((c, i) => <th key={c.name} className={i && i < r.columns.length - 1 ? "max-sm:hidden" : ""}>{c.label}</th>)}</tr></thead><tbody>{rows.map((x) => <tr key={x.id}>{r.columns.map((c, i) => { const v = show(c.name === "value" ? (x.kind === "percent" ? `${x.value}%` : x.kind === "fixed" ? formatMoney(x.value) : "") : x[c.name], c, refs); return <td key={c.name} className={i ? (i < r.columns.length - 1 ? "max-sm:hidden" : "") : ""}>{i ? v : <Link className="a-link break-words" href={`/admin/${r.key}/${x.id}`}>{v}</Link>}{!i && r.columns.length > 2 && <span className="block text-mute sm:hidden">{show(c.name === "value" ? "" : x[r.columns[1].name], r.columns[1], refs)}</span>}</td>; })}</tr>)}</tbody></table> : <Empty>{r.create ? <>Nothing here yet. <Link className="link" href={`/admin/${r.key}/new`}>Add a {r.one}</Link>.</> : "Nothing here yet."}</Empty>}<Pager page={page} total={rows[0]?.n ?? 0} base={`/admin/${r.key}`} params={{}} /></>;
}
