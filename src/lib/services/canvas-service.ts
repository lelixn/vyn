import { Prisma, type Visibility } from "@prisma/client";
import { db } from "@/lib/db";
import { getGuestUserId } from "@/lib/guest";
import { ForbiddenError, NotFoundError } from "@/lib/services/post-service";

export interface CanvasBoardSummary {
  id: string;
  name: string;
  thumbnailUrl: string | null;
  visibility: Visibility;
  shareToken: string;
  template: string | null;
  updatedAt: Date;
  createdAt: Date;
}

export interface CanvasBoardDetail extends CanvasBoardSummary {
  doc: unknown;
}

const summarySelect = {
  id: true,
  name: true,
  thumbnailUrl: true,
  visibility: true,
  shareToken: true,
  template: true,
  updatedAt: true,
  createdAt: true,
} satisfies Prisma.CanvasBoardSelect;

function asJson(doc: unknown) {
  return doc as Prisma.InputJsonValue;
}

async function ownedBoard(id: string, userId: string) {
  const board = await db.canvasBoard.findUnique({ where: { id }, select: { userId: true } });
  if (!board) throw new NotFoundError("Board not found");
  if (board.userId !== userId) throw new ForbiddenError("You cannot access this board");
  return board;
}

export async function listCanvasBoards(userId: string): Promise<CanvasBoardSummary[]> {
  return db.canvasBoard.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 60,
    select: summarySelect,
  });
}

export async function getCanvasBoard(id: string, userId: string): Promise<CanvasBoardDetail> {
  await ownedBoard(id, userId);
  const board = await db.canvasBoard.findUnique({ where: { id }, select: { ...summarySelect, doc: true } });
  if (!board) throw new NotFoundError("Board not found");
  return board;
}

export async function createCanvasBoard(
  userId: string,
  input: { name: string; doc: unknown; thumbnailUrl?: string | null; template?: string | null; visibility?: Visibility },
): Promise<CanvasBoardDetail> {
  const board = await db.canvasBoard.create({
    data: {
      userId,
      name: input.name,
      doc: asJson(input.doc),
      thumbnailUrl: input.thumbnailUrl ?? null,
      template: input.template ?? null,
      visibility: input.visibility ?? "PRIVATE",
    },
    select: { ...summarySelect, doc: true },
  });
  return board;
}

export async function updateCanvasBoard(
  id: string,
  userId: string,
  input: { name?: string; doc?: unknown; thumbnailUrl?: string | null; template?: string | null; visibility?: Visibility },
): Promise<CanvasBoardDetail> {
  await ownedBoard(id, userId);
  const board = await db.canvasBoard.update({
    where: { id },
    data: {
      name: input.name,
      doc: input.doc === undefined ? undefined : asJson(input.doc),
      thumbnailUrl: input.thumbnailUrl,
      template: input.template,
      visibility: input.visibility,
    },
    select: { ...summarySelect, doc: true },
  });
  return board;
}

export async function deleteCanvasBoard(id: string, userId: string) {
  await ownedBoard(id, userId);
  await db.canvasBoard.delete({ where: { id } });
}

export async function duplicateCanvasBoard(id: string, userId: string): Promise<CanvasBoardDetail> {
  const board = await getCanvasBoard(id, userId);
  return createCanvasBoard(userId, {
    name: `${board.name} copy`.slice(0, 80),
    doc: board.doc,
    thumbnailUrl: board.thumbnailUrl,
    template: board.template,
    visibility: "PRIVATE",
  });
}

export async function shareCanvasBoard(id: string, userId: string, visibility: Visibility = "PUBLIC") {
  await ownedBoard(id, userId);
  const board = await db.canvasBoard.update({
    where: { id },
    data: { visibility },
    select: { id: true, shareToken: true, visibility: true },
  });
  return board;
}

export async function unshareCanvasBoard(id: string, userId: string) {
  await ownedBoard(id, userId);
  const board = await db.canvasBoard.update({
    where: { id },
    data: { visibility: "PRIVATE" },
    select: { id: true, shareToken: true, visibility: true },
  });
  return board;
}

export async function getSharedCanvasBoard(token: string) {
  const board = await db.canvasBoard.findUnique({
    where: { shareToken: token },
    select: {
      name: true,
      doc: true,
      thumbnailUrl: true,
      template: true,
      visibility: true,
      updatedAt: true,
      user: { select: { username: true, name: true, image: true } },
    },
  });
  if (!board || board.visibility === "PRIVATE") throw new NotFoundError("This board is not public");
  return board;
}

/**
 * Anonymous visitors can publish an unlisted board snapshot without an
 * account. It is stored under the reserved guest owner, never listed, and
 * rate-limited by the public share endpoint.
 */
export async function createGuestSharedBoard(input: { name: string; doc: unknown; thumbnailUrl?: string | null }) {
  const userId = await getGuestUserId();
  const board = await db.canvasBoard.create({
    data: {
      userId,
      name: input.name,
      doc: asJson(input.doc),
      thumbnailUrl: input.thumbnailUrl ?? null,
      visibility: "UNLISTED",
    },
    select: { shareToken: true, id: true },
  });
  return board;
}
