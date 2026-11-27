import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
export const VERCEL_DEFAULT_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_DIMENSION = 6000;

export function maxUploadBytes() {
  return process.env.VERCEL === "1" && process.env.VERCEL_SUPPORT_LARGE_REQUEST_BODY !== "1"
    ? VERCEL_DEFAULT_UPLOAD_BYTES
    : MAX_UPLOAD_BYTES;
}

export function uploadSizeMessage() {
  return `Images must be ${(maxUploadBytes() / (1024 * 1024)).toFixed(0)} MiB or smaller`;
}

const signatures: Array<{ mime: string; test: (b: Buffer) => boolean }> = [
  { mime: "image/png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/webp", test: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" },
  { mime: "image/gif", test: (b) => b.subarray(0, 6).toString("ascii").startsWith("GIF8") },
  { mime: "image/avif", test: (b) => b.subarray(4, 8).toString("ascii") === "ftyp" && ["avif", "avis"].includes(b.subarray(8, 12).toString("ascii")) },
];

export class ImageValidationError extends Error {}

export function sniffImageMime(bytes: Buffer) {
  return signatures.find((signature) => signature.test(bytes))?.mime ?? null;
}

export async function validateImage(bytes: Buffer, declaredType?: string) {
  if (bytes.byteLength === 0) throw new ImageValidationError("The file is empty");
  if (bytes.byteLength > maxUploadBytes()) throw new ImageValidationError(uploadSizeMessage());

  const mime = sniffImageMime(bytes);
  if (!mime) throw new ImageValidationError("Only PNG, JPEG, WebP, GIF and AVIF images are accepted");
  if (declaredType && declaredType !== mime && declaredType !== "application/octet-stream") {
    throw new ImageValidationError("The file type does not match its contents");
  }

  const metadata = await sharp(bytes, { failOn: "error", limitInputPixels: 80_000_000 }).metadata();
  if (!metadata.width || !metadata.height) throw new ImageValidationError("Image dimensions could not be read");
  if (metadata.width > MAX_DIMENSION || metadata.height > MAX_DIMENSION) {
    throw new ImageValidationError(`Images must be smaller than ${MAX_DIMENSION}px on each side`);
  }
  return { mime, metadata };
}

export interface ProcessedImage {
  original: Buffer;
  thumbnail: Buffer;
  width: number;
  height: number;
  format: string;
  mimeType: string;
  bytes: number;
}

export async function processImage(bytes: Buffer): Promise<ProcessedImage> {
  const { mime, metadata } = await validateImage(bytes);
  const width = metadata.width!;
  const height = metadata.height!;
  const format = metadata.format ?? "png";
  const original = await sharp(bytes)
    .rotate()
    .toFormat(format === "jpeg" ? "jpeg" : (format as "png" | "webp" | "gif" | "avif"), {
      ...(format === "jpeg" ? { quality: 90, mozjpeg: true } : {}),
      ...(format === "webp" ? { quality: 92 } : {}),
    })
    .toBuffer();

  const thumbnail = await sharp(bytes)
    .rotate()
    .resize({ width: 720, height: 720, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 76 })
    .toBuffer();

  return {
    original,
    thumbnail,
    width: metadata.orientation && metadata.orientation > 4 ? height : width,
    height: metadata.orientation && metadata.orientation > 4 ? width : height,
    format,
    mimeType: mime,
    bytes: original.byteLength,
  };
}

export function imageKey(userId: string, filename: string) {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-80);
  const unique = crypto.randomUUID().slice(0, 12);
  return `uploads/${userId}/${unique}-${safe}`;
}
