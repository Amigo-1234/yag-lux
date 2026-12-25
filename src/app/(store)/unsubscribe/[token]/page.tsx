import type { Metadata } from "next";
import { unsubscribe } from "@/app/actions/shop";
import { sql } from "@/lib/db";
export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, [s] = await sql<{ unsubscribed_at: Date | null }[]>`select unsubscribed_at from newsletter_subscribers where unsubscribe_token = ${token}`;
  const act = async () => { "use server"; await unsubscribe(token); (await import("next/cache")).revalidatePath(`/unsubscribe/${token}`); };
  return <div className="wrap py-16"><h1 className="display text-[clamp(4rem,11vw,9rem)]">{!s ? "Link not found." : s.unsubscribed_at ? "You’re off the list." : "Leaving?"}</h1>{s && !s.unsubscribed_at ? <form action={act} className="mt-6"><p className="mb-4 text-lg">You will stop getting drop and restock news. Order emails still come through.</p><button className="btn btn-red">Unsubscribe</button></form> : <p className="mt-4 text-lg">{s ? "You will not get any more marketing email from us." : "Check the link in the email and try again."}</p>}</div>;
}
