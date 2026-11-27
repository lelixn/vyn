import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { AdminConsole } from "@/components/admin/admin-console";

export const metadata: Metadata = {
  title: "VYN Admin",
  description: "VYN community stewardship and moderation.",
};
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role === "USER") redirect("/auth/signin?callbackUrl=/admin");
  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 lg:px-10">
      <div className="mb-8 border-b border-line pb-8">
        <span className="eyebrow">Platform operations</span>
        <h1 className="mt-3 font-display text-5xl sm:text-6xl">Stewardship</h1>
        <p className="mt-4 max-w-xl text-sm text-muted">Manage people, moderate content and keep the atlas healthy.</p>
      </div>
      <AdminConsole />
    </div>
  );
}
