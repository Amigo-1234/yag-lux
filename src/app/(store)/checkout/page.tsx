import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout-form";
import { currentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { paystackMode } from "@/lib/paystack";
import { getSettings, paysByWhatsApp } from "@/lib/settings";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export default async function Checkout() {
  const [u, s] = await Promise.all([currentUser(), getSettings()]);
  const addresses = u ? await sql<{ id: string; label: string; full_name: string; phone: string; country: string; state: string; city: string; line1: string; postal_code: string }[]>`select id, label, full_name, phone, country, state, city, line1, postal_code from addresses where user_id = ${u.id} order by is_default desc, created_at desc` : [];
  return <CheckoutForm user={u && { email: u.email, full_name: u.full_name, phone: u.phone }} addresses={[...addresses]} commerce={s.commerce} preview={s.store.mode !== "live"} whatsapp={paysByWhatsApp(s)} paystackTest={paystackMode() === "test"} />;
}
