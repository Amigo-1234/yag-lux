import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Head, one, PAGE, Pager, Pill, type Params } from "@/components/admin/bits";
import { when } from "@/components/order-view";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
import { emailOn } from "@/lib/email";
export const metadata: Metadata = { title: "Emails" };
export default async function Emails({ searchParams }: { searchParams: Params }) {
  const me = await requireStaff("emails"), s = await searchParams, id = one(s.id), page = Math.max(1, Math.floor(+one(s.page)) || 1), on = emailOn();
  // sign-in links would let staff take over an account, so only the owner can open those messages
  const secret = me.role === "owner" ? sql`` : sql`and template not in ('reset_password', 'verify_email')`;
  const [rows, [open]] = await Promise.all([sql<{ id: string; template: string; to_email: string; subject: string; status: string; error: string | null; created_at: Date; n: number }[]>`select id, template, to_email, subject, status, error, created_at, count(*) over ()::int n from emails where true ${secret} order by created_at desc limit ${PAGE} offset ${(page - 1) * PAGE}`, /^[0-9a-f-]{36}$/.test(id) ? sql<{ subject: string; html: string; link: string | null }[]>`select subject, html, case when template in ('reset_password', 'verify_email') and status <> 'sent' then substring(html from 'href="([^"]*token=[^"]*)"') end link from emails where id = ${id} ${secret}` : Promise.resolve([])]);
  return <><Head title="Emails" note={on ? "Everything the store has sent." : "Email sending is not set up, so nothing is being delivered. Messages are kept here so you can see what customers would get. If a customer is locked out, the owner can open their reset email here, copy the link and send it to them."} />{open && <div className="mb-8 border-2 border-ink"><div className="flex items-center justify-between gap-4 bg-ink px-4 py-2 text-white"><b>{open.subject}</b><Link className="underline" href={`/admin/emails?page=${page}`}>Close</Link></div><iframe title={open.subject} sandbox="" srcDoc={open.html} className="h-[36rem] w-full bg-white" />{open.link && <p className="break-all border-t border-line p-4"><b>Link to copy:</b> {open.link}</p>}</div>}
    {rows.length ? <table className="a-table"><thead><tr><th>Subject</th><th className="max-sm:hidden">When</th><th>Status</th></tr></thead><tbody>{rows.map((e) => <tr key={e.id}><td><Link className="a-link" href={`/admin/emails?id=${e.id}&page=${page}`}>{e.subject}</Link><span className="block break-all text-mute">{e.to_email}</span>{e.error && <span className="block text-red-deep">{e.error}</span>}</td><td className="max-sm:hidden">{when(e.created_at)}</td><td><Pill s={e.status} /></td></tr>)}</tbody></table> : <Empty>No emails yet.</Empty>}<Pager page={page} total={rows[0]?.n ?? 0} base="/admin/emails" params={{}} /></>;
}
