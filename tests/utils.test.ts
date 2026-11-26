import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor, formatCount, isValidHttpUrl, slugify } from "@/lib/utils";

describe("shared utilities", () => {
  it("slugifies editorial titles", () => {
    expect(slugify("Quiet Geometry & Light")).toBe("quiet-geometry-light");
    expect(slugify("  UI/UX  ")).toBe("ui-ux");
  });

  it("round-trips cursors", () => {
    const payload = { createdAt: "2026-01-01T00:00:00.000Z", offset: 24 };
    expect(decodeCursor(encodeCursor(payload))).toEqual(payload);
    expect(decodeCursor("not-a-cursor")).toBeNull();
  });

  it("formats counts compactly", () => {
    expect(formatCount(42)).toBe("42");
    expect(formatCount(2400)).toBe("2.4k");
    expect(formatCount(1_200_000)).toBe("1.2m");
  });

  it("only accepts http(s) URLs", () => {
    expect(isValidHttpUrl("https://forma.dev/a")).toBe(true);
    expect(isValidHttpUrl("javascript:alert(1)")).toBe(false);
  });
});
