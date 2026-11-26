import { describe, expect, it } from "vitest";
import { kmeansColors, suggestGradients, toHex, type RGB } from "@/lib/images/palette";

describe("palette clustering", () => {
  it("converts RGB values to uppercase HEX", () => {
    expect(toHex({ r: 228, g: 87, b: 61 })).toBe("#E4573D");
    expect(toHex({ r: 0, g: 0, b: 0 })).toBe("#000000");
  });

  it("finds distinct dominant colours deterministically", () => {
    const samples: RGB[] = [];
    for (let i = 0; i < 60; i += 1) samples.push({ r: 230, g: 50, b: 40 });
    for (let i = 0; i < 30; i += 1) samples.push({ r: 30, g: 110, b: 100 });
    for (let i = 0; i < 10; i += 1) samples.push({ r: 245, g: 240, b: 225 });

    const first = kmeansColors(samples, 3);
    const second = kmeansColors(samples, 3);
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThanOrEqual(2);
    expect(first[0]?.hex).toBe("#E63228");
    expect(first.some((color) => color.hex === "#1E6E64")).toBe(true);
    expect(first[0]!.population).toBeGreaterThan(first[1]!.population);
  });

  it("handles empty input", () => {
    expect(kmeansColors([], 6)).toEqual([]);
  });

  it("suggests gradients from the extracted palette", () => {
    const colors = kmeansColors([{ r: 255, g: 0, b: 0 }, { r: 0, g: 0, b: 255 }], 2);
    const gradients = suggestGradients(colors);
    expect(gradients.length).toBeGreaterThan(0);
    expect(gradients[0]?.css).toContain("linear-gradient");
  });
});
