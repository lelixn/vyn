import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { GUEST_DISPLAY_NAME, GUEST_USERNAME, isGuestUsername } from "@/lib/identity";

/**
 * Anonymous publishing and reports still need a foreign-key owner. This
 * reserved, non-loginable account keeps the existing relational architecture
 * intact while keeping guest activity separate from real user accounts.
 */
export const GUEST_EMAIL = (process.env.GUEST_USER_EMAIL ?? "guest@forma.local").toLowerCase();

export function isGuestEmail(email?: string | null) {
  return (email ?? "").toLowerCase() === GUEST_EMAIL;
}

export function isReservedIdentity(email: string, username: string) {
  return isGuestEmail(email) || isGuestUsername(username);
}

export async function getGuestUserId() {
  const existing = await db.user.findUnique({ where: { email: GUEST_EMAIL }, select: { id: true } });
  if (existing) return existing.id;

  try {
    const created = await db.user.create({
      data: {
        email: GUEST_EMAIL,
        username: GUEST_USERNAME,
        name: GUEST_DISPLAY_NAME,
        passwordHash: null,
        emailVerified: null,
        isSuspended: true,
        role: "USER",
        collections: {
          create: {
            title: "Guest saves",
            description: "Temporary saved references from anonymous visitors.",
            visibility: "PRIVATE",
            isDefault: true,
          },
        },
      },
      select: { id: true },
    });
    return created.id;
  } catch (error) {
    // A concurrent first request may have created it between find and create.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const user = await db.user.findUnique({ where: { email: GUEST_EMAIL }, select: { id: true } });
      if (user) return user.id;
    }
    throw error;
  }
}

export async function resolvePublisherId(userId: string | null) {
  return userId ?? getGuestUserId();
}
