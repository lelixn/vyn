import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { listStickerProjects, saveStickerProject } from "@/lib/services/tool-service";
import { stickerProjectSchema } from "@/lib/validation";

const projectInput = stickerProjectSchema.extend({ id: z.string().cuid().optional() });

export const GET = withApiGuard(async (_request, ctx) => ok(await listStickerProjects(ctx.userId!)), { auth: true });

export const POST = withApiGuard(async (request: NextRequest, ctx) => {
  const parsed = await readJson(request, projectInput);
  if (parsed.error) return parsed.error;
  return ok(await saveStickerProject(ctx.userId!, parsed.data), 201);
}, { auth: true });
