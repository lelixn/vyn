import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, readJson, withApiGuard } from "@/lib/api-response";
import { getServerEnv } from "@/lib/env";
import { uploadToolAsset } from "@/lib/services/upload-service";

const generateSchema = z.object({
  prompt: z.string().trim().min(3).max(800),
  size: z.enum(["1024x1024", "1536x1024", "1024x1536"]).default("1024x1024"),
  quality: z.enum(["low", "medium", "high"]).default("medium"),
});

interface OpenAIImageResponse {
  data?: Array<{ b64_json?: string; url?: string }>;
}

export const POST = withApiGuard(async (request: NextRequest, ctx) => {
  const env = getServerEnv();
  if (!env.OPENAI_API_KEY) {
    return fail("PROVIDER_UNAVAILABLE", "Image generation is not configured. Set OPENAI_API_KEY to enable it.", 503);
  }

  const parsed = await readJson(request, generateSchema);
  if (parsed.error) return parsed.error;

  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.OPENAI_IMAGE_MODEL,
      prompt: parsed.data.prompt,
      size: parsed.data.size,
      n: 1,
      ...(env.OPENAI_IMAGE_MODEL.startsWith("gpt-image") ? { quality: parsed.data.quality } : {}),
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    return fail("PROVIDER_UNAVAILABLE", `The image provider returned ${response.status}. Check the configured key and model.`, 502);
  }

  const payload = await response.json() as OpenAIImageResponse;
  const first = payload.data?.[0];
  let bytes: Buffer | null = null;
  if (first?.b64_json) {
    bytes = Buffer.from(first.b64_json, "base64");
  } else if (first?.url) {
    const image = await fetch(first.url, { cache: "no-store" });
    if (image.ok) bytes = Buffer.from(await image.arrayBuffer());
  }
  if (!bytes?.byteLength) {
    return fail("PROVIDER_UNAVAILABLE", "The image provider did not return an image.", 502);
  }

  const asset = await uploadToolAsset(ctx.userId!, {
    name: `generated-${Date.now()}.png`,
    mimeType: "image/png",
    bytes,
  });
  return ok(asset, 201);
}, { auth: true, limiter: "upload" });
