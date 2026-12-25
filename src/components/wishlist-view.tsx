"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProductCard } from "@/lib/types";
import { ProductGrid } from "./product-card";
import { useShop } from "./shop-provider";
export function WishlistView() {
  const { bag, ready, signedIn } = useShop(), [items, setItems] = useState<ProductCard[] | null>(null), key = bag.wishlist.join(",");
  useEffect(() => { if (ready && key) fetch(`/api/products?ids=${key}`).then((r) => r.json()).then(setItems).catch(() => setItems([])); }, [ready, key]);
  if (ready && !key) return <div className="wrap pb-24"><p className="text-lg">Tap the heart on anything you like and it will wait for you here.</p><Link href="/shop" className="btn mt-6">Find something</Link></div>;
  if (!items) return <div className="skeleton h-96" />;
  return <><ProductGrid items={items.filter((i) => bag.wishlist.includes(i.id))} />{!signedIn && <p className="wrap py-6">Saved on this device. <Link className="link" href="/login?next=/wishlist">Sign in</Link> to keep it everywhere.</p>}</>;
}
