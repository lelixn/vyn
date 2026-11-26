import { ok, withApiGuard } from "@/lib/api-response";
import { duplicateCanvasBoard } from "@/lib/services/canvas-service";

interface Params { id: string }

export const POST = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  return ok(await duplicateCanvasBoard(id, ctx.userId!), 201);
}, { auth: true });
