import type { Metadata } from "next";
import Link from "next/link";
import { SizeTable } from "@/components/product-view";
import { sql } from "@/lib/db";
import type { SizeChart } from "@/lib/types";
export const metadata: Metadata = { title: "Size guide", alternates: { canonical: "/size-guide" } };
export default async function Page() {
  const charts = await sql<SizeChart[]>`select id, name, columns, rows, how_to_measure, fit_notes from size_charts where confirmed order by name`;
  return <div className="wrap max-w-5xl py-10 lg:py-16"><h1 className="display text-[clamp(4rem,12vw,10rem)]">Size guide</h1>{charts.length ? charts.map((c) => <section key={c.id} className="mt-10"><h2 className="display mb-4 text-5xl">{c.name}</h2><SizeTable chart={c} /></section>) : <p className="mt-6 max-w-lg text-lg">We are measuring every piece and will publish the numbers here. Until then, <Link href="/contact?topic=Product question" className="link">ask us about a size</Link> before you order.</p>}</div>;
}
