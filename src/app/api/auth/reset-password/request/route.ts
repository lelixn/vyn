import { NextRequest } from "next/server";
import { fail, ok, readJson, withApiGuard } from "@/lib/api-response";
import { buildAuthLink } from "@/lib/auth-links";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/mailer";
import { issueToken } from "@/lib/tokens";
import { resetRequestSchema } from "@/lib/validation";

export const POST = withApiGuard(async (request: NextRequest) => {
  const parsed = await readJson(request, resetRequestSchema);
  if (parsed.error) return parsed.error;
  const email = parsed.data.email.toLowerCase();
  const user = await db.user.findUnique({ where: { email }, select: { email: true } });
  if (user) {
    const token = await issueToken(email, "RESET_PASSWORD", 60);
    const url = buildAuthLink(request, "/auth/reset-password", { token });
    try {
      await sendEmail(email, "Reset your FORMA password", `Reset your password within 60 minutes: ${url}`);
    } catch {
      return fail("EMAIL_DELIVERY_FAILED", "We could not send the reset email. Please try again.", 502);
    }
  }
  return ok({ sent: true });
}, { auth: false, limiter: "auth" });
