import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = {
  title: "VYN Reset password",
  description: "Reset your VYN account password securely.",
};

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <span className="eyebrow">Account recovery</span>
      <h1 className="mt-4 font-display text-5xl">Reset password</h1>
      <p className="mt-4 text-sm text-muted">{token ? "Choose a new password for your account." : "We'll send a single-use reset link to your email."}</p>
      <div className="mt-8 border border-line bg-surface p-8"><ResetPasswordForm initialToken={token} /></div>
    </div>
  );
}
