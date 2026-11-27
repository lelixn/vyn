import { v2 as cloudinary } from "cloudinary";
import { getServerEnv } from "@/lib/env";
import type { StorageProvider, StoredObject } from "./types";

let configured = false;
const CLOUDINARY_FOLDER = "forma";

function ensureConfig() {
  if (configured) return;
  const env = getServerEnv();
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new Error("Cloudinary storage is not configured");
  }
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
}

export const cloudinaryStorage: StorageProvider = {
  name: "cloudinary",
  async putObject(key, bytes, _contentType): Promise<StoredObject> {
    ensureConfig();
    const publicId = key.replace(/\.[^.]+$/, "");
    const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { public_id: publicId, resource_type: "image", folder: CLOUDINARY_FOLDER, overwrite: true },
        (error, uploadResult) => {
          if (error || !uploadResult) reject(error ?? new Error("Cloudinary upload failed"));
          else resolve(uploadResult);
        },
      );
      stream.end(bytes);
    });
    return { key: publicId, url: result.secure_url };
  },
  async deleteObject(key) {
    ensureConfig();
    await cloudinary.uploader.destroy(`${CLOUDINARY_FOLDER}/${key.replace(/\.[^.]+$/, "")}`);
  },
};
