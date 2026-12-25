import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Countdown, DropForm } from "@/components/drop";
import { Listing, type SP } from "@/components/listing";
import { listCategories, listCollections } from "@/lib/catalog";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<SP> };
const find = async (slug: string) => (await listCollections()).find((c) => c.slug === slug);
export async function generateMetadata({ params }: P): Promise<Metadata> { const { slug } = await params, c = await find(slug); return c ? { title: c.name, description: c.description || c.tagline, alternates: { canonical: `/collections/${slug}` } } : {}; }
export default async function Collection({ params, searchParams }: P) {
  const { slug } = await params, c = await find(slug);
  if (!c) { if ((await listCategories()).some((x) => x.slug === slug)) redirect(`/shop?category=${slug}`); notFound(); }
  const soon = !!c.release_at && new Date(c.release_at) > new Date();
  return <><header className="wrap grid gap-5 pt-14 pb-10 lg:pt-24" style={{ background: c.stage_hex }}><h1 className="display text-[clamp(5rem,18vw,17rem)]">{c.name}</h1><p className="max-w-xl text-xl">{c.description || c.tagline}</p>
    {/* eslint-disable-next-line react-hooks/purity -- request time is the point: this page renders per request */}
    {soon && <><Countdown to={new Date(c.release_at!).toISOString()} serverNow={Date.now()} /><DropForm id={c.id} /></>}</header>{!soon && <div className="pt-3"><Listing sp={await searchParams} collection={slug} base={`/collections/${slug}`} /></div>}</>;
}
