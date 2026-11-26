import { getServerEnv } from "@/lib/env";
import { cloudinaryStorage } from "./cloudinary";
import { localStorage } from "./local";
import { s3Storage } from "./s3";
import type { StorageProvider } from "./types";

export function getStorageProvider(): StorageProvider {
  const driver = getServerEnv().STORAGE_DRIVER;
  if (driver === "s3") return s3Storage;
  if (driver === "cloudinary") return cloudinaryStorage;
  return localStorage;
}

export type { SignedUpload, StorageProvider, StoredObject } from "./types";
