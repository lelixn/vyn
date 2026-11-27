import { getServerEnv } from "@/lib/env";
import { cloudinaryStorage } from "./cloudinary";
import { localStorage } from "./local";
import { s3Storage } from "./s3";
import type { StorageProvider } from "./types";

export function getStorageProvider(): StorageProvider {
  const driver = getServerEnv().STORAGE_DRIVER;
  if (process.env.NODE_ENV === "production" && driver === "local") {
    throw new Error("Local filesystem storage is not allowed in production");
  }
  if (driver === "s3") return s3Storage;
  if (driver === "cloudinary") return cloudinaryStorage;
  return localStorage;
}

export type { SignedUpload, StorageProvider, StoredObject } from "./types";
