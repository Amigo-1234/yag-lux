import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/order-client";
import { when } from "@/components/order-view";
import { requireStaff } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { getOrder } from "@/lib/orders";
export const metadata: Metadata = { title: "Packing slip" };
export default async function Slip({ params }: { params: Promise<{ number: string }> }) {
  await requireStaff("orders"); const o = await getOrder({ number: (await params).number }); if (!o) notFound(); const a = o.shipping_address;
  return <div className="max-w-3xl"><div className="flex flex-wrap items-start justify-between gap-4"><h1 className="display">Packing slip {o.number}</h1><PrintButton>Print</PrintButton></div>{o.mode === "sandbox" && <p className="mt-2 font-bold text-red-deep">Test order. Do not ship.</p>}
    <div className="mt-6 grid gap-6 sm:grid-cols-2"><p><b>Deliver to</b><br />{o.full_name}<br />{o.phone}<br />{a.line1}<br />{[a.city, a.state, a.postal_code].filter(Boolean).join(", ")}<br />{countryName(a.country)}</p><p><b>Delivery</b><br />{o.shipping_label}<br />Ordered {when(o.created_at)}{o.delivery_notes && <><br />{o.delivery_notes}</>}</p></div>
    <table className="a-table mt-8"><thead><tr><th>Packed</th><th>Item</th><th>SKU</th><th className="num">Qty</th></tr></thead><tbody>{o.items.map((i) => <tr key={i.id}><td><span className="block size-5 border-2 border-ink" /></td><td><b>{i.product_name}</b><br />{i.colour_name}, {i.size_label}</td><td>{i.sku}</td><td className="num text-xl font-bold">{i.quantity}</td></tr>)}</tbody></table>
    {o.gift_wrap && <p className="mt-6 font-bold">Gift wrap this order.</p>}{o.gift_message && <p className="mt-4 border-2 border-ink p-4 text-lg">{o.gift_message}</p>}</div>;
}
