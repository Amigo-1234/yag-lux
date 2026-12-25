import Image from "next/image";
import type { Colour } from "@/lib/types";
/** Draws a product on its colour stage. Sets are laid out from their two real cutouts so the halves can move apart. */
export function SetArt({ colour, name, sizes, priority }: { colour: Colour; name: string; sizes: string; priority?: boolean }) {
  const by = (k: string) => colour.images.find((i) => i.kind === k), top = by("top"), bottom = by("bottom"), alt = `${name} in ${colour.name}`;
  if (top && bottom) {
    const W = 1000, H = 1180, s = Math.min(H / (top.h + bottom.h * 0.985), (W - 60) / Math.max(top.w, bottom.w)), th = top.h * s, bh = bottom.h * s, y = (H - th - bh * 0.985) / 2;
    const box = (w: number, t: number): React.CSSProperties => ({ width: `${(w * s) / 10}%`, left: `${50 - (w * s) / 20}%`, top: `${(t / H) * 100}%` });
    // each half fills only part of the card, so ask for an image that size
    const part = (w: number) => sizes.split(", ").map((x) => { const i = x.lastIndexOf(" ") + 1; return `${x.slice(0, i)}calc(${x.slice(i)} * ${((w * s * 0.92) / W).toFixed(2)})`; }).join(", ");
    return <span className="absolute inset-x-[4%] top-[4%] block" style={{ aspectRatio: `${W}/${H}` }}>
      <Image src={bottom.url} alt="" width={bottom.w} height={bottom.h} sizes={part(bottom.w)} priority={priority} className="part part-bottom absolute" style={box(bottom.w, y + th - bh * 0.015)} />
      <Image src={top.url} alt={alt} width={top.w} height={top.h} sizes={part(top.w)} priority={priority} className="part part-top absolute" style={box(top.w, y)} />
    </span>;
  }
  const a = colour.images[0], b = by("cap") ? colour.images[1] : null;
  if (!a) return null;
  const cls = "part part-one absolute inset-0 m-auto max-h-[82%] w-[78%] object-contain";
  return <><Image src={a.url} alt={alt} width={a.w} height={a.h} sizes={sizes} priority={priority} className={`${cls} ${b ? "swap-a" : ""} h-full`} />{b && <Image src={b.url} alt="" width={b.w} height={b.h} sizes={sizes} className={`${cls} swap-b h-full`} />}</>;
}
