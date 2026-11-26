import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { createCanvasBoard, listCanvasBoards } from "@/lib/services/canvas-service";
import { canvasBoardCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const GET = withApiGuard(async (_request, ctx) => ok({ boards: await listCanvasBoards(ctx.userId!) }), { auth: true });

export const POST = withApiGuard(async (request: NextRequest, ctx) => {
  const parsed = await readJson(request, canvasBoardCreateSchema);
  if (parsed.error) return parsed.error;
  return ok(await createCanvasBoard(ctx.userId!, parsed.data), 201);
}, { auth: true });
