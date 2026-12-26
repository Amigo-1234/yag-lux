import "server-only";
import { cache } from "react";
import { sql } from "./db";
import { waDigits } from "./whatsapp";

export type Settings = {
  store: { mode: "preview" | "live"; maintenance: boolean };
  business: { name: string; email: string; phone: string; whatsapp: string; address: string; hours: string };
  social: { tiktok: string; instagram: string };
  commerce: { tax_percent: number; gift_message_enabled: boolean; gift_wrap_enabled: boolean; gift_wrap_minor: number; reservation_minutes: number; payment_method: "whatsapp" | "card"; whatsapp_hold_hours: number };
  notifications: { order_email: string; low_stock_email: string };
  launch: { owner_approved: boolean };
  analytics: { ga_id: string; meta_pixel_id: string; tiktok_pixel_id: string; search_console: string };
};
export type Content = {
  announcement: { enabled: boolean; text: string; href: string };
  hero: { headline: string; sub: string; cta_label: string; cta_href: string; image_url?: string; video_url?: string };
  about: { title: string; body: string };
  policies: { shipping: string; returns: string; terms: string; privacy: string };
  community: { title: string; body: string };
};
const settingDefaults: Settings = {
  store: { mode: "preview", maintenance: false },
  business: { name: "YAG LUX", email: "", phone: "", whatsapp: "", address: "", hours: "" },
  social: { tiktok: "", instagram: "" },
  commerce: { tax_percent: 0, gift_message_enabled: true, gift_wrap_enabled: false, gift_wrap_minor: 0, reservation_minutes: 30, payment_method: "whatsapp", whatsapp_hold_hours: 24 },
  notifications: { order_email: "", low_stock_email: "" },
  launch: { owner_approved: false },
  analytics: { ga_id: "", meta_pixel_id: "", tiktok_pixel_id: "", search_console: "" },
};
const contentDefaults: Content = {
  announcement: { enabled: false, text: "", href: "" },
  hero: { headline: "Built to stand out.", sub: "", cta_label: "Shop everything", cta_href: "/shop" },
  about: { title: "", body: "" }, policies: { shipping: "", returns: "", terms: "", privacy: "" }, community: { title: "", body: "" },
};
async function load<T extends object>(table: "settings" | "content", defaults: T): Promise<T> {
  const rows = await sql<{ key: keyof T; value: object }[]>`select key, value from ${sql(table)}`;
  const out = structuredClone(defaults);
  for (const r of rows) if (r.key in out) Object.assign(out[r.key] as object, r.value);
  return out;
}
/** WhatsApp ordering needs a number to send to; without one the shop falls back to card payment. */
export const paysByWhatsApp = (s: Settings) => s.commerce.payment_method === "whatsapp" && !!waDigits(s.business.whatsapp);
export const holdMinutes = (s: Settings) => (paysByWhatsApp(s) ? s.commerce.whatsapp_hold_hours * 60 : s.commerce.reservation_minutes);
export const getSettings = cache(() => load("settings", settingDefaults));
export const getContent = cache(() => load("content", contentDefaults));
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3100").replace(/\/$/, "");
