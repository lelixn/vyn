import { describe, expect, it } from "vitest";
import { collectionItemSchema, feedQuerySchema, postCreateSchema, profileSchema, signupSchema } from "@/lib/validation";

describe("request validation", () => {
  it("accepts a valid signup", () => {
    const result = signupSchema.safeParse({ name: "Ada", email: "ada@studio.com", username: "ada_studio", password: "long-enough-pass" });
    expect(result.success).toBe(true);
  });

  it("rejects unsafe usernames", () => {
    const result = signupSchema.safeParse({ name: "Ada", email: "ada@studio.com", username: "bad user!", password: "long-enough-pass" });
    expect(result.success).toBe(false);
  });

  it("reserves the guest identity for anonymous activity", () => {
    expect(signupSchema.safeParse({ name: "Ada", email: "ada@studio.com", username: "guest", password: "long-enough-pass" }).success).toBe(false);
    expect(profileSchema.safeParse({ username: "Guest" }).success).toBe(false);
  });

  it("requires either a post or note in a collection item", () => {
    expect(collectionItemSchema.safeParse({ kind: "IMAGE" }).success).toBe(false);
    expect(collectionItemSchema.safeParse({ kind: "TEXT", note: "Remember this texture" }).success).toBe(true);
  });

  it("bounds feed limits and validates tabs", () => {
    expect(feedQuerySchema.parse({ tab: "latest" }).limit).toBe(24);
    expect(feedQuerySchema.safeParse({ limit: "999", tab: "latest" }).success).toBe(false);
    expect(feedQuerySchema.safeParse({ tab: "random" }).success).toBe(false);
  });

  it("defaults visibility and publish state", () => {
    const parsed = postCreateSchema.parse({ title: "A reference", categoryId: "clh123456789012345678901", tags: [] });
    expect(parsed.visibility).toBe("PUBLIC");
    expect(parsed.publish).toBe(true);
  });
});
