"use client";

import { useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { Bookmark, Heart, Images } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/display";
import { useLocalBookmarks } from "@/lib/browser-store";
import { apiFetch } from "@/lib/client-api";
import { isGuestUsername } from "@/lib/identity";
import { cn, formatCount } from "@/lib/utils";
import type { PostCardData } from "@/types/domain";

export function PostCard({ post, priority = false }: { post: PostCardData; priority?: boolean }) {
  const { status } = useSession();
  const authenticated = status === "authenticated";
  const localBookmarks = useLocalBookmarks();
  const [liked, setLiked] = useState(post.likedByViewer);
  const [saved, setSaved] = useState(post.savedByViewer);
  const [likes, setLikes] = useState(post.likeCount);
  const [saves, setSaves] = useState(post.saveCount);
  const [busy, setBusy] = useState(false);
  const image = post.images[0];
  const savedActive = authenticated ? saved : localBookmarks.has(post.id);

  async function toggle(kind: "like" | "save") {
    if (!authenticated && kind === "save") {
      const result = localBookmarks.toggle({
        postId: post.id,
        title: post.title,
        imageUrl: image?.thumbnailUrl || image?.url || "",
        creatorUsername: post.creator.username,
        creatorName: post.creator.name ?? post.creator.username,
        categoryName: post.category.name,
      });
      if (!result.ok) {
        toast.error("Browser storage is full — remove an older save and try again.");
        return;
      }
      toast.success(result.saved ? "Saved on this device" : "Removed from local saves");
      return;
    }
    if (!authenticated) {
      toast.info("Likes need an optional account — your saves stay on this device.");
      return;
    }
    if (busy) return;
    setBusy(true);
    const isActive = kind === "like" ? liked : saved;
    if (kind === "like") {
      setLiked(!isActive);
      setLikes((value) => value + (isActive ? -1 : 1));
    } else {
      setSaved(!isActive);
      setSaves((value) => value + (isActive ? -1 : 1));
    }
    try {
      await apiFetch(`/api/posts/${post.id}/${kind}`, { method: isActive ? "DELETE" : "POST" });
    } catch {
      if (kind === "like") { setLiked(isActive); setLikes(post.likeCount); }
      else { setSaved(isActive); setSaves(post.saveCount); }
      toast.error("That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!image) return null;
  const ratio = `${image.width} / ${image.height}`;

  return (
    <article className="group relative mb-4 break-inside-avoid">
      <div className="relative overflow-hidden border border-line bg-surface" style={{ aspectRatio: ratio }}>
        <Link href={`/post/${post.id}`} aria-label={`Open ${post.title}`}>
          <Image
            src={image.thumbnailUrl || image.url}
            alt={image.altText ?? post.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1440px) 25vw, 20vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.035]"
          />
        </Link>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100" />

        <div className="absolute inset-x-3 top-3 flex items-start justify-between opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            onClick={() => toggle("save")}
            className={cn(
              "pointer-events-auto inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-medium shadow-sm backdrop-blur-sm transition",
              savedActive ? "border-signal bg-signal text-[var(--signal-ink)]" : "border-white/30 bg-black/45 text-white hover:bg-black/70",
            )}
            aria-label={savedActive ? "Remove from saves" : "Save"}
          >
            <Bookmark size={14} fill={savedActive ? "currentColor" : "none"} /> {savedActive ? "Saved" : "Save"}
          </button>
          {post.images.length > 1 ? (
            <span className="inline-flex h-9 items-center gap-1 rounded-full bg-black/45 px-2.5 text-xs text-white backdrop-blur-sm">
              <Images size={13} /> {post.images.length}
            </span>
          ) : null}
        </div>

        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          <Link href={`/post/${post.id}`} className="pointer-events-auto line-clamp-2 max-w-[75%] text-sm font-medium text-white">{post.title}</Link>
          <button
            onClick={() => toggle("like")}
            aria-label={liked ? "Unlike" : "Like"}
            className="pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-black/45 px-3 text-xs text-white backdrop-blur-sm transition hover:bg-black/70"
          >
            <Heart size={14} fill={liked ? "currentColor" : "none"} /> {formatCount(likes)}
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        {isGuestUsername(post.creator.username) ? (
          <span className="flex min-w-0 items-center gap-2 text-xs text-muted">
            <Avatar src={post.creator.image} name={post.creator.name ?? post.creator.username} size={22} />
            <span className="truncate">{post.creator.name ?? post.creator.username}</span>
          </span>
        ) : (
          <Link href={`/profile/${post.creator.username}`} className="flex min-w-0 items-center gap-2 text-xs text-muted hover:text-ink">
            <Avatar src={post.creator.image} name={post.creator.name ?? post.creator.username} size={22} />
            <span className="truncate">{post.creator.name ?? post.creator.username}</span>
          </Link>
        )}
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{post.category.name}</span>
      </div>
      <div className="sr-only">{formatCount(saves)} saves</div>
    </article>
  );
}
