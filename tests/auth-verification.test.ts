import { beforeEach, describe, expect, it, vi } from "vitest";

type StoredUser = {
  id: string;
  name: string | null;
  email: string;
  username: string;
  passwordHash: string | null;
  emailVerified: Date | null;
  role: "USER";
  isSuspended: boolean;
};

type StoredToken = {
  id: string;
  email: string;
  tokenHash: string;
  type: "VERIFY_EMAIL" | "RESET_PASSWORD";
  expiresAt: Date;
  createdAt: Date;
  consumedAt: Date | null;
};

type RateLimitResult = { allowed: boolean; remaining: number; resetSeconds: number };

const state = vi.hoisted(() => ({
  users: [] as StoredUser[],
  tokens: [] as StoredToken[],
  nextId: 1,
  sendEmail: vi.fn(async (_to: string, _subject: string, _text: string) => undefined),
  consumeLimit: vi.fn(async (_key: string, _limiter: string): Promise<RateLimitResult> => ({
    allowed: true,
    remaining: 5,
    resetSeconds: 0,
  })),
  hash: vi.fn(async (_password: string, _options: unknown) => "hashed-password"),
  verify: vi.fn(async (_hash: string, _password: string) => true),
}));

vi.mock("@node-rs/argon2", () => ({ hash: state.hash, verify: state.verify }));
vi.mock("@/lib/mailer", () => ({ sendEmail: state.sendEmail }));
vi.mock("@/lib/rate-limit", () => ({ consumeLimit: state.consumeLimit }));

vi.mock("@/lib/db", () => {
  type TokenData = Omit<StoredToken, "id" | "createdAt"> & { createdAt?: Date };
  type CreateUserData = {
    name?: string | null;
    email: string;
    username: string;
    passwordHash?: string | null;
    emailVerified?: Date | null;
    verificationTokens?: { create: TokenData };
  };
  type Where = Record<string, unknown>;

  const tokenOps = {
    create: async ({ data }: { data: TokenData }) => {
      const token: StoredToken = {
        ...data,
        consumedAt: data.consumedAt ?? null,
        id: `token-${state.nextId++}`,
        createdAt: data.createdAt ?? new Date(),
      };
      state.tokens.push(token);
      return token;
    },
    findFirst: async ({ where }: { where: Where }) => {
      const tokenHash = where.tokenHash as string | undefined;
      const type = where.type as StoredToken["type"] | undefined;
      return state.tokens.find((token) => token.tokenHash === tokenHash && token.type === type) ?? null;
    },
    updateMany: async ({ where, data }: { where: Where; data: Partial<StoredToken> }) => {
      let count = 0;
      for (const token of state.tokens) {
        const idMatches = where.id === undefined || token.id === where.id;
        const unconsumed = where.consumedAt === null ? token.consumedAt === null : true;
        const expires = where.expiresAt as { gt?: Date } | undefined;
        const unexpired = !expires?.gt || token.expiresAt > expires.gt;
        if (!idMatches || !unconsumed || !unexpired) continue;
        Object.assign(token, data);
        count += 1;
      }
      return { count };
    },
    delete: async ({ where }: { where: Where }) => {
      const index = state.tokens.findIndex((token) => token.id === where.id);
      if (index >= 0) state.tokens.splice(index, 1);
    },
  };

  const findUserRef = (where: Where) => {
    if (typeof where.email === "string") {
      return state.users.find((user) => user.email === where.email) ?? null;
    }
    if (typeof where.id === "string") {
      return state.users.find((user) => user.id === where.id) ?? null;
    }
    const candidates = Array.isArray(where.OR) ? where.OR : [];
    for (const candidate of candidates) {
      const match = candidate as Where;
      if (typeof match.email === "string") {
        const found = state.users.find((user) => user.email === match.email);
        if (found) return found;
      }
      if (typeof match.username === "string") {
        const found = state.users.find((user) => user.username === match.username);
        if (found) return found;
      }
    }
    return null;
  };

  // Prisma returns detached records; copying prevents test assertions from mutating stored state.
  const findUser = (where: Where) => {
    const found = findUserRef(where);
    return found ? { ...found } : null;
  };

  const userOps = {
    findFirst: async ({ where }: { where: Where }) => findUser(where),
    findUnique: async ({ where }: { where: Where }) => findUser(where),
    create: async ({ data }: { data: CreateUserData }) => {
      const user: StoredUser = {
        id: `user-${state.nextId++}`,
        name: data.name ?? null,
        email: data.email,
        username: data.username,
        passwordHash: data.passwordHash ?? null,
        emailVerified: data.emailVerified ?? null,
        role: "USER",
        isSuspended: false,
      };
      state.users.push(user);
      if (data.verificationTokens?.create) {
        // Prisma derives the email foreign key from the parent User on nested creates.
        await tokenOps.create({ data: { ...data.verificationTokens.create, email: data.email } });
      }
      return user;
    },
    update: async ({ where, data }: { where: Where; data: Partial<StoredUser> }) => {
      const user = findUserRef(where);
      if (!user) throw new Error("USER_NOT_FOUND");
      Object.assign(user, data);
      return user;
    },
    delete: async ({ where }: { where: Where }) => {
      const index = state.users.findIndex((user) => user.id === where.id);
      const deleted = index >= 0 ? state.users[index] : undefined;
      if (index >= 0) state.users.splice(index, 1);
      for (let i = state.tokens.length - 1; i >= 0; i -= 1) {
        if (deleted && state.tokens[i]?.email === deleted.email) state.tokens.splice(i, 1);
      }
    },
  };

  return {
    db: {
      user: userOps,
      verificationToken: tokenOps,
      $transaction: async <T>(callback: (tx: unknown) => Promise<T>) =>
        callback({ user: userOps, verificationToken: tokenOps }),
    },
  };
});

