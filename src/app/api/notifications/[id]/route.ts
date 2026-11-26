import { NextRequest } from "next/server";
import { ok, withApiGuard } from "@/lib/api-response";
import { db } from "@/lib/db";

interface Params { id: string }

export const PATCH = withApiGuard<Params>(async (request: NextRequest, ctx, route) => {
  const { id } = await route.params;
  const all = request.nextUrl.searchParams.get("all") === "true";
  const read = request.nextUrl.searchParams.get("read") !== "false";
  if (all) {
    await db.notification.updateMany({ where: { userId: ctx.userId! }, data: { read } });
  } else {
    await db.notification.updateMany({ where: { id, userId: ctx.userId! }, data: { read } });
  }
  return ok({ updated: true });
}, { auth: true });
