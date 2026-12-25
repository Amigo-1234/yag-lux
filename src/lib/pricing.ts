/** Pure pricing rules. No I/O, so every rule here is unit tested. */
export type PriceLine = { productId: string; collectionIds: string[]; unitMinor: number; quantity: number; weightGrams?: number | null };
export type Coupon = {
  code: string; kind: "percent" | "fixed" | "free_shipping"; value: number; min_order_minor: number;
  max_uses: number | null; max_uses_per_customer: number | null; product_id: string | null; collection_id: string | null;
  first_order_only: boolean; starts_at: Date | null; ends_at: Date | null; active: boolean;
};
export type CouponContext = { now: Date; uses: number; customerUses: number; customerHasOrdered: boolean };
export type ShippingMethod = { rate_minor: number | null; per_kg_minor: number; free_over_minor: number | null };

export const subtotalOf = (lines: PriceLine[]) => lines.reduce((n, l) => n + l.unitMinor * l.quantity, 0);

export function applyCoupon(c: Coupon, lines: PriceLine[], ctx: CouponContext): { ok: true; discountMinor: number; freeShipping: boolean } | { ok: false; reason: string } {
  const no = (reason: string) => ({ ok: false as const, reason });
  if (!c.active || (c.starts_at && c.starts_at > ctx.now)) return no("That code is not active.");
  if (c.ends_at && c.ends_at <= ctx.now) return no("That code has expired.");
  if (c.max_uses != null && ctx.uses >= c.max_uses) return no("That code has been fully used.");
  if (c.max_uses_per_customer != null && ctx.customerUses >= c.max_uses_per_customer) return no("You have already used that code.");
  if (c.first_order_only && ctx.customerHasOrdered) return no("That code is for first orders only.");
  if (subtotalOf(lines) < c.min_order_minor) return no("Your bag is below the minimum for that code.");
  const eligible = lines.filter((l) => (!c.product_id || l.productId === c.product_id) && (!c.collection_id || l.collectionIds.includes(c.collection_id)));
  if (!eligible.length) return no("That code does not apply to anything in your bag.");
  const base = subtotalOf(eligible);
  if (c.kind === "free_shipping") return { ok: true, discountMinor: 0, freeShipping: true };
  return { ok: true, freeShipping: false, discountMinor: c.kind === "percent" ? Math.floor((base * c.value) / 100) : Math.min(base, c.value) };
}
export function shippingCost(m: ShippingMethod, lines: PriceLine[], discountedSubtotal: number, freeShipping: boolean): number | null {
  if (m.rate_minor == null) return null;
  if (freeShipping || (m.free_over_minor != null && discountedSubtotal >= m.free_over_minor)) return 0;
  const grams = lines.reduce((n, l) => n + (l.weightGrams ?? 0) * l.quantity, 0);
  return m.rate_minor + Math.ceil(grams / 1000) * m.per_kg_minor;
}
export function totals(p: { subtotal: number; discount: number; shipping: number; gift: number; taxPercent: number }) {
  const tax = Math.round(((p.subtotal - p.discount) * p.taxPercent) / 100);
  return { tax, total: p.subtotal - p.discount + p.shipping + p.gift + tax };
}
