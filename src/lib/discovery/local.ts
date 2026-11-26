"use client";

import { useCallback, useEffect, useState } from "react";
import { readLocalItems, writeLocalItems } from "@/lib/browser-store";
import type { LocalVisualSave, VisualItem } from "@/types/visual";

function toSave(item: VisualItem, timestamp = new Date().toISOString()): LocalVisualSave {
  return {
    id: item.id,
    title: item.title,
    thumbnailUrl: item.thumbnailUrl,
    fullUrl: item.fullUrl,
    source: item.source,
    sourceUrl: item.sourceUrl,
    creator: item.creator,
    license: item.license,
    width: item.width,
    height: item.height,
    color: item.color,
    savedAt: timestamp,
  };
}

function useLocalVisualList(key: string, max: number) {
  const [items, setItems] = useState<LocalVisualSave[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = () => setItems(readLocalItems<LocalVisualSave>(key).slice(0, max));
    load();
    setReady(true);
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [key, max]);

  const persist = useCallback((next: LocalVisualSave[]) => {
    const saved = writeLocalItems(key, next.slice(0, max));
    setItems(saved ? next.slice(0, max) : readLocalItems<LocalVisualSave>(key).slice(0, max));
    return saved;
  }, [key, max]);

  return { items, ready, persist };
}

export function useLocalVisualSaves() {
  const store = useLocalVisualList("visuals", 200);
  const has = useCallback((id: string) => store.items.some((item) => item.id === id), [store.items]);
  const toggle = useCallback((item: VisualItem) => {
    if (has(item.id)) {
      return { saved: false, ok: store.persist(store.items.filter((entry) => entry.id !== item.id)) };
    }
    return { saved: true, ok: store.persist([toSave(item), ...store.items]) };
  }, [has, store]);
  return { ...store, has, toggle };
}

export function useRecentlyViewed() {
  const store = useLocalVisualList("viewed", 24);
  const record = useCallback((item: VisualItem) => {
    const next = [toSave(item), ...store.items.filter((entry) => entry.id !== item.id)];
    store.persist(next);
  }, [store]);
  return { ...store, record };
}

interface SearchHistoryEntry { id: string; query: string; at: string }

export function readSearchHistory(): string[] {
  return readLocalItems<SearchHistoryEntry>("searches").map((entry) => entry.query).filter(Boolean).slice(0, 10);
}

export function pushSearchHistory(query: string) {
  const trimmed = query.trim().slice(0, 120);
  if (trimmed.length < 2) return;
  const entries = readLocalItems<SearchHistoryEntry>("searches")
    .filter((entry) => entry.query.toLowerCase() !== trimmed.toLowerCase());
  writeLocalItems<SearchHistoryEntry>("searches", [
    { id: trimmed.toLowerCase(), query: trimmed, at: new Date().toISOString() },
    ...entries,
  ].slice(0, 10));
}

export function toCanvasAsset(item: VisualItem) {
  return {
    id: item.id,
    source: item.source,
    title: item.title,
    previewUrl: item.previewUrl,
    fullUrl: item.fullUrl,
    sourceUrl: item.sourceUrl,
    creator: item.creator,
    license: item.license,
    width: item.width,
    height: item.height,
    color: item.color,
  };
}
