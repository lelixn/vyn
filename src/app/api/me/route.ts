import { NextRequest } from "next/server";
import { ok, readJson, withApiGuard } from "@/lib/api-response";
import { db } from "@/lib/db";
import { updateProfile } from "@/lib/services/user-service";
import { profileSchema } from "@/lib/validation";

export const GET = withApiGuard(async (_request, ctx) => {
  const user = await db.user.findUniqueOrThrow({
    where: { id: ctx.userId! },
    select: {
      id: true,
      email: true,
      username: true,
      name: true,
      image: true,
      bio: true,
      coverImage: true,
      location: true,
      website: true,
      showLikes: true,
      emailVerified: true,
      role: true,
      interests: { select: { categoryId: true, weight: true } },
    },
  });
  return ok(user);
}, { auth: true });

export const PATCH = withApiGuard(async (request: NextRequest, ctx) => {
  const parsed = await readJson(request, profileSchema);
  if (parsed.error) return parsed.error;
  const updated = await updateProfile(ctx.userId!, parsed.data);
  return ok(updated);
}, { auth: true });
