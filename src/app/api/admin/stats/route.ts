import { ok, withApiGuard } from "@/lib/api-response";
import { platformStats } from "@/lib/services/admin-service";

export const GET = withApiGuard(async () => ok(await platformStats()), { admin: true });
