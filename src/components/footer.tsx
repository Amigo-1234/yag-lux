import Image from "next/image";
import Link from "next/link";
import { listCategories } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { getContent, getSettings } from "@/lib/settings";
import { Newsletter } from "./newsletter";
export async function Footer() {
  const [cats, c, s, [{ charts, faqs }]] = await Promise.all([listCategories(), getContent(), getSettings(), sql<{ charts: number; faqs: number }[]>`select (select count(*)::int from size_charts where confirmed) charts, (select count(*)::int from faqs where published) faqs`]);
  const col = (title: string, links: ([string, string] | false)[]) => <div><h2 className="font-bold">{title}</h2><ul className="mt-2">{links.filter((l) => !!l).map(([l, h]) => <li key={h}><Link href={h} className="inline-block py-1.5 text-white/80 hover:text-white hover:underline" {...(h.startsWith("http") && { target: "_blank", rel: "noreferrer" })}>{l}</Link></li>)}</ul></div>;
  return <footer data-page>
    <section aria-labelledby="nl-h" className="nl on-red wrap grid items-end gap-8 bg-red py-14 text-white md:grid-cols-2 lg:py-20"><h2 id="nl-h" className="display text-[clamp(4rem,10vw,9.5rem)]">Know before it drops.</h2><div className="max-w-md md:justify-self-end"><Newsletter /></div></section>
    <div className="on-ink wrap bg-ink pt-12 pb-[max(2rem,env(safe-area-inset-bottom))] text-white"><div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4"><Image src="/brand/yl-patch.webp" alt="YAG LUX" width={284} height={220} sizes="140px" className="col-span-2 h-24 w-auto md:col-span-1" />
      {col("Shop", [["Everything", "/shop"], ...cats.map((x): [string, string] => [x.name, `/shop?category=${x.slug}`])])}
      {col("Help", [["Track order", "/track-order"], ["Contact", "/contact"], faqs > 0 && ["Questions", "/faq"], charts > 0 && ["Size guide", "/size-guide"], !!c.policies.shipping && ["Delivery", "/policies/shipping"], !!c.policies.returns && ["Returns and exchanges", "/policies/returns"]])}
      {col("YAG LUX", [["Lookbook", "/lookbook"], !!c.about.body && ["About", "/about"], !!s.social.tiktok && ["TikTok", s.social.tiktok], !!s.social.instagram && ["Instagram", s.social.instagram], !!c.policies.privacy && ["Privacy", "/policies/privacy"], !!c.policies.terms && ["Terms", "/policies/terms"]])}</div>
      <div aria-hidden className="stitch mt-12 text-white/40" /><p className="mt-5 flex flex-wrap justify-between gap-x-8 gap-y-1 text-white/75"><span>© {new Date().getFullYear()} {s.business.name}</span><span>{s.store.mode === "live" ? "Payments secured by Paystack" : "Preview store. No real payment is taken, and stock and some prices are still being confirmed."}</span></p></div>
  </footer>;
}
