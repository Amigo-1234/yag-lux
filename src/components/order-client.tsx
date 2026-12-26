"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearPaidBag, requestReturn, retryPayment, sandboxPay, submitReview } from "@/app/actions/shop";
import { ActionForm, Field } from "./forms";
import { useShop } from "./shop-provider";
export function SandboxButtons({ reference }: { reference: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), router = useRouter();
  const go = async (s: "success" | "failed" | "abandoned") => { setBusy(true); const r = await sandboxPay(reference, s); if (r.ok) router.replace(r.data!.url); else { setErr(r.error); setBusy(false); } };
  return <div className="mt-8 grid gap-2 sm:grid-cols-3"><button className="btn btn-red" disabled={busy} onClick={() => go("success")}>Approve payment</button><button className="btn" disabled={busy} onClick={() => go("failed")}>Decline payment</button><button className="btn btn-line" disabled={busy} onClick={() => go("abandoned")}>Leave without paying</button>{err && <p role="alert" className="font-semibold text-red-deep sm:col-span-3">{err}</p>}</div>;
}
export function RetryButton({ token, label = "Try payment again" }: { token: string; label?: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  return <><button className="btn btn-red" disabled={busy} onClick={async () => { setBusy(true); setErr(""); const r = await retryPayment(token); if (r.ok) location.assign(r.data!.url); else { setErr(r.error); setBusy(false); } }}>{busy ? "One moment…" : label}</button>{err && <p role="alert" className="mt-3 font-semibold text-red-deep">{err}</p>}</>;
}
export function BagCleaner({ token }: { token: string }) { const { reload } = useShop(); useEffect(() => { void clearPaidBag(token).then(reload); }, [token, reload]); return null; }
export function AutoRefresh() { const r = useRouter(); useEffect(() => { let n = 0; const t = setInterval(() => { if (++n > 20) clearInterval(t); else r.refresh(); }, 3000); return () => clearInterval(t); }, [r]); return null; }
export const PrintButton = ({ children }: { children: React.ReactNode }) => <button type="button" className="btn no-print" onClick={() => print()}>{children}</button>;
export function ReviewForm({ token, item, name }: { token: string; item: string; name: string }) {
  return <ActionForm action={submitReview} submit="Send review" className="space-y-3 pb-4">{() => <><input type="hidden" name="token" value={token} /><input type="hidden" name="item" value={item} /><fieldset><legend className="mb-1 font-semibold">Rating for {name}</legend><div className="flex gap-4">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="flex min-h-11 items-center gap-1.5"><input type="radio" name="rating" value={n} required className="size-5 accent-ink" />{n}</label>)}</div></fieldset><Field label="Name to show" name="author_name" required maxLength={60} /><Field label="Your review (optional)" name="body"><textarea className="field" rows={3} maxLength={2000} /></Field></>}</ActionForm>;
}
export function ReturnForm({ token }: { token: string }) {
  return <ActionForm action={requestReturn} submit="Send request">{(e) => <><input type="hidden" name="token" value={token} /><Field label="What do you need?" name="kind"><select className="field"><option value="exchange">Exchange it</option><option value="return">Return it</option></select></Field><Field label="What is wrong?" name="reason" error={e.reason}><textarea className="field" rows={3} required maxLength={1500} /></Field></>}</ActionForm>;
}
