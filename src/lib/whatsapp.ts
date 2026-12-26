import { countryName } from "./countries";
import { formatMoney } from "./money";
import type { FullOrder } from "./orders";
/** Digits for wa.me. Local Nigerian numbers (0803...) get their country code; anything else needs one already. */
export function waDigits(phone: string, country = "") {
  const raw = phone.trim(), d = raw.replace(/\D/g, "");
  const n = raw.startsWith("+") ? d : d.startsWith("00") ? d.slice(2) : d.startsWith("0") ? (country === "NG" ? `234${d.slice(1)}` : "") : d;
  return n.length >= 8 && n.length <= 15 ? n : "";
}
export const waLink = (digits: string, text: string) => `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
/** What the shopper sends the shop: everything needed to quote payment details without opening the admin. */
export function orderMessage(o: FullOrder, shop: string) {
  const m = (n: number) => formatMoney(n, o.currency), a = o.shipping_address;
  return [
    o.mode === "sandbox" ? "TEST ORDER from the preview site\n" : null,
    `Hello ${shop}, I would like to pay for order ${o.number}.`, "",
    ...o.items.map((i) => `${i.quantity} x ${i.product_name}, ${i.colour_name}, ${i.size_label}: ${m(i.unit_price_minor * i.quantity)}`),
    o.discount_minor ? `Discount: -${m(o.discount_minor)}` : null, o.gift_minor ? `Gift wrap: ${m(o.gift_minor)}` : null, `${o.shipping_label || "Delivery"}: ${o.shipping_minor ? m(o.shipping_minor) : "Free"}`, o.tax_minor ? `Tax: ${m(o.tax_minor)}` : null,
    `Total: ${m(o.total_minor)}`, "",
    `Name: ${o.full_name}`, `Deliver to: ${[a.line1, a.city, a.state, countryName(a.country)].filter(Boolean).join(", ")}`,
  ].filter((l) => l !== null).join("\n");
}
