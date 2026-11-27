"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  ImagePlus,
  Layers3,
  LoaderCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AddToCanvasDialog, type CanvasImportInput } from "@/components/discover/add-to-canvas-dialog";
import { Badge, EmptyState, ErrorState, Skeleton } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/client-api";
import {
  COLOR_FILTERS,
  DISCOVERY_CATEGORIES,
  ORIENTATIONS,
  RESOLUTION_FILTERS,
  categoryById,
} from "@/lib/discovery/categories";
import { pushSearchHistory, readSearchHistory, useLocalVisualSaves, useRecentlyViewed } from "@/lib/discovery/local";
import type { VisualItem, VisualSearchResponse } from "@/types/visual";
import { cn } from "@/lib/utils";

const SORTS = [
  { id: "trending", label: "Trending" },
  { id: "popular", label: "Popular" },
  { id: "latest", label: "Latest" },
  { id: "recommended", label: "For you" },
] as const;

function toImportInput(item: VisualItem): CanvasImportInput {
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

function VisualCard({
  item,
  saved,
  selected,
  selectionMode,
  onOpen,
  onToggleSave,
  onToggleSelect,
}: {
  item: VisualItem;
  saved: boolean;
  selected: boolean;
  selectionMode: boolean;
  onOpen: () => void;
  onToggleSave: () => void;
  onToggleSelect: () => void;
}) {
  return (
    <div className="group relative mb-4 break-inside-avoid overflow-hidden border border-line bg-surface">
      <button type="button" onClick={onOpen} className="block w-full text-left" aria-label={`Open ${item.title}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.thumbnailUrl}
          alt={item.title}
          loading="lazy"
          decoding="async"
          className="w-full bg-line/30 object-cover transition duration-500 group-hover:opacity-95"
          style={item.width && item.height ? { aspectRatio: `${item.width} / ${item.height}` } : undefined}
        />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/65 via-black/10 to-transparent opacity-0 transition group-hover:opacity-100" />
        <span className="pointer-events-none absolute inset-x-2 bottom-2 translate-y-2 text-[11px] font-medium text-white opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
          {item.title}
        </span>
      </button>

      <span className={cn("pointer-events-none absolute top-2 rounded-full bg-black/55 px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider text-white", selectionMode ? "left-10" : "left-2")}>
        {item.sourceLabel}
      </span>

      <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); onToggleSave(); }}
          aria-label={saved ? "Remove saved reference" : "Save reference"}
          className={cn("rounded-full p-1.5 backdrop-blur-sm transition", saved ? "bg-signal text-[var(--signal-ink)]" : "bg-black/55 text-white hover:bg-black/70")}
        >
          <Bookmark size={13} fill={saved ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); onToggleSelect(); }}
          aria-label={selected ? "Remove from selection" : "Add to selection"}
          className={cn("rounded-full p-1.5 backdrop-blur-sm transition", selected ? "bg-signal text-[var(--signal-ink)]" : "bg-black/55 text-white hover:bg-black/70")}
        >
          {selected ? <Check size={13} /> : <Plus size={13} />}
        </button>
      </div>

      {selectionMode ? (
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); onToggleSelect(); }}
          aria-label={selected ? "Deselect" : "Select"}
          className={cn(
            "absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border transition",
            selected ? "border-signal bg-signal text-[var(--signal-ink)]" : "border-white/70 bg-black/40 text-transparent hover:text-white",
          )}
        >
          <Check size={12} />
        </button>
      ) : null}

      {item.color ? <span className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 rounded-full border border-white/70" style={{ background: item.color }} /> : null}
    </div>
  );
}

function DetailOverlay({
  item,
  onClose,
  onAdd,
  saved,
  onToggleSave,
  onOpenItem,
}: {
  item: VisualItem;
  onClose: () => void;
  onAdd: (item: VisualItem) => void;
  saved: boolean;
  onToggleSave: (item: VisualItem) => void;
  onOpenItem: (item: VisualItem) => void;
}) {
  const [related, setRelated] = useState<VisualItem[]>([]);
  const [loadingRelated, setLoadingRelated] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setRelated([]);
    setLoadingRelated(true);
    apiFetch<{ items: VisualItem[] }>(`/api/visuals/${encodeURIComponent(item.id)}/related`)
      .then((result) => { if (!cancelled) setRelated(result.items); })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setLoadingRelated(false); });
    return () => { cancelled = true; };
  }, [item.id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const category = categoryById(item.tags[0]) ?? null;

  return (
    <motion.div
      className="fixed inset-0 z-[100] overflow-y-auto bg-black/70 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <div className="mx-auto min-h-full w-full max-w-[1400px] p-3 sm:p-6" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex justify-end">
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"><X size={18} /></button>
        </div>
        <div className="grid gap-6 bg-surface p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex items-center justify-center bg-canvas p-2 sm:p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.previewUrl} alt={item.title} className="max-h-[72vh] w-auto max-w-full object-contain" />
          </div>

          <div className="flex flex-col gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="signal">{item.sourceLabel}</Badge>
                {item.license ? <Badge>{item.license}</Badge> : null}
                {category ? <Badge>{category.label}</Badge> : null}
              </div>
              <h2 className="font-display text-2xl leading-tight sm:text-3xl">{item.title}</h2>
              {item.description ? <p className="text-sm leading-relaxed text-muted">{item.description}</p> : null}
            </div>

            <div className="space-y-1 text-sm">
              {item.creator ? (
                <p>
                  <span className="eyebrow mr-2">Creator</span>
                  {item.creatorUrl ? (
                    <a href={item.creatorUrl} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-2 hover:text-signal-text">{item.creator}</a>
                  ) : item.creator}
                </p>
              ) : null}
              {item.width && item.height ? (
                <p><span className="eyebrow mr-2">Size</span><span className="font-mono text-xs">{item.width} × {item.height}</span></p>
              ) : null}
              {item.orientation ? <p><span className="eyebrow mr-2">Orientation</span>{item.orientation}</p> : null}
              <p>
                <span className="eyebrow mr-2">Source</span>
                <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline decoration-line underline-offset-2 hover:text-signal-text">
                  View original <ExternalLink size={12} />
                </a>
              </p>
              {item.licenseUrl ? (
                <p><a href={item.licenseUrl} target="_blank" rel="noreferrer" className="text-xs text-muted underline decoration-line underline-offset-2 hover:text-signal-text">License terms</a></p>
              ) : null}
            </div>

            {item.tags.length ? (
              <div className="flex flex-wrap gap-1.5">
                {item.tags.slice(0, 12).map((tag) => (
                  <span key={tag} className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">{tag}</span>
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button variant="signal" size="md" onClick={() => onAdd(item)}><Layers3 size={15} /> Add to canvas</Button>
              <Button variant={saved ? "secondary" : "secondary"} size="md" onClick={() => onToggleSave(item)}>
                <Bookmark size={15} fill={saved ? "currentColor" : "none"} /> {saved ? "Saved" : "Save"}
              </Button>
              <Button variant="ghost" size="md" href={item.fullUrl}><ArrowUpRight size={15} /> Full image</Button>
            </div>

            {item.attribution ? <p className="text-[11px] leading-relaxed text-muted">{item.attribution}</p> : null}

            <div className="border-t border-line pt-4">
              <span className="eyebrow">Related references</span>
              {loadingRelated ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="aspect-square" />)}
                </div>
              ) : related.length ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {related.slice(0, 9).map((entry) => (
                    <button key={entry.id} type="button" onClick={() => onOpenItem(entry)} className="group overflow-hidden border border-line">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={entry.thumbnailUrl} alt={entry.title} loading="lazy" className="aspect-square w-full object-cover transition group-hover:opacity-85" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-muted">No related references found for this image.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function VisualDiscovery({ initialQuery = "", signedIn }: { initialQuery?: string; signedIn: boolean }) {
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [category, setCategory] = useState("");
  const [orientation, setOrientation] = useState("");
  const [color, setColor] = useState("");
  const [resolutionId, setResolutionId] = useState("");
  const [source, setSource] = useState("");
  const [sort, setSort] = useState<(typeof SORTS)[number]["id"]>("trending");

  const [items, setItems] = useState<VisualItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [providers, setProviders] = useState<VisualSearchResponse["providers"]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providerErrors, setProviderErrors] = useState<Array<{ id: string; message: string }>>([]);
  const [reloadKey, setReloadKey] = useState(0);

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);

  const [detail, setDetail] = useState<VisualItem | null>(null);
  const [selection, setSelection] = useState<VisualItem[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const saved = useLocalVisualSaves();
  const viewed = useRecentlyViewed();
  const sentinel = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);

  useEffect(() => { setHistory(readSearchHistory()); }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 320);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!searchFocused || query.trim().length < 2) { setSuggestions([]); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      apiFetch<{ suggestions: string[] }>(`/api/visuals/suggest?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal })
        .then((result) => setSuggestions(result.suggestions))
        .catch(() => undefined);
    }, 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, searchFocused]);

  const buildParams = useCallback((nextPage: number) => {
    const params = new URLSearchParams({ page: String(nextPage), perPage: "24", sort });
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (category) params.set("category", category);
    if (orientation) params.set("orientation", orientation);
    if (color) params.set("color", color);
    if (source) params.set("source", source);
    const resolution = RESOLUTION_FILTERS.find((entry) => entry.id === resolutionId);
    if (resolution?.minWidth) {
      params.set("minWidth", String(resolution.minWidth));
      params.set("minHeight", String(resolution.minHeight));
    }
    return params;
  }, [category, color, debouncedQuery, orientation, resolutionId, sort, source]);

  useEffect(() => {
    const request = ++requestRef.current;
    setLoading(true);
    setError(null);
    apiFetch<VisualSearchResponse>(`/api/visuals?${buildParams(1)}`)
      .then((result) => {
        if (request !== requestRef.current) return;
        setItems(result.items);
        setPage(result.page);
        setHasMore(result.hasMore);
        setProviders(result.providers);
        setProviderErrors(result.providerErrors);
      })
      .catch((cause) => {
        if (request !== requestRef.current) return;
        setError(cause instanceof Error ? cause.message : "Could not load references");
      })
      .finally(() => { if (request === requestRef.current) setLoading(false); });

    const url = new URL(window.location.href);
    if (debouncedQuery) url.searchParams.set("q", debouncedQuery); else url.searchParams.delete("q");
    if (category) url.searchParams.set("category", category); else url.searchParams.delete("category");
    window.history.replaceState({}, "", url);
  }, [buildParams, debouncedQuery, category, reloadKey]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting || loading || loadingMore) return;
      setLoadingMore(true);
      const request = requestRef.current;
      apiFetch<VisualSearchResponse>(`/api/visuals?${buildParams(page + 1)}`)
        .then((result) => {
          if (request !== requestRef.current) return;
          setItems((current) => [...current, ...result.items.filter((item) => !current.some((entry) => entry.id === item.id))]);
          setPage(result.page);
          setHasMore(result.hasMore);
        })
        .catch(() => setProviderErrors((current) => current.length ? current : [{ id: "network", message: "Could not load more references" }]))
        .finally(() => setLoadingMore(false));
    }, { rootMargin: "700px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [buildParams, hasMore, loading, loadingMore, page]);

  const submitSearch = useCallback((value: string) => {
    const trimmed = value.trim();
    setQuery(trimmed);
    setDebouncedQuery(trimmed);
    setSearchFocused(false);
    if (trimmed.length >= 2) {
      pushSearchHistory(trimmed);
      setHistory(readSearchHistory());
    }
  }, []);

  const openDetail = useCallback((item: VisualItem) => {
    setDetail(item);
    viewed.record(item);
  }, [viewed]);

  const toggleSelection = useCallback((item: VisualItem) => {
    setSelection((current) => current.some((entry) => entry.id === item.id)
      ? current.filter((entry) => entry.id !== item.id)
      : [...current, item]);
  }, []);

  const addItems = useMemo<CanvasImportInput[]>(() => selection.map(toImportInput), [selection]);
  const detailSaved = detail ? saved.has(detail.id) : false;
  const missingProviders = providers.filter((provider) => !provider.configured);
  const configuredProviders = providers.filter((provider) => provider.configured);
  const activeFilters = [orientation, color, resolutionId, source].filter(Boolean).length;
  const showEmpty = !loading && !items.length && !error;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden border border-line bg-surface p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-signal/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-sea/10 blur-3xl" />
        <div className="relative max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">Global visual discovery</span>
            <Badge tone="sea">Open libraries</Badge>
          </div>
          <h1 className="font-display text-4xl leading-[1.02] sm:text-6xl">
            Every reference,<br className="hidden sm:block" /> one search away.
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            Search open image libraries and the VYN community together. Save what resonates, then carry it straight into the canvas.
          </p>

          <div className="relative">
            <form
              onSubmit={(event) => { event.preventDefault(); submitSearch(query); }}
              className="flex items-center gap-2 border border-line bg-canvas p-1.5"
            >
              <Search size={18} className="ml-2 shrink-0 text-muted" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 140)}
                placeholder="Search wallpapers, photography, illustration, UI…"
                aria-label="Search visual references"
                className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted/70"
              />
              {query ? (
                <button type="button" onClick={() => { setQuery(""); setDebouncedQuery(""); }} aria-label="Clear search" className="rounded p-1 text-muted hover:text-ink"><X size={15} /></button>
              ) : null}
              <Button type="submit" variant="signal" size="md">Search</Button>
            </form>

            <AnimatePresence>
              {searchFocused && (suggestions.length > 0 || history.length > 0) ? (
                <motion.div
                  initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                  className="absolute inset-x-0 top-full z-30 mt-1 border border-line bg-surface p-2 shadow-[var(--shadow)]"
                >
                  {suggestions.length ? (
                    <div className="mb-1">
                      <span className="eyebrow px-2">Suggestions</span>
                      {suggestions.slice(0, 6).map((suggestion) => (
                        <button key={suggestion} type="button" onMouseDown={(event) => { event.preventDefault(); submitSearch(suggestion); }} className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm hover:bg-canvas">
                          <Sparkles size={13} className="text-muted" /> {suggestion}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {history.length ? (
                    <div className="border-t border-line pt-1">
                      <span className="eyebrow px-2">Recent searches</span>
                      {history.slice(0, 5).map((entry) => (
                        <button key={entry} type="button" onMouseDown={(event) => { event.preventDefault(); submitSearch(entry); }} className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm text-muted hover:bg-canvas hover:text-ink">
                          <Clock size={13} /> {entry}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <div className="flex flex-wrap gap-2">
            {DISCOVERY_CATEGORIES.slice(0, 8).map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setCategory(category === entry.id ? "" : entry.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11px] transition",
                  category === entry.id ? "border-signal bg-signal text-[var(--signal-ink)]" : "border-line text-muted hover:border-ink hover:text-ink",
                )}
              >
                {entry.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFiltersOpen((value) => !value)}
              className={cn("rounded-full border px-3 py-1 text-[11px] transition", filtersOpen ? "border-ink text-ink" : "border-line text-muted hover:text-ink")}
            >
              All categories {filtersOpen ? <ChevronDown size={11} className="ml-1 inline" /> : null}
            </button>
          </div>
        </div>
      </section>

      {filtersOpen ? (
        <section className="border border-line bg-surface p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <span className="eyebrow">Categories</span>
            <button type="button" onClick={() => setFiltersOpen(false)} aria-label="Close categories" className="text-muted hover:text-ink"><X size={15} /></button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
            {DISCOVERY_CATEGORIES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setCategory(category === entry.id ? "" : entry.id)}
                className={cn("flex items-center gap-2 border p-2 text-left text-xs transition", category === entry.id ? "border-signal bg-signal/5" : "border-line hover:border-ink")}
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: entry.color }} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{entry.label}</span>
                  <span className="block truncate text-[10px] text-muted">{entry.description}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-5">
        <div className="flex flex-col gap-3 border-y border-line py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1">
            {SORTS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSort(entry.id)}
                className={cn("rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] transition", sort === entry.id ? "bg-ink text-canvas" : "text-muted hover:text-ink")}
              >
                {entry.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select value={orientation} onChange={(event) => setOrientation(event.target.value)} aria-label="Orientation" className="h-9 rounded-full border border-line bg-surface px-3 text-xs">
              {ORIENTATIONS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
            </select>
            <select value={resolutionId} onChange={(event) => setResolutionId(event.target.value)} aria-label="Resolution" className="h-9 rounded-full border border-line bg-surface px-3 text-xs">
              {RESOLUTION_FILTERS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
            </select>
            <select value={source} onChange={(event) => setSource(event.target.value)} aria-label="Source" className="h-9 rounded-full border border-line bg-surface px-3 text-xs">
              <option value="">All sources</option>
              {configuredProviders.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
            </select>
            {activeFilters ? (
              <button type="button" onClick={() => { setOrientation(""); setColor(""); setResolutionId(""); setSource(""); }} className="inline-flex items-center gap-1 rounded-full border border-signal/40 px-3 py-1 text-[11px] text-signal-text">
                Clear filters ({activeFilters})
              </button>
            ) : null}
          </div>
        </div>

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {COLOR_FILTERS.map((entry) => (
            <button
              key={entry.id || "any"}
              type="button"
              onClick={() => setColor(entry.id)}
              aria-label={entry.label}
              title={entry.label}
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition",
                color === entry.id ? "border-signal ring-2 ring-signal/25" : "border-line hover:border-ink",
              )}
            >
              {entry.hex ? <span className="h-5 w-5 rounded-full border border-black/10" style={{ background: entry.hex }} /> : <span className="font-mono text-[9px] text-muted">Any</span>}
            </button>
          ))}
          {category ? (
            <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-[11px]">
              {categoryById(category)?.label}
              <button type="button" onClick={() => setCategory("")} aria-label="Clear category"><X size={11} /></button>
            </span>
          ) : null}
        </div>

        {providerErrors.length ? (
          <div className="border border-gold/30 bg-gold/5 px-4 py-2 text-[11px] text-muted">
            Some libraries could not respond ({providerErrors.map((entry) => entry.id).join(", ")}). Showing everything else.
          </div>
        ) : null}
        {missingProviders.length ? (
          <p className="text-[11px] leading-relaxed text-muted">
            {missingProviders.map((provider) => provider.label).join(", ")} {missingProviders.length === 1 ? "needs" : "need"} a server API key. Results currently come from {configuredProviders.map((provider) => provider.label).join(", ") || "the community"}.
          </p>
        ) : null}

        {error ? <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} /> : null}

        {loading ? (
          <div className="masonry">
            {Array.from({ length: 12 }).map((_, index) => <Skeleton key={index} className="mb-4 h-56" />)}
          </div>
        ) : items.length ? (
          <div className="masonry">
            {items.map((item) => (
              <VisualCard
                key={item.id}
                item={item}
                saved={saved.has(item.id)}
                selected={selection.some((entry) => entry.id === item.id)}
                selectionMode={selection.length > 0}
                onOpen={() => openDetail(item)}
                onToggleSave={() => {
                  const result = saved.toggle(item);
                  if (!result.ok) toast.error("Browser storage is full — remove a saved reference first.");
                  else toast.success(result.saved ? "Saved on this device" : "Removed from saves");
                }}
                onToggleSelect={() => toggleSelection(item)}
              />
            ))}
          </div>
        ) : showEmpty ? (
          <EmptyState
            title="No references matched"
            description="Try a broader phrase, clear a filter, or explore a different category. Keyless sources stay available without accounts."
            action={<Button variant="secondary" onClick={() => { setQuery(""); setCategory(""); setOrientation(""); setColor(""); setResolutionId(""); setSource(""); }}>Reset search</Button>}
          />
        ) : null}

        <div ref={sentinel} className="flex h-16 items-center justify-center">
          {loadingMore ? <span className="inline-flex items-center gap-2 eyebrow"><LoaderCircle size={13} className="animate-spin" /> Gathering more</span> : hasMore ? <span className="eyebrow">Scroll for more</span> : items.length ? <span className="eyebrow">You have reached the edge</span> : null}
        </div>
      </section>

      {viewed.items.length ? (
        <section className="border-t border-line pt-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="eyebrow">Recently viewed</span>
            <span className="text-[10px] text-muted">Local only</span>
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
            {viewed.items.slice(0, 12).map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => openDetail({
                  ...entry,
                  sourceLabel: entry.source,
                  previewUrl: entry.fullUrl,
                  description: null,
                  creatorUrl: null,
                  licenseUrl: null,
                  orientation: null,
                  tags: [],
                  attribution: entry.creator,
                } as VisualItem)}
                className="group relative h-24 w-24 shrink-0 overflow-hidden border border-line"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={entry.thumbnailUrl} alt={entry.title} loading="lazy" className="h-full w-full object-cover transition group-hover:opacity-85" />
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <AnimatePresence>
        {detail ? (
          <DetailOverlay
            item={detail}
            onClose={() => setDetail(null)}
            onAdd={(item) => { setSelection((current) => current.some((entry) => entry.id === item.id) ? current : [...current, item]); setDetail(null); setAddOpen(true); }}
            saved={detailSaved}
            onToggleSave={(item) => { const result = saved.toggle(item); if (!result.ok) toast.error("Browser storage is full"); }}
            onOpenItem={(item) => { setDetail(item); viewed.record(item); }}
          />
        ) : null}
      </AnimatePresence>

      {selection.length ? (
        <div className="fixed inset-x-0 bottom-4 z-[90] mx-auto flex w-[calc(100%-2rem)] max-w-2xl items-center gap-3 border border-line bg-surface/95 p-2 pl-4 shadow-[var(--shadow)] backdrop-blur">
          <span className="text-xs font-medium">{selection.length} selected</span>
          <div className="no-scrollbar flex flex-1 gap-1 overflow-x-auto">
            {selection.slice(0, 8).map((item) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={item.id} src={item.thumbnailUrl} alt="" className="h-8 w-8 shrink-0 border border-line object-cover" />
            ))}
          </div>
          <Button size="sm" variant="ghost" onClick={() => setSelection([])}><Trash2 size={13} /> Clear</Button>
          <Button size="sm" variant="signal" onClick={() => setAddOpen(true)}><ImagePlus size={13} /> Add to canvas</Button>
        </div>
      ) : null}

      <AddToCanvasDialog open={addOpen} onClose={() => setAddOpen(false)} items={addItems} />

      {signedIn ? null : (
        <p className="border-t border-line pt-5 text-[11px] text-muted">
          Saves, boards and search history live in this browser. An optional account syncs boards across devices.
        </p>
      )}
    </div>
  );
}
