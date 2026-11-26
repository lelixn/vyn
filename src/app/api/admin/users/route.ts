import { NextRequest } from "next/server";
import { ok, withApiGuard } from "@/lib/api-response";
import { listUsers } from "@/lib/services/admin-service";

export const GET = withApiGuard(async (request: NextRequest) => {
  const q = request.nextUrl.searchParams.get("q") ?? undefined;
  return ok(await listUsers(q));
}, { admin: true });
