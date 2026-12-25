"use client";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { ProductCard } from "@/lib/types";
import { SizePicker, useSelection } from "./buy-box";
import { CloseButton, Dialog } from "./dialog";
import { Money } from "./money";
import { formatMoney } from "@/lib/money";
import { useShop } from "./shop-provider";
export type Pick = { slug: string; colour: string | null };
type Chosen = { on: boolean; ok: boolean; price: number; item: { variantId: string; bottomVariantId: string | null; quantity: number } | null };
/** Pick sizes for several pieces at once. Used by the fit machine and by shoppable looks. */
export function OutfitSheet({ picks, open, onClose, title }: { picks: Pick[]; open: boolean; onClose: () => void; title: string }) { return <Dialog open={open} onClose={onClose} className="sheet" label={title}><Body picks={picks} onClose={onClose} title={title} /></Dialog>; }
function Body({ picks, onClose, title }: { picks: Pick[]; onClose: () => void; title: string }) {
  const { add } = useShop(), [items, setItems] = useState<ProductCard[] | null>(null), [state, setState] = useState<Record<string, Chosen>>({}), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const key = picks.map((p) => p.slug).join(",");
  useEffect(() => { fetch(`/api/products?slugs=${key}`).then((r) => r.json()).then(setItems).catch(() => setItems([])); }, [key]);
  const set = useCallback((id: string, c: Chosen) => setState((s) => ({ ...s, [id]: c })), []), on = Object.values(state).filter((c) => c.on), total = on.reduce((n, c) => n + c.price, 0);
  return <div className="flex h-full flex-col"><div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-5"><h2 className="display text-4xl">{title}</h2><CloseButton onClick={onClose} /></div>
    <ul className="min-h-0 flex-1 overflow-y-auto px-5">{items ? picks.map((k, i) => { const p = items.find((x) => x.slug === k.slug); return p ? <Row key={`${k.slug}${k.colour}${i}`} id={`${k.slug}${k.colour}`} p={p} colour={k.colour ?? undefined} onChange={set} /> : null; }) : <li className="skeleton my-5 h-40" />}</ul>
    <div className="border-t border-line bg-white px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"><p className="mb-3 flex justify-between text-lg font-bold"><span>{on.length} {on.length === 1 ? "piece" : "pieces"}</span><span className="tabular-nums">{formatMoney(total)}</span></p>{msg && <p role="alert" className="mb-2 font-semibold text-red-deep">{msg}</p>}
      <button type="button" className="btn btn-red w-full" disabled={!on.length || busy} onClick={async () => { if (on.some((c) => !c.ok)) return setMsg("Choose an available size for each piece, or untick it."); setMsg(""); setBusy(true); await add(on.map((c) => c.item!)); setBusy(false); }}>{busy ? "Adding…" : "Add to bag"}</button></div></div>;
}
function Row({ id, p, colour, onChange }: { id: string; p: ProductCard; colour?: string; onChange: (id: string, c: Chosen) => void }) {
  const sel = useSelection(p, colour), [on, setOn] = useState(p.price_minor != null), img = sel.colour.images[0], top = sel.top?.id ?? null, bottom = sel.bottom?.id ?? null, ok = sel.chosen && sel.max > 0 && sel.price != null, price = sel.price ?? 0;
  useEffect(() => { onChange(id, { on, ok, price, item: top ? { variantId: top, bottomVariantId: bottom, quantity: 1 } : null }); }, [id, on, ok, price, top, bottom, onChange]);
  return <li className="border-b border-line py-5"><label className="flex items-center gap-4"><input type="checkbox" checked={on} disabled={sel.price == null} onChange={(e) => setOn(e.target.checked)} className="size-5 accent-ink" aria-label={`Include ${p.name}`} /><span className="relative block h-28 w-22 shrink-0" style={{ background: sel.colour.stage }}>{img && <Image src={img.url} alt="" fill sizes="88px" className="object-contain p-1" />}</span><span><b className="block leading-tight">{p.name}</b><span className="block text-mute">{sel.colour.name}</span><Money v={sel.price} was={p.compare_at_minor} className="font-bold" /></span></label>{on && <div className="mt-3 pl-9"><SizePicker sel={sel} />{sel.chosen && sel.max < 1 && <p className="mt-2 font-semibold text-red-deep">Sold out in that size.</p>}</div>}</li>;
}
