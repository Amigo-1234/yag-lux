import type { Metadata } from "next";
import { AuthShell, L, RegisterForm } from "@/components/account-forms";
export const metadata: Metadata = { title: "Create account", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) { const { next } = await searchParams; return <AuthShell title="Join" foot={<p>Have an account? <L href="/login">Sign in</L></p>}><p className="mb-5 text-lg">Keep your orders, addresses and saved pieces together. You never need an account to buy.</p><RegisterForm next={next} /></AuthShell>; }
