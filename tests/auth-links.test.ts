import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAuthLink } from "@/lib/auth-links";

afterEach(() => vi.unstubAllEnvs());

describe("auth email links", () => {
  it("uses the request origin during local development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXTAUTH_URL", "");

    expect(buildAuthLink({ nextUrl: { origin: "http://localhost:3100" } }, "/auth/verify-email", { token: "abc" }))
      .toBe("http://localhost:3100/auth/verify-email?token=abc");
  });

  it("uses the configured public origin in production, including a base path", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://forma.example/app/");
    vi.stubEnv("NEXTAUTH_URL", "http://internal:3000");

    expect(buildAuthLink({ nextUrl: { origin: "http://internal:3000" } }, "/auth/verify-email", { token: "abc" }))
      .toBe("https://forma.example/app/auth/verify-email?token=abc");
  });

  it("fails fast in production when no public origin is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXTAUTH_URL", "");

    expect(() => buildAuthLink("http://localhost:3000", "/auth/verify-email", { token: "abc" }))
      .toThrow(/NEXT_PUBLIC_APP_URL/);
  });
});
