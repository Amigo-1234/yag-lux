"use client";
import { sendEnquiry } from "@/app/actions/shop";
import { ActionForm, Field } from "./forms";
export function ContactForm({ topic, order }: { topic?: string; order?: string }) {
  return <ActionForm action={sendEnquiry} submit="Send message">{(e) => <><Field label="What is it about?" name="topic"><select className="field" defaultValue={topic}>{["Order support", "Delivery enquiry", "Returns and exchanges", "Product question", "Something else"].map((t) => <option key={t}>{t}</option>)}</select></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Name" name="name" autoComplete="name" required error={e.name} /><Field label="Email" name="email" type="email" autoComplete="email" required error={e.email} /><Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" /><Field label="Order number (optional)" name="order_number" defaultValue={order} placeholder="YL-1001" /></div><Field label="Message" name="message" error={e.message}><textarea className="field min-h-36" required maxLength={3000} /></Field></>}</ActionForm>;
}
