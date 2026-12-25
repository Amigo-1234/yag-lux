import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/contact-form";
import { WhatsAppLink } from "@/components/whatsapp";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Contact", alternates: { canonical: "/contact" } };
export default async function Contact({ searchParams }: { searchParams: Promise<{ topic?: string; order?: string }> }) {
  const { business: b, social } = await getSettings(), { topic, order } = await searchParams;
  return <div className="wrap grid gap-12 py-10 lg:grid-cols-2 lg:py-16"><div><h1 className="display text-[clamp(4rem,12vw,10rem)]">Talk to us</h1><p className="mt-4 max-w-md text-lg">Ask about an order, a size, or delivery to your country.</p>
    <ul className="mt-6 space-y-2 text-lg">{b.whatsapp && <li><WhatsAppLink number={b.whatsapp} text="Hello YAG LUX, I have a question.">Chat on WhatsApp</WhatsAppLink></li>}{b.email && <li><a className="link" href={`mailto:${b.email}`}>{b.email}</a></li>}{b.phone && <li><a className="link" href={`tel:${b.phone.replace(/[^+\d]/g, "")}`}>{b.phone}</a></li>}{social.tiktok && <li><a className="link" href={social.tiktok} target="_blank" rel="noreferrer">Message us on TikTok</a></li>}{social.instagram && <li><a className="link" href={social.instagram} target="_blank" rel="noreferrer">Message us on Instagram</a></li>}<li><Link className="link" href="/track-order">Track an order</Link></li></ul>{b.hours && <p className="mt-6 whitespace-pre-line">{b.hours}</p>}{b.address && <p className="mt-4 whitespace-pre-line">{b.address}</p>}</div><ContactForm topic={topic} order={order} /></div>;
}
