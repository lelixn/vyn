import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getServerEnv } from "@/lib/env";
import type { SignedUpload, StorageProvider, StoredObject } from "./types";

let client: S3Client | null = null;

function s3() {
  if (client) return client;
  const env = getServerEnv();
  if (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
    throw new Error("S3 storage is not configured");
  }
  client = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT || undefined,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });
  return client;
}

function publicUrl(key: string) {
  const env = getServerEnv();
  if (env.S3_PUBLIC_URL) return `${env.S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
  const base = env.S3_ENDPOINT ? `${env.S3_ENDPOINT.replace(/\/$/, "")}/${env.S3_BUCKET}` : `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com`;
  return `${base}/${key}`;
}

export const s3Storage: StorageProvider = {
  name: "s3",
  async putObject(key, bytes, contentType): Promise<StoredObject> {
    const env = getServerEnv();
    await s3().send(new PutObjectCommand({
      Bucket: env.S3_BUCKET!,
      Key: key,
      Body: bytes,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }));
    return { key, url: publicUrl(key) };
  },
  async deleteObject(key) {
    const env = getServerEnv();
    await s3().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET!, Key: key }));
  },
  async getSignedUploadUrl(key, contentType, expiresSeconds = 300): Promise<SignedUpload> {
    const env = getServerEnv();
    const command = new PutObjectCommand({ Bucket: env.S3_BUCKET!, Key: key, ContentType: contentType });
    const url = await getSignedUrl(s3(), command, { expiresIn: expiresSeconds });
    return { url, fields: {}, method: "PUT" };
  },
};
