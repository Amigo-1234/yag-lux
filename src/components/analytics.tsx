"use client";
import Script from "next/script";
import { useSyncExternalStore } from "react";
const KEY = "yl_consent", sub = (f: () => void) => { addEventListener("yl-consent", f); return () => removeEventListener("yl-consent", f); };
const id = (s: string) => s.replace(/[^\w-]/g, "");
/** Loads nothing until an ID is configured and the visitor accepts. */
export function Analytics({ ga_id, meta_pixel_id, tiktok_pixel_id }: { ga_id: string; meta_pixel_id: string; tiktok_pixel_id: string }) {
  const v = useSyncExternalStore(sub, () => localStorage.getItem(KEY), () => "pending"); if (!ga_id && !meta_pixel_id && !tiktok_pixel_id) return null;
  const set = (x: string) => { localStorage.setItem(KEY, x); dispatchEvent(new Event("yl-consent")); };
  if (v === "yes") return <>{ga_id && <><Script src={`https://www.googletagmanager.com/gtag/js?id=${id(ga_id)}`} /><Script id="ga">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id(ga_id)}')`}</Script></>}
    {meta_pixel_id && <Script id="fb">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${id(meta_pixel_id)}');fbq('track','PageView')`}</Script>}
    {tiktok_pixel_id && <Script id="tt">{`!function(w,d,t){w.TiktokAnalyticsObject=t;var q=w[t]=w[t]||[];q.methods=['page','track','identify'];q.methods.forEach(function(m){q[m]=function(){q.push([m].concat([].slice.call(arguments)))}});var s=d.createElement('script');s.async=!0;s.src='https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${id(tiktok_pixel_id)}&lib='+t;d.head.appendChild(s);q.page()}(window,document,'ttq')`}</Script>}</>;
  return v === null ? <aside aria-label="Cookies" className="fixed inset-x-3 bottom-3 z-50 max-w-md bg-white p-5 shadow-[0_0_0_2px_var(--color-ink)]"><p>Can we use analytics cookies to see which pages work and which do not?</p><div className="mt-3 flex gap-2"><button className="btn !min-h-11" onClick={() => set("yes")}>Allow</button><button className="btn btn-line !min-h-11" onClick={() => set("no")}>No thanks</button></div></aside> : null;
}
