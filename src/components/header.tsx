"use client";
import { Heart, Search, ShoppingBag, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useShop } from "./shop-provider";
import { MenuButton, type NavLink } from "./ui/kinetic-navigation";
const Count = ({ n }: { n: number }) => n > 0 ? <span key={n} className="pop absolute top-0.5 right-0 grid h-5 min-w-5 place-items-center bg-red px-1 text-xs font-bold text-white">{n}</span> : null;
export function Header({ links }: { links: NavLink[] }) {
  const { bag, open, signedIn } = useShop(), path = usePathname();
  return <header data-page className="sticky top-0 z-40 border-b border-line bg-paper">
    <div className="wrap flex h-16 items-center gap-2">
      <Link href="/" aria-label="YAG LUX home" className="shrink-0"><Image src="/brand/yl-patch.webp" alt="" width={284} height={220} sizes="64px" priority className="h-12 w-auto" /></Link>
      <nav aria-label="Shop" className="ml-6 hidden gap-1 lg:flex">{links.map((l) => <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined} className="px-3 py-2 font-semibold decoration-red decoration-[3px] underline-offset-8 hover:underline aria-[current=page]:underline">{l.label}</Link>)}</nav>
      <div className="ml-auto flex items-center">
        <button type="button" className="icon-btn" aria-label="Search" onClick={() => open("search")}><Search size={23} /></button>
        <Link href={signedIn ? "/account" : "/login"} className="icon-btn max-sm:hidden" aria-label={signedIn ? "Your account" : "Sign in"}><User size={23} /></Link>
        <Link href="/wishlist" className="icon-btn relative max-xs:hidden" aria-label={`Wishlist, ${bag.wishlist.length} saved`}><Heart size={23} /><Count n={bag.wishlist.length} /></Link>
        <button type="button" className="icon-btn relative mr-3" aria-label={`Shopping bag, ${bag.count} items`} onClick={() => open("bag")}><ShoppingBag size={23} /><Count n={bag.count} /></button>
        <MenuButton />
      </div>
    </div>
  </header>;
}
