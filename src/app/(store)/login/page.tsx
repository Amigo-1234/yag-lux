import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, L, LoginForm } from "@/components/account-forms";
import { currentUser } from "@/lib/auth";
export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; notice?: string }> }) {
  const { next, notice } = await searchParams; if (await currentUser()) redirect("/account"); const n = next ? `?next=${encodeURIComponent(next)}` : "";
  return <AuthShell title="Sign in" foot={<><p>New here? <L href={`/register${n}`}>Create an account</L></p><p><L href="/forgot-password">Forgot your password?</L></p></>}>{notice && <p role="alert" className="mb-4 font-semibold text-red-deep">{notice === "google" ? "Google sign-in did not finish. Try again." : "That link has expired. Sign in to get a new one."}</p>}<LoginForm next={next} />{process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && <a href="/auth/google" className="btn btn-line mt-3 w-full">Continue with Google</a>}</AuthShell>;
}
