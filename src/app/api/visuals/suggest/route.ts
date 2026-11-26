import { NextRequest } from "next/server";
import { ok, withApiGuard } from "@/lib/api-response";
import { searchSuggestions } from "@/lib/services/visual-service";

export const dynamic = "force-dynamic";

export const GET = withApiGuard(async (request: NextRequest) => {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  return ok({ suggestions: await searchSuggestions(q) });
}, { auth: false });
