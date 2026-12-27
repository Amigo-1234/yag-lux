import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { AdminNav, type NavGroup } from "@/components/admin/client";
import { can, currentUser, type Permission } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: { default: "Admin", template: "%s | YAG LUX admin" }, robots: { index: false, follow: false } };
const NAV: [string, [string, string, Permission, string?][]][] = [
  ["Every day", [["/admin", "Dashboard", "dashboard"], ["/admin/orders", "Orders", "orders", "orders"], ["/admin/returns", "Returns", "orders", "returns"], ["/admin/enquiries", "Messages", "customers", "messages"], ["/admin/customers", "Customers", "customers"]]],
  ["Catalogue", [["/admin/products", "Products", "products"], ["/admin/inventory", "Inventory", "inventory", "low"], ["/admin/restocks", "Restock requests", "inventory"], ["/admin/collections", "Collections and drops", "content"], ["/admin/categories", "Categories", "content"], ["/admin/size-charts", "Size charts", "content"], ["/admin/coupons", "Discounts", "discounts"], ["/admin/reviews", "Reviews", "reviews", "reviews"]]],
  ["Website", [["/admin/content", "Pages and text", "content"], ["/admin/looks", "Lookbook", "content"], ["/admin/hotspots", "Look hotspots", "content"], ["/admin/faqs", "Questions", "content"], ["/admin/subscribers", "Subscribers", "customers"]]],
  ["Store", [["/admin/settings", "Settings", "settings"], ["/admin/zones", "Delivery zones", "shipping"], ["/admin/rates", "Delivery rates", "shipping"], ["/admin/launch", "Launch checklist", "launch"], ["/admin/staff", "Staff", "staff"], ["/admin/emails", "Emails", "emails"], ["/admin/activity", "Activity", "audit"]]],
];
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser(); if (!u) redirect("/admin/login"); if (u.role === "customer") redirect("/account");
  const [{ store }, [n]] = await Promise.all([getSettings(), sql<Record<string, number>[]>`select (select count(*)::int from orders o where o.fulfilment_status = 'confirmed' or o.needs_attention is not null or (o.fulfilment_status = 'awaiting_payment' and exists (select 1 from payments p where p.order_id = o.id and p.provider = 'whatsapp' and p.status = 'pending'))) orders, (select count(*)::int from return_requests where status = 'open') returns, (select count(*)::int from enquiries where status = 'open') messages, (select count(*)::int from reviews where status = 'pending') reviews,
    (select count(*)::int from variants v join products p on p.id = v.product_id where v.active and p.status = 'active' and v.stock - v.reserved <= v.low_stock_threshold) low`]);
  const groups: NavGroup[] = NAV.map(([label, l]) => ({ label, links: l.filter(([, , p]) => can(u.role, p)).map(([href, label, , b]) => ({ href, label, badge: b ? n[b] : 0 })) })).filter((g) => g.links.length);
  return <div className="adm min-h-dvh lg:flex"><a href="#admin" className="sr-only z-50 bg-white px-4 py-3 font-bold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
    <AdminNav groups={groups} top={<span className="flex items-center gap-2.5"><span className="display text-3xl">YAG LUX</span><span className={`px-1.5 text-[0.9rem] font-semibold ${store.mode === "live" ? "bg-red-deep" : "bg-white/20"}`}>{store.mode === "live" ? "Live" : "Preview"}</span></span>} foot={<><p className="text-white/70">{u.full_name || u.email}</p><p className="flex gap-5"><Link href="/" className="link">View shop</Link><Link href="/account" className="link">Password</Link></p><form action={logout}><button className="link">Sign out</button></form></>} />
    <main id="admin" className="min-w-0 flex-1 p-4 pb-20 sm:p-6 lg:p-8"><div className="mx-auto max-w-[80rem]">{children}</div></main></div>;
}
