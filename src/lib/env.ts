import { z } from "zod";

const serverSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXTAUTH_SECRET: z.string().min(32).optional(),
  NEXTAUTH_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  STORAGE_DRIVER: z.enum(["local", "s3", "cloudinary"]).default("local"),
  LOCAL_STORAGE_DIR: z.string().default(".storage"),
  PUBLIC_UPLOAD_PREFIX: z.string().default("/api/media"),
  S3_REGION: z.string().default("us-east-1"),
  S3_ENDPOINT: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_URL: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.string().default("true"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().default("FORMA <hello@forma.local>"),
  BACKGROUND_REMOVAL_PROVIDER: z.enum(["imgly", "removebg"]).default("imgly"),
  REMOVEBG_API_KEY: z.string().optional(),
  // Global visual discovery providers. Keyless providers stay enabled without
  // configuration; keyed providers only appear in search once a key is present.
  UNSPLASH_ACCESS_KEY: z.string().optional(),
  PEXELS_API_KEY: z.string().optional(),
  OPENVERSE_CLIENT_ID: z.string().optional(),
  OPENVERSE_CLIENT_SECRET: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_IMAGE_MODEL: z.string().default("gpt-image-1"),
  VISUAL_PROVIDER_TIMEOUT_MS: z.coerce.number().int().min(1500).max(20000).default(7000),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | null = null;

/** Server-only. Never import this from a client component. */
export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid server configuration: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  }
  if (process.env.NODE_ENV === "production" && !parsed.data.NEXTAUTH_SECRET) {
    throw new Error("NEXTAUTH_SECRET must be configured in production");
  }
  cached = parsed.data;
  return cached;
}

export const publicAppUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
