import { ReportReason, Visibility } from "@prisma/client";
import { z } from "zod";
import { GUEST_USERNAME } from "@/lib/identity";
import { isValidHttpUrl } from "@/lib/utils";

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email().max(200),
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_-]+$/),
  password: z.string().min(10).max(128),
}).refine((value) => value.username.toLowerCase() !== GUEST_USERNAME, {
  message: "That username is reserved",
  path: ["username"],
});

export const verifyEmailSchema = z.object({ token: z.string().trim().min(20).max(200) });

export const resendVerificationSchema = z.object({ email: z.string().trim().email().max(200) });

export const resetRequestSchema = z.object({ email: z.string().trim().email().max(200) });

export const resetConfirmSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(10).max(128),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  bio: z.string().trim().max(500).optional().nullable(),
  location: z.string().trim().max(100).optional().nullable(),
  website: z.string().trim().max(200).optional().nullable().refine((v) => !v || isValidHttpUrl(v), "Enter a valid URL"),
  image: z.string().trim().max(500).optional().nullable(),
  coverImage: z.string().trim().max(500).optional().nullable(),
  showLikes: z.boolean().optional(),
  interests: z.array(z.string().cuid()).max(15).optional(),
}).refine((value) => value.username?.toLowerCase() !== "guest", {
  message: "That username is reserved",
  path: ["username"],
});

export const postCreateSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().max(3000).optional(),
  categoryId: z.string().cuid(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  visibility: z.nativeEnum(Visibility).default(Visibility.PUBLIC),
  sourceUrl: z.string().trim().max(500).optional().refine((v) => !v || isValidHttpUrl(v), "Enter a valid URL"),
  attribution: z.string().trim().max(200).optional(),
  publish: z.boolean().default(true),
});

export const postUpdateSchema = postCreateSchema.partial();

export const collectionCreateSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).optional(),
  visibility: z.nativeEnum(Visibility).default(Visibility.PUBLIC),
  isMoodboard: z.boolean().default(false),
});

export const collectionUpdateSchema = collectionCreateSchema.partial().extend({
  regenerateShareToken: z.boolean().optional(),
});

export const collectionItemSchema = z.object({
  postId: z.string().cuid().optional(),
  imageId: z.string().cuid().optional(),
  note: z.string().trim().max(2000).optional(),
  kind: z.enum(["IMAGE", "TEXT"]).default("IMAGE"),
}).refine((v) => v.kind === "TEXT" ? Boolean(v.note) : Boolean(v.postId || v.imageId), {
  message: "An image item needs a post, and a note needs text",
});

export const reorderSchema = z.object({ orderedIds: z.array(z.string().cuid()).min(1).max(500) });

export const commentSchema = z.object({
  body: z.string().trim().min(1).max(1500),
  parentId: z.string().cuid().optional(),
});

export const reportSchema = z.object({
  postId: z.string().cuid().optional(),
  userId: z.string().cuid().optional(),
  reason: z.nativeEnum(ReportReason),
  details: z.string().trim().max(1000).optional(),
}).refine((v) => Boolean(v.postId || v.userId), { message: "Select what you want to report" });

export const paletteSaveSchema = z.object({
  name: z.string().trim().min(2).max(80),
  colors: z.array(z.object({
    hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    rgb: z.object({ r: z.number().int().min(0).max(255), g: z.number().int().min(0).max(255), b: z.number().int().min(0).max(255) }),
    population: z.number().min(0),
  })).min(3).max(8),
  imageUrl: z.string().max(500).optional(),
  sourcePostId: z.string().max(64).optional(),
});

export const stickerProjectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  sourceImageUrl: z.string().max(500).optional(),
  resultImageUrl: z.string().max(500).optional(),
  settings: z.record(z.string(), z.unknown()),
});

export const remixProjectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  canvas: z.record(z.string(), z.unknown()),
  thumbnailUrl: z.string().max(500).optional(),
});

export const adminUserUpdateSchema = z.object({
  role: z.enum(["USER", "MODERATOR", "ADMIN"]).optional(),
  isSuspended: z.boolean().optional(),
});

export const adminPostUpdateSchema = z.object({
  status: z.enum(["PENDING_REVIEW", "PUBLISHED", "ARCHIVED", "REMOVED"]),
});

export const adminPostQuerySchema = z.object({
  status: z.enum(["DRAFT", "PENDING_REVIEW", "PUBLISHED", "ARCHIVED", "REMOVED"]).optional(),
});

