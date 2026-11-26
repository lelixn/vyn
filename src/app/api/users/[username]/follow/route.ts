import { ok, withApiGuard } from "@/lib/api-response";
import { NotFoundError } from "@/lib/services/post-service";
import { toggleFollow } from "@/lib/services/social-service";
import { db } from "@/lib/db";

interface Params { username: string }

const handler = (method: "POST" | "DELETE") => withApiGuard<Params>(async (_request, ctx, route) => {
  const { username } = await route.params;
  const user = await db.user.findUnique({ where: { username }, select: { id: true } });
  if (!user) throw new NotFoundError("Creator not found");
  return ok(await toggleFollow(ctx.userId!, user.id, method));
}, { auth: true });

export const POST = handler("POST");
export const DELETE = handler("DELETE");
