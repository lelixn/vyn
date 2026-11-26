import { NextRequest } from "next/server";
import { fail, ok, readJson, withApiGuard } from "@/lib/api-response";
import { EmailDeliveryError, ResendRateLimitError, resendVerificationEmail } from "@/lib/services/auth-service";
import { resendVerificationSchema } from "@/lib/validation";

export const POST = withApiGuard(async (request: NextRequest) => {
  const parsed = await readJson(request, resendVerificationSchema);
  if (parsed.error) return parsed.error;

  try {
    await resendVerificationEmail(parsed.data.email, request);
    return ok({ sent: true });
  } catch (error) {
    if (error instanceof ResendRateLimitError) return fail("RATE_LIMITED", error.message, 429);
    if (error instanceof EmailDeliveryError) return fail("EMAIL_DELIVERY_FAILED", error.message, 502);
    throw error;
  }
}, { auth: false, limiter: "auth" });
