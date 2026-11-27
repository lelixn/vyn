import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/auth-forms";
import { googleAuthEnabled } from "@/lib/auth";

export const metadata: Metadata = {
  title: "VYN Sign in",
  description: "Sign in to VYN to save references, organize collections and continue creating.",
};

export default function SignInPage() {
  return (
    <div className="mx-auto grid min-h-[70vh] max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2">
      <div>
        <span className="eyebrow">Welcome back</span>
        <h1 className="mt-4 font-display text-5xl leading-tight sm:text-6xl">Your references are waiting.</h1>
        <p className="mt-5 max-w-md text-sm leading-relaxed text-muted">Sign in to save ideas, organize boards and continue work in the studios.</p>
      </div>
      <div className="border border-line bg-surface p-8">
        <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
          <SignInForm googleEnabled={googleAuthEnabled} />
        </Suspense>
      </div>
    </div>
  );
}
