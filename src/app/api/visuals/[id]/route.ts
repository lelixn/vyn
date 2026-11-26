import { ok, withApiGuard } from "@/lib/api-response";
import { getVisualItem } from "@/lib/services/visual-service";

interface Params { id: string }

export const dynamic = "force-dynamic";

export const GET = withApiGuard<Params>(async (_request, _ctx, route) => {
  const { id } = await route.params;
  return ok(await getVisualItem(id), 200, {
    "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
  });
}, { auth: false });
