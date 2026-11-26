import { NextRequest } from "next/server";
import { fail, ok, withApiGuard } from "@/lib/api-response";
import { toggleBlock } from "@/lib/services/social-service";

const handler = (method: "POST" | "DELETE") => withApiGuard(async (request: NextRequest, ctx) => {
  const targetId = request.nextUrl.searchParams.get("userId") ?? (await request.json().catch(() => ({}))).userId;
  if (!targetId) return fail("VALIDATION_ERROR", "A user ID is required", 400);
  try {
    return ok(await toggleBlock(ctx.userId!, String(targetId), method));
  } catch (error) {
    return fail("BAD_REQUEST", error instanceof Error ? error.message : "Invalid request", 400);
  }
}, { auth: true });

export const POST = handler("POST");
export const DELETE = handler("DELETE");
