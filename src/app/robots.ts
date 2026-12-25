import type { MetadataRoute } from "next";
import { getSettings, siteUrl } from "@/lib/settings";
export default async function robots(): Promise<MetadataRoute.Robots> { const live = (await getSettings()).store.mode === "live"; return live ? { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/checkout", "/cart", "/account", "/order/", "/track-order/", "/pay/", "/api/"] }, sitemap: `${siteUrl()}/sitemap.xml` } : { rules: { userAgent: "*", disallow: "/" } }; }

export const dynamic = "force-dynamic"; // follows the store mode and the catalogue
