import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const paystackKey = () => process.env.PAYSTACK_SECRET_KEY ?? "";
export const paystackMode = () => (paystackKey().startsWith("sk_live_") ? "live" : paystackKey().startsWith("sk_test_") ? "test" : null);
async function call<T>(path: string, init?: { method: string; body: unknown }): Promise<T> {
  const r = await fetch(`https://api.paystack.co${path}`, { method: init?.method ?? "GET", cache: "no-store", signal: AbortSignal.timeout(15000), headers: { Authorization: `Bearer ${paystackKey()}`, "Content-Type": "application/json" }, body: init && JSON.stringify(init.body) });
  const b = (await r.json()) as { status: boolean; message: string; data: T };
  if (!r.ok || !b.status) throw new Error(`Paystack: ${b.message}`);
  return b.data;
}
export type PaystackTx = { status: string; reference: string; amount: number; currency: string; channel?: string; gateway_response?: string };
export const initTransaction = (p: { email: string; amount: number; currency: string; reference: string; callback_url: string; metadata: object }) => call<{ authorization_url: string }>("/transaction/initialize", { method: "POST", body: p });
export const verifyTransaction = (ref: string) => call<PaystackTx>(`/transaction/verify/${encodeURIComponent(ref)}`);
export const createRefund = (p: { transaction: string; amount: number; merchant_note?: string }) => call<{ id: number }>("/refund", { method: "POST", body: p });
export function validSignature(raw: string, signature: string | null, secret = paystackKey()) {
  if (!signature || !secret) return false;
  const a = Buffer.from(createHmac("sha512", secret).update(raw).digest("hex")), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