import { authOptions } from "@/lib/auth";
import {
  ConflictError,
  EmailDeliveryError,
  ResendRateLimitError,
  registerAccount,
  resendVerificationEmail,
  verifyEmailAccount,
} from "@/lib/services/auth-service";
import { hashToken } from "@/lib/tokens";

const password = "long-enough-pass";

function tokenFromEmail(callIndex = 0) {
  const call = state.sendEmail.mock.calls[callIndex];
  if (!call) throw new Error("No verification email was sent");
  const match = call[2].match(/https?:\/\/\S+/);
  if (!match) throw new Error("Verification email did not contain a link");
  const token = new URL(match[0]).searchParams.get("token");
  if (!token) throw new Error("Verification link did not contain a token");
  return token;
}

function credentialsAuthorize() {
  const provider = authOptions.providers.find((candidate) => candidate.id === "credentials");
  const authorize = (provider as unknown as {
    options?: { authorize?: (credentials: Record<string, string>, request: unknown) => Promise<unknown> };
  } | undefined)?.options?.authorize;
  if (!authorize) throw new Error("Credentials provider not found");
  return authorize;
}

async function register(email: string, username: string) {
  return registerAccount({ name: "Test User", email, username, password }, "http://localhost:3000");
}

beforeEach(() => {
  state.users.length = 0;
  state.tokens.length = 0;
  state.nextId = 1;
  state.sendEmail.mockReset().mockResolvedValue(undefined);
  state.consumeLimit.mockReset().mockResolvedValue({ allowed: true, remaining: 5, resetSeconds: 0 });
  state.hash.mockReset().mockResolvedValue("hashed-password");
  state.verify.mockReset().mockResolvedValue(true);
});

