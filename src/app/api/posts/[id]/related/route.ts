import { ok, withApiGuard } from "@/lib/api-response";
import { getRelatedPosts } from "@/lib/services/post-service";

interface Params { id: string }

export const GET = withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  return ok(await getRelatedPosts(id, ctx.userId));
}, { auth: false });
