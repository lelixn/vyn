"use client";

import { useCallback, useEffect, useState } from "react";

const PREFIX = "forma.local.";

export function readLocalItems<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${key}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalItems<T>(key: string, items: T[]) {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function createLocalId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Small, SSR-safe localStorage list with cross-tab sync and quota feedback. */
export function useLocalItems<T extends { id: string }>(key: string) {
  const [items, setItems] = useState<T[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function load() {
      setItems(readLocalItems<T>(key));
    }
    load();
    setReady(true);
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [key]);

  const persist = useCallback((next: T[]) => {
    const saved = writeLocalItems(key, next);
    setItems(saved ? next : readLocalItems<T>(key));
    setError(saved ? null : "Browser storage is full — remove an older item and try again.");
    return saved;
  }, [key]);

  const upsert = useCallback((item: T) => {
    const next = readLocalItems<T>(key);
    const index = next.findIndex((entry) => entry.id === item.id);
    if (index >= 0) next[index] = item;
    else next.unshift(item);
    return persist(next);
  }, [key, persist]);

  const remove = useCallback((id: string) => {
    return persist(readLocalItems<T>(key).filter((entry) => entry.id !== id));
  }, [key, persist]);

  return { items, ready, error, upsert, remove };
}

export interface LocalBookmark {
  id: string;
  postId: string;
  title: string;
  imageUrl: string;
  creatorUsername: string;
  creatorName: string;
  categoryName: string;
  savedAt: string;
}

/** Anonymous bookmarks live only in the visitor's browser. */
export function useLocalBookmarks() {
  const store = useLocalItems<LocalBookmark>("bookmarks");

  const has = useCallback((postId: string) => (
    store.items.some((bookmark) => bookmark.postId === postId)
  ), [store.items]);

  const toggle = useCallback((input: Omit<LocalBookmark, "id" | "savedAt">) => {
    if (has(input.postId)) {
      return { saved: false, ok: store.remove(input.postId) };
    }
    return {
      saved: true,
      ok: store.upsert({ ...input, id: input.postId, savedAt: new Date().toISOString() }),
    };
  }, [has, store]);

  return { ...store, has, toggle };
}
