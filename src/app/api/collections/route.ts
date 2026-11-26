import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { createCollection, listCollections } from "@/lib/services/collection-service";
import { collectionCreateSchema } from "@/lib/validation";

export const GET = withApiGuard(async (request: NextRequest, ctx) => {
  const username = request.nextUrl.searchParams.get("username") ?? undefined;
  return ok(await listCollections(ctx.userId, username));
}, { auth: false });

export const POST = withApiGuard(async (request: NextRequest, ctx) => {
  const parsed = await readJson(request, collectionCreateSchema);
  if (parsed.error) return parsed.error;
  return ok(await createCollection(ctx.userId!, parsed.data), 201);
}, { auth: true });
