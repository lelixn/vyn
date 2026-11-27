import type { Metadata } from "next";
import { AuthErrorNotice } from "@/components/auth/auth-forms";

export const metadata: Metadata = {
  title: "VYN Sign-in error",
  description: "Resolve your VYN sign-in issue and continue to your visual library.",
};

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error = "" } = await searchParams;
  return (
    <div className="mx-auto grid min-h-[70vh] max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2">
      <div>
        <span className="eyebrow">Account access</span>
        <h1 className="mt-4 font-display text-5xl leading-tight sm:text-6xl">Almost there.</h1>
        <p className="mt-5 max-w-md text-sm leading-relaxed text-muted">
           VYN keeps your library personal. A quick verification step protects every account.
        </p>
      </div>
      <div className="border border-line bg-surface p-8">
        <AuthErrorNotice code={error} />
      </div>
    </div>
  );
}
