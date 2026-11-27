import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Globe2, MapPin } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { getProfile, creatorPosts, likedPosts } from "@/lib/services/user-service";
import { listCollections } from "@/lib/services/collection-service";
import { NotFoundError } from "@/lib/services/post-service";
import { serializePost } from "@/lib/serialize";
import { ProfileActions } from "@/components/profile/profile-actions";
import { MasonryGrid } from "@/components/discover/masonry-grid";
import { Avatar, Badge, Stat } from "@/components/ui/display";
import { cn, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
type Params = Promise<{ username: string }>;
type Search = Promise<{ tab?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfile(username, null).catch(() => null);
  return { title: `VYN · ${profile?.name ?? `@${username}`}`, description: profile?.bio ?? "Creative profile on VYN." };
}

export default async function ProfilePage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { username } = await params;
  const { tab = "posts" } = await searchParams;
  const session = await getServerSession(authOptions);
  let profile;
  try { profile = await getProfile(username, session?.user?.id ?? null); }
  catch (error) { if (error instanceof NotFoundError) notFound(); throw error; }

  const [posts, collections, liked] = await Promise.all([
    creatorPosts(profile.id, session?.user?.id ?? null),
    listCollections(session?.user?.id ?? null, username),
    profile.isOwner || profile.showLikes ? likedPosts(username, session?.user?.id ?? null) : Promise.resolve([]),
  ]);

  const tabs = [
    { id: "posts", label: "Work", count: profile._count.posts },
    { id: "collections", label: "Collections", count: profile._count.collections },
    ...(profile.isOwner || profile.showLikes ? [{ id: "liked", label: "Liked", count: liked.length }] : []),
  ];

  return (
    <div>
      <div className="relative h-52 overflow-hidden border-b border-line bg-surface sm:h-72">
        {profile.coverImage ? <Image src={profile.coverImage} alt="" fill priority sizes="100vw" className="object-cover opacity-80" /> : <div className="studio-grid h-full w-full" />}
        <div className="absolute inset-0 bg-gradient-to-t from-canvas/80 to-transparent" />
      </div>

      <div className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-10">
        <div className="-mt-16 relative flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-end gap-5">
            <div className="border-4 border-canvas bg-surface">
              <Avatar src={profile.image} name={profile.name ?? profile.username} size={104} />
            </div>
            <div className="pb-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-4xl sm:text-5xl">{profile.name ?? profile.username}</h1>
                {profile.isSuspended ? <Badge tone="signal">Suspended</Badge> : null}
              </div>
              <p className="eyebrow mt-2">@{profile.username} · joined {formatDate(profile.createdAt)}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 pb-1"><ProfileActions {...profile} /></div>
        </div>

        <div className="grid gap-8 py-8 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-6">
            {profile.bio ? <p className="text-sm leading-relaxed">{profile.bio}</p> : null}
            <div className="space-y-2 text-xs text-muted">
              {profile.location ? <p className="flex items-center gap-2"><MapPin size={14} /> {profile.location}</p> : null}
              {profile.website ? <a href={profile.website} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-signal-text"><Globe2 size={14} /> {profile.website.replace(/^https?:\/\//, "")}</a> : null}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Stat label="Work" value={profile._count.posts} />
              <Stat label="Followers" value={profile._count.followers} />
              <Stat label="Following" value={profile._count.following} />
              <Stat label="Boards" value={profile._count.collections} />
            </div>
          </aside>

          <div>
            <div className="flex gap-6 border-b border-line">
              {tabs.map((item) => (
                <Link
                  key={item.id}
                  href={`/profile/${username}?tab=${item.id}`}
                  className={cn(
                    "border-b-2 pb-3 text-xs font-medium uppercase tracking-[0.1em] transition",
                    tab === item.id ? "border-signal text-ink" : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  {item.label} <span className="ml-1 opacity-50">{item.count}</span>
                </Link>
              ))}
            </div>

            <div className="mt-8">
              {tab === "collections" ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {collections.map((collection) => (
                    <Link key={collection.id} href={`/collections/${collection.id}`} className="border border-line bg-surface p-4 transition hover:border-ink">
                      <h3 className="font-display text-xl">{collection.title}</h3>
                      <p className="mt-2 line-clamp-2 text-xs text-muted">{collection.description ?? "A collection of references."}</p>
                      <p className="eyebrow mt-5">{collection.items.length} items</p>
                    </Link>
                  ))}
                  {!collections.length ? <p className="text-sm text-muted">No public collections yet.</p> : null}
                </div>
              ) : (
                <MasonryGrid posts={(tab === "liked" ? liked : posts).map(serializePost)} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
