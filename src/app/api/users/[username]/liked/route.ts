import { ok, withApiGuard } from "@/lib/api-response";
import { likedPosts } from "@/lib/services/user-service";

interface Params { username: string }

export const GET = withApiGuard<Params>(async (_request, ctx, route) => {
  const { username } = await route.params;
  return ok(await likedPosts(username, ctx.userId));
}, { auth: false });
