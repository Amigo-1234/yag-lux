import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eraseCustomer } from "@/app/actions/admin";
import { Box, Head, Pill } from "@/components/admin/bits";
import { ActButton } from "@/components/admin/client";
import { when } from "@/components/order-view";
import { can, requireStaff } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { sql } from "@/lib/db";
import { formatMoney } from "@/lib/money";
export const metadata: Metadata = { title: "Customer" };
export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff("customers"), email = decodeURIComponent((await params).id).toLowerCase();
  const [[u], orders, enq, [sub]] = await Promise.all([sql`select id, full_name, phone, email_verified_at, created_at, deletion_requested_at from users where email = ${email} and role = 'customer'`, sql`select number, full_name, phone, total_minor, currency, payment_status, fulfilment_status, mode, created_at, shipping_address from orders where email = ${email} order by created_at desc`, sql`select id, topic, message, status, created_at from enquiries where email = ${email} order by created_at desc`, sql`select consented_at, unsubscribed_at from newsletter_subscribers where email = ${email}`]);
  if (!u && !orders.length) notFound(); const saved = u ? await sql`select * from addresses where user_id = ${u.id}` : [], used = [...new Map([...saved, ...orders.map((o) => o.shipping_address)].map((a) => [[a.line1, a.city, a.state, countryName(a.country)].filter(Boolean).join(", "), 1])).keys()];
  return <><Head title={u?.full_name || orders[0]?.full_name || email}>{!u && <Pill s="guest">Guest</Pill>}</Head>{u?.deletion_requested_at && <div className="mb-8 bg-[#f9d3d4] p-4"><p className="mb-3 font-semibold">Asked for their account to be deleted on {when(u.deletion_requested_at)}. Order records are kept.</p><ActButton action={eraseCustomer.bind(null, u.id)} label="Erase details" confirm="Erase this customer’s account, addresses and subscriptions? This cannot be undone." btn="btn btn-red" /></div>}
    <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr]"><Box title="Orders">{orders.length ? <table className="a-table"><tbody>{orders.map((o) => <tr key={o.number}><td>{can(me.role, "orders") ? <Link className="a-link" href={`/admin/orders/${o.number}`}>{o.number}</Link> : <b>{o.number}</b>}{o.mode === "sandbox" && <span className="ml-2 text-mute">Test</span>}<span className="block text-mute">{when(o.created_at)}</span></td><td><Pill s={o.fulfilment_status} /></td><td className="num">{formatMoney(o.total_minor, o.currency)}</td></tr>)}</tbody></table> : <p className="text-mute">No orders yet.</p>}</Box>
      <div className="space-y-10"><Box title="Contact"><p><a className="link break-all" href={`mailto:${email}`}>{email}</a><br />{u?.phone || orders[0]?.phone}</p><p className="mt-2 text-mute">{u ? `Registered ${when(u.created_at)}${u.email_verified_at ? "" : ", email not confirmed"}` : "No account"}<br />{sub && !sub.unsubscribed_at ? `Newsletter since ${when(sub.consented_at)}` : "Not on the newsletter"}</p></Box><Box title="Addresses">{used.length ? <ul className="space-y-2">{used.map((a) => <li key={a}>{a}</li>)}</ul> : <p className="text-mute">None saved.</p>}</Box><Box title="Messages">{enq.length ? <ul className="space-y-3">{enq.map((e) => <li key={e.id}><Link className="a-link" href={`/admin/enquiries/${e.id}`}>{e.topic}</Link> <Pill s={e.status} /><span className="line-clamp-2 text-mute">{e.message}</span></li>)}</ul> : <p className="text-mute">None.</p>}</Box></div></div></>;
}
