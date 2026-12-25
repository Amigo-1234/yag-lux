"use client";
import { cloneElement, isValidElement, startTransition, useActionState, useEffect, useId } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/types";
type Act = (s: unknown, f: FormData) => Promise<ActionResult<{ url: string }> | ActionResult>;
export function Field({ label, name, error, children, hint, area, choices, ...p }: { label: string; name: string; error?: string; hint?: string; /** Rows: renders a textarea. */ area?: number; /** Renders a select. */ choices?: [value: string, label: string][]; children?: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId(), aria = { id, name, "aria-invalid": !!error || undefined, "aria-describedby": error || hint ? `${id}-d` : undefined };
  return <div><label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>{children ? <Slot aria={aria}>{children}</Slot> : area ? <textarea className="field" rows={area} required={p.required} maxLength={p.maxLength} defaultValue={p.defaultValue} {...aria} /> : choices ? <select className="field" required={p.required} defaultValue={p.defaultValue} {...aria}>{choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select> : <input className="field" {...aria} {...p} />}{(error || hint) && <p id={`${id}-d`} className={`mt-1 text-[0.95rem] ${error ? "font-semibold text-red-deep" : "text-mute"}`}>{error ?? hint}</p>}</div>;
}
function Slot({ aria, children }: { aria: object; children: React.ReactNode }) { return isValidElement(children) ? cloneElement(children, aria) : children; }
/** Form bound to a server action, with pending, error and success states. Keeps what the shopper typed when it fails. */
export function ActionForm({ action, submit, children, className = "space-y-4", hideOnDone = true, btn = "btn" }: { action: Act; submit: string; children: React.ReactNode | ((errors: Record<string, string>) => React.ReactNode); className?: string; hideOnDone?: boolean; btn?: string }) {
  const router = useRouter(), [state, run, busy] = useActionState(action as (s: ActionResult | null, f: FormData) => Promise<ActionResult>, null);
  useEffect(() => { const u = state?.ok ? (state.data as { url?: string } | undefined)?.url : undefined; if (u) router.push(u); }, [state, router]);
  if (state?.ok && hideOnDone && state.message) return <p role="status" className="text-xl font-bold">{state.message}</p>;
  return <form className={className} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter); startTransition(() => run(f)); }}>{typeof children === "function" ? children((state && !state.ok && state.fields) || {}) : children}<input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />{state && <p role={state.ok ? "status" : "alert"} className={`font-semibold ${state.ok ? "" : "text-red-deep"}`}>{state.ok ? state.message : state.error}</p>}<button className={btn} disabled={busy}>{busy ? "One moment…" : submit}</button></form>;
}
