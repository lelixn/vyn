"use client";

import Image from "next/image";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useLocalBookmarks } from "@/lib/browser-store";
import { Badge } from "@/components/ui/display";

/** Visitor-only shelf for references saved without an account. */
export function LocalBookmarks() {
  const bookmarks = useLocalBookmarks();

  if (!bookmarks.ready || !bookmarks.items.length) return null;

  return (
    <section className="mb-16 border border-line bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <span className="eyebrow">Saved on this device</span>
          <h2 className="mt-2 font-display text-3xl">Your local bookmarks</h2>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted">These references stay in this browser. Sign in only when you want boards synced to your account.</p>
        </div>
        <Badge>{bookmarks.items.length} saved</Badge>
      </div>

      {bookmarks.error ? <p className="mt-4 text-sm text-signal-text">{bookmarks.error}</p> : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {bookmarks.items.map((bookmark) => (
          <div key={bookmark.id} className="group border border-line bg-canvas">
            <Link href={`/post/${bookmark.postId}`} className="relative block aspect-[4/3] overflow-hidden">
              {bookmark.imageUrl ? (
                <Image src={bookmark.imageUrl} alt={bookmark.title} fill sizes="25vw" className="object-cover transition duration-500 group-hover:scale-105" />
              ) : (
                <span className="studio-grid block h-full w-full" />
              )}
            </Link>
            <div className="flex items-start gap-2 p-3">
              <div className="min-w-0 flex-1">
                <Link href={`/post/${bookmark.postId}`} className="block truncate text-sm font-medium hover:text-signal-text">{bookmark.title}</Link>
                <p className="mt-1 truncate font-mono text-[10px] uppercase tracking-wider text-muted">{bookmark.categoryName} · {bookmark.creatorName}</p>
              </div>
              <button
                type="button"
                aria-label={`Remove ${bookmark.title} from local bookmarks`}
                onClick={() => {
                  if (bookmarks.remove(bookmark.id)) toast.success("Removed from local bookmarks");
                }}
                className="text-muted transition hover:text-signal-text"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
