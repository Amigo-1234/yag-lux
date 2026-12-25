"use client";
import { subscribe } from "@/app/actions/shop";
import { ActionForm } from "./forms";
export const Newsletter = () => <ActionForm action={subscribe} submit="Sign me up" btn="btn !bg-ink hover:!bg-white hover:!text-ink" className="space-y-3 [&_[role=alert]]:text-white">{() => <><label htmlFor="nl" className="block font-semibold">Email address</label><input id="nl" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="field text-ink" /><label className="flex items-start gap-3"><input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0 accent-ink" /><span>Email me about drops, restocks, releases and offers. I can unsubscribe any time.</span></label></>}</ActionForm>;
