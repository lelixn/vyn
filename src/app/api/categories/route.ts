import { ok, withApiGuard } from "@/lib/api-response";
import { activeCategories } from "@/lib/services/search-service";

export const GET = withApiGuard(async () => ok(await activeCategories()), { auth: false });
