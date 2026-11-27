import { NextRequest, NextResponse } from "next/server";
import { fail, withApiGuard } from "@/lib/api-response";
import { removeBackground } from "@/lib/background-removal";
import { maxUploadBytes, uploadSizeMessage, validateImage } from "@/lib/images/process";

export const runtime = "nodejs";
export const maxDuration = 120;

export const POST = withApiGuard(async (request: NextRequest) => {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return fail("VALIDATION_ERROR", "Choose an image first", 400);
  if (!file.type.startsWith("image/")) return fail("UPLOAD_ERROR", "Only image files are supported", 400);
  if (file.size > maxUploadBytes()) return fail("UPLOAD_ERROR", uploadSizeMessage(), 400);
  const bytes = Buffer.from(await file.arrayBuffer());
  await validateImage(bytes, file.type);
  const output = await removeBackground(bytes, file.name);
  return new NextResponse(new Uint8Array(output), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
      "Content-Length": String(output.byteLength),
    },
  });
}, { auth: false, limiter: "upload" });
