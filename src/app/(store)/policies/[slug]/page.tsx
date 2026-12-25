import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "@/lib/settings";
const T = { shipping: "Delivery", returns: "Returns and exchanges", privacy: "Privacy", terms: "Terms" } as const;
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const s = (await params).slug; return { title: T[s as keyof typeof T], alternates: { canonical: `/policies/${s}` } }; }
export default async function Policy({ params }: P) {
  const s = (await params).slug as keyof typeof T, { policies } = await getContent(); if (!(s in T) || !policies[s]) notFound();
  return <article className="wrap max-w-4xl py-10 lg:py-16"><h1 className="display text-[clamp(4rem,11vw,9rem)]">{T[s]}</h1><div className="prose-y mt-8 max-w-2xl text-lg">{policies[s].split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div></article>;
}
