import { NextRequest } from "next/server";
import { fail, ok, withApiGuard } from "@/lib/api-response";
import { blockedUploadText } from "@/lib/content-safety";
import { resolvePublisherId } from "@/lib/guest";
import { maxUploadBytes, uploadSizeMessage, validateImage } from "@/lib/images/process";
import { listFeed, createPost } from "@/lib/services/post-service";
import { feedQuerySchema, postCreateSchema } from "@/lib/validation";

export const GET = withApiGuard(async (request: NextRequest, ctx) => {
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = feedQuerySchema.safeParse(params);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid feed filters", 400, parsed.error.issues);
  const result = await listFeed(parsed.data, ctx.userId);
  return ok(result);
}, { auth: false });

export const POST = withApiGuard(async (request: NextRequest, ctx) => {
  const form = await request.formData();
  const tagsRaw = form.get("tags");
  const raw = {
    title: form.get("title"),
    description: form.get("description") ?? undefined,
    categoryId: form.get("categoryId"),
    tags: tagsRaw ? String(tagsRaw).split(",").map((tag) => tag.trim()).filter(Boolean) : [],
    visibility: form.get("visibility") ?? "PUBLIC",
    sourceUrl: form.get("sourceUrl") ?? undefined,
    attribution: form.get("attribution") ?? undefined,
    publish: form.get("publish") !== "false",
  };
  const parsed = postCreateSchema.safeParse(raw);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Please check the post details", 400, parsed.error.issues);
  if (!ctx.userId && (!parsed.data.publish || parsed.data.visibility === "PRIVATE")) {
    return fail("VALIDATION_ERROR", "Guest posts must be published publicly or unlisted", 400);
  }

  const files = form.getAll("images").filter((entry): entry is File => entry instanceof File && entry.size > 0);
  if (!files.length) return fail("VALIDATION_ERROR", "Add at least one image", 400);
  if (files.length > 8) return fail("VALIDATION_ERROR", "A post can contain up to 8 images", 400);
  for (const file of files) {
    if (!file.type.startsWith("image/")) return fail("UPLOAD_ERROR", "Only image files are supported", 400);
    if (file.size > maxUploadBytes()) return fail("UPLOAD_ERROR", uploadSizeMessage(), 400);
  }
  const blockedMessage = blockedUploadText([raw.title, raw.description, raw.tags, raw.attribution, files.map((file) => file.name)]);
  if (blockedMessage) return fail("UPLOAD_ERROR", blockedMessage, 400);

  const uploads = await Promise.all(files.map(async (file) => {
    const bytes = Buffer.from(await file.arrayBuffer());
    await validateImage(bytes, file.type);
    return { name: file.name, mimeType: file.type, bytes };
  }));

  const publisherId = await resolvePublisherId(ctx.userId);
  const post = await createPost(publisherId, { ...parsed.data, files: uploads });
  return ok(post, 201);
}, { auth: false, limiter: "publish" });
