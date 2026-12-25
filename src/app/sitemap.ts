import type { MetadataRoute } from "next";
import { listCategories, listCollections, listProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/settings";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> { const [p, c, k] = await Promise.all([listProducts({ perPage: 1000 }), listCategories(), listCollections()]); return ["/", "/shop", "/collections", "/lookbook", "/about", "/contact", "/faq", "/track-order", ...c.map((x) => `/shop?category=${x.slug}`), ...k.map((x) => `/collections/${x.slug}`), ...p.items.map((x) => `/products/${x.slug}`)].map((u) => ({ url: siteUrl() + u })); }

export const dynamic = "force-dynamic"; // follows the store mode and the catalogue
