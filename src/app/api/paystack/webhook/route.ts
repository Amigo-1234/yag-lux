import { settlePayment } from "@/lib/orders";
import { paystackMode, validSignature, verifyTransaction, type PaystackTx } from "@/lib/paystack";
import { sha256 } from "@/lib/auth";
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-paystack-signature"))) return new Response("Invalid signature", { status: 401 });
  const e = JSON.parse(raw) as { event: string; data: PaystackTx };
  if (e.event !== "charge.success" && e.event !== "charge.failed") return Response.json({ received: true });
  // The signed payload is authentic; asking Paystack again also guards against a stale or replayed state.
  const tx = paystackMode() && process.env.PAYSTACK_SKIP_REVERIFY !== "1" ? await verifyTransaction(e.data.reference) : e.data;
  const status = tx.status === "success" ? "success" : "failed";
  const outcome = await settlePayment({ provider: "paystack", eventKey: `${e.event}:${tx.reference}:${sha256(raw).slice(0, 16)}`, type: e.event, reference: tx.reference, status, amount: tx.amount, currency: tx.currency, channel: tx.channel, reason: tx.gateway_response, payload: { event: e.event, reference: tx.reference, amount: tx.amount, currency: tx.currency, channel: tx.channel, status: tx.status } });
  return Response.json({ received: true, outcome });
}
