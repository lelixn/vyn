import { createHash, randomBytes } from "node:crypto";
import { Prisma, type TokenType } from "@prisma/client";
import { db } from "@/lib/db";

export type TokenFailureReason = "INVALID_TOKEN" | "EXPIRED_TOKEN" | "ALREADY_USED" | "ACCOUNT_NOT_FOUND";

export type TokenConsumeResult =
  | { ok: true; email: string }
  | { ok: false; reason: TokenFailureReason };

export type EmailVerificationResult =
  | { ok: true; email: string; alreadyVerified: boolean }
  | { ok: false; reason: TokenFailureReason };

/** 256 bits from Node's CSPRNG, encoded URL-safely for email links. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export async function issueToken(email: string, type: TokenType, ttlMinutes = 60) {
  const raw = generateToken();
  await db.verificationToken.create({
    data: {
      email: email.toLowerCase(),
      tokenHash: hashToken(raw),
      type,
      expiresAt: new Date(Date.now() + ttlMinutes * 60_000),
    },
  });
  return raw;
}

async function findAndConsume(tx: Prisma.TransactionClient, raw: string, type: TokenType): Promise<TokenConsumeResult> {
  const now = new Date();
  const token = await tx.verificationToken.findFirst({
    where: { tokenHash: hashToken(raw), type },
  });
  if (!token) return { ok: false, reason: "INVALID_TOKEN" };
  if (token.consumedAt) return { ok: false, reason: "ALREADY_USED" };
  if (token.expiresAt <= now) return { ok: false, reason: "EXPIRED_TOKEN" };

  // The guarded update makes consumption atomic if two requests use the link at once.
  const consumed = await tx.verificationToken.updateMany({
    where: { id: token.id, consumedAt: null, expiresAt: { gt: now } },
    data: { consumedAt: now },
  });
  if (consumed.count !== 1) return { ok: false, reason: "INVALID_TOKEN" };
  return { ok: true, email: token.email };
}

/** Single-use, expiry-aware consumption used by password reset and verification. */
export async function consumeToken(raw: string, type: TokenType): Promise<TokenConsumeResult> {
  return db.$transaction((tx) => findAndConsume(tx, raw, type));
}

/** Consumes a verification token and activates the matching account atomically. */
export async function verifyEmailToken(raw: string): Promise<EmailVerificationResult> {
  return db.$transaction(async (tx) => {
    const result = await findAndConsume(tx, raw, "VERIFY_EMAIL");
    if (!result.ok) return result;

    const user = await tx.user.findUnique({
      where: { email: result.email },
      select: { emailVerified: true },
    });
    if (!user) return { ok: false, reason: "ACCOUNT_NOT_FOUND" };

    await tx.user.update({
      where: { email: result.email },
      data: { emailVerified: new Date() },
    });
    return { ok: true, email: result.email, alreadyVerified: Boolean(user.emailVerified) };
  });
}
