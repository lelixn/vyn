import { NextRequest } from "next/server";
import { ok, withApiGuard } from "@/lib/api-response";
import { listReports } from "@/lib/services/admin-service";
import type { ReportStatus } from "@prisma/client";

export const GET = withApiGuard(async (request: NextRequest) => {
  const status = request.nextUrl.searchParams.get("status") as ReportStatus | null;
  return ok(await listReports(status ?? undefined));
}, { admin: true });
