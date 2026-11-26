export type CanvasElementKind = "image" | "text" | "rect" | "ellipse" | "line";

export interface CanvasElementBase {
  id: string;
  kind: CanvasElementKind;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
}

export interface CanvasImageElement extends CanvasElementBase {
  kind: "image";
  src: string;
  remoteUrl?: string | null;
  sourceUrl?: string | null;
  attribution?: string | null;
  source?: string | null;
  naturalWidth?: number;
  naturalHeight?: number;
  cornerRadius?: number;
  grayscale?: boolean;
}

export interface CanvasTextElement extends CanvasElementBase {
  kind: "text";
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  fill: string;
  align: "left" | "center" | "right";
  lineHeight: number;
  letterSpacing: number;
}

export interface CanvasShapeElement extends CanvasElementBase {
  kind: "rect" | "ellipse" | "line";
  fill: string;
  stroke?: string;
  strokeWidth: number;
  cornerRadius?: number;
}

export type CanvasElement = CanvasImageElement | CanvasTextElement | CanvasShapeElement;

export interface CanvasDoc {
  width: number;
  height: number;
  background: string;
  transparent?: boolean;
  template?: string | null;
  grid?: number;
  safeArea?: boolean;
  elements: CanvasElement[];
}

export type TemplateCategory = "wallpaper" | "profile" | "social" | "device" | "custom";

export interface CanvasTemplate {
  id: string;
  label: string;
  category: TemplateCategory;
  width: number;
  height: number;
  detail: string;
  frame?: "phone" | "laptop" | "desktop" | "tablet";
  safeArea?: { x: number; y: number; width: number; height: number };
}

export interface CanvasBoardLocal {
  id: string;
  name: string;
  doc: CanvasDoc;
  thumbnailUrl: string | null;
  template: string | null;
  visibility: "PRIVATE" | "PUBLIC" | "UNLISTED";
  shareToken: string | null;
  remoteId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CanvasVersion {
  id: string;
  doc: CanvasDoc;
  at: string;
}

export interface PendingCanvasImport {
  boardId?: string;
  boardName?: string;
  items: Array<{
    id: string;
    source: string;
    title: string;
    previewUrl: string;
    fullUrl: string;
    sourceUrl: string;
    creator: string | null;
    license: string | null;
    width: number | null;
    height: number | null;
    color: string | null;
  }>;
  createdAt: string;
}

export interface CanvasBoardSummaryRemote {
  id: string;
  name: string;
  thumbnailUrl: string | null;
  visibility: "PRIVATE" | "PUBLIC" | "UNLISTED";
  shareToken: string;
  template: string | null;
  updatedAt: string;
  createdAt: string;
}
