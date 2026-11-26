import { ok, withApiGuard } from "@/lib/api-response";
import { deleteComment } from "@/lib/services/social-service";

interface Params { id: string }

export const DELETE = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  await deleteComment(ctx.userId!, id);
  return ok({ deleted: true });
}, { auth: true });
