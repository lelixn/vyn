import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { resolveReport } from "@/lib/services/admin-service";
import { adminReportUpdateSchema } from "@/lib/validation";

interface Params { id: string }

export const PATCH = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, adminReportUpdateSchema);
  if (parsed.error) return parsed.error;
  return ok(await resolveReport(id, ctx.userId!, parsed.data.status));
}, { admin: true });
