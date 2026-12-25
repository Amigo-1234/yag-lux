/** All amounts are integer minor units (kobo). */
export function formatMoney(minor: number | null | undefined, currency = "NGN") {
  if (minor == null) return "Price on request";
  const whole = minor % 100 === 0;
  return new Intl.NumberFormat("en-NG", { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(minor / 100);
}
/** "85,000" or "85000.50" to kobo. Returns null for blank input. */
export function parseMoney(input: string): number | null {
  const s = input.replace(/[₦,\s]/g, "");
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) throw new Error("Enter an amount like 85000 or 85000.50");
  const [n, d = ""] = s.split(".");
  return Number(n) * 100 + Number(d.padEnd(2, "0"));
}
