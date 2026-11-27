"use client";

import type Konva from "konva";
import { dataUrlToBlob, downloadBlob, downloadText } from "@/components/studio/studio-utils";
import { parseCanvasDoc, pdfPageSize } from "./doc";
import type { CanvasBoardLocal, CanvasDoc } from "./types";

export type ExportFormat = "png" | "jpeg" | "pdf";

function safeName(name: string) {
  return name.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "vyn-canvas";
}

function stageDataUrl(stage: Konva.Stage, doc: CanvasDoc, mimeType: "image/png" | "image/jpeg") {
  const maxDimension = 4096;
  const world = stage.findOne("#canvas-world");
  const scale = world?.scaleX() ?? 1;
  const pixelRatio = Math.min(2, Math.max(0.5, maxDimension / Math.max(doc.width, doc.height)) / Math.max(scale, 0.05));
  return stage.toDataURL({
    mimeType,
    quality: 0.94,
    pixelRatio,
    ...(world ? {
      x: world.x(),
      y: world.y(),
      width: doc.width * scale,
      height: doc.height * scale,
    } : {}),
  });
}

export async function exportCanvas(stage: Konva.Stage, doc: CanvasDoc, format: ExportFormat, name: string) {
  const base = safeName(name);
  if (format === "png") {
    const dataUrl = stageDataUrl(stage, doc, "image/png");
    downloadBlob(dataUrlToBlob(dataUrl), `${base}.png`);
    return;
  }
  if (format === "jpeg") {
    const dataUrl = stageDataUrl(stage, doc, "image/jpeg");
    downloadBlob(dataUrlToBlob(dataUrl), `${base}.jpg`);
    return;
  }

  const dataUrl = stageDataUrl(stage, doc, "image/jpeg");
  const bytes = new Uint8Array(await dataUrlToBlob(dataUrl).arrayBuffer());
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const image = await pdf.embedJpg(bytes);
  const page = pdfPageSize(doc.width, doc.height);
  const pageRef = pdf.addPage([page.width, page.height]);
  pageRef.drawImage(image, { x: 0, y: 0, width: page.width, height: page.height });
  pdf.setTitle(name.slice(0, 120));
  pdf.setCreator("VYN Canvas");
  const output = await pdf.save();
  downloadBlob(new Blob([output as unknown as BlobPart], { type: "application/pdf" }), `${base}.pdf`);
}

export function canvasThumbnail(stage: Konva.Stage, doc: CanvasDoc) {
  const world = stage.findOne("#canvas-world");
  const scale = world?.scaleX() ?? 1;
  const pixelRatio = Math.max(0.08, Math.min(1, 640 / Math.max(doc.width, doc.height)) / Math.max(scale, 0.05));
  return stage.toDataURL({
    mimeType: "image/jpeg",
    quality: 0.72,
    pixelRatio,
    ...(world ? {
      x: world.x(),
      y: world.y(),
      width: doc.width * scale,
      height: doc.height * scale,
    } : {}),
  });
}

export function exportProject(board: CanvasBoardLocal) {
  downloadText(JSON.stringify({
    format: "vyn-canvas",
    version: 1,
    name: board.name,
    doc: board.doc,
    exportedAt: new Date().toISOString(),
  }, null, 2), `${safeName(board.name)}.vyn.json`, "application/json");
}

export function readProjectFile(text: string): { name: string; doc: CanvasDoc } | null {
  try {
    const parsed = JSON.parse(text) as { format?: string; name?: string; doc?: unknown };
    if (parsed.format !== "vyn-canvas" && parsed.format !== "forma-canvas") return null;
    const doc = parseCanvasDoc(parsed.doc);
    if (!doc) return null;
    return { name: typeof parsed.name === "string" ? parsed.name.slice(0, 80) : "Imported board", doc };
  } catch {
    return null;
  }
}

export function thumbnailFile(dataUrl: string): File {
  const blob = dataUrlToBlob(dataUrl);
  return new File([blob], `canvas-${Date.now()}.jpg`, { type: blob.type });
}
