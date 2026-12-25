"use client";
import { X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { setCoupon, updateLine } from "@/app/actions/shop";
import { formatMoney } from "@/lib/money";
import type { BagLine, ProductCard } from "@/lib/types";
import { Quantity } from "./buy-box";
import { CloseButton, Dialog } from "./dialog";
import { Money } from "./money";
import { useShop } from "./shop-provider";

function Line({ l }: { l: BagLine }) {
  const { run, wish, bag } = useShop(), [busy, setBusy] = useState(false), [edit, setEdit] = useState<ProductCard | null>(null);
  const act = async (c: Parameters<typeof updateLine>[1]) => { setBusy(true); const ok = await run(updateLine(l.id, c)); setBusy(false); return ok; };
  const openEdit = async () => { const [p] = (await (await fetch(`/api/products?slugs=${l.slug}`)).json()) as ProductCard[]; if (p) setEdit(p); };
  return <li className={`flex gap-4 border-b border-line py-4 transition-opacity ${busy ? "opacity-50" : ""}`}>
    <Link href={`/products/${l.slug}?colour=${l.colourSlug}`} className="relative block h-32 w-26 shrink-0" style={{ background: l.stage }}>{l.image && <Image src={l.image} alt={`${l.name} in ${l.colour}`} fill sizes="104px" className="object-contain p-1.5" />}</Link>
    <div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><Link href={`/products/${l.slug}?colour=${l.colourSlug}`} className="leading-tight font-bold hover:underline">{l.name}</Link><button type="button" className="-mt-2 -mr-2 icon-btn shrink-0" aria-label={`Remove ${l.name}`} disabled={busy} onClick={() => act({ remove: true })}><X size={20} /></button></div>
      <p className="-mt-1 text-mute">{l.colour}, {l.size}{" "}{!l.saved && !l.bottomVariantId && <button type="button" className="link ml-1 text-ink" onClick={edit ? () => setEdit(null) : openEdit}>{edit ? "Close" : "Change"}</button>}</p>
      {edit && <label className="mt-2 block"><span className="sr-only">Colour and size</span><select className="field" defaultValue={l.variantId} onChange={async (e) => { if (await act({ variantId: e.target.value })) setEdit(null); }}>{edit.colours.map((c) => <optgroup key={c.id} label={c.name}>{c.variants.map((v) => <option key={v.id} value={v.id} disabled={v.max < 1}>{c.name}, {v.size}{v.max < 1 ? " (sold out)" : ""}</option>)}</optgroup>)}</select></label>}
      {l.issue && <p className="mt-1 font-semibold text-red-deep">{l.issue}</p>}
      <div className="mt-2 flex items-center justify-between gap-2">{l.saved ? <button type="button" className="link font-semibold" disabled={busy || !l.purchasable} onClick={() => act({ saved: false })}>Move to bag</button> : <Quantity value={l.quantity} max={l.max} label={`Quantity, ${l.name}`} onChange={(n) => act({ quantity: n })} />}<Money v={l.unitMinor == null ? null : l.unitMinor * l.quantity} className="font-bold" /></div>
      {!l.saved && <p className="mt-2 flex gap-4 text-[0.95rem]"><button type="button" className="link" onClick={() => act({ saved: true })}>Save for later</button>{!bag.wishlist.includes(l.productId) && <button type="button" className="link" onClick={async () => { await wish(l.productId); await act({ remove: true }); }}>Move to wishlist</button>}</p>}
    </div></li>;
}
export function CouponForm() {
  const { bag, run } = useShop(), [code, setCode] = useState("");
  if (bag.coupon) return <div className="flex items-center justify-between py-2"><span><b>{bag.coupon.code}</b>{bag.coupon.error ? <span className="block text-red-deep">{bag.coupon.error}</span> : bag.freeShipping ? " gives you free delivery" : " applied"}</span><button type="button" className="link" onClick={() => run(setCoupon(null))}>Remove</button></div>;
  return <form className="flex gap-2 py-2" onSubmit={async (e) => { e.preventDefault(); if (await run(setCoupon(code))) setCode(""); }}><label className="min-w-0 flex-1"><span className="sr-only">Discount code</span><input className="field uppercase placeholder:normal-case" placeholder="Discount code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} autoCapitalize="characters" autoComplete="off" /></label><button className="btn btn-line !px-5">Apply</button></form>;
}
export function BagContents({ page }: { page?: boolean }) {
  const { bag, ready, open } = useShop(), blocked = bag.lines.some((l) => l.issue);
  if (!ready) return <div className="space-y-4 p-5"><div className="skeleton h-32" /><div className="skeleton h-32" /></div>;
  const done = () => open(null);
  return <div className={page ? "grid gap-10 lg:grid-cols-[1fr_24rem]" : "flex min-h-0 flex-1 flex-col"}>
    <div className={page ? "" : "min-h-0 flex-1 overflow-y-auto px-5"}>
      {bag.lines.length ? <ul>{bag.lines.map((l) => <Line key={l.id} l={l} />)}</ul> : <div className="py-14 text-center"><p className="display text-5xl">Nothing in here yet.</p><p className="mt-3 text-mute">Your next fit starts with one piece.</p><Link href="/shop" onClick={done} className="btn mt-6">Shop everything</Link></div>}
      {bag.saved.length > 0 && <section className="mt-6"><h2 className="font-bold">Saved for later</h2><ul>{bag.saved.map((l) => <Line key={l.id} l={l} />)}</ul></section>}
    </div>
    {bag.lines.length > 0 && <div className={page ? "h-fit bg-tile p-6 lg:sticky lg:top-24" : "border-t border-line bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]"}>
      <CouponForm />
      <dl className="grid grid-cols-[1fr_auto] gap-y-1 py-2"><dt>Subtotal</dt><dd className="text-right tabular-nums">{formatMoney(bag.subtotalMinor)}</dd>{bag.discountMinor > 0 && <><dt>Discount</dt><dd className="text-right tabular-nums">−{formatMoney(bag.discountMinor)}</dd></>}<dt className="text-mute">Delivery</dt><dd className="text-right text-mute">{bag.freeShipping ? "Free" : "Worked out at checkout"}</dd></dl>
      {blocked ? <p className="py-2 font-semibold text-red-deep">Fix the items marked above to check out.</p> : <Link href="/checkout" onClick={done} className="btn btn-red w-full">Check out, {formatMoney(bag.subtotalMinor - bag.discountMinor)}</Link>}
      <p className="mt-3 text-center">{page ? <Link href="/shop" className="link">Keep shopping</Link> : <Link href="/cart" onClick={done} className="link">View full bag</Link>}</p>
    </div>}
  </div>;
}
export function BagDrawer() {
  const { panel, open, bag, reload } = useShop(), close = useCallback(() => open(null), [open]), on = panel === "bag";
  useEffect(() => { if (on) void reload(); }, [on, reload]);
  return <Dialog open={on} onClose={close} className="sheet" label="Shopping bag"><div className="flex h-full flex-col"><div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-5"><h2 className="display text-4xl">Bag{bag.count ? ` (${bag.count})` : ""}</h2><CloseButton onClick={close} /></div><BagContents /></div></Dialog>;
}
