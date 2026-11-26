import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { moderatePost } from "@/lib/services/admin-service";
import { adminPostUpdateSchema } from "@/lib/validation";

interface Params { id: string }

export const PATCH = withApiGuard<Params>(async (request: NextRequest, _ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, adminPostUpdateSchema);
  if (parsed.error) return parsed.error;
  return ok(await moderatePost(id, parsed.data.status));
}, { admin: true });
