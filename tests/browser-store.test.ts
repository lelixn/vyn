import { beforeEach, describe, expect, it, vi } from "vitest";

const values = new Map<string, string>();

vi.stubGlobal("window", {
  localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  },
});

import { readLocalItems, writeLocalItems } from "@/lib/browser-store";

describe("browser storage", () => {
  beforeEach(() => values.clear());

  it("scopes local lists to the FORMA prefix", () => {
    expect(writeLocalItems("bookmarks", [{ id: "post_1" }])).toBe(true);
    expect(values.has("forma.local.bookmarks")).toBe(true);
    expect(readLocalItems<{ id: string }>("bookmarks")).toEqual([{ id: "post_1" }]);
  });

  it("ignores malformed stored lists", () => {
    values.set("forma.local.bookmarks", "{not-json");
    expect(readLocalItems("bookmarks")).toEqual([]);
  });
});
