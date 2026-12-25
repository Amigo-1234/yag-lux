import type { Metadata, Viewport } from "next";
import { Sofia_Sans, Sofia_Sans_Extra_Condensed } from "next/font/google";
import { getSettings, siteUrl } from "@/lib/settings";
import "./globals.css";
const body = Sofia_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-sofia", display: "swap" });
const display = Sofia_Sans_Extra_Condensed({ subsets: ["latin", "latin-ext"], variable: "--font-sofia-x", weight: "900", display: "swap" });
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const { store, analytics } = await getSettings(), live = store.mode === "live";
  return {
    metadataBase: new URL(siteUrl()), title: { default: "YAG LUX | Streetwear sets, jackets and caps", template: "%s | YAG LUX" },
    description: "YAG LUX streetwear from Nigeria. Statement two-piece sets, contour tracksuits, panelled jackets and embroidered snapbacks.",
    openGraph: { siteName: "YAG LUX", type: "website", images: [{ url: "/brand/share.jpg", width: 1200, height: 630, alt: "YAG LUX sets in four colours" }] }, twitter: { card: "summary_large_image" },
    robots: live ? undefined : { index: false, follow: false }, verification: analytics.search_console ? { google: analytics.search_console } : undefined,
  };
}
export const viewport: Viewport = { themeColor: "#090909", viewportFit: "cover" };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${body.variable} ${display.variable}`} suppressHydrationWarning><body>{children}</body></html>;
}
