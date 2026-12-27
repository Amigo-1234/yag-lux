import type { Metadata } from "next";
import Link from "next/link";
import { deleteAddress, logout } from "@/app/actions/auth";
import { AddressForm, DeleteAccount, PasswordForm, ProfileForm, VerifyBanner } from "@/components/account-forms";
import { when } from "@/components/order-view";
import { Recent } from "@/components/product-view";
import { requireUser } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { sql } from "@/lib/db";
import { emailOn } from "@/lib/email";
import { formatMoney } from "@/lib/money";
import { STATUS_LABEL } from "@/lib/orders";
export const metadata: Metadata = { title: "Account", robots: { index: false } };
const H = ({ children }: { children: React.ReactNode }) => <h2 className="display mb-4 text-5xl">{children}</h2>;
export default async function Account({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const u = await requireUser(), { notice } = await searchParams;
  // guest orders join the account only once the email address is proven
  const [orders, addresses] = await Promise.all([
    sql<{ number: string; access_token: string; total_minor: number; currency: string; fulfilment_status: string; created_at: Date; items: string }[]>`select o.number, o.access_token, o.total_minor, o.currency, o.fulfilment_status, o.created_at, (select string_agg(product_name, ', ') from order_items where order_id = o.id) items from orders o where o.user_id = ${u.id} ${u.email_verified_at ? sql`or o.email = ${u.email}` : sql``} order by o.created_at desc limit 50`,
    sql<{ id: string; label: string; full_name: string; line1: string; city: string; state: string; country: string }[]>`select * from addresses where user_id = ${u.id} order by created_at desc`]);
  return <><div className="wrap py-10 lg:py-14"><div className="mb-10 flex flex-wrap items-end justify-between gap-4"><h1 className="display text-[clamp(4rem,11vw,9rem)]">Hi, {u.full_name.split(" ")[0] || "there"}.</h1><div className="flex gap-4">{u.role !== "customer" && <Link href="/admin" className="btn">Open admin</Link>}<form action={logout}><button className="btn btn-line">Sign out</button></form></div></div>
    {notice === "verified" && <p role="status" className="mb-8 bg-tile p-4 font-semibold">Email confirmed.</p>}{!u.email_verified_at && emailOn() && <VerifyBanner />}
    <div className="grid gap-14 lg:grid-cols-[1.4fr_1fr]"><div className="space-y-14"><section><H>Orders</H>{orders.length ? <ul className="border-b border-line">{orders.map((o) => <li key={o.number}><Link href={`/track-order/${o.access_token}`} className="grid gap-x-4 border-t border-line py-4 hover:bg-tile sm:grid-cols-[1fr_auto]"><span><b>{o.number}</b> <span className="text-mute">{when(o.created_at)}</span><span className="block">{o.items}</span></span><span className="sm:text-right"><b className="tabular-nums">{formatMoney(o.total_minor, o.currency)}</b><span className="block">{STATUS_LABEL[o.fulfilment_status]}</span></span></Link></li>)}</ul> : <p>No orders yet. <Link href="/shop" className="link">Shop everything</Link></p>}<p className="mt-4 text-mute">To return or exchange something, open the order once it is delivered.</p></section>
      <section><H>Addresses</H>{addresses.map((a) => <div key={a.id} className="mb-3 flex items-start justify-between gap-4 bg-tile p-4"><p><b>{a.label}</b><br />{a.full_name}<br />{a.line1}, {a.city}, {a.state}, {countryName(a.country)}</p><form action={deleteAddress.bind(null, a.id)}><button className="link">Remove</button></form></div>)}<details className="acc border-y border-line"><summary className="flex min-h-14 items-center font-bold"><span className="link">Add an address</span></summary><div className="py-4"><AddressForm key={addresses.length} /></div></details></section></div>
      <div className="space-y-12"><section><H>Details</H><p className="mb-4">{u.email}</p><ProfileForm u={u} /><details className="acc mt-6 border-y border-line"><summary className="flex min-h-14 items-center font-bold"><span className="link">Change password</span></summary><div className="py-4"><PasswordForm /></div></details></section><section><Link href="/wishlist" className="link font-bold">Your wishlist</Link></section><section>{u.deletion_requested_at ? <p>We are processing your request to delete this account.</p> : <DeleteAccount />}</section></div></div></div><Recent not="" /></>;
}
