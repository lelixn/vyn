import { NextRequest } from "next/server";
import { fail, ok, readJson, withApiGuard } from "@/lib/api-response";
import { resolvePublisherId } from "@/lib/guest";
import { createReport } from "@/lib/services/social-service";
import { reportSchema } from "@/lib/validation";

export const POST = withApiGuard(async (request: NextRequest, ctx) => {
  const parsed = await readJson(request, reportSchema);
  if (parsed.error) return parsed.error;
  try {
    return ok(await createReport(await resolvePublisherId(ctx.userId), parsed.data), 201);
  } catch (error) {
    return fail("BAD_REQUEST", error instanceof Error ? error.message : "Invalid report", 400);
  }
}, { auth: false, limiter: "write" });
