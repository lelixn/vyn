import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getServerSession = vi.hoisted(() => vi.fn());
const findUser = vi.hoisted(() => vi.fn());
vi.mock("next-auth", () => ({ getServerSession }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: findUser } } }));

import { ok, withApiGuard } from "@/lib/api-response";

const route = { params: Promise.resolve({}) };

describe("API guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getServerSession.mockResolvedValue(null);
    findUser.mockResolvedValue({ role: "USER", isSuspended: false });
  });

  it("rejects cross-origin writes", async () => {
    const guarded = withApiGuard(async () => ok("never"), { auth: false });
    const request = new NextRequest("http://localhost:3000/api/posts", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    const response = await guarded(request, route);
    expect(response.status).toBe(403);
  });

  it("rejects writes without an Origin header", async () => {
    const guarded = withApiGuard(async () => ok("never"), { auth: false });
    const request = new NextRequest("http://localhost:3000/api/posts", { method: "POST" });
    expect((await guarded(request, route)).status).toBe(403);
  });

  it("allows same-origin public writes and attaches a request id", async () => {
    let seenUserId: string | null = "unset";
    const guarded = withApiGuard(async (_request, ctx) => {
      seenUserId = ctx.userId;
      return ok({ created: true });
    }, { auth: false });
    const request = new NextRequest("http://localhost:3000/api/posts", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
    });
    const response = await guarded(request, route);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBeTruthy();
    expect(seenUserId).toBeNull();
    expect(await response.json()).toEqual({ data: { created: true } });
  });

  it("allows anonymous visitors on public routes by default", async () => {
    let seenUserId: string | null = "unset";
    const guarded = withApiGuard(async (_request, ctx) => {
      seenUserId = ctx.userId;
      return ok("public");
    });
    const response = await guarded(new NextRequest("http://localhost:3000/api/posts"), route);
    expect(response.status).toBe(200);
    expect(seenUserId).toBeNull();
  });

  it("keeps a stable signed identity for anonymous rate limits", async () => {
    const guarded = withApiGuard(async () => ok("public"));
    const first = await guarded(new NextRequest("http://localhost:3000/api/posts"), route);
    const cookie = first.cookies.get("forma.anon")?.value;
    expect(cookie).toMatch(/^[0-9a-f-]{36}\./);

    const second = await guarded(new NextRequest("http://localhost:3000/api/posts", {
      headers: { cookie: `forma.anon=${cookie}` },
    }), route);
    expect(second.cookies.get("forma.anon")?.value).toBeUndefined();
  });

  it("does not let a rotated forwarding header reset the anonymous identity", async () => {
    const guarded = withApiGuard(async () => ok("public"));
    const first = await guarded(new NextRequest("http://localhost:3000/api/posts"), route);
    const cookie = first.cookies.get("forma.anon")?.value;
    const second = await guarded(new NextRequest("http://localhost:3000/api/posts", {
      headers: { cookie: `forma.anon=${cookie}`, "x-forwarded-for": "203.0.113.9" },
    }), route);
    expect(second.cookies.get("forma.anon")?.value).toBeUndefined();
  });

  it("ignores forged anonymous identities", async () => {
    const guarded = withApiGuard(async () => ok("public"));
    const response = await guarded(new NextRequest("http://localhost:3000/api/posts", {
      headers: { cookie: "forma.anon=00000000-0000-4000-8000-000000000000.forged" },
    }), route);
    expect(response.cookies.get("forma.anon")?.value).toMatch(/\.[A-Za-z0-9_-]+$/);
  });

  it("requires a session only when explicitly protected", async () => {
    const guarded = withApiGuard(async () => ok("never"), { auth: true });
    const response = await guarded(new NextRequest("http://localhost:3000/api/me"), route);
    expect(response.status).toBe(401);
  });

  it("passes a signed-in session to public routes for personalization", async () => {
    getServerSession.mockResolvedValue({ user: { id: "user_1", role: "USER" } });
    let seenUserId: string | null = null;
    const guarded = withApiGuard(async (_request, ctx) => {
      seenUserId = ctx.userId;
      return ok("personalized");
    }, { auth: false });
    const response = await guarded(new NextRequest("http://localhost:3000/api/posts"), route);
    expect(response.status).toBe(200);
    expect(seenUserId).toBe("user_1");
  });

  it("keeps admin routes limited to privileged sessions", async () => {
    const guarded = withApiGuard(async () => ok("admin"), { admin: true });
    getServerSession.mockResolvedValue({ user: { id: "user_1", role: "USER" } });
    expect((await guarded(new NextRequest("http://localhost:3000/api/admin/stats"), route)).status).toBe(403);

    findUser.mockResolvedValue({ role: "ADMIN", isSuspended: false });
    getServerSession.mockResolvedValue({ user: { id: "admin_1", role: "ADMIN" } });
    expect((await guarded(new NextRequest("http://localhost:3000/api/admin/stats"), route)).status).toBe(200);
  });
});
