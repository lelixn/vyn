import { NextRequest } from "next/server";
import { fail, ok, readJson, withApiGuard } from "@/lib/api-response";
import { ConflictError, EmailDeliveryError, registerAccount } from "@/lib/services/auth-service";
import { signupSchema } from "@/lib/validation";

export const POST = withApiGuard(async (request: NextRequest) => {
  const parsed = await readJson(request, signupSchema);
  if (parsed.error) return parsed.error;

  try {
    const user = await registerAccount(parsed.data, request);
    return ok({ id: user.id, username: user.username }, 201);
  } catch (error) {
    if (error instanceof ConflictError) return fail("CONFLICT", error.message, 409);
    if (error instanceof EmailDeliveryError) return fail("EMAIL_DELIVERY_FAILED", error.message, 502);
    throw error;
  }
}, { auth: false, limiter: "auth" });
