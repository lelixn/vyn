import { NextRequest } from "next/server";
import { fail, ok, readJson, withApiGuard } from "@/lib/api-response";
import { verifyEmailAccount } from "@/lib/services/auth-service";
import { verifyEmailSchema } from "@/lib/validation";

export const POST = withApiGuard(async (request: NextRequest) => {
  const parsed = await readJson(request, verifyEmailSchema);
  if (parsed.error) return parsed.error;

  const result = await verifyEmailAccount(parsed.data.token);
  if (!result.ok) {
    if (result.reason === "EXPIRED_TOKEN") {
      return fail("BAD_REQUEST", "This verification link has expired. Request a new one.", 410);
    }
    if (result.reason === "ALREADY_USED") {
      return fail("CONFLICT", "This verification link has already been used. You can sign in now.", 409);
    }
    return fail("BAD_REQUEST", "This verification link is invalid.", 400);
  }

  return ok({ verified: true, alreadyVerified: result.alreadyVerified });
}, { auth: false, limiter: "auth" });
