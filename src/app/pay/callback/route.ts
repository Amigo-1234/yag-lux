import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { settlePayment } from "@/lib/orders";
import { verifyTransaction } from "@/lib/paystack";
/** The redirect itself proves nothing. We ask Paystack for the real status, then settle. */
export async function GET(req: Request) {
  const ref = new URL(req.url).searchParams.get("reference") ?? "";
  const [o] = await sql<{ access_token: string }[]>`select o.access_token from payments p join orders o on o.id = p.order_id where p.reference = ${ref} and p.provider = 'paystack'`;
  if (!o) redirect("/track-order");
  try {
    const tx = await verifyTransaction(ref);
    if (["success", "failed", "abandoned"].includes(tx.status)) await settlePayment({ provider: "paystack", eventKey: `verify:${tx.status}:${ref}`, type: "verify", reference: ref, status: tx.status as "success", amount: tx.amount, currency: tx.currency, channel: tx.channel, reason: tx.gateway_response, payload: { status: tx.status, amount: tx.amount, currency: tx.currency } });
  } catch (e) { console.error("verify failed; the webhook will settle this payment", e); }
  redirect(`/order/${o.access_token}`);
}
