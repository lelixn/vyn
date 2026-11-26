import { promises as fs } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { fail, withApiGuard } from "@/lib/api-response";
import { localObjectPath } from "@/lib/storage/local";

const types: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

export const GET = withApiGuard<{ key: string[] }>(async (_request, _ctx, route) => {
  const { key } = await route.params;
  try {
    const file = await fs.readFile(localObjectPath(key.join("/")));
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": types[path.extname(key.join("/")).toLowerCase()] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return fail("NOT_FOUND", "Image not found", 404);
  }
}, { auth: false, limiter: "api" });
