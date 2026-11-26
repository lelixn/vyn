import { ok, withApiGuard } from "@/lib/api-response";
import { listNotifications } from "@/lib/services/notification-service";

export const GET = withApiGuard(async (_request, ctx) => ok(await listNotifications(ctx.userId!)), { auth: true });
