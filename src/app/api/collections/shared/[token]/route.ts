import { ok, withApiGuard } from "@/lib/api-response";
import { getSharedCollection } from "@/lib/services/collection-service";

interface Params { token: string }

export const GET = withApiGuard<Params>(async (_request, ctx, route) => {
  const { token } = await route.params;
  return ok(await getSharedCollection(token));
}, { auth: false });
