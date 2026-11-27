import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { getAccountProfile, updateProfile } from "@/lib/services/user-service";
import { profileSchema } from "@/lib/validation";

export const GET = withApiGuard(async (_request, ctx) => {
  return ok(await getAccountProfile(ctx.userId!));
}, { auth: true });

export const PATCH = withApiGuard(async (request: NextRequest, ctx) => {
  const parsed = await readJson(request, profileSchema);
  if (parsed.error) return parsed.error;
  const updated = await updateProfile(ctx.userId!, parsed.data);
  return ok(updated);
}, { auth: true });
