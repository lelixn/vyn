"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/client-api";
import {
  createBoardRecord,
  getLocalBoard,
  pushLocalVersion,
  readActiveBoardId,
  readLocalBoards,
  readLocalVersions,
  readPendingImport,
  removeLocalBoard,
  upsertLocalBoard,
  writeActiveBoardId,
  writeLocalBoards,
  clearPendingImport,
} from "@/lib/canvas/store";
import { cloneDoc, createCanvasDoc, createImageElement, duplicateElement } from "@/lib/canvas/doc";
import { fitDocToTemplate } from "@/lib/canvas/layout";
import { templateById } from "@/lib/canvas/templates";
import type {
  CanvasBoardLocal,
  CanvasBoardSummaryRemote,
  CanvasDoc,
  CanvasElement,
  CanvasImageElement,
  CanvasVersion,
  PendingCanvasImport,
} from "@/lib/canvas/types";

interface RemoteBoardDetail extends CanvasBoardSummaryRemote {
  doc: unknown;
}

function appendAssets(doc: CanvasDoc, items: PendingCanvasImport["items"]): CanvasDoc {
  if (!items.length) return doc;
  const padding = Math.round(Math.min(doc.width, doc.height) * 0.06);
  const count = items.length;
  const columns = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(count))));
  const rows = Math.ceil(count / columns);
  const gap = padding * 0.45;
  const cellW = (doc.width - padding * 2 - gap * (columns - 1)) / columns;
  const cellH = (doc.height - padding * 2 - gap * (rows - 1)) / rows;
  const elements = items.map((item, index) => createImageElement({
    src: item.previewUrl || item.fullUrl,
    title: item.title,
    remoteUrl: item.fullUrl,
    sourceUrl: item.sourceUrl,
    attribution: item.creator && item.license ? `${item.creator} · ${item.license}` : item.creator,
    source: item.source,
    width: item.width,
    height: item.height,
  }, {
    x: padding + (index % columns) * (cellW + gap),
    y: padding + Math.floor(index / columns) * (cellH + gap),
    maxWidth: cellW,
    maxHeight: cellH,
  }));
  return { ...doc, elements: [...doc.elements, ...elements] };
}

