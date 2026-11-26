import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { getPost, incrementView, removePost, updatePost } from "@/lib/services/post-service";
import { postUpdateSchema } from "@/lib/validation";

interface Params { id: string }

export const GET = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  const post = await getPost(id, ctx.userId);
  void incrementView(id, ctx.userId);
  return ok(post);
}, { auth: false });

export const PATCH = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, postUpdateSchema);
  if (parsed.error) return parsed.error;
  const updated = await updatePost(id, ctx.userId!, parsed.data);
  return ok(updated);
}, { auth: true });

export const DELETE = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  await removePost(id, ctx.userId!);
  return ok({ removed: true });
}, { auth: true });
