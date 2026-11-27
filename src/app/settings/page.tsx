import type { Metadata } from "next";
import { AccountSettings } from "@/components/settings/account-settings";

export const metadata: Metadata = {
  title: "VYN Settings",
  description: "Manage your VYN profile, interests, privacy and appearance.",
  robots: { index: false, follow: false },
};

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-20 pt-10 sm:px-6 lg:px-10">
      <div className="mb-10 border-b border-line pb-8">
        <span className="eyebrow">Account settings</span>
        <h1 className="mt-3 font-display text-5xl sm:text-6xl">Make VYN yours</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
          Update your profile, tune recommendations, choose who sees your likes and set your workspace theme.
        </p>
      </div>
      <AccountSettings />
    </div>
  );
}
