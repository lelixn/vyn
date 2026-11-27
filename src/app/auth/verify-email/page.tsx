import type { Metadata } from "next";
import { VerifyEmailForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = {
  title: "VYN Verify email",
  description: "Verify your email address to activate your VYN account.",
};

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <span className="eyebrow">One last step</span>
      <h1 className="mt-4 font-display text-5xl">Verify your email</h1>
      <p className="mt-4 text-sm text-muted">Paste the token from your verification email to activate the account.</p>
      <div className="mt-8 border border-line bg-surface p-8"><VerifyEmailForm initialToken={token} /></div>
    </div>
  );
}
