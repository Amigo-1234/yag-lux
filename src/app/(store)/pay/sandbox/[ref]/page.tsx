import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SandboxButtons } from "@/components/order-client";
import { sql } from "@/lib/db";
import { formatMoney } from "@/lib/money";
export const metadata: Metadata = { title: "Test payment", robots: { index: false } };
export default async function Sandbox({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params, [p] = await sql<{ amount_minor: number; currency: string; number: string; status: string }[]>`select p.amount_minor, p.currency, p.status, o.number from payments p join orders o on o.id = p.order_id where p.reference = ${ref} and p.provider = 'sandbox' and o.mode = 'sandbox'`;
  if (!p) notFound();
  return <div className="wrap mx-auto max-w-2xl py-16"><p className="font-bold text-red-deep">Test mode. No real money moves.</p><h1 className="display mt-2 text-[clamp(4rem,12vw,8rem)]">{formatMoney(p.amount_minor, p.currency)}</h1><p className="mt-3 text-lg">Order {p.number}. This page stands in for Paystack until the store has payment keys. Choose what the bank should say.</p><SandboxButtons reference={ref} /></div>;
}
