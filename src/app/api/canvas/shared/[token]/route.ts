import { ok, withApiGuard } from "@/lib/api-response";
import { getSharedCanvasBoard } from "@/lib/services/canvas-service";

interface Params { token: string }

export const dynamic = "force-dynamic";

export const GET = withApiGuard<Params>(async (_request, _ctx, route) => {
  const { token } = await route.params;
  return ok(await getSharedCanvasBoard(token), 200, {
    "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
  });
}, { auth: false });
