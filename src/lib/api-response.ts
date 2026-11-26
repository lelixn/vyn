import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";
import { getServerEnv } from "@/lib/env";
import { logError } from "@/lib/logger";
import { consumeLimit, type LimiterName } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { ImageValidationError } from "@/lib/images/process";
import { BackgroundRemovalUnavailableError } from "@/lib/background-removal";
import { ContentSafetyError } from "@/lib/content-safety";
import { ANON_COOKIE, anonCookieOptions, resolveAnonIdentity } from "@/lib/anon-identity";
import { ForbiddenError, NotFoundError } from "@/lib/services/post-service";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "BAD_REQUEST"
  | "UPLOAD_ERROR"
  | "PROVIDER_UNAVAILABLE"
  | "EMAIL_DELIVERY_FAILED"
  | "INTERNAL_ERROR";

export function ok<T>(data: T, status = 200, headers?: HeadersInit) {
  return NextResponse.json({ data }, { status, headers });
}

export function fail(code: ApiErrorCode, message: string, status: number, details?: unknown) {
  return NextResponse.json({ error: { code, message, details } }, { status });
}

export interface ApiContext {
  requestId: string;
  userId: string | null;
  session: Awaited<ReturnType<typeof getServerSession>>;
}

export interface RouteContext<P = Record<string, string>> {
  params: Promise<P>;
}

type ApiHandler<P> = (
  request: NextRequest,
  ctx: ApiContext,
  route: RouteContext<P>,
) => Promise<NextResponse>;

interface GuardOptions {
  /** `true` requires a session; public routes may still receive a session. */
  auth?: boolean;
  admin?: boolean;
  limiter?: LimiterName;
}

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const expected = new URL(getServerEnv().NEXT_PUBLIC_APP_URL);
    const actual = new URL(origin);
    return actual.origin === expected.origin;
  } catch {
    return false;
  }
}

export function withApiGuard<P = Record<string, string>>(
  handler: ApiHandler<P>,
  options: GuardOptions = {},
) {
  return async (request: NextRequest, route: RouteContext<P>): Promise<NextResponse> => {
    const requestId = crypto.randomUUID();
    const mutating = !["GET", "HEAD", "OPTIONS"].includes(request.method);
    let decorate = (response: NextResponse) => response;

    try {
      if (mutating && !sameOrigin(request)) {
        return fail("FORBIDDEN", "Cross-origin write rejected", 403);
      }

      // Sessions are resolved for every request so public endpoints can still
      // personalize results. Only routes that explicitly opt in require auth.
      const session = await getServerSession(authOptions);
      const userId = session?.user?.id ?? null;
      if (options.auth === true && !userId) {
        return decorate(fail("UNAUTHORIZED", "Sign in to continue", 401));
      }
      if (options.admin && !userId) {
        return decorate(fail("UNAUTHORIZED", "Sign in to continue", 401));
      }
      if (userId && (options.auth === true || options.admin)) {
        const account = await db.user.findUnique({
          where: { id: userId },
          select: { role: true, isSuspended: true },
        });
        if (!account || account.isSuspended) {
          return decorate(fail("UNAUTHORIZED", "Sign in to continue", 401));
        }
        if (options.admin && !["ADMIN", "MODERATOR"].includes(account.role)) {
          return decorate(fail("FORBIDDEN", "Administrator access required", 403));
        }
      }

      const anon = userId ? null : resolveAnonIdentity(request);
      if (anon?.value) {
        const value = anon.value;
        const secure = request.nextUrl.protocol === "https:";
        decorate = (response) => {
          response.cookies.set(ANON_COOKIE, value, anonCookieOptions(secure));
          return response;
        };
      }
      const identity = userId ?? anon!.key;
      const bucket = options.limiter ?? (mutating ? "write" : "api");
      const rate = await consumeLimit(`${bucket}:${identity}`, bucket);
      if (!rate.allowed) {
        return decorate(fail("RATE_LIMITED", "Too many requests. Please try again shortly.", 429, {
          retryAfter: Math.ceil(rate.resetSeconds),
        }));
      }

      const response = await handler(
        request,
        { requestId, userId: session?.user?.id ?? null, session },
        route,
      );
      response.headers.set("X-Request-Id", requestId);
      response.headers.set("X-RateLimit-Remaining", String(rate.remaining));
      return decorate(response);
    } catch (error) {
      logError("api", error, { requestId, path: request.nextUrl.pathname, method: request.method });

      if (error instanceof NotFoundError) return decorate(fail("NOT_FOUND", error.message, 404));
      if (error instanceof ForbiddenError) return decorate(fail("FORBIDDEN", error.message, 403));
      if (error instanceof ImageValidationError) return decorate(fail("UPLOAD_ERROR", error.message, 400));
      if (error instanceof ContentSafetyError) return decorate(fail("UPLOAD_ERROR", error.message, 400));
      if (error instanceof BackgroundRemovalUnavailableError) {
        return decorate(fail("PROVIDER_UNAVAILABLE", error.message, 503));
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return decorate(fail("CONFLICT", "That value is already in use", 409));
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        return decorate(fail("NOT_FOUND", "The requested resource was not found", 404));
      }
      return decorate(fail("INTERNAL_ERROR", "Something went wrong. Please try again.", 500));
    }
  };
}

export async function readJson<T>(request: NextRequest, schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: { issues: unknown[] } } }) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { error: fail("BAD_REQUEST", "Invalid JSON body", 400) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { error: fail("VALIDATION_ERROR", "Please check the submitted fields", 400, parsed.error.issues) };
  }
  return { data: parsed.data as T };
}
