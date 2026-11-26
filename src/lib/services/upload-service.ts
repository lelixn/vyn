import type { Image } from "@prisma/client";
import { db } from "@/lib/db";
import { extractPalette } from "@/lib/images/palette";
import { imageKey, processImage } from "@/lib/images/process";
import { getStorageProvider } from "@/lib/storage";

export interface UploadInput {
  name: string;
  bytes: Buffer;
  mimeType: string;
}

export async function uploadPostImages(userId: string, postId: string, uploads: UploadInput[]): Promise<Image[]> {
  const storage = getStorageProvider();
  const writtenKeys: string[] = [];

  try {
    const images: Image[] = [];
    for (let position = 0; position < uploads.length; position += 1) {
      const upload = uploads[position]!;
      const processed = await processImage(upload.bytes);
      const key = imageKey(userId, upload.name);
      const stored = await storage.putObject(key, processed.original, processed.mimeType);
      writtenKeys.push(key);

      const thumbnailKey = `${key}.thumb.webp`;
      const thumbnail = await storage.putObject(thumbnailKey, processed.thumbnail, "image/webp");
      writtenKeys.push(thumbnailKey);

      const palette = position === 0
        ? await extractPalette(processed.thumbnail).catch(() => [])
        : [];

      const image = await db.image.create({
        data: {
          postId,
          storageKey: key,
          url: stored.url,
          thumbnailUrl: thumbnail.url,
          width: processed.width,
          height: processed.height,
          format: processed.format,
          mimeType: processed.mimeType,
          bytes: processed.bytes,
          position,
          palette: palette.length ? JSON.parse(JSON.stringify(palette)) : undefined,
        },
      });
      images.push(image);
    }
    return images;
  } catch (error) {
    await Promise.allSettled(writtenKeys.map((key) => storage.deleteObject(key)));
    throw error;
  }
}

export async function uploadToolAsset(userId: string, upload: UploadInput) {
  const storage = getStorageProvider();
  const processed = await processImage(upload.bytes);
  const key = imageKey(userId, upload.name);
  const stored = await storage.putObject(key, processed.original, processed.mimeType);
  return {
    key,
    url: stored.url,
    width: processed.width,
    height: processed.height,
    mimeType: processed.mimeType,
    bytes: processed.bytes,
  };
}

export async function deleteStoredKeys(keys: string[]) {
  const storage = getStorageProvider();
  await Promise.allSettled(keys.map((key) => storage.deleteObject(key)));
}
