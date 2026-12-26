"use client";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";
import { CloseButton, Dialog } from "@/components/dialog";
import type { ActionResult } from "@/lib/types";
export type NavGroup = { label: string; links: { href: string; label: string; badge?: number }[] };
function Links({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  return <nav aria-label="Admin" className="space-y-5">{groups.map((g) => <div key={g.label}><p className="px-3 pb-1 text-[0.95rem] text-white/60">{g.label}</p><ul>{g.links.map((l) => { const on = l.href === "/admin" ? path === l.href : path === l.href || path.startsWith(`${l.href}/`); return <li key={l.href}><Link href={l.href} aria-current={on ? "page" : undefined} className={`flex min-h-10 items-center justify-between px-3 font-semibold max-lg:min-h-12 ${on ? "bg-white text-ink" : "hover:bg-white/12"}`}>{l.label}{!!l.badge && <span className="bg-red-deep px-1.5 text-[0.9rem] text-white tabular-nums">{l.badge}<span className="sr-only"> waiting</span></span>}</Link></li>; })}</ul></div>)}</nav>;
}
export function AdminNav({ groups, foot, top }: { groups: NavGroup[]; foot: React.ReactNode; top: React.ReactNode }) {
  const [open, setOpen] = useState(false), close = useCallback(() => setOpen(false), [setOpen]);
  return <><aside className="on-ink sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto bg-ink p-3 text-white lg:flex print:hidden"><div className="mb-5 px-3 pt-2">{top}</div><Links groups={groups} /><div className="mt-auto space-y-2 px-3 pt-8 pb-2">{foot}</div></aside>
    <div className="on-ink no-print sticky top-0 z-30 flex h-14 items-center justify-between bg-ink pr-1 pl-4 text-white lg:hidden">{top}<button type="button" className="icon-btn" aria-label="Open admin menu" onClick={() => setOpen(true)}><Menu size={26} /></button></div>
    <Dialog open={open} onClose={close} label="Admin menu" className="sheet"><div className="on-ink min-h-full overflow-y-auto bg-ink p-3 text-white"><div className="mb-3 flex items-center justify-between pl-3">{top}<CloseButton onClick={close} /></div><Links groups={groups} /><div className="space-y-2 px-3 py-8">{foot}</div></div></Dialog></>;
}
/** A button that runs one server action, asks first when it matters, and says what happened. */
export function ActButton({ action, label, confirm, btn = "btn btn-line" }: { action: () => Promise<ActionResult<{ url: string }> | ActionResult>; label: string; confirm?: string; btn?: string }) {
  const [ask, setAsk] = useState(false), [res, setRes] = useState<ActionResult | null>(null), [busy, go] = useTransition(), router = useRouter();
  const run = () => go(async () => { const r = await action(); setAsk(false); setRes(r); const u = r.ok ? (r.data as { url?: string } | undefined)?.url : null; if (u) router.push(u); });
  return <div>{ask ? <div className="bg-tile p-3"><p className="mb-2 font-semibold">{confirm}</p><div className="flex gap-2"><button type="button" className="btn btn-red" disabled={busy} onClick={run}>{busy ? "One moment…" : `Yes, ${label.toLowerCase()}`}</button><button type="button" className="btn btn-line" onClick={() => setAsk(false)}>Keep it</button></div></div> : <button type="button" className={btn} disabled={busy} onClick={() => (confirm ? setAsk(true) : run())}>{busy ? "One moment…" : label}</button>}
    {res && (!res.ok || res.message) && <p role={res.ok ? "status" : "alert"} className={`mt-2 font-semibold ${res.ok ? "" : "text-red-deep"}`}>{res.ok ? res.message : res.error}</p>}</div>;
}
export type Uploaded = { url: string; width: number; height: number; type: "image" | "video" };
const LIMIT = 3.5 * 1024 * 1024;
/** Phone photos are often bigger than a host accepts in one request, so large ones are scaled down before sending. */
async function fit(file: File): Promise<Blob> {
  if (file.type === "video/mp4") { if (file.size > 4 * 1024 * 1024) throw new Error("Videos can be up to 4 MB. Post longer ones on TikTok or Instagram."); return file; }
  if (file.size <= LIMIT) return file;
  const bmp = await createImageBitmap(file).catch(() => { throw new Error("That photo could not be opened. Try a JPG or PNG."); }), c = document.createElement("canvas");
  for (const [max, type] of [[2500, "image/webp"], [2500, "image/jpeg"], [1800, "image/jpeg"]] as const) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, type, 0.9)); if (b && b.size <= LIMIT) return b;
  }
  throw new Error("That photo is too large. Try a smaller copy.");
}
export async function upload(file: File): Promise<Uploaded> {
  const f = new FormData(); f.set("file", await fit(file), file.name); const r = await fetch("/api/admin/upload", { method: "POST", body: f }), b = await r.json().catch(() => ({ error: "Upload failed. Try again." })); if (!r.ok) throw new Error(b.error); return b;
}
/** Uploads a file and keeps its address in a hidden input, for use inside ordinary forms. */
export function MediaField({ name, label, value, hint, video }: { name: string; label: string; value: string | null; hint?: string; video?: boolean }) {
  const [url, setUrl] = useState(value ?? ""), [msg, setMsg] = useState(""), ref = useRef<HTMLInputElement>(null);
  return <div><p className="mb-1.5 font-semibold">{label}</p><input type="hidden" name={name} value={url} /><div className="flex items-center gap-4">{url && (video ? <video src={url} className="h-24 bg-tile" muted controls aria-label={label} /> : <img src={url} alt="" className="h-24 w-24 bg-tile object-contain" />)}<div className="flex flex-wrap gap-2"><button type="button" className="btn btn-line" onClick={() => ref.current?.click()}>{url ? "Replace" : "Upload"}</button>{url && <button type="button" className="link px-2" onClick={() => setUrl("")}>Remove</button>}</div></div>
    <input ref={ref} type="file" className="sr-only" tabIndex={-1} aria-label={`Upload ${label.toLowerCase()}`} accept={video ? "video/mp4" : "image/*"} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setMsg("Uploading…"); try { const u = await upload(f); if ((u.type === "video") !== !!video) throw new Error(video ? "Choose an MP4 video." : "Choose an image."); setUrl(u.url); setMsg("Uploaded. Save to keep it."); } catch (x) { setMsg((x as Error).message); } }} />
    {(msg || hint) && <p role="status" className="mt-1 text-[0.95rem] text-mute">{msg || hint}</p>}</div>;
}
