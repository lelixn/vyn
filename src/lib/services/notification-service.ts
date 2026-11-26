import type { NotificationType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";

interface NotifyInput {
  userId: string;
  actorId?: string;
  type: NotificationType;
  postId?: string;
  collectionId?: string;
  commentId?: string;
  data?: Prisma.InputJsonValue;
}

export async function notify(input: NotifyInput) {
  if (input.actorId && input.actorId === input.userId) return null;
  return db.notification.create({ data: { ...input } });
}

export async function listNotifications(userId: string, limit = 40) {
  return db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      actor: { select: { id: true, username: true, name: true, image: true } },
      post: { select: { id: true, title: true, images: { take: 1, orderBy: { position: "asc" as const }, select: { thumbnailUrl: true } } } },
      collection: { select: { id: true, title: true } },
    },
  });
}
