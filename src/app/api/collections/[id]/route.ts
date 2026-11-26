import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { deleteCollection, getCollection, updateCollection } from "@/lib/services/collection-service";
import { collectionUpdateSchema } from "@/lib/validation";

interface Params { id: string }

export const GET = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  return ok(await getCollection(id, ctx.userId));
}, { auth: false });

export const PATCH = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, collectionUpdateSchema);
  if (parsed.error) return parsed.error;
  return ok(await updateCollection(id, ctx.userId!, parsed.data));
}, { auth: true });

export const DELETE = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  await deleteCollection(id, ctx.userId!);
  return ok({ deleted: true });
}, { auth: true });