describe("email verification flow", () => {
  it("registers an unverified user with a hashed, single-use token in the email link", async () => {
    const user = await register("ada@example.com", "ada-studio");

    expect(user).toMatchObject({ email: "ada@example.com", username: "ada-studio", emailSent: true });
    expect(state.users).toHaveLength(1);
    expect(state.users[0]).toMatchObject({ emailVerified: null, passwordHash: "hashed-password" });
    expect(state.tokens).toHaveLength(1);
    expect(state.tokens[0]).toMatchObject({ email: "ada@example.com", type: "VERIFY_EMAIL", consumedAt: null });
    expect(state.sendEmail.mock.calls[0]?.[2]).toContain("http://localhost:3000/auth/verify-email?token=");
    expect(hashToken(tokenFromEmail())).toBe(state.tokens[0]?.tokenHash);
  });

  it("rejects duplicate registrations without sending email", async () => {
    await register("ada@example.com", "ada-studio");
    await expect(register("ada@example.com", "another-handle")).rejects.toBeInstanceOf(ConflictError);
    expect(state.users).toHaveLength(1);
    expect(state.sendEmail).toHaveBeenCalledTimes(1);
  });

  it("rolls back registration if the verification email cannot be delivered", async () => {
    state.sendEmail.mockRejectedValueOnce(new Error("SMTP down"));
    await expect(register("mailfail@example.com", "mailfail")).rejects.toBeInstanceOf(EmailDeliveryError);
    expect(state.users).toHaveLength(0);
    expect(state.tokens).toHaveLength(0);
  });

  it("verifies a valid token, activates the account and rejects reuse", async () => {
    await register("verify@example.com", "verify-user");
    const token = tokenFromEmail();

    const result = await verifyEmailAccount(token);
    expect(result).toEqual({ ok: true, email: "verify@example.com", alreadyVerified: false });
    expect(state.users[0]?.emailVerified).toBeInstanceOf(Date);
    expect(state.tokens[0]?.consumedAt).toBeInstanceOf(Date);
    expect(await verifyEmailAccount(token)).toEqual({ ok: false, reason: "ALREADY_USED" });
  });

  it("rejects an expired token without activating the account", async () => {
    await register("expired@example.com", "expired-user");
    const token = tokenFromEmail();
    state.tokens[0]!.expiresAt = new Date(Date.now() - 60_000);

    await expect(verifyEmailAccount(token)).resolves.toEqual({ ok: false, reason: "EXPIRED_TOKEN" });
    expect(state.users[0]?.emailVerified).toBeNull();
    expect(state.tokens[0]?.consumedAt).toBeNull();
  });

  it("rejects an unknown token", async () => {
    await expect(verifyEmailAccount("not-a-real-token")).resolves.toEqual({ ok: false, reason: "INVALID_TOKEN" });
  });

  it("lets verified users sign in and blocks unverified users with a clear reason", async () => {
    await register("signin@example.com", "signin-user");
    await verifyEmailAccount(tokenFromEmail());

    const authorize = credentialsAuthorize();
    const sessionUser = await authorize({ email: "signin@example.com", password }, {});
    expect(sessionUser).toMatchObject({ email: "signin@example.com", username: "signin-user" });

    state.verify.mockResolvedValueOnce(false);
    await expect(authorize({ email: "signin@example.com", password: "wrong-password-long" }, {})).resolves.toBeNull();

    await register("unverified@example.com", "unverified-user");
    await expect(authorize({ email: "unverified@example.com", password }, {})).rejects.toThrow("EMAIL_NOT_VERIFIED");
  });
});

describe("resend verification", () => {
  it("invalidates the old link, sends a fresh token and keeps the account unverified", async () => {
    await register("resend@example.com", "resend-user");
    const oldToken = tokenFromEmail();
    state.sendEmail.mockClear();

    await expect(resendVerificationEmail("resend@example.com", "http://localhost:3000")).resolves.toEqual({ sent: true });

    expect(state.sendEmail).toHaveBeenCalledTimes(1);
    expect(state.tokens).toHaveLength(2);
    expect(state.tokens[0]?.consumedAt).toBeInstanceOf(Date);
    expect(state.tokens[1]?.consumedAt).toBeNull();
    const newToken = tokenFromEmail();
    expect(newToken).not.toBe(oldToken);
    expect(hashToken(newToken)).toBe(state.tokens[1]?.tokenHash);
    expect(await verifyEmailAccount(oldToken)).toEqual({ ok: false, reason: "ALREADY_USED" });
    expect(state.users[0]?.emailVerified).toBeNull();
  });

  it("does not reveal whether an unknown account exists", async () => {
    await expect(resendVerificationEmail("nobody@example.com", "http://localhost:3000")).resolves.toEqual({ sent: true });
    expect(state.sendEmail).not.toHaveBeenCalled();
    expect(state.tokens).toHaveLength(0);
  });

  it("does not email users who are already verified", async () => {
    await register("done@example.com", "done-user");
    await verifyEmailAccount(tokenFromEmail());
    state.sendEmail.mockClear();

    await resendVerificationEmail("done@example.com", "http://localhost:3000");
    expect(state.sendEmail).not.toHaveBeenCalled();
    expect(state.tokens).toHaveLength(1);
  });

  it("enforces a dedicated rate limit", async () => {
    await register("limited@example.com", "limited-user");
    state.consumeLimit.mockResolvedValueOnce({ allowed: false, remaining: 0, resetSeconds: 45 });

    await expect(resendVerificationEmail("limited@example.com", "http://localhost:3000")).rejects.toBeInstanceOf(ResendRateLimitError);
    expect(state.sendEmail).toHaveBeenCalledTimes(1);
  });
});
