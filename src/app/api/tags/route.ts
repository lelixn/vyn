import { NextRequest } from "next/server";
import { ok, withApiGuard } from "@/lib/api-response";
import { popularTags } from "@/lib/services/search-service";

export const GET = withApiGuard(async (request: NextRequest) => {
  const limit = Math.min(48, Math.max(1, Number(request.nextUrl.searchParams.get("limit")) || 20));
  return ok(await popularTags(limit));
}, { auth: false });
