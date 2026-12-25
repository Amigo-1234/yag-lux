import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Listing, type SP } from "@/components/listing";
import { listCategories } from "@/lib/catalog";
type P = { searchParams: Promise<SP> };
const find = async (sp: SP) => (sp.category ? (await listCategories()).find((c) => c.slug === sp.category) : null);
export async function generateMetadata({ searchParams }: P): Promise<Metadata> { const c = await find(await searchParams); return { title: c?.name ?? "Shop everything", description: c?.description || "Shop every YAG LUX piece: two-piece sets, contour tracksuits, panelled jackets, flares and snapbacks.", alternates: { canonical: c ? `/shop?category=${c.slug}` : "/shop" } }; }
export default async function Shop({ searchParams }: P) {
  const sp = await searchParams, c = await find(sp); if (sp.category && !c) notFound();
  return <><div className="wrap pt-10 pb-6"><h1 className="display text-[clamp(4rem,12vw,10rem)]">{c?.name ?? (sp.sort === "newest" ? "New in" : "Everything")}</h1>{c?.description && <p className="mt-3 text-lg">{c.description}</p>}</div><Listing sp={sp} base="/shop" /></>;
}
