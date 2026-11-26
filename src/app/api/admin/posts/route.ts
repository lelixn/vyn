import { NextRequest } from "next/server";
import { fail, ok, withApiGuard } from "@/lib/api-response";
import { listPosts } from "@/lib/services/admin-service";
import { adminPostQuerySchema } from "@/lib/validation";

export const GET = withApiGuard(async (request: NextRequest) => {
  const parsed = adminPostQuerySchema.safeParse({ status: request.nextUrl.searchParams.get("status") ?? undefined });
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid post status", 400, parsed.error.issues);
  return ok(await listPosts(parsed.data.status));
}, { admin: true });
