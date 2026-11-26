import { withApiGuard, ok } from "@/lib/api-response";
import { toggleLike } from "@/lib/services/social-service";

interface Params { id: string }

const handler = (method: "POST" | "DELETE") => withApiGuard<Params>(async (_request, ctx, route) => {
  const { id } = await route.params;
  return ok(await toggleLike(ctx.userId!, id, method));
}, { auth: true, limiter: "write" });

export const POST = handler("POST");
export const DELETE = handler("DELETE");
