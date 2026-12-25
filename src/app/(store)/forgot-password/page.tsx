import type { Metadata } from "next";
import { AuthShell, ForgotForm, L } from "@/components/account-forms";
export const metadata: Metadata = { title: "Reset password", robots: { index: false } };
export default function Page() { return <AuthShell title="Forgot it?" foot={<L href="/login">Back to sign in</L>}><ForgotForm /></AuthShell>; }
