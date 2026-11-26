import { promises as fs } from "node:fs";
import path from "node:path";
import { getServerEnv } from "@/lib/env";
import type { StorageProvider, StoredObject } from "./types";

function safeKey(key: string) {
  const normalized = path.normalize(key).replace(/^(\.\.[/\\])+/, "");
  if (normalized.includes("..") || path.isAbsolute(normalized)) throw new Error("Invalid storage key");
  return normalized;
}

export function localObjectPath(key: string) {
  const env = getServerEnv();
  return path.join(process.cwd(), env.LOCAL_STORAGE_DIR, safeKey(key));
}

export const localStorage: StorageProvider = {
  name: "local",
  async putObject(key, bytes, _contentType): Promise<StoredObject> {
    const target = localObjectPath(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, bytes);
    const env = getServerEnv();
    // Storage keys use OS separators, but URLs must always use forward slashes.
    const publicKey = safeKey(key).replace(/\\/g, "/");
    return { key, url: `${env.PUBLIC_UPLOAD_PREFIX}/${publicKey}` };
  },
  async deleteObject(key) {
    await fs.rm(localObjectPath(key), { force: true });
  },
};
