import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { createCategory, listCategories } from "@/lib/services/admin-service";
import { categorySchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";

export const GET = withApiGuard(async () => ok(await listCategories()), { admin: true });

export const POST = withApiGuard(async (request: NextRequest) => {
  const parsed = await readJson(request, categorySchema);
  if (parsed.error) return parsed.error;
  return ok(await createCategory({
    ...parsed.data,
    slug: slugify(parsed.data.name),
  }), 201);
}, { admin: true });
