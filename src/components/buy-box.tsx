"use client";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { requestRestock } from "@/app/actions/shop";
import type { Colour, ProductCard, Variant } from "@/lib/types";
import { useShop } from "./shop-provider";

export const swatch = (c: Colour) => ({ background: c.hex2 ? `linear-gradient(135deg, ${c.hex} 50%, ${c.hex2} 50%)` : c.hex });
export function Swatches({ colours, value, onChange, small, name }: { colours: Colour[]; value: string; onChange: (slug: string) => void; small?: boolean; name: string }) {
  return <div role="radiogroup" aria-label={`Colour, ${name}`} className="flex flex-wrap gap-x-1 gap-y-1">{colours.map((c) => <button key={c.id} type="button" role="radio" aria-checked={c.slug === value} aria-label={c.name} title={c.name} onClick={() => onChange(c.slug)} className={`grid place-items-center ${small ? "size-7" : "size-11"}`}>
    <span className={`block border border-black/30 transition-shadow ${small ? "size-5" : "size-8"} ${c.slug === value ? "shadow-[0_0_0_2px_var(--color-paper),0_0_0_4px_var(--color-ink)]" : ""}`} style={swatch(c)} /></button>)}</div>;
}
export function Sizes({ label, options, value, onChange }: { label: string; options: Variant[]; value: string | null; onChange: (id: string) => void }) {
  return <fieldset><legend className="mb-2 font-semibold">{label}</legend><div className="flex flex-wrap gap-2">{options.map((v) => <button key={v.id} type="button" aria-pressed={v.id === value} onClick={() => onChange(v.id)} aria-label={v.max ? v.size : `${v.size}, sold out`}
    className={`h-12 min-w-14 border-[1.5px] px-3 font-bold transition-colors ${v.id === value ? "border-ink bg-ink text-white" : "border-[#8c8c88] bg-white hover:border-ink"} ${v.max ? "" : "bg-[linear-gradient(to_top_right,transparent_48%,#8c8c88_49%_51%,transparent_52%)] text-mute"} ${!v.max && v.id === value ? "!bg-white !text-ink" : ""}`}>{v.size}</button>)}</div></fieldset>;
}
export function RestockForm({ variant, label }: { variant: Variant; label: string }) {
  const [email, setEmail] = useState(""), [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [busy, setBusy] = useState(false);
  return <form className="bg-tile p-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const r = await requestRestock(variant.id, email).catch(() => ({ ok: false as const, error: "No connection. Try again." })); setMsg({ ok: r.ok, t: r.ok ? (r.message ?? "") : r.error }); setBusy(false); }}>
    <p className="font-semibold">{label} is sold out.</p>
    {msg?.ok ? <p role="status" className="mt-1">{msg.t}</p> : <><label htmlFor={`rs-${variant.id}`} className="mt-1 mb-2 block">Leave your email and we’ll tell you when it’s back.</label><div className="flex gap-2"><input id={`rs-${variant.id}`} className="field min-w-0" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /><button className="btn shrink-0 !px-5" disabled={busy}>Tell me</button></div>{msg && <p role="alert" className="mt-2 font-semibold text-red-deep">{msg.t}</p>}</>}
  </form>;
}
export type Selection = { variantId: string | null; bottomId: string | null };
export const oneSize = (c: Colour) => (c.variants.length === 1 ? c.variants[0].id : null);
export function useSelection(p: ProductCard, initial?: string) {
  const first = p.colours.find((c) => c.slug === initial) ?? p.colours[0];
  const [slug, setSlug] = useState(first.slug), [size, setSize] = useState<string | null>(null), [bottom, setBottom] = useState<string | null>(null);
  const colour = p.colours.find((c) => c.slug === slug) ?? first, split = p.set_mode === "split_sizes";
  // sizes are remembered by name, so switching colour keeps the shopper's size
  const pick = (part: Variant["part"], s: string | null) => colour.variants.find((v) => v.part === part && v.size === s) ?? null;
  const whole = split ? null : oneSize(colour) ? colour.variants[0] : pick("whole", size), top = split ? pick("top", size) : whole, bot = split ? pick("bottom", bottom) : null;
  return { colour, setColour: setSlug, split, top, bottom: bot, setSize: (id: string) => setSize(colour.variants.find((v) => v.id === id)?.size ?? null), setBottom: (id: string) => setBottom(colour.variants.find((v) => v.id === id)?.size ?? null), price: top?.price ?? p.price_minor, chosen: !!top && (!split || !!bot), max: Math.min(top?.max ?? 20, bot?.max ?? 20) };
}
export type Sel = ReturnType<typeof useSelection>;
export function SizePicker({ sel, onGuide }: { sel: Sel; onGuide?: React.ReactNode }) {
  const v = sel.colour.variants;
  if (!sel.split) return v.length === 1 ? <p className="font-semibold">{v[0].size}</p> : <div className="relative"><Sizes label="Size" options={v} value={sel.top?.id ?? null} onChange={sel.setSize} /><div className="absolute top-0 right-0">{onGuide}</div></div>;
  return <div className="relative space-y-4"><Sizes label="Top size" options={v.filter((x) => x.part === "top")} value={sel.top?.id ?? null} onChange={sel.setSize} /><Sizes label="Bottom size" options={v.filter((x) => x.part === "bottom")} value={sel.bottom?.id ?? null} onChange={sel.setBottom} /><div className="absolute top-0 right-0">{onGuide}</div></div>;
}
export function Quantity({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  return <div role="group" aria-label={label} className="inline-flex items-center border-[1.5px] border-[#8c8c88] bg-white"><button type="button" className="icon-btn disabled:opacity-30" aria-label="One less" disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus size={18} /></button><span aria-live="polite" className="min-w-7 text-center font-bold tabular-nums">{value}</span><button type="button" className="icon-btn disabled:opacity-30" aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={18} /></button></div>;
}
export function AddButton({ p, sel, qty = 1, className = "", onNeedSize }: { p: ProductCard; sel: Sel; qty?: number; className?: string; onNeedSize?: () => void }) {
  const { add } = useShop(), [busy, setBusy] = useState(false), soldOut = sel.chosen && sel.max < 1, noPrice = sel.price == null, soon = !!p.release_at && new Date(p.release_at) > new Date();
  return <button type="button" className={`btn btn-red ${className}`} disabled={busy || soldOut || noPrice || soon} onClick={async () => { if (!sel.chosen) return onNeedSize?.(); setBusy(true); await add([{ variantId: sel.top!.id, bottomVariantId: sel.bottom?.id ?? null, quantity: qty }]); setBusy(false); }}>
    {soon ? "Not released yet" : noPrice ? "Price coming soon" : soldOut ? "Sold out" : busy ? "Adding…" : sel.chosen ? "Add to bag" : "Choose a size"}</button>;
}
