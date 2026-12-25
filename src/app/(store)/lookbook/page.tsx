import type { Metadata } from "next";
import { Lookbook } from "@/components/looks";
import { listLooks } from "@/lib/catalog";
export const metadata: Metadata = { title: "Lookbook", description: "YAG LUX fits, styled and shoppable.", alternates: { canonical: "/lookbook" } };
export default async function Page() { const looks = await listLooks(); return <><h1 className="display wrap pt-10 pb-8 text-[clamp(4rem,12vw,10rem)]">Lookbook</h1>{looks.length ? <Lookbook looks={looks} /> : <p className="wrap pb-24 text-lg">New looks are on the way.</p>}</>; }
