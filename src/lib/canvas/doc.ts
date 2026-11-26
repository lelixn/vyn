import { templateById } from "./templates";
import type {
  CanvasDoc,
  CanvasElement,
  CanvasImageElement,
  CanvasShapeElement,
  CanvasTextElement,
} from "./types";

export function createCanvasId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export const DEFAULT_BACKGROUND = "#F7F5F1";

export function createCanvasDoc(templateId = "social-ig-post"): CanvasDoc {
  const template = templateById(templateId) ?? templateById("social-ig-post")!;
  return {
    width: template.width,
    height: template.height,
    background: DEFAULT_BACKGROUND,
    transparent: false,
    template: template.id,
    grid: 0,
    safeArea: template.category === "profile",
    elements: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isHex(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value);
}

function baseElement(value: Record<string, unknown>) {
  if (typeof value.id !== "string" || typeof value.kind !== "string") return null;
  if (typeof value.name !== "string") return null;
  const numbers = ["x", "y", "width", "height", "rotation", "opacity"] as const;
  if (!numbers.every((key) => typeof value[key] === "number" && Number.isFinite(value[key]))) return null;
  if (typeof value.visible !== "boolean") return null;
  return {
    id: value.id,
    name: value.name.slice(0, 100),
    x: value.x as number,
    y: value.y as number,
    width: clampNumber(value.width as number, 1, 20000),
    height: clampNumber(value.height as number, 1, 20000),
    rotation: value.rotation as number,
    opacity: clampNumber(value.opacity as number, 0, 1),
    visible: value.visible,
    locked: value.locked === true,
  };
}

function parseElement(value: unknown): CanvasElement | null {
  if (!isRecord(value)) return null;
  const base = baseElement(value);
  if (!base) return null;
  if (value.kind === "image") {
    if (typeof value.src !== "string" || !/^(?:\/|https?:\/\/)/i.test(value.src)) return null;
    return {
      ...base,
      kind: "image",
      src: value.src,
      remoteUrl: typeof value.remoteUrl === "string" ? value.remoteUrl : null,
      sourceUrl: typeof value.sourceUrl === "string" ? value.sourceUrl : null,
      attribution: typeof value.attribution === "string" ? value.attribution : null,
      source: typeof value.source === "string" ? value.source : null,
      naturalWidth: typeof value.naturalWidth === "number" ? value.naturalWidth : undefined,
      naturalHeight: typeof value.naturalHeight === "number" ? value.naturalHeight : undefined,
      cornerRadius: typeof value.cornerRadius === "number" ? value.cornerRadius : undefined,
      grayscale: value.grayscale === true,
    };
  }
  if (value.kind === "text") {
    return {
      ...base,
      kind: "text",
      text: typeof value.text === "string" ? value.text.slice(0, 5000) : "",
      fontSize: clampNumber(typeof value.fontSize === "number" ? value.fontSize : 48, 4, 500),
      fontFamily: typeof value.fontFamily === "string" ? value.fontFamily : "Inter Variable",
      fontWeight: typeof value.fontWeight === "string" ? value.fontWeight : "500",
      fill: isHex(value.fill) ? value.fill : "#171714",
      align: value.align === "center" || value.align === "right" ? value.align : "left",
      lineHeight: clampNumber(typeof value.lineHeight === "number" ? value.lineHeight : 1.2, 0.5, 4),
      letterSpacing: clampNumber(typeof value.letterSpacing === "number" ? value.letterSpacing : 0, -20, 100),
    };
  }
  if (value.kind === "rect" || value.kind === "ellipse" || value.kind === "line") {
    return {
      ...base,
      kind: value.kind,
      fill: isHex(value.fill) ? value.fill : "#E4573D",
      stroke: isHex(value.stroke) ? value.stroke : undefined,
      strokeWidth: clampNumber(typeof value.strokeWidth === "number" ? value.strokeWidth : 0, 0, 100),
      cornerRadius: typeof value.cornerRadius === "number" ? value.cornerRadius : undefined,
    };
  }
  return null;
}

export function parseCanvasDoc(value: unknown): CanvasDoc | null {
  if (!isRecord(value)) return null;
  if (typeof value.width !== "number" || typeof value.height !== "number") return null;
  const elements = Array.isArray(value.elements)
    ? value.elements.map(parseElement).filter((element): element is CanvasElement => Boolean(element))
    : [];
  return {
    width: Math.round(clampNumber(value.width, 64, 8192)),
    height: Math.round(clampNumber(value.height, 64, 8192)),
    background: isHex(value.background) ? value.background : DEFAULT_BACKGROUND,
    transparent: value.transparent === true,
    template: typeof value.template === "string" ? value.template : null,
    grid: typeof value.grid === "number" ? clampNumber(Math.round(value.grid), 0, 200) : 0,
    safeArea: value.safeArea === true,
    elements: elements.slice(0, 300),
  };
}

export function cloneDoc(doc: CanvasDoc): CanvasDoc {
  return JSON.parse(JSON.stringify(doc)) as CanvasDoc;
}

export interface ImagePlacement {
  x: number;
  y: number;
  maxWidth: number;
  maxHeight: number;
  rotation?: number;
}

export interface ImageElementInput {
  src: string;
  title?: string;
  remoteUrl?: string | null;
  sourceUrl?: string | null;
  attribution?: string | null;
  source?: string | null;
  width?: number | null;
  height?: number | null;
  grayscale?: boolean;
  rotation?: number;
}

export function createImageElement(input: ImageElementInput, placement: ImagePlacement): CanvasImageElement {
  const naturalWidth = input.width && input.width > 0 ? input.width : 1;
  const naturalHeight = input.height && input.height > 0 ? input.height : 1;
  const scale = Math.min(placement.maxWidth / naturalWidth, placement.maxHeight / naturalHeight);
  const width = Math.max(1, naturalWidth * scale);
  const height = Math.max(1, naturalHeight * scale);
  return {
    id: createCanvasId(),
    kind: "image",
    name: (input.title ?? "Image").slice(0, 100),
    x: placement.x + (placement.maxWidth - width) / 2,
    y: placement.y + (placement.maxHeight - height) / 2,
    width,
    height,
    rotation: input.rotation ?? 0,
    opacity: 1,
    visible: true,
    locked: false,
    src: input.src,
    remoteUrl: input.remoteUrl ?? null,
    sourceUrl: input.sourceUrl ?? null,
    attribution: input.attribution ?? null,
    source: input.source ?? null,
    naturalWidth: input.width ?? undefined,
    naturalHeight: input.height ?? undefined,
    grayscale: input.grayscale ?? false,
  };
}

export function createTextElement(input: {
  text: string;
  x: number;
  y: number;
  width: number;
  fontSize?: number;
  fill?: string;
  fontFamily?: string;
  fontWeight?: string;
  align?: CanvasTextElement["align"];
  letterSpacing?: number;
  rotation?: number;
}): CanvasTextElement {
  const fontSize = input.fontSize ?? 64;
  return {
    id: createCanvasId(),
    kind: "text",
    name: input.text.slice(0, 40) || "Text",
    x: input.x,
    y: input.y,
    width: input.width,
    height: Math.round(fontSize * 1.25),
    rotation: input.rotation ?? 0,
    opacity: 1,
    visible: true,
    locked: false,
    text: input.text,
    fontSize,
    fontFamily: input.fontFamily ?? "Inter Variable",
    fontWeight: input.fontWeight ?? "600",
    fill: input.fill ?? "#171714",
    align: input.align ?? "left",
    lineHeight: 1.2,
    letterSpacing: input.letterSpacing ?? 0,
  };
}

export function createShapeElement(input: {
  kind: "rect" | "ellipse" | "line";
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  rotation?: number;
  cornerRadius?: number;
}): CanvasShapeElement {
  return {
    id: createCanvasId(),
    kind: input.kind,
    name: input.kind === "rect" ? "Rectangle" : input.kind === "ellipse" ? "Ellipse" : "Line",
    x: input.x,
    y: input.y,
    width: input.width,
    height: input.height,
    rotation: input.rotation ?? 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: input.fill,
    strokeWidth: 0,
    cornerRadius: input.cornerRadius,
  };
}

export function layerLabel(element: CanvasElement) {
  if (element.kind === "image") return "Image";
  if (element.kind === "text") return "Text";
  if (element.kind === "rect") return "Rectangle";
  if (element.kind === "ellipse") return "Ellipse";
  return "Line";
}

export function duplicateElement(element: CanvasElement): CanvasElement {
  return {
    ...JSON.parse(JSON.stringify(element)),
    id: createCanvasId(),
    name: `${element.name} copy`.slice(0, 100),
    x: element.x + 24,
    y: element.y + 24,
  } as CanvasElement;
}

export function reorderElements(elements: CanvasElement[], id: string, direction: "up" | "down" | "top" | "bottom") {
  const index = elements.findIndex((element) => element.id === id);
  if (index < 0) return elements;
  const next = [...elements];
  const [element] = next.splice(index, 1);
  if (!element) return elements;
  if (direction === "up") next.splice(Math.min(next.length, index + 1), 0, element);
  else if (direction === "down") next.splice(Math.max(0, index - 1), 0, element);
  else if (direction === "top") next.push(element);
  else next.unshift(element);
  return next;
}

/** PDF page size in points, capped so very large canvases stay manageable. */
export function pdfPageSize(width: number, height: number) {
  const maxPoints = 1440;
  const natural = Math.min(width, height) * 0.75;
  const scale = Math.min(0.75, maxPoints / Math.max(width, height), maxPoints / Math.max(1, natural));
  return {
    width: Math.max(72, Math.round(width * scale)),
    height: Math.max(72, Math.round(height * scale)),
  };
}
