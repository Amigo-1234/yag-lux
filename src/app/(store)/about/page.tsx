import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ColourWall } from "@/components/colour-wall";
import { listProducts } from "@/lib/catalog";
import { getContent } from "@/lib/settings";
export const metadata: Metadata = { title: "About", alternates: { canonical: "/about" } };
export default async function About() {
  const { about } = await getContent(); if (!about.body) notFound(); const { items } = await listProducts({ category: "tracksuits" });
  return <><section className="on-ink wrap bg-ink py-16 text-white lg:py-28"><h1 className="display max-w-[12ch] text-[clamp(4.5rem,15vw,14rem)]">{about.title}</h1><div className="prose-y mt-10 max-w-xl text-xl md:ml-auto">{about.body.split(/\n{2,}/).map((p) => <p key={p}>{p}</p>)}<p><Link href="/shop" className="link font-bold">Shop the clothes</Link></p></div></section>{items.length > 0 && <ColourWall items={items} />}</>;
}
