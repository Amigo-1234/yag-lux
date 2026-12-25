import type { Metadata } from "next";
import { WishlistView } from "@/components/wishlist-view";
export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };
export default function Page() { return <><h1 className="display wrap pt-10 pb-6 text-[clamp(4rem,10vw,8rem)]">Wishlist</h1><WishlistView /></>; }
