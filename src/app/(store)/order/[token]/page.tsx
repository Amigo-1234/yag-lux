import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AutoRefresh, BagCleaner } from "@/components/order-client";
import { OrderView } from "@/components/order-view";
import { getOrder } from "@/lib/orders";
export const metadata: Metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const o = await getOrder({ token: (await params).token }); if (!o) notFound();
  const paid = !!o.paid_at, last = o.payments.at(-1), checking = !paid && last?.status === "pending" && last.provider === "paystack";
  return <div className="wrap py-10 lg:py-16"><header className="mb-10">{paid && <span aria-hidden className="stamp display mb-3 inline-block -rotate-3 bg-red px-3 pt-2 pb-1 text-3xl text-white">Paid</span>}<h1 className="display text-[clamp(4rem,12vw,10rem)]">{paid ? "It’s yours." : checking ? "Checking payment." : "Not paid yet."}</h1>
    <p className="mt-3 max-w-xl text-lg">{paid ? <>Order <b>{o.number}</b> is confirmed. Keep this page or use the link in the email we send to {o.email}.</> : checking ? "Your bank is still confirming. This page updates by itself." : <>{last?.status === "failed" ? "Your bank declined the payment. " : "The payment did not finish. "}Nothing has been charged for order <b>{o.number}</b>.</>}</p>{o.mode === "sandbox" && <p className="mt-2 font-semibold text-red-deep">Test order. Nothing will be shipped.</p>}</header><OrderView o={o} />{paid && <BagCleaner token={o.access_token} />}{checking && <AutoRefresh />}</div>;
}
