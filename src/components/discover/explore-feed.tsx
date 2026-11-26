"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { MasonryGrid } from "./masonry-grid";
import { ErrorState, Skeleton } from "@/components/ui/display";
import { apiFetch } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import type { FeedResponse, PostCardData } from "@/types/domain";

interface CategoryOption { id: string; name: string; slug: string; _count: { posts: number } }

const tabs = [
  { id: "trending", label: "Trending" },
  { id: "latest", label: "Latest" },
  { id: "for-you", label: "For you" },
] as const;

export function ExploreFeed({
  initialPosts,
  initialCursor,
  categories,
  initialTab = "latest",
  initialCategory = "",
  initialQuery = "",
  signedIn,
}: {
  initialPosts: PostCardData[];
  initialCursor: string | null;
  categories: CategoryOption[];
  initialTab?: "trending" | "latest" | "for-you";
  initialCategory?: string;
  initialQuery?: string;
  signedIn: boolean;
}) {
  const [tab, setTab] = useState(initialTab);
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [posts, setPosts] = useState(initialPosts);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const firstRun = useRef(true);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    let cancelled = false;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ tab, limit: "24" });
    if (category) params.set("category", category);
    if (debouncedQuery) params.set("q", debouncedQuery);
    apiFetch<FeedResponse>(`/api/posts?${params}`)
      .then((result) => { if (!cancelled) { setPosts(result.posts); setCursor(result.nextCursor); } })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : "Could not load references"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    const url = new URL(window.location.href);
    params.forEach((value, key) => url.searchParams.set(key, value));
    if (!category) url.searchParams.delete("category");
    if (!debouncedQuery) url.searchParams.delete("q");
    window.history.replaceState({}, "", url);
    return () => { cancelled = true; };
  }, [tab, category, debouncedQuery]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !cursor) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting || loadingMore || loading) return;
      setLoadingMore(true);
      const params = new URLSearchParams({ tab, limit: "24", cursor });
      if (category) params.set("category", category);
      if (debouncedQuery) params.set("q", debouncedQuery);
      apiFetch<FeedResponse>(`/api/posts?${params}`)
        .then((result) => {
          setPosts((current) => [...current, ...result.posts.filter((post) => !current.some((item) => item.id === post.id))]);
          setCursor(result.nextCursor);
        })
        .catch(() => setError("Could not load more references."))
        .finally(() => setLoadingMore(false));
    }, { rootMargin: "600px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [cursor, tab, category, debouncedQuery, loading, loadingMore]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-y border-line py-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-1">
            {tabs.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === "for-you" && !signedIn) { setTab("trending"); return; }
                  setTab(item.id);
                }}
                className={cn(
                  "rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] transition",
                  tab === item.id ? "bg-ink text-canvas" : "text-muted hover:text-ink",
                )}
                title={item.id === "for-you" && !signedIn ? "Sign in for personalized results" : undefined}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="relative max-w-sm flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search this atlas"
              aria-label="Search references"
              className="h-10 w-full rounded-full border border-line bg-surface pl-9 pr-4 text-sm outline-none focus:border-signal"
            />
          </div>
        </div>

        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <button
            onClick={() => setCategory("")}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs transition",
              !category ? "border-signal bg-signal text-[var(--signal-ink)]" : "border-line text-muted hover:border-ink hover:text-ink",
            )}
          >
            All references
          </button>
          {categories.map((item) => (
            <button
              key={item.id}
              onClick={() => setCategory(item.slug)}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs transition",
                category === item.slug ? "border-signal bg-signal text-[var(--signal-ink)]" : "border-line text-muted hover:border-ink hover:text-ink",
              )}
            >
              {item.name} <span className="ml-1 opacity-60">{item._count.posts}</span>
            </button>
          ))}
        </div>
      </div>

      {error ? <ErrorState message={error} onRetry={() => setTab((value) => value)} /> : null}
      {loading ? (
        <div className="masonry">
          {Array.from({ length: 12 }).map((_, index) => <Skeleton key={index} className="mb-4 h-64" />)}
        </div>
      ) : <MasonryGrid posts={posts} />}

      {!loading && !posts.length && !error ? null : null}
      <div ref={sentinel} className="flex h-16 items-center justify-center">
        {loadingMore ? <span className="eyebrow">Gathering more</span> : cursor ? <span className="eyebrow">Scroll for more</span> : posts.length ? <span className="eyebrow">You've reached the edge</span> : null}
      </div>
    </div>
  );
}
