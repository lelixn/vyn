import { ok, withApiGuard } from "@/lib/api-response";
import { visualCapabilities } from "@/lib/services/visual-service";

export const dynamic = "force-dynamic";

export const GET = withApiGuard(async () => ok(visualCapabilities()), { auth: false });
