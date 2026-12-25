import Link from "next/link";
import { STATUS_LABEL } from "@/lib/orders";
export function Head({ title, children, note }: { title: string; children?: React.ReactNode; note?: string }) { return <div className="mb-6"><div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><h1 className="display">{title}</h1>{children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}</div>{note && <p className="mt-2 max-w-[70ch] text-mute">{note}</p>}</div>; }
const TONE: Record<string, string> = { paid: "good", delivered: "good", confirmed: "ink", processing: "ink", packed: "ink", pending: "warn", awaiting_payment: "warn", partially_refunded: "warn", failed: "bad", cancelled: "bad", active: "good", draft: "warn", sent: "good", preview: "warn", approved: "good", open: "warn", rejected: "bad" };
const WORDS: Record<string, string> = { ...STATUS_LABEL, active: "Active", draft: "Draft", archived: "Archived", sent: "Sent", preview: "Preview only", approved: "Approved", rejected: "Rejected", open: "Open", answered: "Answered", closed: "Closed", declined: "Declined", completed: "Completed" };
export const Pill = ({ s, children }: { s: string; children?: React.ReactNode }) => <span className={`pill ${TONE[s] ? `pill-${TONE[s]}` : ""}`}>{children ?? WORDS[s] ?? s}</span>;
export const Box = ({ title, children, action, className = "" }: { title?: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) => <section className={`border-t-2 border-ink pt-4 ${className}`}>{title && <div className="mb-3 flex items-baseline justify-between gap-4"><h2>{title}</h2>{action}</div>}{children}</section>;
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="bg-tile p-6">{children}</p>;
export const PAGE = 40;
export type Params = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
export function Pager({ page, total, base, params }: { page: number; total: number; base: string; params: Record<string, string> }) {
  const last = Math.max(1, Math.ceil(total / PAGE)), to = (n: number) => `${base}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), page: String(n) })}`; if (last === 1) return null;
  return <nav aria-label="Pages" className="mt-6 flex items-center gap-4">{page > 1 && <Link className="btn btn-line" href={to(page - 1)}>Newer</Link>}<span>Page {page} of {last}</span>{page < last && <Link className="btn btn-line" href={to(page + 1)}>Older</Link>}</nav>;
}
export const lagos = (d: Date | null) => (d ? new Date(+d + 36e5).toISOString().slice(0, 16) : "");
