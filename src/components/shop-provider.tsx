"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { addToBag, toggleWishlist } from "@/app/actions/shop";
import type { ActionResult, Bag } from "@/lib/types";

const EMPTY: Bag = { lines: [], saved: [], count: 0, subtotalMinor: 0, discountMinor: 0, freeShipping: false, coupon: null, wishlist: [] };
export type Panel = "bag" | "search" | "menu" | null;
type Ctx = {
  bag: Bag; ready: boolean; signedIn: boolean; panel: Panel; open: (p: Panel) => void; say: (m: string, bad?: boolean) => void;
  run: (a: Promise<ActionResult<Bag>>) => Promise<boolean>; add: (items: Parameters<typeof addToBag>[0]) => Promise<boolean>; wish: (productId: string, colourId?: string) => Promise<void>; reload: () => Promise<void>;
};
const C = createContext<Ctx | null>(null);
export const useShop = () => { const c = useContext(C); if (!c) throw new Error("useShop outside provider"); return c; };

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [bag, setBag] = useState(EMPTY), [ready, setReady] = useState(false), [signedIn, setSignedIn] = useState(false), [panel, setPanel] = useState<Panel>(null);
  const [toast, setToast] = useState<{ m: string; bad?: boolean; k: number } | null>(null), t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((m: string, bad?: boolean) => { clearTimeout(t.current); setToast({ m, bad, k: Date.now() }); t.current = setTimeout(() => setToast(null), 4200); }, []);
  const reload = useCallback(async () => { try { const r = await (await fetch("/api/bag")).json(); setBag(r.bag); setSignedIn(r.signedIn); } catch { /* offline: keep the last known bag */ } setReady(true); }, []);
  // The bag is per visitor, so it loads after the shared page has painted.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void reload(); }, [reload]);
  const run = useCallback(async (a: Promise<ActionResult<Bag>>) => {
    try { const r = await a; if (!r.ok) { say(r.error, true); return false; } if (r.data) setBag(r.data); if (r.message) say(r.message); return true; }
    catch { say("No connection. Check your network and try again.", true); return false; }
  }, [say]);
  const add = useCallback(async (items: Parameters<typeof addToBag>[0]) => { const ok = await run(addToBag(items)); if (ok) setPanel("bag"); return ok; }, [run]);
  const wish = useCallback(async (p: string, c?: string) => {
    setBag((b) => ({ ...b, wishlist: b.wishlist.includes(p) ? b.wishlist.filter((x) => x !== p) : [p, ...b.wishlist] }));
    try { const r = await toggleWishlist(p, c); if (r.ok) { setBag((b) => ({ ...b, wishlist: r.data! })); say(r.message!); } else say(r.error, true); } catch { say("No connection. Try again.", true); void reload(); }
  }, [say, reload]);
  const value = useMemo(() => ({ bag, ready, signedIn, panel, open: setPanel, say, run, add, wish, reload }), [bag, ready, signedIn, panel, say, run, add, wish, reload]);
  return <C.Provider value={value}>{children}
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-[90] flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {toast && <p key={toast.k} className={`toast max-w-md px-5 py-3 font-semibold text-white ${toast.bad ? "bg-red-deep" : "bg-ink"}`}>{toast.m}</p>}
    </div>
  </C.Provider>;
}
