import { verify } from "@node-rs/argon2";
import { Prisma } from "@prisma/client";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { z } from "zod";
import { db } from "@/lib/db";
import { consumeLimit } from "@/lib/rate-limit";
import { slugify } from "@/lib/utils";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const isProduction = process.env.NODE_ENV === "production";
const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const configuredSecret = process.env.NEXTAUTH_SECRET;
if (isProduction && (!configuredSecret || configuredSecret.length < 32)) {
  throw new Error("NEXTAUTH_SECRET must be configured with at least 32 characters in production");
}

async function uniqueUsername(base: string) {
  const root = slugify(base) || "creator";
  let candidate = root.slice(0, 24);
  let suffix = 1;
  while (await db.user.findUnique({ where: { username: candidate }, select: { id: true } })) {
    suffix += 1;
    candidate = `${root.slice(0, 20)}-${suffix}`;
  }
  return candidate;
}

export const authOptions: NextAuthOptions = {
  secret: configuredSecret ?? "forma-development-secret-change-me-32",
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/auth/signin", error: "/auth/error" },
  cookies: {
    sessionToken: {
      name: isProduction ? "__Secure-forma.session-token" : "forma.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProduction,
      },
    },
  },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const email = parsed.data.email.trim().toLowerCase();
        const rate = await consumeLimit(`credentials:${email}`, "auth");
        if (!rate.allowed) return null;
        const user = await db.user.findUnique({ where: { email } });
        if (!user?.passwordHash || user.isSuspended) return null;
        const valid = await verify(user.passwordHash, parsed.data.password);
        if (!valid) return null;
        // Only reveal verification status after the password is correct.
        if (!user.emailVerified) throw new Error("EMAIL_NOT_VERIFIED");
        return {
          id: user.id,
          email: user.email,
          name: user.name ?? user.username,
          image: user.image,
          username: user.username,
          role: user.role,
        };
      },
    }),
    ...(googleEnabled
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          }),
        ]
      : []),
  ],
  callbacks: {
    async jwt({ token, user, account, trigger }) {
      if (account && user) {
        if (account.provider === "credentials") {
          token.id = user.id;
          token.username = user.username ?? "";
          token.role = user.role ?? "USER";
        } else {
          const email = user.email?.toLowerCase();
          if (!email) return token;
          let dbUser = await db.user.findUnique({ where: { email } });
          if (!dbUser) {
            try {
              dbUser = await db.user.create({
                data: {
                  email,
                  name: user.name ?? "Creator",
                  image: user.image,
                  username: await uniqueUsername(user.name ?? email.split("@")[0] ?? "creator"),
                  emailVerified: new Date(),
                  passwordHash: null,
                },
              });
            } catch (error) {
              if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
              dbUser = await db.user.findUnique({ where: { email } });
            }
          }
          if (!dbUser || dbUser.isSuspended) return token;
          token.id = dbUser.id;
          token.username = dbUser.username;
          token.role = dbUser.role;
        }
      }
      if (trigger === "update" && token.id) {
        const refreshed = await db.user.findUnique({
          where: { id: token.id },
          select: { username: true, role: true, name: true, image: true },
        });
        if (refreshed) {
          token.username = refreshed.username;
          token.role = refreshed.role;
          token.name = refreshed.name ?? refreshed.username;
          token.picture = refreshed.image;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.id && token.username && token.role) {
        session.user.id = token.id;
        session.user.username = token.username;
        session.user.role = token.role;
      }
      return session;
    },
  },
};

export const googleAuthEnabled = googleEnabled;
