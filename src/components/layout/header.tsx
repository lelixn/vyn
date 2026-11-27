"use client";

import { signOut, useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, Menu, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { Button, IconButton } from "@/components/ui/button";
import { Avatar } from "@/components/ui/display";
import { apiFetch } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/store/ui-store";

const nav = [
  { href: "/discover", label: "VYN Discover" },
  { href: "/explore", label: "VYN Explore" },
  { href: "/collections", label: "VYN Collections" },
  { href: "/studio/canvas", label: "VYN Canvas" },
  { href: "/studio/sticker", label: "VYN Sticker Studio" },
  { href: "/studio/extractor", label: "VYN Studio" },
  { href: "/studio/remix", label: "VYN Remix Lab" },
];

interface SearchResults {
  posts: Array<{ id: string; title: string; images: Array<{ thumbnailUrl: string }> }>;
  creators: Array<{ id: string; username: string; name: string; image?: string | null }>;
  collections: Array<{ id: string; title: string }>;
}

export function Header() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const { mobileNavOpen, setMobileNavOpen } = useUiStore();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.trim().length < 2) { setResults(null); return; }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await apiFetch<SearchResults>(`/api/search?q=${encodeURIComponent(query)}&limit=4`, { signal: controller.signal });
        setResults(data);
        setSearchOpen(true);
      } catch { /* search is non-critical */ }
    }, 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) setSearchOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const closeMobile = () => setMobileNavOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-10">
        <Logo />

        <nav className="ml-8 hidden items-center gap-6 lg:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-xs font-medium uppercase tracking-[0.1em] transition hover:text-signal-text",
                pathname === item.href ? "text-signal-text" : "text-muted",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="relative hidden sm:block" ref={searchRef}>
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={() => results && setSearchOpen(true)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && query.trim()) {
                  router.push(`/discover?q=${encodeURIComponent(query.trim())}`);
                  setSearchOpen(false);
                }
              }}
              placeholder="Search ideas, tags, makers"
              aria-label="Search VYN"
              className="h-9 w-52 rounded-full border border-line bg-surface pl-9 pr-3 text-xs outline-none transition focus:w-72 focus:border-signal lg:w-64"
            />
            {searchOpen && results ? (
              <div className="absolute right-0 top-11 z-50 w-80 border border-line bg-surface p-2 shadow-[var(--shadow)]">
                {results.posts.length ? (
                  <div className="space-y-1">
                    <span className="eyebrow px-2">Visual references</span>
                    {results.posts.map((post) => (
                      <button
                        key={post.id}
                        onClick={() => { router.push(`/post/${post.id}`); setSearchOpen(false); setQuery(""); }}
                        className="flex w-full items-center gap-3 p-2 text-left hover:bg-canvas"
                      >
                        {post.images[0] ? <Image src={post.images[0].thumbnailUrl} alt="" width={32} height={32} className="h-8 w-8 object-cover" /> : null}
                        <span className="truncate text-xs">{post.title}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {results.creators.length ? (
                  <div className="mt-2 space-y-1 border-t border-line pt-2">
                    <span className="eyebrow px-2">Creators</span>
                    {results.creators.map((creator) => (
                      <button
                        key={creator.id}
                        onClick={() => { router.push(`/profile/${creator.username}`); setSearchOpen(false); setQuery(""); }}
                        className="flex w-full items-center gap-3 p-2 text-left hover:bg-canvas"
                      >
                        <Avatar src={creator.image} name={creator.name} size={28} />
                        <span className="text-xs">{creator.name} <span className="text-muted">@{creator.username}</span></span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {!results.posts.length && !results.creators.length && !results.collections.length ? (
                  <p className="p-3 text-xs text-muted">No results for “{query}”.</p>
                ) : null}
              </div>
            ) : null}
          </div>

          <ThemeToggle />

          {session ? (
            <div className="hidden items-center gap-2 sm:flex">
              {session.user.role !== "USER" ? <Link href="/admin" className="eyebrow px-2 hover:text-signal-text">Admin</Link> : null}
              <Link href="/settings" className="eyebrow px-2 hover:text-signal-text" aria-current={pathname === "/settings" ? "page" : undefined}>Settings</Link>
              <Link href={`/profile/${session.user.username}`} aria-label="Your profile">
                <Avatar src={session.user.image} name={session.user.name ?? session.user.username} size={32} />
              </Link>
              <button onClick={() => signOut({ callbackUrl: "/" })} className="eyebrow px-2 hover:text-signal-text">Sign out</button>
              <Button href="/create" variant="signal" size="sm" className="ml-1">Create <ArrowUpRight size={14} /></Button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button href="/auth/signin" variant="ghost" size="sm">Account</Button>
              <Button href="/create" variant="signal" size="sm">Create <ArrowUpRight size={14} /></Button>
            </div>
          )}

          <IconButton
            label={mobileNavOpen ? "Close menu" : "Open menu"}
            className="lg:hidden"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
          >
            {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
          </IconButton>
        </div>
      </div>

      {mobileNavOpen ? (
        <div className="border-t border-line bg-surface px-4 py-4 lg:hidden">
          <nav className="grid gap-1">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} onClick={closeMobile} className="py-2 text-sm font-medium">{item.label}</Link>
            ))}
            <Link href="/create" onClick={closeMobile} className="py-2 text-sm font-medium text-signal-text">Create</Link>
            {session ? (
              <>
                <Link href={`/profile/${session.user.username}`} onClick={closeMobile} className="py-2 text-sm">Your profile</Link>
                <Link href="/settings" onClick={closeMobile} className="py-2 text-sm" aria-current={pathname === "/settings" ? "page" : undefined}>Settings</Link>
                {session.user.role !== "USER" ? <Link href="/admin" onClick={closeMobile} className="py-2 text-sm">Admin</Link> : null}
                <button onClick={() => signOut({ callbackUrl: "/" })} className="py-2 text-left text-sm">Sign out</button>
              </>
            ) : (
              <Link href="/auth/signin" onClick={closeMobile} className="py-2 text-sm">Account</Link>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
