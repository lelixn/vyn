import { ok, withApiGuard } from "@/lib/api-response";
import { deletePalette } from "@/lib/services/tool-service";

interface Params { id: string }

export const DELETE = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  await deletePalette(ctx.userId!, id);
  return ok({ deleted: true });
}, { auth: true });
