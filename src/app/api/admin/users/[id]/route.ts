import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { updateUserRole } from "@/lib/services/admin-service";
import { adminUserUpdateSchema } from "@/lib/validation";

interface Params { id: string }

export const PATCH = withApiGuard<Params>(async (request: NextRequest, _ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, adminUserUpdateSchema);
  if (parsed.error) return parsed.error;
  return ok(await updateUserRole(id, parsed.data));
}, { admin: true });
