import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/order-view";
import { getOrder } from "@/lib/orders";
export const metadata: Metadata = { title: "Track order", robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { const o = await getOrder({ token: (await params).token }); if (!o) notFound(); return <div className="wrap py-10 lg:py-16"><h1 className="display mb-8 text-[clamp(4rem,11vw,9rem)]">{o.number}</h1><OrderView o={o} /></div>; }