export const adminReportUpdateSchema = z.object({
  status: z.enum(["REVIEWING", "RESOLVED", "DISMISSED"]),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(50),
  description: z.string().trim().max(300).optional(),
  coverImage: z.string().max(500).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export const feedQuerySchema = z.object({
  tab: z.enum(["trending", "latest", "for-you"]).default("latest"),
  category: z.string().max(60).optional(),
  tag: z.string().max(40).optional(),
  q: z.string().trim().max(120).optional(),
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  type: z.enum(["all", "posts", "creators", "collections"]).default("all"),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

export const visualQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(40).optional(),
  orientation: z.enum(["landscape", "portrait", "square"]).optional().or(z.literal("")),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().or(z.literal("")),
  minWidth: z.coerce.number().int().min(0).max(8000).optional(),
  minHeight: z.coerce.number().int().min(0).max(8000).optional(),
  source: z.string().trim().max(30).optional(),
  sort: z.enum(["trending", "popular", "latest", "recommended"]).default("trending"),
  page: z.coerce.number().int().min(1).max(50).default(1),
  perPage: z.coerce.number().int().min(1).max(40).default(24),
});

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const imageSource = z.string().trim().max(1200).refine(
  (value) => value.startsWith("/") || /^https?:\/\//i.test(value),
  "Images must use an uploaded or remote URL",
);

const canvasBase = {
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().max(100).default("Layer"),
  x: z.number().finite().min(-20000).max(20000),
  y: z.number().finite().min(-20000).max(20000),
  width: z.number().finite().min(1).max(20000),
  height: z.number().finite().min(1).max(20000),
  rotation: z.number().finite().min(-360).max(360).default(0),
  opacity: z.number().min(0).max(1).default(1),
  visible: z.boolean().default(true),
  locked: z.boolean().default(false),
};

export const canvasElementSchema = z.discriminatedUnion("kind", [
  z.object({
    ...canvasBase,
    kind: z.literal("image"),
    src: imageSource,
    remoteUrl: z.string().max(1200).optional().nullable(),
    sourceUrl: z.string().max(1200).optional().nullable(),
    attribution: z.string().max(300).optional().nullable(),
    source: z.string().max(40).optional().nullable(),
    naturalWidth: z.number().finite().min(1).max(20000).optional(),
    naturalHeight: z.number().finite().min(1).max(20000).optional(),
    cornerRadius: z.number().min(0).max(500).optional(),
    grayscale: z.boolean().optional(),
  }),
  z.object({
    ...canvasBase,
    kind: z.literal("text"),
    text: z.string().max(5000),
    fontSize: z.number().min(4).max(500),
    fontFamily: z.string().max(80).default("Inter Variable"),
    fontWeight: z.string().max(20).default("500"),
    fill: hexColor,
    align: z.enum(["left", "center", "right"]).default("left"),
    lineHeight: z.number().min(0.5).max(4).default(1.2),
    letterSpacing: z.number().min(-20).max(100).default(0),
  }),
  z.object({
    ...canvasBase,
    kind: z.enum(["rect", "ellipse", "line"]),
    fill: hexColor,
    stroke: hexColor.optional(),
    strokeWidth: z.number().min(0).max(100).default(0),
    cornerRadius: z.number().min(0).max(500).optional(),
  }),
]);

export const canvasDocSchema = z.object({
  width: z.number().int().min(64).max(8192),
  height: z.number().int().min(64).max(8192),
  background: hexColor,
  transparent: z.boolean().optional().default(false),
  template: z.string().max(80).optional().nullable(),
  grid: z.number().int().min(0).max(200).optional().default(0),
  safeArea: z.boolean().optional().default(false),
  elements: z.array(canvasElementSchema).max(300),
});

export const canvasBoardCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  doc: canvasDocSchema,
  thumbnailUrl: z.string().max(1200).optional().nullable(),
  template: z.string().max(80).optional().nullable(),
  visibility: z.enum(["PUBLIC", "UNLISTED", "PRIVATE"]).optional(),
});

export const canvasBoardUpdateSchema = canvasBoardCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "Nothing to update",
);

export const canvasShareSchema = z.object({
  name: z.string().trim().min(1).max(80),
  doc: canvasDocSchema,
  thumbnailUrl: z.string().max(1200).optional().nullable(),
});
