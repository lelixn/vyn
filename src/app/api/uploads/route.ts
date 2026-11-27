import { NextRequest } from "next/server";
import { fail, ok, withApiGuard } from "@/lib/api-response";
import { GUEST_USERNAME } from "@/lib/identity";
import { assertSafeSubmissionText } from "@/lib/content-safety";
import { maxUploadBytes, uploadSizeMessage } from "@/lib/images/process";
import { uploadToolAsset } from "@/lib/services/upload-service";

export const POST = withApiGuard(async (request: NextRequest, ctx) => {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return fail("VALIDATION_ERROR", "Choose an image to upload", 400);
  if (!file.type.startsWith("image/")) return fail("UPLOAD_ERROR", "Only image files are supported", 400);
  if (file.size > maxUploadBytes()) return fail("UPLOAD_ERROR", uploadSizeMessage(), 400);
  assertSafeSubmissionText([file.name]);
  const asset = await uploadToolAsset(ctx.userId ?? GUEST_USERNAME, {
    name: file.name,
    mimeType: file.type,
    bytes: Buffer.from(await file.arrayBuffer()),
  });
  return ok(asset, 201);
}, { auth: false, limiter: "upload" });
