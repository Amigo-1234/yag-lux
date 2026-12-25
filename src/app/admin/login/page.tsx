import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/account-forms";
import { currentUser } from "@/lib/auth";
export const metadata: Metadata = { title: "Staff sign in", robots: { index: false, follow: false } };
export default async function AdminLogin() {
  const u = await currentUser(); if (u && u.role !== "customer") redirect("/admin");
  return <main className="adm on-ink grid min-h-dvh place-items-center bg-ink p-5"><div className="w-full max-w-sm bg-paper p-6 sm:p-8"><h1 className="display mb-6">Staff sign in</h1><LoginForm admin /><p className="mt-5 text-mute">Accounts are created by the store owner.</p></div></main>;
}
