import type { Metadata } from "next";
import { TrackForm } from "@/components/account-forms";
export const metadata: Metadata = { title: "Track order", alternates: { canonical: "/track-order" } };
export default function Track() { return <div className="wrap grid gap-10 py-10 lg:grid-cols-2 lg:py-16"><h1 className="display text-[clamp(4rem,12vw,10rem)]">Where’s my order?</h1><div className="max-w-md"><p className="mb-6 text-lg">You will find the number on your order page and in the WhatsApp message you sent us. It starts with YL.</p><TrackForm /></div></div>; }
