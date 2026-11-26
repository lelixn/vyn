import type { CanvasDoc, CanvasElement } from "./types";

export type AlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";

export interface ElementPatch { id: string; patch: Partial<CanvasElement> }

function boundsOf(elements: CanvasElement[]) {
  const left = Math.min(...elements.map((element) => element.x));
  const top = Math.min(...elements.map((element) => element.y));
  const right = Math.max(...elements.map((element) => element.x + element.width));
  const bottom = Math.max(...elements.map((element) => element.y + element.height));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export function alignPatches(elements: CanvasElement[], doc: CanvasDoc, ids: string[], mode: AlignMode): ElementPatch[] {
  const selected = elements.filter((element) => ids.includes(element.id));
  if (!selected.length) return [];
  const target = selected.length === 1
    ? { left: 0, top: 0, right: doc.width, bottom: doc.height, width: doc.width, height: doc.height }
    : boundsOf(selected);

  return selected.map((element) => {
    if (mode === "left") return { id: element.id, patch: { x: target.left } };
    if (mode === "right") return { id: element.id, patch: { x: target.right - element.width } };
    if (mode === "center") return { id: element.id, patch: { x: target.left + (target.width - element.width) / 2 } };
    if (mode === "top") return { id: element.id, patch: { y: target.top } };
    if (mode === "bottom") return { id: element.id, patch: { y: target.bottom - element.height } };
    return { id: element.id, patch: { y: target.top + (target.height - element.height) / 2 } };
  });
}

export function distributePatches(elements: CanvasElement[], ids: string[], axis: "horizontal" | "vertical"): ElementPatch[] {
  const selected = elements.filter((element) => ids.includes(element.id));
  if (selected.length < 3) return [];
  const sorted = [...selected].sort((a, b) => axis === "horizontal" ? a.x - b.x : a.y - b.y);
  const bounds = boundsOf(selected);
  const totalSize = sorted.reduce((sum, element) => sum + (axis === "horizontal" ? element.width : element.height), 0);
  const gap = ((axis === "horizontal" ? bounds.width : bounds.height) - totalSize) / (sorted.length - 1);

  let cursor = axis === "horizontal" ? bounds.left : bounds.top;
  return sorted.map((element) => {
    const patch = axis === "horizontal" ? { x: cursor } : { y: cursor };
    cursor += (axis === "horizontal" ? element.width : element.height) + gap;
    return { id: element.id, patch };
  });
}

export function centerInCanvas(element: CanvasElement, doc: CanvasDoc): Partial<CanvasElement> {
  return {
    x: (doc.width - element.width) / 2,
    y: (doc.height - element.height) / 2,
  };
}
