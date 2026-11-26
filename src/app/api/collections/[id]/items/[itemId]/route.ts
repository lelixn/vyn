import { ok, withApiGuard } from "@/lib/api-response";
import { removeCollectionItem } from "@/lib/services/collection-service";

interface Params { id: string; itemId: string }

export const DELETE = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id, itemId } = await route.params;
  await removeCollectionItem(id, itemId, ctx.userId!);
  return ok({ removed: true });
}, { auth: true });
