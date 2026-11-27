import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSource(relativePath: string) {
  return readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

describe("VYN visual identity", () => {
  const styles = readSource("src/app/globals.css");
  const layout = readSource("src/app/layout.tsx");
  const manifest = readSource("src/app/manifest.ts");
  const docs = readSource("docs/DESIGN_SYSTEM.md");

  it("restores the original light design tokens", () => {
    expect(styles).toContain("--canvas: #f7f5f1;");
    expect(styles).toContain("--ink: #171714;");
    expect(styles).toContain("--signal: #e4573d;");
    expect(styles).toContain("--sea: #1f6f63;");
    expect(styles).toContain("--gold: #b8893b;");
  });

  it("restores the original dark design tokens", () => {
    expect(styles).toContain("--canvas: #0e0e0c;");
    expect(styles).toContain("--ink: #f5f2ec;");
    expect(styles).toContain("--signal: #ff6b4a;");
    expect(styles).toContain("--sea: #6fc7b4;");
    expect(styles).toContain("--gold: #e3b765;");
  });

  it("keeps browser chrome and PWA metadata on brand", () => {
    expect(layout).toContain('color: "#F7F5F1"');
    expect(layout).toContain('color: "#0E0E0C"');
    expect(manifest).toContain('background_color: "#F7F5F1"');
    expect(manifest).toContain('theme_color: "#E4573D"');
  });

  it("documents the restored palette", () => {
    expect(docs).toContain("| `canvas` | `#F7F5F1` | `#0E0E0C` |");
    expect(docs).toContain("| `signal` | `#E4573D` | `#FF6B4A` |");
    expect(docs).toContain("| `sea` | `#1F6F63` | `#6FC7B4` |");
    expect(docs).toContain("| `gold` | `#B8893B` | `#E3B765` |");
  });
});
