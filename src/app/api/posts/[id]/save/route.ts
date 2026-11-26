import { NextRequest } from "next/server";
import { ok, withApiGuard } from "@/lib/api-response";
import { toggleSave } from "@/lib/services/social-service";

interface Params { id: string }

const handler = (method: "POST" | "DELETE") => withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const collectionId = request.nextUrl.searchParams.get("collectionId") ?? undefined;
  return ok(await toggleSave(ctx.userId!, id, collectionId, method));
}, { auth: true });

export const POST = handler("POST");
export const DELETE = handler("DELETE");
