import type { Metadata } from "next";
import { BagContents } from "@/components/bag";
export const metadata: Metadata = { title: "Your bag", robots: { index: false } };
export default function Cart() { return <div className="wrap py-10"><h1 className="display mb-4 text-[clamp(4rem,10vw,8rem)]">Your bag</h1><BagContents page /></div>; }
