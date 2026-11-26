import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";

/**
 * Anonymous visitors still need a stable rate-limit identity. A signed,
 * HttpOnly cookie prevents trivial `x-forwarded-for` rotation from opening a
 * fresh bucket. The untrusted forwarding header is deliberately not part of
 * the key. No user data or database records are created here.
 */
export const ANON_COOKIE = "forma.anon";
const MAX_AGE = 60 * 60 * 24 * 365;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let ephemeralSecret: string | null = null;
function signingSecret() {
  return getServerEnv().NEXTAUTH_SECRET ?? (ephemeralSecret ??= `${randomUUID()}${randomUUID()}`);
}

function signature(id: string) {
  return createHmac("sha256", signingSecret()).update(id).digest("base64url");
}

export interface AnonIdentity {
  key: string;
  /** Set this cookie value on the response when a visitor has none. */
  value: string | null;
}

export function resolveAnonIdentity(request: NextRequest): AnonIdentity {
  const raw = request.cookies.get(ANON_COOKIE)?.value ?? "";
  const [id, sig, extra] = raw.split(".");
  if (id && sig && !extra && UUID.test(id)) {
    const expected = Buffer.from(signature(id));
    const provided = Buffer.from(sig);
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) {
      return { key: id, value: null };
    }
  }
  const nextId = randomUUID();
  return { key: nextId, value: `${nextId}.${signature(nextId)}` };
}

export function anonCookieOptions(secure: boolean) {
  return { httpOnly: true, sameSite: "lax" as const, maxAge: MAX_AGE, path: "/", secure };
}
