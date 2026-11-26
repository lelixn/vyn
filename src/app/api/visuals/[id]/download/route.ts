import { ok, withApiGuard } from "@/lib/api-response";
import { trackVisualDownload } from "@/lib/services/visual-service";

interface Params { id: string }

export const POST = withApiGuard<Params>(async (_request, _ctx, route) => {
  const { id } = await route.params;
  return ok(await trackVisualDownload(id));
}, { auth: false, limiter: "write" });
