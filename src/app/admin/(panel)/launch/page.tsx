import { Check, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { setLaunch } from "@/app/actions/admin";
import { Box, Head } from "@/components/admin/bits";
import { ActButton } from "@/components/admin/client";
import { requireStaff } from "@/lib/auth";
import { launchChecks } from "@/lib/launch";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Launch checklist" };
export default async function Launch() {
  await requireStaff("launch"); const [checks, s] = await Promise.all([launchChecks(), getSettings()]), left = checks.filter((c) => !c.ok).length, live = s.store.mode === "live";
  return <><Head title="Launch checklist" note={live ? "The store is live." : left ? `${left} of ${checks.length} still to do. The store cannot take real payments until every line passes.` : "Everything passes. You can go live."} />
    <ul className="mb-10 border-t-2 border-ink">{checks.map((c) => <li key={c.label} className="flex items-center gap-4 border-b border-line py-3"><span className={`grid size-8 shrink-0 place-items-center text-white ${c.ok ? "bg-[#1c6b36]" : "bg-red-deep"}`}>{c.ok ? <Check size={20} aria-label="Done" /> : <X size={20} aria-label="Not done" />}</span><span className="flex-1"><b>{c.label}</b><span className="block text-mute">{c.detail}</span></span>{!c.ok && c.href && <Link className="link font-semibold" href={c.href}>Fix</Link>}</li>)}</ul>
    <div className="grid gap-10 md:grid-cols-2"><Box title="Owner approval"><p className="mb-4">Approve once you have checked the products, prices, policies and a full test order.</p>{s.launch.owner_approved ? <ActButton action={setLaunch.bind(null, "unapprove")} label="Withdraw approval" /> : <ActButton action={setLaunch.bind(null, "approve")} label="Approve launch" confirm="Approve the store for launch?" btn="btn" />}</Box>
      <Box title="Go live">{live ? <><p className="mb-4">Going back to preview stops real payments straight away.</p><ActButton action={setLaunch.bind(null, "preview")} label="Return to preview" confirm="Stop taking real payments?" /></> : left ? <p>Finish the list above first.</p> : <><p className="mb-4">Customers will be charged real money from this moment.</p><ActButton action={setLaunch.bind(null, "live")} label="Go live" confirm="Start taking real payments now?" btn="btn btn-red" /></>}</Box></div></>;
}
