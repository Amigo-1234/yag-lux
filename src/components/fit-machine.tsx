"use client";
/**
 * The fit machine. Three reels (caps, tops, bottoms) that drag, step or roll independently, like a slot machine
 * built from real garments. Each band takes the colour of the piece on the centre line, so a matching fit
 * turns the whole window one colour. Everything animates with transforms from a single number per reel.
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { Money } from "./money";
import { OutfitSheet } from "./outfit";

export type Piece = { key: string; slug: string; name: string; colour: string; colourName: string; stage: string; price: number | null; isSet: boolean; url: string; w: number; h: number };
type Handle = { spin: (to: number, turns: number, ms: number) => Promise<void> };
const mod = (n: number, m: number) => ((n % m) + m) % m;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Reel({ label, items, index, onSettle, enter, className, imgClass, sizes, all, widest = 9, ref }: { label: string; items: Piece[]; index: number; onSettle: (i: number) => void; enter: number; className: string; imgClass: string; sizes: string; all: 0 | 1 | 2; widest?: number; ref: Ref<Handle> }) {
  const root = useRef<HTMLDivElement>(null), pos = useRef(index), raf = useRef(0), drag = useRef<{ x: number; p: number; t: number; v: number; moved: boolean } | null>(null), gap = useRef(300), n = items.length, [first] = useState(index);
  const paint = useCallback(() => {
    const els = root.current?.children; if (!els) return;
    for (let i = 0; i < els.length; i++) {
      const real = i % n, copies = els.length, d = mod(i - pos.current + copies / 2, copies) - copies / 2, a = Math.abs(d), el = els[i] as HTMLElement; void real;
      el.style.visibility = a > 3.2 ? "hidden" : "visible"; if (a > 3.2) continue;
      el.style.transform = `translateX(calc(-50% + ${(d * gap.current).toFixed(1)}px)) scale(${(1 - Math.min(a, 1) * 0.2).toFixed(3)})`; el.style.zIndex = String(10 - Math.round(a));
    }
  }, [n]);
  const slots = useMemo(() => { const out: Piece[] = []; while (out.length < Math.max(8, n)) out.push(...items); return out; }, [items, n]);
  const tween = useCallback((to: number, ms: number) => new Promise<void>((done) => {
    cancelAnimationFrame(raf.current); const from = pos.current, t0 = performance.now(), len = calm() ? 0 : ms;
    const step = (t: number) => { const k = len ? Math.min(1, (t - t0) / len) : 1, e = 1 - Math.pow(1 - k, 4); pos.current = from + (to - from) * e; paint(); if (k < 1) raf.current = requestAnimationFrame(step); else { pos.current = mod(to, slots.length); paint(); onSettle(mod(Math.round(to), n)); done(); } };
    raf.current = requestAnimationFrame(step);
  }), [n, onSettle, paint, slots.length]);
  useImperativeHandle(ref, () => ({ spin: (to, turns, ms) => { const cur = Math.round(pos.current), diff = mod(to - cur, n); return tween(cur + (turns < 0 ? diff - n : diff) + turns * n, ms); } }), [n, tween]);
  useEffect(() => {
    const el = root.current!, measure = () => { gap.current = Math.max(150, Math.min(el.clientWidth * 0.44, el.parentElement!.parentElement!.clientHeight * 0.44)); paint(); };
    measure(); const ro = new ResizeObserver(measure); ro.observe(el);
    if (!calm()) { pos.current = index + enter; paint(); void tween(index, 1100); }
    return () => { ro.disconnect(); cancelAnimationFrame(raf.current); };
    // entrance runs once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const step = (d: number) => void tween(Math.round(pos.current) + d, 480), end = () => { const g = drag.current; drag.current = null; if (!g) return; void tween(Math.round(pos.current - g.v * 160), g.moved ? 520 : 200); };
  const cur = items[index];
  return <div role="group" aria-label={`${label}: ${cur.name}, ${cur.colourName}`} className={`relative ${className}`}>
    <div ref={root} className="absolute inset-0 cursor-grab touch-pan-y select-none active:cursor-grabbing"
      onPointerDown={(e) => { cancelAnimationFrame(raf.current); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, p: pos.current, t: e.timeStamp, v: 0, moved: false }; }}
      onPointerMove={(e) => { const g = drag.current; if (!g) return; const next = g.p - (e.clientX - g.x) / gap.current, dt = Math.max(1, e.timeStamp - g.t); g.v = -((next - pos.current) / dt) * 0.6 + g.v * 0.4; if (Math.abs(e.clientX - g.x) > 6) g.moved = true; pos.current = next; g.t = e.timeStamp; paint(); }}
      onPointerUp={end} onPointerCancel={end}>
      {slots.map((p, i) => { const real = i % n, near = Math.min(mod(real - index, n), mod(index - real, n)) <= 2, at = mod(i - first + slots.length / 2, slots.length) - slots.length / 2;
        // the inline position is only for the first paint; it never changes, so a re-render cannot undo what paint() set
        return <div key={i} className={`absolute left-1/2 flex items-end will-change-transform ${imgClass}`} style={{ transform: `translateX(calc(-50% + ${at * 300}px))`, visibility: Math.abs(at) <= 2 ? "visible" : "hidden" }}>{(i === first || real === index && all > 0 || all === 2 || (all === 1 && near)) && <Image src={p.url} alt="" width={p.w} height={p.h} sizes={sizes} draggable={false} priority={i === first} loading={i === first ? undefined : "eager"} fetchPriority={i === first ? "high" : "low"} className="pointer-events-none w-auto max-w-none" style={{ height: `${Math.min(1, widest / (p.w / p.h)) * 100}%` }} />}</div>; })}
    </div>
    <button type="button" aria-label={`Previous: ${label.toLowerCase()}`} onClick={() => step(-1)} className="absolute top-1/2 left-1 z-20 icon-btn -translate-y-1/2 bg-paper/85 hover:bg-ink hover:text-white"><ChevronLeft size={24} /></button>
    <button type="button" aria-label={`Next: ${label.toLowerCase()}`} onClick={() => step(1)} className="absolute top-1/2 right-1 z-20 icon-btn -translate-y-1/2 bg-paper/85 hover:bg-ink hover:text-white"><ChevronRight size={24} /></button>
  </div>;
}
function Dice({ n }: { n: number }) {
  const on: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return <span aria-hidden className="grid size-8 grid-cols-3 gap-0.5 bg-white p-1">{Array.from({ length: 9 }, (_, i) => <i key={i} className={on[n].includes(i) ? "bg-ink" : ""} style={{ borderRadius: 9 }} />)}</span>;
}
export function FitMachine({ caps, tops, bottoms, start, headline, sub, cta }: { caps: Piece[]; tops: Piece[]; bottoms: Piece[]; start: [number, number, number]; headline: string; sub: string; cta: { label: string; href: string } }) {
  const [sel, setSel] = useState(start), [rolling, setRolling] = useState(false), [all, setAll] = useState<0 | 1 | 2>(0), [open, setOpen] = useState(false), [dice, setDice] = useState([5, 3]);
  const a = useRef<Handle>(null), b = useRef<Handle>(null), c = useRef<Handle>(null);
  const settle = useCallback((r: number) => (i: number) => setSel((s) => (s[r] === i ? s : (s.map((x, k) => (k === r ? i : x)) as typeof s))), []);
  const [s0, s1, s2] = useMemo(() => [settle(0), settle(1), settle(2)], [settle]);
  const cap = caps[sel[0]], top = tops[sel[1]], bottom = bottoms[sel[2]], matched = top.stage === bottom.stage, house = matched && cap.stage === top.stage;
  const pieces = [cap, top, bottom].filter((p, i, l) => l.findIndex((x) => x.slug === p.slug && x.colour === p.colour) === i);
  const total = pieces.every((p) => p.price != null) ? pieces.reduce((n, p) => n + p.price!, 0) : null, brokenSets = [top, bottom].filter((p) => p.isSet).length > 0 && top.key !== bottom.key;
  // neighbours load after the page has; the rest wait for a first touch, to spare mobile data
  useEffect(() => { const go = () => setAll((x) => x || 1); if (document.readyState === "complete") { const t = setTimeout(go, 200); return () => clearTimeout(t); } addEventListener("load", go, { once: true }); return () => removeEventListener("load", go); }, []);
  const roll = async () => {
    if (rolling) return; setAll(2); setRolling(true);
    const r = (n: number) => Math.floor(Math.random() * n), ti = r(tops.length), same = bottoms.findIndex((x) => x.key === tops[ti].key), bi = Math.random() < 0.4 && same >= 0 ? same : r(bottoms.length);
    setDice([1 + r(6), 1 + r(6)]);
    await Promise.all([a.current!.spin(r(caps.length), 2, 1100), b.current!.spin(ti, -1, 1600), c.current!.spin(bi, 1, 2100)]);
    setRolling(false);
  };
  const band = (p: Piece) => ({ backgroundColor: p.stage });
  return <section aria-label="Build a fit" onPointerEnter={() => setAll(2)} onFocus={() => setAll(2)} className="grid lg:min-h-[clamp(38rem,calc(100svh-6.5rem),58rem)] lg:grid-cols-[minmax(24rem,5fr)_7fr]">
    <div className="relative h-[min(56svh,34rem)] overflow-hidden lg:order-2 lg:h-auto" >
      <div aria-hidden className="absolute inset-0 grid grid-rows-[20fr_40fr_40fr]"><div className="stage" style={band(cap)} /><div className="stage" style={band(top)} /><div className="stage" style={band(bottom)} /></div>
      <div aria-hidden className="absolute inset-y-0 left-1/2 flex w-[min(46%,44cqh)] -translate-x-1/2 justify-between opacity-60 max-sm:w-1/2"><span className="stitch-v" /><span className="stitch-v" /></div>
      <div className="absolute inset-0 grid grid-rows-[20fr_40fr_40fr]">
        <Reel ref={a} label="Caps" items={caps} index={sel[0]} onSettle={s0} enter={1.6} all={all} className="z-30" imgClass="bottom-[6%] h-[78%]" sizes="200px" />
        <Reel ref={b} widest={1.12} label="Tops" items={tops} index={sel[1]} onSettle={s1} enter={-2.4} all={all} className="z-20" imgClass="bottom-[-4%] h-[102%]" sizes="(min-width:1024px) 420px, 210px" />
        <Reel ref={c} label="Bottoms" items={bottoms} index={sel[2]} onSettle={s2} enter={2.4} all={all} className="z-10" imgClass="top-[-1%] h-[97%]" sizes="(min-width:1024px) 300px, 200px" />
      </div>
      {house && !rolling && <p className="stamp display pointer-events-none absolute top-[17%] right-[5%] z-40 rotate-6 bg-ink px-3 pt-2 pb-1 text-3xl text-white sm:text-5xl">Full house</p>}
    </div>
    <div className="on-ink flex flex-col justify-between gap-5 bg-ink px-5 py-6 lg:gap-7 text-white sm:px-10 lg:order-1 lg:py-10 xl:px-12">
      <div><h1 className="display text-[clamp(3.6rem,18vw,7.5rem)] lg:text-[clamp(4.5rem,min(10.5vw,32svh-8.5rem),11.5rem)]">{headline}</h1>{sub && <p className="mt-3 max-w-sm text-lg text-white/85 max-lg:hidden [@media(max-height:50rem)]:hidden">{sub}</p>}</div>
      <div className="flex flex-col"><div aria-hidden className="stitch mb-4 text-white/50 max-lg:hidden" />
        <div aria-live="polite" aria-busy={rolling} className={`min-h-[8.5rem] transition-opacity max-lg:order-2 max-lg:mt-5 ${rolling ? "opacity-40" : ""}`}><ul>{pieces.map((p) => <li key={p.key} className="flex justify-between gap-4 py-0.5"><Link href={`/products/${p.slug}?colour=${p.colour}`} className="min-w-0 hover:underline"><b>{p.name}</b> <span className="text-white/75">{p.colourName}</span></Link><Money v={p.price} /></li>)}</ul>
          <p className="mt-2 flex justify-between gap-4 text-lg font-bold"><span>{brokenSets ? "Mixed fit" : "Total"}</span><Money v={total} /></p>{brokenSets && <p className="text-[0.95rem] text-white/75">Sets are sold as a top and bottom together.</p>}</div>
        <div className="grid grid-cols-2 gap-2 lg:mt-5 sm:flex sm:flex-wrap"><button type="button" onClick={roll} disabled={rolling} className="btn btn-red disabled:!bg-red-deep disabled:!text-white"><span className="flex gap-1"><Dice n={dice[0]} /><Dice n={dice[1]} /></span>Roll</button><button type="button" onClick={() => setOpen(true)} disabled={rolling} className="btn !bg-white !text-ink hover:!bg-red hover:!text-white">Get this fit</button><Link href={cta.href} className="btn btn-line max-sm:col-span-2">{cta.label}</Link></div></div>
    </div>
    <OutfitSheet title="Get this fit" picks={pieces.map((p) => ({ slug: p.slug, colour: p.colour }))} open={open} onClose={useCallback(() => setOpen(false), [])} />
  </section>;
}
