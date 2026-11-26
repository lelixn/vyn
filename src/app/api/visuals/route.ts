import { NextRequest } from "next/server";
import { fail, ok, withApiGuard } from "@/lib/api-response";
import { searchVisuals } from "@/lib/services/visual-service";
import { visualQuerySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const GET = withApiGuard(async (request: NextRequest) => {
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = visualQuerySchema.safeParse(params);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid visual search filters", 400, parsed.error.issues);

  const result = await searchVisuals({
    ...parsed.data,
    orientation: parsed.data.orientation || undefined,
    color: parsed.data.color || undefined,
  });
  return ok(result, 200, {
    "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
  });
}, { auth: false });
