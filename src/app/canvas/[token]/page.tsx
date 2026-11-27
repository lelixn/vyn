import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SharedCanvasBoard } from "@/components/canvas/shared-canvas-board";
import { parseCanvasDoc } from "@/lib/canvas/doc";
import { getSharedCanvasBoard } from "@/lib/services/canvas-service";
import { NotFoundError } from "@/lib/services/post-service";

export const dynamic = "force-dynamic";

type Params = Promise<{ token: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { token } = await params;
  const board = await getSharedCanvasBoard(token).catch(() => null);
  return {
    title: `VYN · ${board?.name ?? "Shared canvas"}`,
    description: board ? `A shared VYN Canvas by ${board.user.name ?? board.user.username}.` : "A shared VYN Canvas.",
  };
}

export default async function SharedCanvasPage({ params }: { params: Params }) {
  const { token } = await params;
  let board;
  try {
    board = await getSharedCanvasBoard(token);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const doc = parseCanvasDoc(board.doc);
  if (!doc) notFound();

  return (
    <SharedCanvasBoard
      doc={doc}
      name={board.name}
      creator={board.user.name ?? `@${board.user.username}`}
      creatorImage={board.user.image}
      updatedAt={board.updatedAt.toISOString()}
    />
  );
}
