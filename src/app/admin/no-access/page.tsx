import type { Metadata } from "next";
import Link from "next/link";
import { can, currentUser, type Permission } from "@/lib/auth";
export const metadata: Metadata = { title: "No access", robots: { index: false, follow: false } };
const HOME: [Permission, string, string][] = [["dashboard", "/admin", "the dashboard"], ["products", "/admin/products", "products"], ["orders", "/admin/orders", "orders"]];
export default async function NoAccess() { const u = await currentUser(), h = u && HOME.find(([p]) => can(u.role, p)); return <main className="adm grid min-h-dvh place-items-center p-6 text-center"><div><h1 className="display">Not your area</h1><p className="mt-3 mb-6">Your role does not include that page. The store owner can change it.</p><Link className="btn" href={h ? h[1] : "/"}>{h ? `Go to ${h[2]}` : "Go to the shop"}</Link></div></main>; }
