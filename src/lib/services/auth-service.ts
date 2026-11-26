import { hash } from "@node-rs/argon2";
import { Prisma } from "@prisma/client";
import { buildAuthLink, type AuthLinkSource } from "@/lib/auth-links";
import { db } from "@/lib/db";
import { isReservedIdentity } from "@/lib/guest";
import { consumeLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/mailer";
import { generateToken, hashToken, verifyEmailToken, type EmailVerificationResult } from "@/lib/tokens";

const VERIFY_EMAIL_TTL_MINUTES = 24 * 60;
const PASSWORD_OPTIONS = { memoryCost: 19_456, timeCost: 2, outputLen: 32, parallelism: 1 } as const;

export interface SignupInput {
  name: string;
  email: string;
  username: string;
  password: string;
}

export class ConflictError extends Error {}
export class EmailDeliveryError extends Error {}
export class ResendRateLimitError extends Error {}

function verificationTokenData(email: string, raw: string) {
  return {
    email,
    tokenHash: hashToken(raw),
    type: "VERIFY_EMAIL" as const,
    expiresAt: new Date(Date.now() + VERIFY_EMAIL_TTL_MINUTES * 60_000),
  };
}

function verificationMessage(url: string) {
  return [
    "Welcome to FORMA.",
    `Verify your email within 24 hours: ${url}`,
    "If you did not create this account, you can ignore this message.",
  ].join("\n");
}

export async function registerAccount(input: SignupInput, source?: AuthLinkSource) {
  const email = input.email.toLowerCase();
  if (isReservedIdentity(email, input.username)) {
    throw new ConflictError("That email or username is already in use");
  }
  const existing = await db.user.findFirst({
    where: { OR: [{ email }, { username: input.username }] },
    select: { email: true, username: true },
  });
  if (existing) throw new ConflictError("That email or username is already in use");

  const passwordHash = await hash(input.password, PASSWORD_OPTIONS);
  const raw = generateToken();
  const tokenData = verificationTokenData(email, raw);
  // Nested writes derive the email from the parent User, so the FK must not be repeated.
  const nestedTokenData = {
    tokenHash: tokenData.tokenHash,
    type: tokenData.type,
    expiresAt: tokenData.expiresAt,
  };

  try {
    const user = await db.user.create({
      data: {
        name: input.name,
        email,
        username: input.username,
        passwordHash,
        collections: {
          create: {
            title: "Saves",
            description: "Everything you want to come back to.",
            visibility: "PRIVATE",
            isDefault: true,
          },
        },
        verificationTokens: { create: nestedTokenData },
      },
      select: { id: true, email: true, username: true },
    });

    const url = buildAuthLink(source, "/auth/verify-email", { token: raw });
    try {
      await sendEmail(email, "Verify your FORMA account", verificationMessage(url));
    } catch {
      // Never leave an unverified account behind when its activation email fails.
      await db.user.delete({ where: { id: user.id } }).catch(() => undefined);
      throw new EmailDeliveryError("We could not send the verification email. Please try again.");
    }

    return { id: user.id, email: user.email, username: user.username, emailSent: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("That email or username is already in use");
    }
    throw error;
  }
}

export async function verifyEmailAccount(rawToken: string): Promise<EmailVerificationResult> {
  return verifyEmailToken(rawToken);
}

export async function resendVerificationEmail(emailInput: string, source?: AuthLinkSource) {
  const email = emailInput.toLowerCase();
  const limit = await consumeLimit(`verify-resend:${email}`, "resend");
  if (!limit.allowed) {
    throw new ResendRateLimitError("Too many verification emails. Please wait before requesting another.");
  }

  const user = await db.user.findUnique({
    where: { email },
    select: { email: true, emailVerified: true, passwordHash: true },
  });
  // Always return the same result so the endpoint cannot enumerate accounts.
  if (!user || user.emailVerified || !user.passwordHash) return { sent: true };

  const raw = generateToken();
  const created = await db.$transaction(async (tx) => {
    await tx.verificationToken.updateMany({
      where: { email, type: "VERIFY_EMAIL", consumedAt: null },
      data: { consumedAt: new Date() },
    });
    return tx.verificationToken.create({ data: verificationTokenData(email, raw) });
  });

  const url = buildAuthLink(source, "/auth/verify-email", { token: raw });
  try {
    await sendEmail(email, "Your new FORMA verification link", verificationMessage(url));
  } catch {
    await db.verificationToken.delete({ where: { id: created.id } }).catch(() => undefined);
    throw new EmailDeliveryError("We could not send the verification email. Please try again.");
  }

  return { sent: true };
}
