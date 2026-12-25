import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { listCollections } from "@/lib/catalog";
export const metadata: Metadata = { title: "Collections", alternates: { canonical: "/collections" } };
export default async function Collections() {
  const cols = await listCollections();
  return <><h1 className="display wrap pt-10 pb-8 text-[clamp(4rem,12vw,10rem)]">Collections</h1><ul>{cols.map((c, i) => <li key={c.id}><Link href={`/collections/${c.slug}`} className="group grid focus-visible:-outline-offset-4 md:min-h-[32rem] md:grid-cols-2" style={{ background: c.stage_hex }}>
    <span className={`relative block min-h-72 overflow-hidden ${i % 2 ? "md:order-2" : ""}`}>{c.image_url && <Image src={c.image_url} alt="" fill sizes="(min-width:768px) 50vw, 100vw" priority={!i} className={`${/photo/.test(c.image_url) && i ? "object-contain mix-blend-multiply" : "object-cover"} transition-transform duration-700 ease-(--ease-out-x) group-hover:scale-105`} />}</span>
    <span className="wrap flex flex-col justify-end gap-2 py-8"><span className="display text-[clamp(4rem,10vw,9rem)]">{c.name}</span><span className="text-xl">{c.release_at && new Date(c.release_at) > new Date() ? "Coming soon" : c.tagline}</span></span></Link></li>)}</ul></>;
}
