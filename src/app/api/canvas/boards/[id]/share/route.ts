import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { shareCanvasBoard, unshareCanvasBoard } from "@/lib/services/canvas-service";

interface Params { id: string }

const shareSchema = z.object({
  visibility: z.enum(["PUBLIC", "UNLISTED"]).default("PUBLIC"),
});

export const POST = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, shareSchema);
  if (parsed.error) return parsed.error;
  return ok(await shareCanvasBoard(id, ctx.userId!, parsed.data.visibility));
}, { auth: true });

export const DELETE = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  return ok(await unshareCanvasBoard(id, ctx.userId!));
}, { auth: true });
