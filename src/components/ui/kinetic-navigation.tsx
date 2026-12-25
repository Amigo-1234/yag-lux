"use client";
/**
 * Full-screen menu adapted from "Sterling Gate: Kinetic Navigation" (21st.dev/@hardikkashiyani123456788).
 * Kept: staggered backdrop layers, links that swing up, per-link background shapes, the Menu/Close label swap.
 * Changed: brand motifs instead of abstract blobs, GSAP loads on first open, focus handling and reduced motion added.
 */
import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { useShop } from "../shop-provider";

export type NavLink = { label: string; href: string };
const pips: Record<number, [number, number][]> = { 3: [[25, 25], [50, 50], [75, 75]], 5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]] };
const Die = ({ x, y, s, n, r }: { x: number; y: number; s: number; n: 3 | 5; r: number }) => <g><g transform={`translate(${x} ${y}) rotate(${r}) scale(${s / 100})`}><rect width="100" height="100" rx="16" fill="#f7f7f5" />{pips[n].map(([a, b]) => <circle key={`${a}${b}`} cx={a} cy={b} r="9" fill="#090909" />)}</g></g>;
const SHAPES = [
  <><Die key="a" x={205} y={70} s={120} n={5} r={14} /><Die key="b" x={275} y={215} s={90} n={3} r={-18} /></>,
  <>{[0, 1, 2, 3].map((i) => <path key={i} d={`M${-20 + i * 14} ${130 + i * 70} Q200 ${20 + i * 70} ${420 - i * 14} ${130 + i * 70}`} stroke="#fff" strokeWidth="5" strokeDasharray="22 9" fill="none" />)}</>,
  <>{Array.from({ length: 18 }, (_, i) => <rect key={i} x={220 + ((i % 3) * 2 + (Math.floor(i / 3) % 2)) * 30} y={90 + Math.floor(i / 3) * 30} width="30" height="30" fill="#f7f7f5" />)}</>,
  <><path key="a" d="M190 330 C190 250 235 255 230 170 C262 195 268 225 262 250 C290 215 285 165 305 120 C318 180 372 215 372 330Z" fill="#e31b23" /><path key="b" d="M225 330 C225 285 252 285 254 240 C276 262 280 275 280 290 C296 268 300 250 304 226 C318 262 342 285 342 330Z" fill="#ff8a1f" /><path key="c" d="M255 330 C258 305 275 305 282 278 C300 296 314 308 314 330Z" fill="#ffd83a" /></>,
  <>{[0, 1, 2, 3, 4].map((i) => <line key={i} x1={150 + i * 60} y1="0" x2={90 + i * 60} y2="400" stroke={i % 2 ? "#fff" : "#e31b23"} strokeWidth="16" />)}</>,
];
export function MenuButton() {
  const { panel, open } = useShop(), isOpen = panel === "menu";
  return <button type="button" onClick={() => open(isOpen ? null : "menu")} aria-expanded={isOpen} aria-controls="site-menu" className="flex h-11 items-center gap-2 bg-ink pr-3 pl-4 font-bold text-white transition-colors hover:bg-red">Menu<Plus size={20} strokeWidth={2.4} aria-hidden /></button>;
}
export function KineticNavigation({ links, small, children }: { links: NavLink[]; small: NavLink[]; children?: React.ReactNode }) {
  const { panel, open } = useShop(), isOpen = panel === "menu", root = useRef<HTMLDivElement>(null), was = useRef(false), back = useRef<HTMLElement | null>(null), path = usePathname();
  const close = useCallback(() => open(null), [open]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (isOpen) close(); }, [path]);
  useEffect(() => {
    const el = root.current!; if (isOpen === was.current) return; was.current = isOpen;
    let dead = false; const q = (s: string) => el.querySelectorAll(s);
    if (isOpen) back.current = document.activeElement as HTMLElement;
    document.documentElement.style.overflow = isOpen ? "hidden" : "";
    document.querySelectorAll<HTMLElement>("[data-page]").forEach((n) => { n.inert = isOpen; });
    if (!isOpen) back.current?.focus({ preventScroll: true });
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) { el.style.display = isOpen ? "block" : "none"; if (isOpen) (q("button")[0] as HTMLElement).focus(); return; }
    void import("gsap").then(({ gsap }) => {
      if (dead) return; const ease = "power4.inOut"; gsap.killTweensOf([el, ...q(".kn-overlay, .kn-panel, .kn-layer, .kn-link, [data-fade], .kn-x")]);
      const tl = gsap.timeline({ defaults: { ease, duration: 0.6 } });
      if (isOpen) {
        tl.set(el, { display: "block" }).set(q(".kn-panel"), { xPercent: 0 }).call(() => (q("button")[0] as HTMLElement).focus({ preventScroll: true }), undefined, 0.05)
          .fromTo(q(".kn-overlay"), { autoAlpha: 0 }, { autoAlpha: 1 }, 0).fromTo(q(".kn-layer"), { xPercent: 101 }, { xPercent: 0, stagger: 0.1 }, 0)
          .fromTo(q(".kn-x"), { rotate: 0 }, { rotate: 315 }, 0.1).fromTo(q(".kn-link"), { yPercent: 140, rotate: 9 }, { yPercent: 0, rotate: 0, stagger: 0.05, ease: "power4.out", duration: 0.7 }, 0.32)
          .fromTo(q("[data-fade]"), { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, stagger: 0.04, duration: 0.4, ease: "power2.out" }, 0.6);
      } else tl.to(q(".kn-overlay"), { autoAlpha: 0, duration: 0.4 }, 0).to(q(".kn-panel"), { xPercent: 105, duration: 0.45 }, 0).set(el, { display: "none" });
    });
    return () => { dead = true; };
  }, [isOpen]);
  useEffect(() => { if (!isOpen) return; const k = (e: KeyboardEvent) => e.key === "Escape" && close(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [isOpen, close]);
  const shape = (i: number, on: boolean) => {
    const s = root.current!.querySelectorAll(".kn-shape")[i % SHAPES.length]; root.current!.querySelectorAll(".kn-shape").forEach((x) => x.classList.toggle("active", on && x === s));
    if (on && !matchMedia("(prefers-reduced-motion: reduce)").matches) void import("gsap").then(({ gsap }) => gsap.fromTo(s.children, { scale: 0.5, opacity: 0, rotation: -10 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.55, stagger: 0.05, ease: "back.out(1.7)", overwrite: true }));
  };
  return <div ref={root} id="site-menu" className="kn on-ink" role="dialog" aria-modal="true" aria-label="Menu">
    <div className="kn-overlay" onClick={close} />
    <div className="kn-panel">
      <div aria-hidden className="absolute inset-0"><div className="kn-layer" /><div className="kn-layer" /><div className="kn-layer" />{SHAPES.map((s, i) => <svg key={i} viewBox="0 0 400 400" preserveAspectRatio="xMaxYMid slice" className="kn-shape opacity-90">{s.props.children}</svg>)}</div>
      <div className="relative flex h-full flex-col overflow-y-auto px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-10">
        <button type="button" onClick={close} className="ml-auto flex h-11 shrink-0 items-center gap-2 bg-white pr-3 pl-4 font-bold text-ink hover:bg-red hover:text-white">Close<Plus className="kn-x rotate-45" size={20} strokeWidth={2.4} aria-hidden /></button>
        <nav aria-label="Main" className="my-auto py-6"><ul>{links.map((l, i) => <li key={l.href} className="overflow-hidden" onMouseEnter={() => shape(i, true)} onMouseLeave={() => shape(i, false)}>
          <Link href={l.href} onClick={close} className="kn-link display w-fit text-[clamp(3.4rem,min(16vw,11.5svh),7rem)]"><span>{l.label}</span><span aria-hidden>{l.label}</span></Link></li>)}</ul></nav>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">{small.map((l) => <li key={l.href} data-fade><Link href={l.href} onClick={close} {...(l.href.startsWith("http") && { target: "_blank", rel: "noreferrer" })} className="inline-block py-2 font-semibold hover:text-red">{l.label}</Link></li>)}</ul>
        {children}
      </div>
    </div>
  </div>;
}
