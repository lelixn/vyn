import { getServerSession } from "next-auth";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, MoveDownRight } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { listFeed } from "@/lib/services/post-service";
import { serializePost } from "@/lib/serialize";
import { Avatar, Badge, SectionHeading, Stat } from "@/components/ui/display";
import { Button, buttonStyles } from "@/components/ui/button";
import { MasonryGrid } from "@/components/discover/masonry-grid";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const session = await getServerSession(authOptions);
  const [feed, categories, collections, creators, counts] = await Promise.all([
    listFeed({ tab: "trending", limit: 9 }, session?.user?.id ?? null),
    db.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, take: 10 }),
    db.collection.findMany({
      where: { visibility: "PUBLIC" },
      orderBy: { updatedAt: "desc" },
      take: 3,
      include: { owner: { select: { username: true, name: true } }, items: { where: { kind: "IMAGE" }, take: 4, include: { post: { include: { images: { take: 1, orderBy: { position: "asc" as const } } } } } } },
    }),
    db.user.findMany({
      where: { isSuspended: false },
      orderBy: { followers: { _count: "desc" } },
      take: 4,
      select: { id: true, username: true, name: true, image: true, bio: true, _count: { select: { followers: true, posts: true } } },
    }),
    Promise.all([db.post.count({ where: { status: "PUBLISHED" } }), db.user.count(), db.collection.count(), db.image.aggregate({ _sum: { bytes: true } })]),
  ]);

  const heroPost = feed.posts[0] ? serializePost(feed.posts[0]) : null;
  const trending = feed.posts.slice(0, 8).map(serializePost);

  return (
    <div>
      <section className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-6 lg:px-10 lg:pt-16">
        <div className="flex items-center justify-between border-b border-line pb-4">
           <span className="eyebrow">VYN / Independent visual atlas · Vol. 01</span>
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.18em] text-muted sm:block">Discover / Save / Create</span>
        </div>

        <div className="grid gap-10 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-20">
          <div className="rise flex flex-col justify-center">
            <Badge tone="signal" className="mb-8 w-fit">A home for creative references</Badge>
            <h1 className="font-display text-[clamp(3.2rem,7vw,7rem)] font-medium leading-[0.92] tracking-[-0.055em]">
              Collect what<br />moves you.<br />
              <span className="text-signal-text">Make what</span><br />comes next.
            </h1>
            <p className="mt-8 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              VYN is a visual discovery workspace for designers, artists and curious minds. Save references, build moodboards, extract palettes and remix ideas into something entirely yours.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
               <Button href="/discover" variant="signal" size="lg">Explore VYN <ArrowUpRight size={16} /></Button>
               <Button href="/studio/canvas" variant="secondary" size="lg">Open VYN Canvas</Button>
              <Button href="/create" variant="ghost" size="lg">Publish your work</Button>
            </div>
            <div className="mt-14 grid grid-cols-2 gap-6 border-t border-line pt-6 sm:grid-cols-4">
              <Stat label="References" value={counts[0].toLocaleString()} />
              <Stat label="Creators" value={counts[1].toLocaleString()} />
              <Stat label="Collections" value={counts[2].toLocaleString()} />
              <Stat label="Formats" value="∞" />
            </div>
          </div>

          <div className="rise relative min-h-[420px] overflow-hidden border border-line bg-surface lg:min-h-[620px]">
            {heroPost?.images[0] ? (
              <Image
                src={heroPost.images[0].thumbnailUrl}
                alt={heroPost.title}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-cover"
              />
            ) : (
              <div className="studio-grid h-full w-full" />
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-6 pt-24 text-white sm:p-8">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/70">Featured reference</span>
              <div className="mt-2 flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl">{heroPost?.title ?? "The visual atlas"}</h2>
                  <p className="mt-2 max-w-md text-sm text-white/75">{heroPost?.description ?? "A growing collection of references from creators around the world."}</p>
                </div>
                {heroPost ? <Link href={`/post/${heroPost.id}`} className="hidden rounded-full border border-white/40 p-3 transition hover:bg-white hover:text-black sm:block" aria-label="Open featured post"><ArrowUpRight size={18} /></Link> : null}
              </div>
            </div>
            <div className="absolute right-4 top-4 rotate-3 border border-white/40 bg-black/40 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-white backdrop-blur-sm">
              Curated today
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-8 gap-y-3 px-4 py-4 sm:px-6 lg:px-10">
           <span className="eyebrow">Inside VYN Studio</span>
          {([
             ["VYN Sticker Studio", "/studio/sticker"],
             ["VYN Studio", "/studio/extractor"],
             ["VYN Remix Lab", "/studio/remix"],
             ["VYN Canvas", "/studio/canvas"],
             ["VYN Collections", "/collections"],
          ] as Array<[string, string]>).map(([label, href]) => (
            <Link key={href} href={href} className="group inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.1em] text-muted transition hover:text-signal-text">
              {label} <MoveDownRight size={13} className="transition group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-10">
        <SectionHeading
          eyebrow="01 / Field notes"
          title="Trending right now"
          description="References people are saving, studying and building on today."
          action={<Link href="/explore?tab=trending" className={buttonStyles("secondary", "sm")}>View all <ArrowRight size={14} /></Link>}
        />
        <MasonryGrid posts={trending} />
      </section>

      <section className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-10">
        <SectionHeading eyebrow="02 / Curated rooms" title="Featured collections" description="Moodboards assembled by creators, not algorithms." action={<Link href="/collections" className={buttonStyles("ghost", "sm")}>Browse collections <ArrowRight size={14} /></Link>} />
        <div className="grid gap-5 md:grid-cols-3">
          {collections.map((collection, index) => {
            const images = collection.items.flatMap((item) => item.post?.images ?? []).slice(0, 3);
            return (
              <Link key={collection.id} href={`/collections/${collection.id}`} className="group block border border-line bg-surface p-3 transition hover:border-ink">
                <div className="relative h-64 overflow-hidden bg-canvas">
                  {images[0] ? <Image src={images[0].thumbnailUrl} alt="" fill sizes="33vw" className="object-cover transition duration-500 group-hover:scale-105" /> : <div className="studio-grid h-full" />}
                  <span className="absolute left-3 top-3 rounded-full bg-surface/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest">{String(index + 1).padStart(2, "0")}</span>
                </div>
                <div className="mt-4 flex items-start justify-between gap-4 px-1 pb-2">
                  <div>
                    <h3 className="font-display text-2xl">{collection.title}</h3>
                    <p className="mt-1 text-xs text-muted">by @{collection.owner.username} · {collection.items.length} pieces</p>
                  </div>
                  <ArrowUpRight size={18} className="mt-1 text-muted transition group-hover:text-signal-text" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-20 border-y border-line bg-surface">
        <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10">
          <SectionHeading eyebrow="03 / People" title="Creators to follow" description="Independent practices worth keeping an eye on." />
          <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {creators.map((creator) => (
              <Link key={creator.id} href={`/profile/${creator.username}`} className="group bg-surface p-6 transition hover:bg-canvas">
                <Avatar src={creator.image} name={creator.name ?? creator.username} size={56} />
                <h3 className="mt-5 font-display text-xl">{creator.name ?? creator.username}</h3>
                <p className="eyebrow mt-1">@{creator.username}</p>
                <p className="mt-4 line-clamp-2 text-xs leading-relaxed text-muted">{creator.bio ?? "Building a visual practice in public."}</p>
                <div className="mt-6 flex gap-5 border-t border-line pt-4 font-mono text-[10px] uppercase tracking-wider text-muted">
                  <span>{creator._count.posts} posts</span><span>{creator._count.followers} followers</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10" id="categories">
         <SectionHeading eyebrow="04 / Index" title="Start with a discipline" description="Fifteen rooms, each with its own visual grammar." action={<Link href="/discover" className={buttonStyles("ghost", "sm")}>Open the full index <ArrowRight size={14} /></Link>} />
        <div className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((category) => (
            <Link key={category.id} href={`/explore?category=${category.slug}`} className="group relative min-h-32 bg-surface p-5 transition hover:bg-canvas">
              <span className="absolute right-4 top-4 h-2 w-2 rounded-full" style={{ background: category.color }} />
              <span className="font-display text-lg leading-tight">{category.name}</span>
              <span className="eyebrow absolute bottom-4 left-5">Explore <ArrowUpRight size={11} className="ml-1 inline transition group-hover:translate-x-0.5" /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-6 lg:px-10">
        <div className="grid gap-8 border border-line bg-surface p-8 lg:grid-cols-[1fr_1fr] lg:p-14">
          <div>
            <span className="eyebrow">Your next idea starts here</span>
            <h2 className="mt-4 font-display text-4xl leading-tight sm:text-5xl">Reference it.<br />Remix it.<br />Release it.</h2>
          </div>
          <div className="flex flex-col justify-between gap-8">
            <p className="max-w-lg text-sm leading-relaxed text-muted">
               VYN gives every creative a place to collect references, organize them into living moodboards, and use real tools to turn inspiration into original work.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button href="/create" variant="signal" size="lg">Start creating <ArrowUpRight size={16} /></Button>
              <Button href="/discover" variant="ghost" size="lg">Keep exploring</Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
