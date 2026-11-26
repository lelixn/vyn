import { hash } from "@node-rs/argon2";
import { NextRequest } from "next/server";
import { fail, ok, readJson, withApiGuard } from "@/lib/api-response";
import { db } from "@/lib/db";
import { consumeToken } from "@/lib/tokens";
import { resetConfirmSchema } from "@/lib/validation";

export const POST = withApiGuard(async (request: NextRequest) => {
  const parsed = await readJson(request, resetConfirmSchema);
  if (parsed.error) return parsed.error;
  const token = await consumeToken(parsed.data.token, "RESET_PASSWORD");
  if (!token.ok) {
    const message = token.reason === "EXPIRED_TOKEN"
      ? "This reset link has expired. Request a new one."
      : token.reason === "ALREADY_USED"
        ? "This reset link has already been used."
        : "This reset link is invalid or has expired";
    return fail("BAD_REQUEST", message, 400);
  }
  const passwordHash = await hash(parsed.data.password, {
    memoryCost: 19_456,
    timeCost: 2,
    outputLen: 32,
    parallelism: 1,
  });
  await db.user.update({ where: { email: token.email }, data: { passwordHash } });
  return ok({ reset: true });
}, { auth: false, limiter: "auth" });
