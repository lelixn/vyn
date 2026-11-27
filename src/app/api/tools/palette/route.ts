import { promises as fs } from "node:fs";
import sharp from "sharp";
import { NextRequest } from "next/server";
import { fail, ok, withApiGuard } from "@/lib/api-response";
import { db } from "@/lib/db";
import { extractPalette, suggestGradients } from "@/lib/images/palette";
import { maxUploadBytes, uploadSizeMessage, validateImage } from "@/lib/images/process";
import { localObjectPath } from "@/lib/storage/local";
import { isValidHttpUrl } from "@/lib/utils";

async function bytesForImageId(imageId: string) {
  const image = await db.image.findUnique({ where: { id: imageId }, select: { url: true, postId: true } });
  if (!image) return null;
  let bytes: Buffer | null = null;
  if (image.url.startsWith("/api/media/")) {
    bytes = await fs.readFile(localObjectPath(decodeURIComponent(image.url.slice("/api/media/".length))));
  } else if (isValidHttpUrl(image.url)) {
    const response = await fetch(image.url, { signal: AbortSignal.timeout(15_000) });
    if (response.ok) bytes = Buffer.from(await response.arrayBuffer());
  }
  return bytes ? { bytes, sourcePostId: image.postId } : null;
}

export const POST = withApiGuard(async (request: NextRequest) => {
  const contentType = request.headers.get("content-type") ?? "";
  let bytes: Buffer | null = null;
  let sourcePostId: string | undefined;

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (file instanceof File && file.size) {
      if (file.size > maxUploadBytes()) return fail("UPLOAD_ERROR", uploadSizeMessage(), 400);
      bytes = Buffer.from(await file.arrayBuffer());
      await validateImage(bytes, file.type);
    }
  } else {
    const body = (await request.json().catch(() => ({}))) as { imageId?: string };
    if (body.imageId) {
      const stored = await bytesForImageId(body.imageId);
      if (stored) {
        bytes = stored.bytes;
        sourcePostId = stored.sourcePostId;
      }
    }
  }

  if (!bytes) return fail("BAD_REQUEST", "Provide an image or a stored image ID", 400);
  const metadata = await sharp(bytes).metadata();
  const colors = await extractPalette(bytes, 6);
  return ok({
    colors,
    gradients: suggestGradients(colors),
    dimensions: { width: metadata.width ?? 0, height: metadata.height ?? 0 },
    sourcePostId,
  });
}, { auth: false, limiter: "upload" });
