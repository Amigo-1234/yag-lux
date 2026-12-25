import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
export const metadata: Metadata = { title: "Questions", alternates: { canonical: "/faq" } };
export default async function Faq() {
  const q = await sql<{ id: string; question: string; answer: string }[]>`select id, question, answer from faqs where published order by sort`; if (!q.length) notFound();
  return <div className="wrap max-w-5xl py-10 lg:py-16"><h1 className="display text-[clamp(4rem,12vw,10rem)]">Questions</h1><div className="mt-8 border-b-2 border-ink">{q.map((x) => <details key={x.id} className="acc border-t-2 border-ink"><summary className="flex min-h-16 items-center py-3 text-xl font-bold">{x.question}</summary><p className="max-w-2xl pb-6 text-lg whitespace-pre-line">{x.answer}</p></details>)}</div><p className="mt-8 text-lg">Not here? <Link href="/contact" className="link font-bold">Ask us</Link></p></div>;
}
