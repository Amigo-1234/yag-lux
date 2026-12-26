import Link from "next/link";
import { Analytics } from "@/components/analytics";
import { BagDrawer } from "@/components/bag";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { SearchPanel } from "@/components/search";
import { ShopProvider } from "@/components/shop-provider";
import { KineticNavigation, type NavLink } from "@/components/ui/kinetic-navigation";
import { listCollections, listLooks } from "@/lib/catalog";
import { tempDb } from "@/lib/temp-db";
import { getContent, getSettings } from "@/lib/settings";
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [s, c, cols, looks] = await Promise.all([getSettings(), getContent(), listCollections(), listLooks()]), preview = s.store.mode !== "live";
  if (s.store.maintenance) return <main className="on-ink grid min-h-dvh place-items-center bg-ink p-6 text-center text-white"><div><h1 className="display text-7xl">Back soon.</h1><p className="mt-4">We are making changes to the store.{s.business.email && <> Write to <a className="link" href={`mailto:${s.business.email}`}>{s.business.email}</a>.</>}</p></div></main>;
  const links = [{ label: "Shop", href: "/shop" }, { label: "New in", href: "/shop?sort=newest" }, cols.length && { label: "Collections", href: "/collections" }, looks.length && { label: "Lookbook", href: "/lookbook" }, c.about.body && { label: "About", href: "/about" }].filter(Boolean) as NavLink[];
  const small = [{ label: "Account", href: "/account" }, { label: "Wishlist", href: "/wishlist" }, { label: "Track order", href: "/track-order" }, { label: "Contact", href: "/contact" }, s.social.tiktok && { label: "TikTok", href: s.social.tiktok }, s.social.instagram && { label: "Instagram", href: s.social.instagram }].filter(Boolean) as NavLink[];
  const a = c.announcement;
  return <ShopProvider>
    <script dangerouslySetInnerHTML={{ __html: `try{if(!sessionStorage.yl_in){sessionStorage.yl_in=1;document.documentElement.dataset.intro=1;setTimeout(function(){delete document.documentElement.dataset.intro},1300)}}catch(e){}` }} />
    <div className="intro" aria-hidden><svg viewBox="0 0 420 130" style={{ width: "min(70vw, 34rem)" }}><text x="210" y="106" textAnchor="middle">YAG LUX</text></svg></div>
    <a href="#main" data-page className="sr-only z-[70] bg-white px-4 py-3 font-bold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
    {(preview || (a.enabled && a.text)) && <div data-page className="on-ink flex min-h-10 flex-wrap items-center justify-center gap-x-6 bg-ink px-4 py-1.5 text-center text-[0.95rem] text-white">{a.enabled && a.text && (a.href ? <Link href={a.href} className="font-semibold hover:underline">{a.text}</Link> : <span className="font-semibold">{a.text}</span>)}{preview && <span className="text-white/75">{tempDb ? "Design preview: nothing you enter is saved" : "Preview store: no real payments"}</span>}</div>}
    <Header links={links.filter((l) => l.label !== "New in" && l.label !== "About")} />
    <main id="main" data-page>{children}</main>
    <Footer />
    <KineticNavigation links={links} small={small} /><BagDrawer /><SearchPanel /><Analytics {...s.analytics} />
  </ShopProvider>;
}
