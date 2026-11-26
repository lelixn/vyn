import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { listPalettes, savePalette } from "@/lib/services/tool-service";
import { paletteSaveSchema } from "@/lib/validation";

export const GET = withApiGuard(async (_request, ctx) => ok(await listPalettes(ctx.userId!)), { auth: true });

export const POST = withApiGuard(async (request: NextRequest, ctx) => {
  const parsed = await readJson(request, paletteSaveSchema);
  if (parsed.error) return parsed.error;
  return ok(await savePalette(ctx.userId!, {
    name: parsed.data.name,
    colors: JSON.parse(JSON.stringify(parsed.data.colors)),
    imageUrl: parsed.data.imageUrl,
    sourcePostId: parsed.data.sourcePostId,
  }), 201);
}, { auth: true });
