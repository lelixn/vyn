import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { deleteCanvasBoard, getCanvasBoard, updateCanvasBoard } from "@/lib/services/canvas-service";
import { canvasBoardUpdateSchema } from "@/lib/validation";

interface Params { id: string }

export const dynamic = "force-dynamic";

export const GET = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  return ok(await getCanvasBoard(id, ctx.userId!));
}, { auth: true });

export const PATCH = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, canvasBoardUpdateSchema);
  if (parsed.error) return parsed.error;
  return ok(await updateCanvasBoard(id, ctx.userId!, parsed.data));
}, { auth: true });

export const DELETE = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  await deleteCanvasBoard(id, ctx.userId!);
  return ok({ deleted: true });
}, { auth: true });
