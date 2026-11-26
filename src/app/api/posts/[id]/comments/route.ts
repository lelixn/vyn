import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { addComment, listComments } from "@/lib/services/social-service";
import { commentSchema } from "@/lib/validation";

interface Params { id: string }

export const GET = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  return ok(await listComments(id, ctx.userId));
}, { auth: false });

export const POST = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, commentSchema);
  if (parsed.error) return parsed.error;
  return ok(await addComment(ctx.userId!, id, parsed.data.body, parsed.data.parentId), 201);
}, { auth: true });
