import { NextRequest } from "next/server";
import { ok, withApiGuard } from "@/lib/api-response";
import { analytics } from "@/lib/services/admin-service";

export const GET = withApiGuard(async (request: NextRequest) => {
  const days = Math.min(90, Math.max(7, Number(request.nextUrl.searchParams.get("days")) || 30));
  return ok(await analytics(days));
}, { admin: true });
