"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { dropSignup } from "@/app/actions/shop";
/** Counts down to the release time stored in the database, corrected for the visitor's clock. */
export function Countdown({ to, serverNow }: { to: string; serverNow: number }) {
  const [left, setLeft] = useState(+new Date(to) - serverNow), router = useRouter();
  useEffect(() => { const skew = Date.now() - serverNow, t = setInterval(() => { const l = +new Date(to) - (Date.now() - skew); setLeft(l); if (l <= 0) { clearInterval(t); router.refresh(); } }, 1000); return () => clearInterval(t); }, [to, serverNow, router]);
  const s = Math.max(0, Math.floor(left / 1000)), parts: [number, string][] = [[Math.floor(s / 86400), "days"], [Math.floor(s / 3600) % 24, "hours"], [Math.floor(s / 60) % 60, "min"], [s % 60, "sec"]];
  return <div role="timer" aria-label="Time until release" className="flex gap-6">{parts.map(([n, l]) => <p key={l}><span className="display block text-7xl tabular-nums sm:text-9xl">{String(n).padStart(2, "0")}</span>{l}</p>)}</div>;
}
export function DropForm({ id }: { id: string }) {
  const [email, setEmail] = useState(""), [r, setR] = useState<{ ok: boolean; t: string } | null>(null);
  if (r?.ok) return <p role="status" className="text-xl font-bold">{r.t}</p>;
  return <form className="max-w-md" onSubmit={async (e) => { e.preventDefault(); const x = await dropSignup(id, email); setR({ ok: x.ok, t: x.ok ? x.message! : x.error }); }}><label htmlFor="drop" className="mb-2 block font-semibold">Get an email when it opens</label><div className="flex gap-2"><input id="drop" type="email" required autoComplete="email" className="field min-w-0" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /><button className="btn shrink-0">Remind me</button></div>{r && <p role="alert" className="mt-2 font-semibold">{r.t}</p>}</form>;
}
