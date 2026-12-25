import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/order-client";
import { Totals, when } from "@/components/order-view";
import { formatMoney } from "@/lib/money";
import { getOrder } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Receipt", robots: { index: false }, referrer: "no-referrer" };
export default async function Receipt({ params }: { params: Promise<{ token: string }> }) {
  const [o, { business: b }] = await Promise.all([getOrder({ token: (await params).token }), getSettings()]); if (!o?.paid_at) notFound(); const p = o.payments.find((x) => x.status === "success");
  return <div className="wrap mx-auto max-w-3xl py-10"><div className="flex items-start justify-between"><h1 className="display text-7xl">Receipt</h1><PrintButton>Print or save PDF</PrintButton></div>{o.mode === "sandbox" && <p className="font-bold text-red-deep">Test order. Not a real receipt.</p>}<p className="mt-4">{b.name}{b.address && <><br />{b.address}</>}{b.email && <><br />{b.email}</>}</p><p className="mt-4">Order {o.number}<br />Paid {when(o.paid_at)}{p && <><br />Payment reference {p.reference}</>}<br />{o.full_name}, {o.email}</p>
    <table className="my-6 w-full text-left"><thead><tr className="border-b-2 border-ink"><th className="py-2">Item</th><th>Qty</th><th className="text-right">Amount</th></tr></thead><tbody>{o.items.map((i) => <tr key={i.id} className="border-b border-line"><td className="py-2">{i.product_name}<br /><span className="text-mute">{i.colour_name}, {i.size_label}</span></td><td>{i.quantity}</td><td className="text-right tabular-nums">{formatMoney(i.unit_price_minor * i.quantity, o.currency)}</td></tr>)}</tbody></table><Totals o={o} /></div>;
}
