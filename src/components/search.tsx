"use client";
import { Search as Icon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ProductCard } from "@/lib/types";
import { CloseButton, Dialog } from "./dialog";
import { Money } from "./money";
import { useShop } from "./shop-provider";
type R = { items: ProductCard[]; total: number; categories: { slug: string; name: string }[]; picks: ProductCard[] };
const KEY = "yl_searches";
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
export function SearchPanel() {
  const { panel, open } = useShop(), close = useCallback(() => open(null), [open]);
  return <Dialog open={panel === "search"} onClose={close} className="sheet sheet-top" label="Search"><Body onClose={close} /></Dialog>;
}
function Body({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(""), [r, setR] = useState<R | null>(null), [recent, setRecent] = useState(read), [at, setAt] = useState(-1), router = useRouter(), input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { const c = new AbortController(), t = setTimeout(() => fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: c.signal }).then((x) => x.json()).then((x) => { setR(x); setAt(-1); }).catch(() => {}), q ? 160 : 0); return () => { clearTimeout(t); c.abort(); }; }, [q]);
  const remember = (s: string) => { const v = s.trim(); if (v.length < 2) return; const next = [v, ...recent.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 6); setRecent(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ } };
  const go = (href: string) => { remember(q); onClose(); router.push(href); }, list = r?.items.length ? r.items : (r?.picks ?? []);
  return <div className="wrap py-4 pb-8">
    <form role="search" className="flex items-center gap-3 border-b-[3px] border-ink" onSubmit={(e) => { e.preventDefault(); if (at >= 0 && list[at]) go(`/products/${list[at].slug}`); else if (q.trim()) go(`/shop?q=${encodeURIComponent(q.trim())}`); }}>
      <Icon size={28} aria-hidden /><input ref={input} type="search" enterKeyHint="search" aria-label="Search products" aria-controls="search-results" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tracksuits, caps, green…" className="display h-16 min-w-0 flex-1 bg-transparent text-3xl outline-none placeholder:text-grey sm:text-5xl"
        onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(-1, Math.min(list.length - 1, a + (e.key === "ArrowDown" ? 1 : -1)))); } }} /><CloseButton onClick={onClose} /></form>
    <div className="mt-5 grid gap-8 md:grid-cols-[14rem_1fr]">
      <div className="space-y-5">{!q && recent.length > 0 && <div><p className="flex justify-between font-bold">Recent<button type="button" className="link font-normal" onClick={() => { localStorage.removeItem(KEY); setRecent([]); }}>Clear</button></p><ul>{recent.map((s) => <li key={s}><button type="button" className="py-1.5 hover:underline" onClick={() => setQ(s)}>{s}</button></li>)}</ul></div>}
        {!!r?.categories.length && <div><p className="font-bold">Categories</p><ul>{r.categories.map((c) => <li key={c.slug}><button type="button" className="py-1.5 hover:underline" onClick={() => go(`/shop?category=${c.slug}`)}>{c.name}</button></li>)}</ul></div>}</div>
      <div id="search-results"><p role="status" className="font-bold">{!r ? "Loading…" : q && !r.items.length ? `Nothing for “${q}”. Try a colour or a category, or start here:` : q ? `${r.total} ${r.total === 1 ? "result" : "results"}` : "Start here"}</p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((p, i) => <li key={p.id}><Link href={`/products/${p.slug}`} onClick={() => { remember(q); onClose(); }} className={`flex items-center gap-3 pr-3 ${at === i ? "outline-3 outline-red" : ""}`}><span className="relative block h-24 w-20 shrink-0" style={{ background: p.colours[0]?.stage }}>{p.colours[0]?.images[0] && <Image src={p.colours[0].images[0].url} alt="" fill sizes="80px" className="object-contain p-1" />}</span><span><b className="block leading-tight">{p.name}</b><Money v={p.price_minor} was={p.compare_at_minor} /></span></Link></li>)}</ul>
        {q && r && r.total > r.items.length && <button type="button" className="link mt-4 font-semibold" onClick={() => go(`/shop?q=${encodeURIComponent(q)}`)}>See all {r.total}</button>}</div>
    </div></div>;
}