export function useCanvasWorkspace({ signedIn, initialBoardId }: { signedIn: boolean; initialBoardId?: string }) {
  const [ready, setReady] = useState(false);
  const [boards, setBoards] = useState<CanvasBoardLocal[]>([]);
  const [cloudBoards, setCloudBoards] = useState<CanvasBoardSummaryRemote[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [name, setName] = useState("Untitled canvas");
  const [doc, setDoc] = useState<CanvasDoc>(() => createCanvasDoc());
  const [history, setHistory] = useState<CanvasDoc[]>([]);
  const [future, setFuture] = useState<CanvasDoc[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remoteId, setRemoteId] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<CanvasBoardLocal["visibility"]>("PRIVATE");
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [versions, setVersions] = useState<CanvasVersion[]>([]);

  const docRef = useRef(doc);
  const nameRef = useRef(name);
  const activeRef = useRef<string | null>(null);
  const remoteRef = useRef<string | null>(null);
  const thumbnailRef = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const savingRef = useRef<Promise<void> | null>(null);
  const initialised = useRef(false);

  useEffect(() => { docRef.current = doc; }, [doc]);
  useEffect(() => { nameRef.current = name; }, [name]);
  useEffect(() => { remoteRef.current = remoteId; }, [remoteId]);
  useEffect(() => { thumbnailRef.current = thumbnailUrl; }, [thumbnailUrl]);
  useEffect(() => { dirtyRef.current = dirty; }, [dirty]);

  const activate = useCallback((board: CanvasBoardLocal) => {
    setActiveId(board.id);
    activeRef.current = board.id;
    setName(board.name);
    nameRef.current = board.name;
    setDoc(board.doc);
    docRef.current = board.doc;
    setRemoteId(board.remoteId);
    remoteRef.current = board.remoteId;
    setVisibility(board.visibility);
    setShareToken(board.shareToken);
    setThumbnailUrl(board.thumbnailUrl);
    thumbnailRef.current = board.thumbnailUrl;
    setHistory([]);
    setFuture([]);
    setDirty(false);
    setSaveState("idle");
    setSavedAt(board.updatedAt);
    setVersions(readLocalVersions(board.id));
    writeActiveBoardId(board.id);
  }, []);

  const persistLocal = useCallback((patch: Partial<CanvasBoardLocal> = {}) => {
    const id = activeRef.current;
    if (!id) return false;
    const boardsNow = readLocalBoards();
    const index = boardsNow.findIndex((board) => board.id === id);
    if (index < 0) return false;
    const current = boardsNow[index]!;
    const next: CanvasBoardLocal = {
      ...current,
      name: nameRef.current,
      doc: docRef.current,
      template: docRef.current.template ?? null,
      thumbnailUrl: thumbnailRef.current,
      remoteId: remoteRef.current,
      visibility,
      shareToken,
      updatedAt: new Date().toISOString(),
      ...patch,
    };
    boardsNow[index] = next;
    const ok = writeLocalBoards(boardsNow);
    if (!ok) {
      setError("Browser storage is full. Export a board or remove an old one.");
      return false;
    }
    setBoards(boardsNow);
    setSavedAt(next.updatedAt);
    setError(null);
    return true;
  }, [shareToken, visibility]);

  const syncRemote = useCallback(async (thumbnailDataUrl?: string) => {
    if (!signedIn) return;
    if (savingRef.current) return savingRef.current;

    const serialized = JSON.stringify(docRef.current);
    const task = (async () => {
      setSaveState("saving");
      let thumb = thumbnailRef.current;
      if (thumbnailDataUrl) {
        const form = new FormData();
        const { thumbnailFile } = await import("@/lib/canvas/export");
        form.append("file", thumbnailFile(thumbnailDataUrl));
        const uploaded = await apiFetch<{ url: string }>("/api/uploads", { method: "POST", body: form });
        thumb = uploaded.url;
        thumbnailRef.current = thumb;
        setThumbnailUrl(thumb);
      }
      const payload = {
        name: nameRef.current,
        doc: docRef.current,
        thumbnailUrl: thumb,
        template: docRef.current.template ?? null,
      };
      let id = remoteRef.current;
      if (id) {
        await apiFetch(`/api/canvas/boards/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
      } else {
        const created = await apiFetch<RemoteBoardDetail>("/api/canvas/boards", { method: "POST", body: JSON.stringify(payload) });
        id = created.id;
        remoteRef.current = id;
        setRemoteId(id);
      }
      persistLocal({ remoteId: id, thumbnailUrl: thumb, updatedAt: new Date().toISOString() });
      if (JSON.stringify(docRef.current) === serialized) {
        setDirty(false);
        setSaveState("saved");
      } else {
        setSaveState("idle");
      }
      setSavedAt(new Date().toISOString());
    })().catch((cause) => {
      setSaveState("error");
      setError(cause instanceof Error ? cause.message : "Cloud save failed");
    });

    savingRef.current = task.finally(() => { savingRef.current = null; });
    return savingRef.current;
  }, [persistLocal, signedIn]);

  useEffect(() => {
    if (initialised.current) return;
    initialised.current = true;

    let localBoards = readLocalBoards();
    if (!localBoards.length) {
      const first = createBoardRecord("Untitled canvas", createCanvasDoc());
      localBoards = [first];
      writeLocalBoards(localBoards);
    }

    const pending = readPendingImport();
    let target = localBoards.find((board) => board.id === initialBoardId)
      ?? localBoards.find((board) => board.id === (pending?.boardId ?? ""))
      ?? localBoards.find((board) => board.id === readActiveBoardId())
      ?? localBoards[0]!;

    if (pending) {
      const updated: CanvasBoardLocal = {
        ...target,
        doc: appendAssets(target.doc, pending.items),
        name: target.name === "Untitled canvas" && pending.boardName ? pending.boardName.slice(0, 80) : target.name,
        updatedAt: new Date().toISOString(),
      };
      target = updated;
      localBoards = localBoards.map((board) => board.id === updated.id ? updated : board);
      writeLocalBoards(localBoards);
      clearPendingImport();
      toast.success(`${pending.items.length} ${pending.items.length === 1 ? "reference" : "references"} added to the canvas`);
    }

    setBoards(localBoards);
    activate(target);
    setReady(true);
  }, [activate, initialBoardId]);

  useEffect(() => {
    if (!ready || !activeId) return;
    const timer = setTimeout(() => { persistLocal(); }, 350);
    return () => clearTimeout(timer);
  }, [doc, name, ready, activeId, persistLocal]);

  useEffect(() => {
    if (!ready || !signedIn || !dirty) return;
    const timer = setTimeout(() => { void syncRemote(); }, 2500);
    return () => clearTimeout(timer);
  }, [doc, name, ready, signedIn, dirty, syncRemote]);

  useEffect(() => {
    if (!signedIn || !ready) { setCloudBoards([]); return; }
    let cancelled = false;
    apiFetch<{ boards: CanvasBoardSummaryRemote[] }>("/api/canvas/boards")
      .then((result) => { if (!cancelled) setCloudBoards(result.boards); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [signedIn, ready]);

  const commit = useCallback((next: CanvasDoc) => {
    const current = docRef.current;
    setHistory((entries) => [...entries.slice(-49), current]);
    setFuture([]);
    docRef.current = next;
    setDoc(next);
    setDirty(true);
  }, []);

  const updateElement = useCallback((id: string, patch: Partial<CanvasElement>) => {
    commit({
      ...docRef.current,
      elements: docRef.current.elements.map((element) => element.id === id ? ({ ...element, ...patch } as CanvasElement) : element),
    });
  }, [commit]);

  const updateElements = useCallback((patches: Array<{ id: string; patch: Partial<CanvasElement> }>) => {
    if (!patches.length) return;
    const byId = new Map(patches.map((entry) => [entry.id, entry.patch]));
    commit({
      ...docRef.current,
      elements: docRef.current.elements.map((element) => {
        const patch = byId.get(element.id);
        return patch ? ({ ...element, ...patch } as CanvasElement) : element;
      }),
    });
  }, [commit]);

  const addElement = useCallback((element: CanvasElement) => {
    commit({ ...docRef.current, elements: [...docRef.current.elements, element] });
  }, [commit]);

  const removeElements = useCallback((ids: string[]) => {
    commit({ ...docRef.current, elements: docRef.current.elements.filter((element) => !ids.includes(element.id)) });
  }, [commit]);

  const duplicateElements = useCallback((ids: string[]) => {
    const additions = docRef.current.elements.filter((element) => ids.includes(element.id)).map(duplicateElement);
    if (!additions.length) return;
    commit({ ...docRef.current, elements: [...docRef.current.elements, ...additions] });
  }, [commit]);

  const reorder = useCallback((id: string, direction: "up" | "down" | "top" | "bottom") => {
    const elements = [...docRef.current.elements];
    const index = elements.findIndex((element) => element.id === id);
    if (index < 0) return;
    const [element] = elements.splice(index, 1);
    if (!element) return;
    if (direction === "up") elements.splice(Math.min(elements.length, index + 1), 0, element);
    else if (direction === "down") elements.splice(Math.max(0, index - 1), 0, element);
    else if (direction === "top") elements.push(element);
    else elements.unshift(element);
    commit({ ...docRef.current, elements });
  }, [commit]);

  const undo = useCallback(() => {
    setHistory((entries) => {
      const previous = entries.at(-1);
      if (!previous) return entries;
      setFuture((next) => [docRef.current, ...next].slice(0, 50));
      docRef.current = previous;
      setDoc(previous);
      setDirty(true);
      return entries.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((entries) => {
      const next = entries[0];
      if (!next) return entries;
      setHistory((previous) => [...previous.slice(-49), docRef.current]);
      docRef.current = next;
      setDoc(next);
      setDirty(true);
      return entries.slice(1);
    });
  }, []);

  const createBoard = useCallback((boardName = "Untitled canvas", initialDoc?: CanvasDoc) => {
    persistLocal();
    const board = createBoardRecord(boardName, initialDoc ?? createCanvasDoc());
    upsertLocalBoard(board);
    setBoards(readLocalBoards());
    activate(board);
    toast.success("New board created");
    return board;
  }, [activate, persistLocal]);

  const selectBoard = useCallback((id: string) => {
    if (id === activeRef.current) return;
    persistLocal();
    const board = getLocalBoard(id);
    if (board) activate(board);
  }, [activate, persistLocal]);

  const openCloudBoard = useCallback(async (id: string) => {
    const existing = readLocalBoards().find((board) => board.remoteId === id);
    if (existing) { activate(existing); return; }
    try {
      const detail = await apiFetch<RemoteBoardDetail>(`/api/canvas/boards/${id}`);
      const parsed = (await import("@/lib/canvas/doc")).parseCanvasDoc(detail.doc);
      if (!parsed) throw new Error("This board could not be read");
      const record = createBoardRecord(detail.name, parsed, {
        id: `remote-${detail.id}`,
        remoteId: detail.id,
        thumbnailUrl: detail.thumbnailUrl,
        visibility: detail.visibility,
        shareToken: detail.shareToken,
        template: detail.template,
        updatedAt: detail.updatedAt,
      });
      upsertLocalBoard(record);
      setBoards(readLocalBoards());
      activate(record);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not open cloud board");
    }
  }, [activate]);

  const renameBoard = useCallback((nextName: string) => {
    const trimmed = nextName.trim().slice(0, 80) || "Untitled canvas";
    setName(trimmed);
    nameRef.current = trimmed;
    setDirty(true);
    persistLocal({ name: trimmed });
  }, [persistLocal]);

  const duplicateBoard = useCallback(() => {
    persistLocal();
    const copy = createBoardRecord(`${nameRef.current} copy`.slice(0, 80), cloneDoc(docRef.current));
    upsertLocalBoard(copy);
    setBoards(readLocalBoards());
    activate(copy);
    toast.success("Board duplicated");
  }, [activate, persistLocal]);

  const deleteBoard = useCallback((id: string) => {
    removeLocalBoard(id);
    const remaining = readLocalBoards();
    if (!remaining.length) {
      const first = createBoardRecord("Untitled canvas", createCanvasDoc());
      writeLocalBoards([first]);
      setBoards([first]);
      activate(first);
      return;
    }
    setBoards(remaining);
    if (id === activeRef.current) activate(remaining[0]!);
  }, [activate]);

  const applyTemplate = useCallback((templateId: string) => {
    const template = templateById(templateId);
    if (!template) return;
    pushLocalVersion(activeRef.current ?? "", docRef.current);
    const next = fitDocToTemplate(docRef.current, template);
    commit(next);
    setVersions(readLocalVersions(activeRef.current ?? ""));
  }, [commit]);

  const restoreVersion = useCallback((versionId: string) => {
    const version = readLocalVersions(activeRef.current ?? "").find((entry) => entry.id === versionId);
    if (!version) return;
    commit(cloneDoc(version.doc));
    toast.success("Version restored");
  }, [commit]);

  const compose = useCallback((nextDoc: CanvasDoc) => {
    pushLocalVersion(activeRef.current ?? "", docRef.current);
    commit(nextDoc);
    setVersions(readLocalVersions(activeRef.current ?? ""));
  }, [commit]);

  const importAssets = useCallback(async (items: PendingCanvasImport["items"], targetBoardId?: string) => {
    if (!items.length) return;
    if (targetBoardId && targetBoardId !== activeRef.current) {
      const local = readLocalBoards().find((board) => board.id === targetBoardId || board.remoteId === targetBoardId);
      if (local) {
        const updated = { ...local, doc: appendAssets(local.doc, items), updatedAt: new Date().toISOString() };
        upsertLocalBoard(updated);
        setBoards(readLocalBoards());
        activate(updated);
      } else {
        const cloud = cloudBoards.find((board) => board.id === targetBoardId);
        if (cloud) await openCloudBoard(cloud.id);
        const active = readLocalBoards().find((board) => board.id === activeRef.current);
        if (active) {
          const updated = { ...active, doc: appendAssets(active.doc, items), updatedAt: new Date().toISOString() };
          upsertLocalBoard(updated);
          setBoards(readLocalBoards());
          activate(updated);
        }
      }
    } else {
      commit(appendAssets(docRef.current, items));
    }
    toast.success(`${items.length} ${items.length === 1 ? "reference" : "references"} added`);
  }, [activate, cloudBoards, commit, openCloudBoard]);

  const addAsset = useCallback((item: PendingCanvasImport["items"][number], point?: { x: number; y: number }) => {
    const canvasDoc = docRef.current;
    const size = Math.min(canvasDoc.width, canvasDoc.height) * 0.45;
    const element = createImageElement({
      src: item.previewUrl || item.fullUrl,
      title: item.title,
      remoteUrl: item.fullUrl,
      sourceUrl: item.sourceUrl,
      attribution: item.creator && item.license ? `${item.creator} · ${item.license}` : item.creator,
      source: item.source,
      width: item.width,
      height: item.height,
    }, {
      x: point?.x ?? (canvasDoc.width - size) / 2,
      y: point?.y ?? (canvasDoc.height - size) / 2,
      maxWidth: size,
      maxHeight: size,
    });
    addElement(element);
    return element;
  }, [addElement]);

  const saveNow = useCallback(async (thumbnailDataUrl?: string) => {
    const saved = persistLocal();
    if (!saved) toast.error("Could not save to this browser");
    else toast.success(signedIn ? "Board saved" : "Board saved on this device");
    if (signedIn) await syncRemote(thumbnailDataUrl);
  }, [persistLocal, signedIn, syncRemote]);

  const share = useCallback(async (nextVisibility: "PUBLIC" | "UNLISTED" = "PUBLIC", thumbnailDataUrl?: string) => {
    if (signedIn) {
      await syncRemote(thumbnailDataUrl);
      let id = remoteRef.current;
      if (!id) {
        await syncRemote(thumbnailDataUrl);
        id = remoteRef.current;
      }
      if (!id) throw new Error("Save the board before sharing it");
      const result = await apiFetch<{ shareToken: string; visibility: CanvasBoardLocal["visibility"] }>(`/api/canvas/boards/${id}/share`, {
        method: "POST",
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      setShareToken(result.shareToken);
      setVisibility(result.visibility);
      persistLocal({ shareToken: result.shareToken, visibility: result.visibility });
      return result.shareToken;
    }

    let thumb = thumbnailRef.current;
    if (thumbnailDataUrl) {
      const form = new FormData();
      const { thumbnailFile } = await import("@/lib/canvas/export");
      form.append("file", thumbnailFile(thumbnailDataUrl));
      const uploaded = await apiFetch<{ url: string }>("/api/uploads", { method: "POST", body: form });
      thumb = uploaded.url;
      setThumbnailUrl(thumb);
      thumbnailRef.current = thumb;
    }
    const result = await apiFetch<{ token: string }>("/api/canvas/share", {
      method: "POST",
      body: JSON.stringify({ name: nameRef.current, doc: docRef.current, thumbnailUrl: thumb }),
    });
    setShareToken(result.token);
    setVisibility("UNLISTED");
    persistLocal({ shareToken: result.token, visibility: "UNLISTED", thumbnailUrl: thumb });
    return result.token;
  }, [persistLocal, signedIn, syncRemote]);

  const unshare = useCallback(async () => {
    if (signedIn && remoteRef.current) {
      await apiFetch(`/api/canvas/boards/${remoteRef.current}/share`, { method: "DELETE" });
    }
    setShareToken(null);
    setVisibility("PRIVATE");
    persistLocal({ shareToken: null, visibility: "PRIVATE" });
  }, [persistLocal, signedIn]);

  const renameFile = useCallback((nextName: string) => {
    renameBoard(nextName);
  }, [renameBoard]);

  const imageElements = useMemo(
    () => doc.elements.filter((element): element is CanvasImageElement => element.kind === "image"),
    [doc.elements],
  );

  return {
    ready,
    boards,
    cloudBoards,
    activeId,
    name,
    doc,
    history,
    future,
    dirty,
    saveState,
    savedAt,
    error,
    remoteId,
    visibility,
    shareToken,
    thumbnailUrl,
    versions,
    canUndo: history.length > 0,
    canRedo: future.length > 0,
    signedIn,
    setDoc: commit,
    updateElement,
    updateElements,
    addElement,
    removeElements,
    duplicateElements,
    reorder,
    undo,
    redo,
    createBoard,
    selectBoard,
    openCloudBoard,
    renameBoard: renameFile,
    duplicateBoard,
    deleteBoard,
    applyTemplate,
    restoreVersion,
    compose,
    importAssets,
    addAsset,
    saveNow,
    share,
    unshare,
    refreshCloud: () => {
      if (!signedIn) return;
      apiFetch<{ boards: CanvasBoardSummaryRemote[] }>("/api/canvas/boards")
        .then((result) => setCloudBoards(result.boards))
        .catch(() => undefined);
    },
    imageElements,
  };
}
