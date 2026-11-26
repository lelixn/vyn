import { NextRequest } from "next/server";
import { fail, ok, withApiGuard } from "@/lib/api-response";
import { setCollectionCover } from "@/lib/services/collection-service";
import { uploadToolAsset } from "@/lib/services/upload-service";
import { isValidHttpUrl } from "@/lib/utils";

interface Params { id: string }

export const POST = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const form = await request.formData();
  const imageId = form.get("imageId")?.toString();
  const url = form.get("url")?.toString();
  const file = form.get("file");

  if (file instanceof File && file.size > 0) {
    const asset = await uploadToolAsset(ctx.userId!, {
      name: file.name,
      mimeType: file.type,
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    return ok(await setCollectionCover(id, ctx.userId!, { url: asset.url }));
  }
  if (url && !isValidHttpUrl(url)) return fail("VALIDATION_ERROR", "Invalid cover URL", 400);
  if (!imageId && !url) return fail("VALIDATION_ERROR", "Provide an image or image ID", 400);
  return ok(await setCollectionCover(id, ctx.userId!, { imageId, url }));
}, { auth: true, limiter: "upload" });
