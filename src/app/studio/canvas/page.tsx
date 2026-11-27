import type { Metadata } from "next";
import { CanvasStudio } from "@/components/canvas/canvas-studio";

export const metadata: Metadata = {
  title: "VYN Canvas",
  description: "Compose references, type and shapes on an infinite canvas, apply templates and export finished visuals.",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ board?: string }>;

export default async function CanvasPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return <CanvasStudio initialBoardId={params.board} />;
}
