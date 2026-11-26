import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { addCollectionItem, reorderCollectionItems } from "@/lib/services/collection-service";
import { collectionItemSchema, reorderSchema } from "@/lib/validation";

interface Params { id: string }

export const POST = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, collectionItemSchema);
  if (parsed.error) return parsed.error;
  return ok(await addCollectionItem(id, ctx.userId!, parsed.data), 201);
}, { auth: true });

export const PATCH = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, reorderSchema);
  if (parsed.error) return parsed.error;
  return ok(await reorderCollectionItems(id, ctx.userId!, parsed.data.orderedIds));
}, { auth: true });
