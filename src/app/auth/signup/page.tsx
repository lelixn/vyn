import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = {
  title: "Join VYN",
  description: "Create a VYN account for a private library, public collections and creative studios.",
};

export default function SignUpPage() {
  return (
    <div className="mx-auto grid min-h-[70vh] max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2">
      <div>
        <span className="eyebrow">Membership</span>
        <h1 className="mt-4 font-display text-5xl leading-tight sm:text-6xl">Make room for your ideas.</h1>
        <p className="mt-5 max-w-md text-sm leading-relaxed text-muted">A private library, public boards, creator profiles and three real creative studios — free to join.</p>
      </div>
      <div className="border border-line bg-surface p-8"><SignUpForm /></div>
    </div>
  );
}
