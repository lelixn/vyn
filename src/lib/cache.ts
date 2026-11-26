/**
 * Tiny in-process TTL cache for upstream provider responses and derived
 * searches. It deliberately keeps no unbounded history: expired entries are
 * evicted on read, and each namespace is capped so a long-lived server cannot
 * grow without limit. Durable caching lives in the VisualAsset table.
 */
interface Entry<T> {
  value: T;
  expiresAt: number;
}

const stores = new Map<string, Map<string, Entry<unknown>>>();
const pending = new Map<string, Promise<unknown>>();
const MAX_ENTRIES = 400;

export function cacheGet<T>(namespace: string, key: string): T | null {
  const store = stores.get(namespace);
  const entry = store?.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    store?.delete(key);
    return null;
  }
  return entry.value as T;
}

export function cacheSet<T>(namespace: string, key: string, value: T, ttlMs: number) {
  let store = stores.get(namespace);
  if (!store) {
    store = new Map();
    stores.set(namespace, store);
  }
  if (store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export async function cached<T>(namespace: string, key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cacheGet<T>(namespace, key);
  if (hit !== null) return hit;
  const pendingKey = `${namespace}:${key}`;
  const existing = pending.get(pendingKey);
  if (existing) return existing as Promise<T>;
  const operation = load()
    .then((value) => {
      cacheSet(namespace, key, value, ttlMs);
      return value;
    })
    .finally(() => {
      pending.delete(pendingKey);
    });
  pending.set(pendingKey, operation);
  return operation;
}

export function clearCache(namespace?: string) {
  if (namespace) stores.delete(namespace);
  else stores.clear();
}
