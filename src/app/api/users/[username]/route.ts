import { ok, withApiGuard } from "@/lib/api-response";
import { getProfile } from "@/lib/services/user-service";

interface Params { username: string }

export const GET = withApiGuard<Params>(async (_request, ctx, route) => {
  const { username } = await route.params;
  return ok(await getProfile(username, ctx.userId));
}, { auth: false });
