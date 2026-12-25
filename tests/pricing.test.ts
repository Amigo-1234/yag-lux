import { z } from "zod";
import { uuid } from "../src/lib/uuid";
import { describe, expect, it } from "vitest";
import { formatMoney, parseMoney } from "@/lib/money";
import { applyCoupon, shippingCost, totals, type Coupon } from "@/lib/pricing";
const lines = [{ productId: "a", collectionIds: ["c1"], unitMinor: 1000000, quantity: 2, weightGrams: 700 }, { productId: "b", collectionIds: [], unitMinor: 333333, quantity: 1 }];
const c = (o: Partial<Coupon>): Coupon => ({ code: "X", kind: "percent", value: 10, min_order_minor: 0, max_uses: null, max_uses_per_customer: null, product_id: null, collection_id: null, first_order_only: false, starts_at: null, ends_at: null, active: true, ...o });
const ctx = { now: new Date("2026-06-01"), uses: 0, customerUses: 0, customerHasOrdered: false };
describe("coupons", () => {
  it("takes a percentage, rounding down to a whole kobo", () => expect(applyCoupon(c({}), lines, ctx)).toMatchObject({ ok: true, discountMinor: 233333 }));
  it("limits to a product or collection", () => { expect(applyCoupon(c({ product_id: "b" }), lines, ctx)).toMatchObject({ discountMinor: 33333 }); expect(applyCoupon(c({ collection_id: "c1" }), lines, ctx)).toMatchObject({ discountMinor: 200000 }); expect(applyCoupon(c({ product_id: "zz" }), lines, ctx).ok).toBe(false); });
  it("never discounts more than the eligible items", () => expect(applyCoupon(c({ kind: "fixed", value: 9e9, product_id: "b" }), lines, ctx)).toMatchObject({ discountMinor: 333333 }));
  it.each([["expired", { ends_at: new Date("2026-05-31") }, {}], ["not started", { starts_at: new Date("2026-07-01") }, {}], ["used up", { max_uses: 5 }, { uses: 5 }], ["used by customer", { max_uses_per_customer: 1 }, { customerUses: 1 }], ["first order only", { first_order_only: true }, { customerHasOrdered: true }], ["below minimum", { min_order_minor: 9e9 }, {}], ["inactive", { active: false }, {}]])("rejects when %s", (_, o, x) => expect(applyCoupon(c(o), lines, { ...ctx, ...x }).ok).toBe(false));
});
describe("shipping and totals", () => {
  it("adds weight, honours thresholds and hides unpriced methods", () => {
    const m = { rate_minor: 350000, per_kg_minor: 10000, free_over_minor: 5000000 };
    expect(shippingCost(m, lines, 100, false)).toBe(370000); expect(shippingCost(m, lines, 5000000, false)).toBe(0); expect(shippingCost(m, lines, 1, true)).toBe(0); expect(shippingCost({ ...m, rate_minor: null }, lines, 1, true)).toBeNull();
  });
  it("taxes the discounted goods only", () => expect(totals({ subtotal: 1000, discount: 100, shipping: 50, gift: 5, taxPercent: 7.5 })).toEqual({ tax: 68, total: 1023 }));
});
it("parses and formats naira", () => { expect(parseMoney("₦85,000")).toBe(8500000); expect(parseMoney("1.5")).toBe(150); expect(parseMoney(" ")).toBeNull(); expect(() => parseMoney("-5")).toThrow(); expect(formatMoney(8500000)).toContain("85,000"); });
describe("uuid", () => { it("is a valid, unique v4 id", () => { const l = Array.from({ length: 200 }, uuid); for (const u of l) expect(z.uuidv4().safeParse(u).success, u).toBe(true); expect(new Set(l).size).toBe(200); }); });
