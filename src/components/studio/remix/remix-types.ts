import { clamp, createId } from "../studio-utils";

export type RemixTool = "select" | "text" | "rect" | "circle" | "star";
export type LayerKind = "image" | "text" | "rect" | "circle" | "star";

export interface BaseLayer {
  id: string;
  kind: LayerKind;
  name: string;
  x: number;
  y: number;
  rotation: number;
  opacity: number;
  visible: boolean;
}

export interface ImageLayer extends BaseLayer {
  kind: "image";
  src: string;
  remoteUrl?: string;
  width: number;
  height: number;
}

export interface TextLayer extends BaseLayer {
  kind: "text";
  text: string;
  fontSize: number;
  fill: string;
  width: number;
}

export interface ShapeLayer extends BaseLayer {
  kind: "rect" | "circle" | "star";
  fill: string;
  width: number;
  height: number;
}

export type RemixLayer = ImageLayer | TextLayer | ShapeLayer;
export type LayerPatch = Partial<RemixLayer>;

export interface RemixDoc {
  width: number;
  height: number;
  background: string;
  transparent: boolean;
  layers: RemixLayer[];
}

export interface RemixPreset { id: string; label: string; detail: string; width: number; height: number }

export const REMIX_PRESETS: RemixPreset[] = [
  { id: "square", label: "Square post", detail: "1080 × 1080", width: 1080, height: 1080 },
  { id: "wallpaper", label: "Wallpaper", detail: "1440 × 900", width: 1440, height: 900 },
  { id: "story", label: "Story", detail: "1080 × 1920", width: 1080, height: 1920 },
];

export interface RemixDraft {
  id: string;
  name: string;
  canvas: unknown;
  thumbnailUrl: string | null;
  updatedAt: string;
}

export function createDoc(presetId = "square"): RemixDoc {
  const preset = REMIX_PRESETS.find((entry) => entry.id === presetId) ?? REMIX_PRESETS[0]!;
  return { width: preset.width, height: preset.height, background: "#F7F5F1", transparent: false, layers: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isLayer(value: unknown): value is RemixLayer {
  if (!isRecord(value)) return false;
  const kind = value.kind;
  if (typeof value.id !== "string" || typeof value.name !== "string") return false;
  if (typeof value.x !== "number" || typeof value.y !== "number") return false;
  if (typeof value.rotation !== "number" || typeof value.opacity !== "number" || typeof value.visible !== "boolean") return false;
  if (kind === "image") return typeof value.src === "string" && typeof value.width === "number" && typeof value.height === "number";
  if (kind === "text") return typeof value.text === "string" && typeof value.fontSize === "number" && typeof value.fill === "string" && typeof value.width === "number";
  if (kind === "rect" || kind === "circle" || kind === "star") {
    return typeof value.fill === "string" && typeof value.width === "number" && typeof value.height === "number";
  }
  return false;
}

export function parseDoc(value: unknown): RemixDoc | null {
  if (!isRecord(value)) return null;
  const width = value.width;
  const height = value.height;
  const layers = value.layers ?? value.children;
  if (typeof width !== "number" || typeof height !== "number" || !Array.isArray(layers) || !layers.every(isLayer)) return null;
  return {
    width: clamp(Math.round(width), 64, 4096),
    height: clamp(Math.round(height), 64, 4096),
    background: typeof value.background === "string" ? value.background : "#F7F5F1",
    transparent: value.transparent === true,
    layers: layers.map((layer) => ({ ...layer, id: layer.id || createId() })),
  };
}

export function layerLabel(kind: LayerKind): string {
  return kind === "image" ? "Image" : kind === "text" ? "Text" : kind === "rect" ? "Rectangle" : kind === "circle" ? "Circle" : "Star";
}
