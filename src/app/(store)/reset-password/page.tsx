import type { Metadata } from "next";
import { AuthShell, L, ResetForm } from "@/components/account-forms";
export const metadata: Metadata = { title: "New password", robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <AuthShell title="New password" foot={<L href="/forgot-password">Ask for a new link</L>}><ResetForm token={(await searchParams).token ?? ""} /></AuthShell>; }
