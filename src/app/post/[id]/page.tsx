import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, ExternalLink, Maximize2 } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { isGuestUsername } from "@/lib/identity";
import { getPost, getRelatedPosts, NotFoundError } from "@/lib/services/post-service";
import { listComments } from "@/lib/services/social-service";
import { serializePost } from "@/lib/serialize";
import { PostDetailActions } from "@/components/discover/post-detail-actions";
import { CommentSection } from "@/components/discover/comment-section";
import { MasonryGrid } from "@/components/discover/masonry-grid";
import { Avatar, Badge, SectionHeading } from "@/components/ui/display";
import { buttonStyles } from "@/components/ui/button";
import { formatCount, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const post = await getPost(id, null).catch(() => null);
  return {
    title: `VYN · ${post?.title ?? "Reference"}`,
    description: post?.description ?? "A visual reference on VYN.",
    openGraph: post?.images[0] ? { images: [post.images[0].url] } : undefined,
  };
}

export default async function PostPage({ params }: { params: Params }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  let post;
  try { post = await getPost(id, session?.user?.id ?? null); }
  catch (error) { if (error instanceof NotFoundError) notFound(); throw error; }

  const [related, comments, following] = await Promise.all([
    getRelatedPosts(id, session?.user?.id ?? null, 8),
    listComments(id, session?.user?.id ?? null),
    session ? db.follow.findUnique({ where: { followerId_followingId: { followerId: session.user.id, followingId: post.creatorId } } }).then(Boolean) : false,
  ]);

  const image = post.images[0];
  const palette = Array.isArray(image?.palette)
    ? (image.palette as Array<{ hex?: string }>).filter((entry) => typeof entry?.hex === "string").slice(0, 6)
    : [];

  const serializedComments = comments.map((comment) => ({
    ...comment,
    createdAt: comment.createdAt.toISOString(),
    body: comment.isDeleted ? "[deleted]" : comment.body,
    user: {
      id: comment.user.id,
      username: comment.user.username,
      name: comment.user.name,
      image: comment.user.image,
    },
    replies: comment.replies.map((reply) => ({
      ...reply,
      createdAt: reply.createdAt.toISOString(),
      body: reply.isDeleted ? "[deleted]" : reply.body,
      replies: [],
    })),
  }));

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 lg:px-10">
      <div className="mb-6 flex flex-wrap items-center gap-3 text-xs text-muted">
        <Link href="/explore" className="hover:text-signal-text">Explore</Link>
        <span>/</span>
        <Link href={`/explore?category=${post.category.slug}`} className="hover:text-signal-text">{post.category.name}</Link>
        <span>/</span>
        <span className="text-ink">Reference</span>
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
        <div className="space-y-4">
          <div className="relative overflow-hidden border border-line bg-surface">
            {image ? (
              <Image
                src={image.url}
                alt={image.altText ?? post.title}
                width={image.width}
                height={image.height}
                sizes="(max-width: 1024px) 100vw, 65vw"
                className="h-auto max-h-[78vh] w-full object-contain"
                priority
              />
            ) : null}
            {post.images.length > 1 ? (
              <a href={image?.url} target="_blank" rel="noreferrer" className="absolute right-4 top-4 inline-flex items-center gap-2 bg-black/60 px-3 py-2 text-xs text-white backdrop-blur-sm">
                <Maximize2 size={14} /> Full size
              </a>
            ) : null}
          </div>
          {post.images.length > 1 ? (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {post.images.map((item) => (
                <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="relative h-20 w-20 shrink-0 overflow-hidden border border-line">
                  <Image src={item.thumbnailUrl} alt="" fill sizes="80px" className="object-cover" />
                </a>
              ))}
            </div>
          ) : null}

          <CommentSection postId={post.id} initialComments={serializedComments} />
        </div>

        <aside className="space-y-8 lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <Badge tone="signal">{post.category.name}</Badge>
              {post.visibility === "UNLISTED" ? <Badge>Unlisted</Badge> : null}
            </div>
            <h1 className="font-display text-4xl leading-[1.05]">{post.title}</h1>
            {post.description ? <p className="text-sm leading-relaxed text-muted">{post.description}</p> : null}

            <PostDetailActions
              postId={post.id}
              title={post.title}
              imageUrl={image?.thumbnailUrl || image?.url || ""}
              fullImageUrl={image?.url}
              imageWidth={image?.width}
              imageHeight={image?.height}
              creatorUsername={post.creator.username}
              creatorName={post.creator.name ?? post.creator.username}
              categoryName={post.category.name}
              imageId={image?.id}
              liked={post.likedByViewer}
              saved={post.savedByViewer}
              likeCount={post.likeCount}
              saveCount={post.saveCount}
              following={following}
            />

            {isGuestUsername(post.creator.username) ? (
              <div className="flex items-center gap-3 border-y border-line py-4">
                <Avatar src={post.creator.image} name={post.creator.name ?? post.creator.username} size={44} />
                <div>
                  <div className="text-sm font-medium">{post.creator.name ?? post.creator.username}</div>
                  <div className="eyebrow mt-1">Published without an account</div>
                </div>
              </div>
            ) : (
              <Link href={`/profile/${post.creator.username}`} className="flex items-center gap-3 border-y border-line py-4 transition hover:opacity-70">
                <Avatar src={post.creator.image} name={post.creator.name ?? post.creator.username} size={44} />
                <div>
                  <div className="text-sm font-medium">{post.creator.name ?? post.creator.username}</div>
                  <div className="eyebrow mt-1">@{post.creator.username}</div>
                </div>
              </Link>
            )}

            {post.tags.length ? (
              <div className="flex flex-wrap gap-2">
                {post.tags.map((item) => (
                  <Link key={item.tagId} href={`/explore?tag=${item.tag.slug}`} className="rounded-full border border-line px-3 py-1.5 text-xs text-muted transition hover:border-signal hover:text-signal-text">
                    #{item.tag.name}
                  </Link>
                ))}
              </div>
            ) : null}

            {image ? (
              <div className="border border-line bg-surface p-4">
                <span className="eyebrow">Image data</span>
                <div className="mt-3 grid grid-cols-2 gap-3 font-mono text-[11px] text-muted">
                  <span>{image.width} × {image.height} px</span>
                  <span>{image.format.toUpperCase()}</span>
                  <span>{formatCount(image.bytes)} bytes</span>
                  <span>{formatDate(post.createdAt)}</span>
                </div>
                {palette.length ? (
                  <div className="mt-4 flex h-8 overflow-hidden border border-line">
                    {palette.map((color, index) => <span key={index} className="flex-1" style={{ background: color.hex }} title={color.hex} />)}
                  </div>
                ) : null}
                <Link href={`/studio/extractor?imageId=${image.id}`} className="mt-4 inline-flex items-center gap-2 text-xs font-medium hover:text-signal-text">
                  Open full palette <ArrowUpRight size={13} />
                </Link>
              </div>
            ) : null}

            {post.sourceUrl ? (
              <a href={post.sourceUrl} target="_blank" rel="noreferrer noopener" className="flex items-center justify-between border-b border-line py-3 text-xs hover:text-signal-text">
                Source <ExternalLink size={14} />
              </a>
            ) : null}
            {post.attribution ? <p className="text-xs text-muted">Attribution: {post.attribution}</p> : null}
          </div>
        </aside>
      </div>

      <section className="mt-24">
        <SectionHeading
          eyebrow="Continue the thread"
          title="Related references"
          description="Chosen by shared categories and tags."
          action={<Link href="/explore" className={buttonStyles("ghost", "sm")}>Explore more <ArrowUpRight size={14} /></Link>}
        />
        <MasonryGrid posts={related.map(serializePost)} />
      </section>
    </div>
  );
}
