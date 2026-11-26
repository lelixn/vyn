export interface PaletteColor {
  hex: string;
  rgb: { r: number; g: number; b: number };
  population: number;
}

export interface PaletteGradient {
  from: string;
  to: string;
  css: string;
}

export interface PaletteResult {
  colors: PaletteColor[];
  gradients: PaletteGradient[];
  dimensions: { width: number; height: number };
  sourcePostId?: string;
}

export interface SavedPalette {
  id: string;
  name: string;
  colors: unknown;
  imageUrl: string | null;
  createdAt: string;
}

function isPaletteColor(value: unknown): value is PaletteColor {
  if (typeof value !== "object" || value === null) return false;
  const color = value as Record<string, unknown>;
  const rgb = color.rgb;
  if (typeof color.hex !== "string" || !/^#[0-9a-fA-F]{6}$/.test(color.hex)) return false;
  if (typeof rgb !== "object" || rgb === null) return false;
  const channels = rgb as Record<string, unknown>;
  return typeof channels.r === "number" && typeof channels.g === "number" && typeof channels.b === "number" && typeof color.population === "number";
}

export function asPaletteColors(value: unknown): PaletteColor[] | null {
  if (!Array.isArray(value) || !value.every(isPaletteColor)) return null;
  return value;
}

export function gradientsFromColors(colors: PaletteColor[]): PaletteGradient[] {
  if (colors.length < 2) return [];
  const pairs: Array<[number, number]> = [[0, 1], [1, colors.length - 1], [0, colors.length - 1]];
  const seen = new Set<string>();
  return pairs.flatMap(([fromIndex, toIndex]) => {
    const key = `${fromIndex}-${toIndex}`;
    if (fromIndex === toIndex || seen.has(key)) return [];
    seen.add(key);
    const from = colors[fromIndex]?.hex;
    const to = colors[toIndex]?.hex;
    return from && to ? [{ from, to, css: `linear-gradient(135deg, ${from}, ${to})` }] : [];
  });
}

export function paletteCss(result: PaletteResult, name: string): string {
  const variables = result.colors.map((color, index) => `  --palette-${index + 1}: ${color.hex};`).join("\n");
  const gradients = result.gradients.map((gradient, index) => `  --palette-gradient-${index + 1}: ${gradient.css};`).join("\n");
  return `/* ${name} · FORMA */\n:root {\n${variables}${gradients ? `\n${gradients}` : ""}\n}\n`;
}
