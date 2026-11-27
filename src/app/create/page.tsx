import type { Metadata } from "next";
import { db } from "@/lib/db";
import { CreateForm } from "@/components/create/create-form";

export const metadata: Metadata = {
  title: "VYN Publish",
  description: "Publish original work and visual references to the VYN community.",
};
export const dynamic = "force-dynamic";

export default async function CreatePage() {
  const categories = await db.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });
  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 lg:px-10">
      <div className="mb-10 border-b border-line pb-8">
        <span className="eyebrow">Add to the atlas</span>
        <h1 className="mt-3 font-display text-5xl sm:text-6xl">Publish a reference</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
          Upload original work or a reference you have the right to share. Add context, credit the source, and decide who can see it.
        </p>
      </div>
      <CreateForm categories={categories} />
    </div>
  );
}
