import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ForbiddenError, NotFoundError } from "./post-service";

const asJson = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

export async function savePalette(userId: string, input: {
  name: string;
  colors: Prisma.InputJsonValue;
  imageUrl?: string;
  sourcePostId?: string;
}) {
  return db.savedPalette.create({ data: { ...input, userId } });
}

export async function listPalettes(userId: string, limit = 40) {
  return db.savedPalette.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit });
}

export async function deletePalette(userId: string, id: string) {
  const palette = await db.savedPalette.findUnique({ where: { id }, select: { userId: true } });
  if (!palette) throw new NotFoundError("Palette not found");
  if (palette.userId !== userId) throw new ForbiddenError("You cannot delete this palette");
  await db.savedPalette.delete({ where: { id } });
}

export async function listStickerProjects(userId: string) {
  return db.stickerProject.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 40 });
}

export async function saveStickerProject(userId: string, input: {
  name: string;
  sourceImageUrl?: string;
  resultImageUrl?: string;
  settings: unknown;
  id?: string;
}) {
  const data = {
    name: input.name,
    sourceImageUrl: input.sourceImageUrl,
    resultImageUrl: input.resultImageUrl,
    settings: asJson(input.settings),
  };
  if (input.id) {
    const project = await db.stickerProject.findUnique({ where: { id: input.id }, select: { userId: true } });
    if (!project || project.userId !== userId) throw new ForbiddenError("You cannot edit this project");
    return db.stickerProject.update({ where: { id: input.id }, data });
  }
  return db.stickerProject.create({ data: { userId, ...data } });
}

export async function deleteStickerProject(userId: string, id: string) {
  const project = await db.stickerProject.findUnique({ where: { id }, select: { userId: true } });
  if (!project || project.userId !== userId) throw new ForbiddenError("You cannot delete this project");
  await db.stickerProject.delete({ where: { id } });
}

export async function listRemixProjects(userId: string) {
  return db.remixProject.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 40 });
}

export async function saveRemixProject(userId: string, input: { name: string; canvas: unknown; thumbnailUrl?: string; id?: string }) {
  const data = { name: input.name, canvas: asJson(input.canvas), thumbnailUrl: input.thumbnailUrl };
  if (input.id) {
    const project = await db.remixProject.findUnique({ where: { id: input.id }, select: { userId: true } });
    if (!project || project.userId !== userId) throw new ForbiddenError("You cannot edit this project");
    return db.remixProject.update({ where: { id: input.id }, data });
  }
  return db.remixProject.create({ data: { userId, ...data } });
}

export async function deleteRemixProject(userId: string, id: string) {
  const project = await db.remixProject.findUnique({ where: { id }, select: { userId: true } });
  if (!project || project.userId !== userId) throw new ForbiddenError("You cannot delete this project");
  await db.remixProject.delete({ where: { id } });
}
