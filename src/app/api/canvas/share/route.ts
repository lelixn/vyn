import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { createGuestSharedBoard } from "@/lib/services/canvas-service";
import { canvasShareSchema } from "@/lib/validation";

/**
 * Anonymous visitors may publish an unlisted snapshot of a board. The board is
 * owned by the reserved guest account, never listed, and rate-limited with the
 * same publish bucket used by guest posts.
 */
export const POST = withApiGuard(async (request: NextRequest) => {
  const parsed = await readJson(request, canvasShareSchema);
  if (parsed.error) return parsed.error;
  const board = await createGuestSharedBoard(parsed.data);
  return ok({ token: board.shareToken, url: `/canvas/${board.shareToken}` }, 201);
}, { auth: false, limiter: "publish" });
