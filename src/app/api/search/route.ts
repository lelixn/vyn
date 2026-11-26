import { NextRequest } from "next/server";
import { fail, ok, withApiGuard } from "@/lib/api-response";
import { searchCollections, searchCreators, searchPosts } from "@/lib/services/search-service";
import { searchQuerySchema } from "@/lib/validation";

export const GET = withApiGuard(async (request: NextRequest, ctx) => {
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = searchQuerySchema.safeParse(params);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid search query", 400, parsed.error.issues);
  const { q, type, limit } = parsed.data;

  const [posts, creators, collections] = await Promise.all([
    type === "creators" || type === "collections" ? [] : searchPosts(q, ctx.userId, limit),
    type === "posts" || type === "collections" ? [] : searchCreators(q),
    type === "posts" || type === "creators" ? [] : searchCollections(q, ctx.userId),
  ]);
  return ok({ posts, creators, collections });
}, { auth: false });
