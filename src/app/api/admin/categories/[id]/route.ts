import { NextRequest } from "next/server";
import { fail, ok, readJson, withApiGuard } from "@/lib/api-response";
import { deleteCategory, updateCategory } from "@/lib/services/admin-service";
import { categorySchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";

interface Params { id: string }

export const PATCH = withApiGuard<Params>(async (request: NextRequest, _ctx, route) => {
  const { id } = await route.params;
  const parsed = await readJson(request, categorySchema.partial());
  if (parsed.error) return parsed.error;
  return ok(await updateCategory(id, {
    ...parsed.data,
    ...(parsed.data.name ? { slug: slugify(parsed.data.name) } : {}),
  }));
}, { admin: true });

export const DELETE = withApiGuard<Params>(async (_request, _ctx, route) => {
  const { id } = await route.params;
  try {
    await deleteCategory(id);
    return ok({ deleted: true });
  } catch (error) {
    return fail("BAD_REQUEST", error instanceof Error ? error.message : "Cannot delete category", 400);
  }
}, { admin: true });
