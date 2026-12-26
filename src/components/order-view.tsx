import Image from "next/image";
import Link from "next/link";
import { countryName } from "@/lib/countries";
import { formatMoney } from "@/lib/money";
import { STATUS_LABEL, type FullOrder } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import { orderMessage, waDigits, waLink } from "@/lib/whatsapp";
import { ReturnForm, RetryButton, ReviewForm } from "./order-client";
const STEPS = ["confirmed", "processing", "packed", "shipped", "out_for_delivery", "delivered"];
export const when = (d: Date | string) => new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(new Date(d));
export function Totals({ o }: { o: FullOrder }) {
  const rows: [string, number][] = [["Subtotal", o.subtotal_minor], ["Discount", -o.discount_minor], [o.shipping_label || "Delivery", o.shipping_minor], ["Gift wrap", o.gift_minor], ["Tax", o.tax_minor]];
  return <dl className="grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">{rows.filter(([l, v]) => v || !["Discount", "Gift wrap", "Tax"].includes(l)).map(([l, v]) => <div key={l} className="contents"><dt>{l}</dt><dd className="text-right">{formatMoney(v, o.currency)}</dd></div>)}<dt className="pt-1 text-xl font-bold">Total</dt><dd className="pt-1 text-right text-xl font-bold">{formatMoney(o.total_minor, o.currency)}</dd></dl>;
}
async function Unpaid({ o }: { o: FullOrder }) {
  const last = o.payments.at(-1), { business } = await getSettings(), to = waDigits(business.whatsapp);
  if (last?.provider !== "whatsapp" || !to) return <><p className="mb-4 text-lg">This order is not paid yet. Your pieces are only held for a short time.</p><RetryButton token={o.access_token} /></>;
  if (last.status !== "pending" || !o.held_until) return <><p className="mb-4 text-lg">If the pieces are still in stock, you can hold them again and carry on. If you have already paid, message us and we will sort it out.</p><RetryButton token={o.access_token} label="Hold them again" /></>;
  return <><p className="mb-4 text-lg">We are holding your pieces until <b>{when(o.held_until)}</b>, Lagos time. The message is already written, so just press send.</p><a className="btn btn-red w-full text-lg sm:w-auto" href={waLink(to, orderMessage(o, business.name))} target="_blank" rel="noreferrer">Send order on WhatsApp</a><p className="mt-4 text-mute">No WhatsApp on this device? Message {business.whatsapp} and quote {o.number}. This page updates once we confirm your payment.</p></>;
}
export function OrderView({ o }: { o: FullOrder }) {
  const at = STEPS.indexOf(o.fulfilment_status), ended = ["cancelled", "returned"].includes(o.fulfilment_status), stamp = (s: string) => o.events.find((e) => e.type === s && e.customer_visible), waiting = o.fulfilment_status === "awaiting_payment";
  return <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr]"><div>
    {waiting ? <div className="bg-tile p-6"><Unpaid o={o} /></div>
      : <section aria-label="Progress"><ol className="ml-2.5">{(ended ? STEPS.filter((s) => stamp(s)).concat(o.fulfilment_status) : STEPS).map((s, i, l) => { const done = ended || i <= at, e = stamp(s); return <li key={s} className={`relative pb-7 pl-8 last:pb-0 ${done ? "" : "text-mute"}`} aria-current={!ended && i === at ? "step" : undefined}>{i < l.length - 1 && <span aria-hidden className={`stitch-v absolute top-5 bottom-0 left-0 -translate-x-1/2 ${done && (ended || i < at) ? "text-red" : "text-[#aaa]"}`} />}<span aria-hidden className={`absolute top-1 left-0 size-4 -translate-x-1/2 ${done ? "bg-red" : "border-2 border-[#aaa] bg-paper"}`} /><b className="text-lg">{STATUS_LABEL[s]}</b>{e && <span className="block text-mute">{when(e.created_at)}</span>}{e?.message && s !== "confirmed" && <span className="block">{e.message}</span>}</li>; })}</ol></section>}
    {o.shipment && (o.shipment.courier || o.shipment.tracking_number) && <section className="mt-8 bg-tile p-5"><h2 className="font-bold">Shipment</h2><p>{[o.shipment.courier, o.shipment.tracking_number].filter(Boolean).join(", ")}</p>{/^https?:\/\//.test(o.shipment.tracking_url) && <a className="link font-semibold" href={o.shipment.tracking_url} target="_blank" rel="noreferrer">Follow it on the courier’s site</a>}</section>}
    {o.refunds.length > 0 && <section className="mt-8"><h2 className="font-bold">Refunds</h2>{o.refunds.map((r) => <p key={r.id}>{formatMoney(r.amount_minor, o.currency)}, {when(r.created_at)}</p>)}</section>}
    {o.fulfilment_status === "delivered" && <section className="mt-10 border-t-2 border-ink"><details className="acc border-b border-line"><summary className="flex min-h-14 items-center text-lg font-bold">Review your pieces</summary>{o.items.map((i) => <ReviewForm key={i.id} token={o.access_token} item={i.id} name={i.product_name} />)}</details><details className="acc border-b border-line"><summary className="flex min-h-14 items-center text-lg font-bold">Return or exchange</summary><div className="pb-5"><ReturnForm token={o.access_token} /></div></details></section>}</div>
    <div><ul className="mb-5 space-y-4">{o.items.map((i) => <li key={i.id} className="flex gap-4"><span className="relative h-24 w-20 shrink-0 bg-tile">{i.image_url && <Image src={i.image_url} alt="" fill sizes="80px" className="object-contain p-1" />}</span><span className="flex-1"><b>{i.product_name}</b><span className="block text-mute">{i.colour_name}, {i.size_label}, qty {i.quantity}</span></span><span className="tabular-nums">{formatMoney(i.unit_price_minor * i.quantity, o.currency)}</span></li>)}</ul><Totals o={o} />
      <div className="mt-6 border-t border-line pt-4"><h2 className="font-bold">Delivering to</h2><p>{o.full_name}<br />{o.shipping_address.line1}<br />{[o.shipping_address.city, o.shipping_address.state, countryName(o.shipping_address.country)].filter(Boolean).join(", ")}</p></div>
      <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">{o.paid_at && <Link className="link font-semibold" href={`/order/${o.access_token}/receipt`}>Receipt</Link>}<Link className="link font-semibold" href={`/contact?topic=Order support&order=${o.number}`}>Get help with this order</Link></p></div></div>;
}
