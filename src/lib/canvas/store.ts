"use client";

import { parseCanvasDoc } from "./doc";
import type { CanvasBoardLocal, CanvasDoc, CanvasVersion, PendingCanvasImport } from "./types";

const PREFIX = "forma.local.";
const BOARDS_KEY = `${PREFIX}canvas.boards`;
const ACTIVE_KEY = `${PREFIX}canvas.active`;
const PENDING_KEY = `${PREFIX}canvas.pending`;
const VERSIONS_PREFIX = `${PREFIX}canvas.versions.`;
const MAX_BOARDS = 60;
const MAX_VERSIONS = 20;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function createLocalBoardId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `board-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createBoardRecord(name: string, doc: CanvasDoc, patch: Partial<CanvasBoardLocal> = {}): CanvasBoardLocal {
  const now = new Date().toISOString();
  return {
    id: createLocalBoardId(),
    name: name.trim().slice(0, 80) || "Untitled board",
    doc,
    thumbnailUrl: null,
    template: doc.template ?? null,
    visibility: "PRIVATE",
    shareToken: null,
    remoteId: null,
    createdAt: now,
    updatedAt: now,
    ...patch,
  };
}

export function readLocalBoards(): CanvasBoardLocal[] {
  const raw = readJson<unknown>(BOARDS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const record = entry as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.name !== "string") return [];
    const doc = parseCanvasDoc(record.doc);
    if (!doc) return [];
    return [{
      id: record.id,
      name: record.name.slice(0, 80),
      doc,
      thumbnailUrl: typeof record.thumbnailUrl === "string" ? record.thumbnailUrl : null,
      template: typeof record.template === "string" ? record.template : null,
      visibility: record.visibility === "PUBLIC" || record.visibility === "UNLISTED" ? record.visibility : "PRIVATE",
      shareToken: typeof record.shareToken === "string" ? record.shareToken : null,
      remoteId: typeof record.remoteId === "string" ? record.remoteId : null,
      createdAt: typeof record.createdAt === "string" ? record.createdAt : new Date().toISOString(),
      updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : new Date().toISOString(),
    } satisfies CanvasBoardLocal];
  }).slice(0, MAX_BOARDS);
}

export function writeLocalBoards(boards: CanvasBoardLocal[]): boolean {
  return writeJson(BOARDS_KEY, boards.slice(0, MAX_BOARDS));
}

export function getLocalBoard(id: string): CanvasBoardLocal | null {
  return readLocalBoards().find((board) => board.id === id) ?? null;
}

export function upsertLocalBoard(board: CanvasBoardLocal): boolean {
  const boards = readLocalBoards();
  const index = boards.findIndex((entry) => entry.id === board.id);
  if (index >= 0) boards[index] = board;
  else boards.unshift(board);
  return writeLocalBoards(boards);
}

export function removeLocalBoard(id: string) {
  writeLocalBoards(readLocalBoards().filter((board) => board.id !== id));
  try {
    window.localStorage.removeItem(`${VERSIONS_PREFIX}${id}`);
  } catch { /* ignore */ }
}

export function readActiveBoardId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function writeActiveBoardId(id: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_KEY, id);
  } catch { /* ignore */ }
}

export function readLocalVersions(boardId: string): CanvasVersion[] {
  const raw = readJson<unknown>(`${VERSIONS_PREFIX}${boardId}`, []);
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const record = entry as Record<string, unknown>;
    const doc = parseCanvasDoc(record.doc);
    if (!doc || typeof record.id !== "string") return [];
    return [{ id: record.id, doc, at: typeof record.at === "string" ? record.at : new Date().toISOString() }];
  });
}

/** Snapshot the previous doc before a destructive composition change. */
export function pushLocalVersion(boardId: string, doc: CanvasDoc): boolean {
  const versions = readLocalVersions(boardId);
  const serialized = JSON.stringify(doc);
  if (versions[0] && JSON.stringify(versions[0].doc) === serialized) return true;
  const version: CanvasVersion = {
    id: createLocalBoardId(),
    doc: JSON.parse(serialized) as CanvasDoc,
    at: new Date().toISOString(),
  };
  return writeJson(`${VERSIONS_PREFIX}${boardId}`, [version, ...versions].slice(0, MAX_VERSIONS));
}

export function writePendingImport(input: PendingCanvasImport): boolean {
  return writeJson(PENDING_KEY, { ...input, createdAt: new Date().toISOString() });
}

export function readPendingImport(): PendingCanvasImport | null {
  const value = readJson<unknown>(PENDING_KEY, null);
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.items)) return null;
  const items = record.items.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const item = entry as Record<string, unknown>;
    if (typeof item.id !== "string" || typeof item.fullUrl !== "string") return [];
    return [{
      id: item.id,
      source: typeof item.source === "string" ? item.source : "community",
      title: typeof item.title === "string" ? item.title : "Reference",
      previewUrl: typeof item.previewUrl === "string" ? item.previewUrl : item.fullUrl,
      fullUrl: item.fullUrl,
      sourceUrl: typeof item.sourceUrl === "string" ? item.sourceUrl : "",
      creator: typeof item.creator === "string" ? item.creator : null,
      license: typeof item.license === "string" ? item.license : null,
      width: typeof item.width === "number" ? item.width : null,
      height: typeof item.height === "number" ? item.height : null,
      color: typeof item.color === "string" ? item.color : null,
    }];
  });
  if (!items.length) return null;
  return {
    boardId: typeof record.boardId === "string" ? record.boardId : undefined,
    boardName: typeof record.boardName === "string" ? record.boardName : undefined,
    items,
    createdAt: typeof record.createdAt === "string" ? record.createdAt : new Date().toISOString(),
  };
}

export function clearPendingImport() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_KEY);
  } catch { /* ignore */ }
}
