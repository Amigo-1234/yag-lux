"use client";
import { useState } from "react";
import { formatMoney } from "@/lib/money";
export type Point = { label: string; revenue: number; orders: number };
const nice = (m: number) => { const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= m)!; };
const short = (n: number) => { const v = n / 100; return `₦${v >= 1e6 ? `${+(v / 1e6).toFixed(1)}m` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : v}`; };
const describe = (x: Point) => `${x.label}: ${formatMoney(x.revenue)} from ${x.orders} ${x.orders === 1 ? "order" : "orders"}`;
/** One control for the whole chart: point anywhere along it, or use the arrow keys. */
export function SalesChart({ points }: { points: Point[] }) {
  const [at, setAt] = useState<number | null>(null), peak = Math.max(...points.map((p) => p.revenue)), step = Math.ceil(points.length / 6);
  if (peak <= 0) return <p className="bg-tile p-6">No paid orders in this period.</p>;
  const top = nice(peak), p = at == null ? null : points[at], pos = at == null ? 0 : ((at + 0.5) / points.length) * 100;
  const pick = (e: React.PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.min(points.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * points.length)))); };
  return <div><div className="relative pt-14 pl-14"><div className="relative h-56 border-b border-ink" onPointerLeave={() => setAt(null)}>
    {[1, 0.5].map((k) => <span key={k} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: `${k * 100}%` }}><span className="absolute top-0 right-full -translate-y-1/2 pr-2 text-[0.9rem] text-mute tabular-nums">{short(top * k)}</span></span>)}
    <div role="slider" tabIndex={0} aria-label="Sales by period" aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={(at ?? points.length - 1) + 1} aria-valuetext={describe(points[at ?? points.length - 1])} onFocus={() => setAt((a) => a ?? points.length - 1)} onBlur={() => setAt(null)} onPointerMove={pick} onPointerDown={pick}
      onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -1e3, End: 1e3 }[e.key]; if (!d) return; e.preventDefault(); setAt((a) => Math.min(points.length - 1, Math.max(0, (a ?? points.length - 1) + d))); }} className="absolute inset-0 flex">{points.map((x, i) => <span key={i} className="flex h-full min-w-0 flex-1 items-end justify-center px-px"><span className={`block w-full max-w-8 rounded-t-[4px] ${at === i ? "bg-red" : "bg-ink"}`} style={{ height: `${Math.max(x.revenue > 0 ? 1 : 0, (x.revenue / top) * 100)}%` }} /></span>)}</div>
    {p && <div aria-hidden className="pointer-events-none absolute bottom-full mb-1 w-max bg-ink px-3 py-1.5 text-white" style={{ left: `${pos}%`, transform: `translateX(-${pos}%)` }}><b className="tabular-nums">{formatMoney(p.revenue)}</b><span className="block text-[0.9rem]">{p.label}, {p.orders} {p.orders === 1 ? "order" : "orders"}</span></div>}</div>
    <div aria-hidden className="flex">{points.map((x, i) => <span key={i} className="relative h-7 min-w-0 flex-1 text-[0.9rem] text-mute">{i % step === 0 && <span className="absolute left-0 pt-1 whitespace-nowrap">{x.label}</span>}</span>)}</div></div>
    <details className="mt-3"><summary className="link inline-block">Show as a table</summary><div className="mt-3 max-h-72 overflow-y-auto"><table className="a-table"><thead><tr><th>Period</th><th className="num">Orders</th><th className="num">Revenue</th></tr></thead><tbody>{points.map((x, i) => <tr key={i}><td>{x.label}</td><td className="num">{x.orders}</td><td className="num">{formatMoney(x.revenue)}</td></tr>)}</tbody></table></div></details></div>;
}
