import { clamp } from "../studio-utils";

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type DecorationKind = "none" | "circle" | "star" | "heart";
export type BorderMode = "white" | "black" | "custom";

export interface StickerSettings {
  borderMode: BorderMode;
  borderColor: string;
  borderWidth: number;
  shadowEnabled: boolean;
  shadowBlur: number;
  shadowOpacity: number;
  rotation: number;
  text: string;
  textColor: string;
  fontSize: number;
  decoration: DecorationKind;
  decorationColor: string;
  crop: CropRect;
}

export const DEFAULT_STICKER_SETTINGS: StickerSettings = {
  borderMode: "white",
  borderColor: "#FFFFFF",
  borderWidth: 8,
  shadowEnabled: true,
  shadowBlur: 18,
  shadowOpacity: 0.35,
  rotation: 0,
  text: "",
  textColor: "#FFFFFF",
  fontSize: 6,
  decoration: "none",
  decorationColor: "#E4573D",
  crop: { x: 0, y: 0, width: 100, height: 100 },
};

export function borderColorOf(settings: StickerSettings): string {
  return settings.borderMode === "custom" ? settings.borderColor : settings.borderMode === "black" ? "#111111" : "#FFFFFF";
}

export function cropPixels(crop: CropRect, width: number, height: number): CropRect {
  const x = clamp(Math.round((crop.x / 100) * width), 0, Math.max(0, width - 1));
  const y = clamp(Math.round((crop.y / 100) * height), 0, Math.max(0, height - 1));
  return {
    x,
    y,
    width: clamp(Math.round((crop.width / 100) * width), 1, width - x),
    height: clamp(Math.round((crop.height / 100) * height), 1, height - y),
  };
}

export function clampCropNext(current: CropRect, patch: Partial<CropRect>): CropRect {
  const width = clamp(patch.width ?? current.width, 1, 100);
  const height = clamp(patch.height ?? current.height, 1, 100);
  const x = clamp(patch.x ?? current.x, 0, 100 - width);
  const y = clamp(patch.y ?? current.y, 0, 100 - height);
  return { x, y, width, height };
}
