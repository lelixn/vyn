import type { PostView } from "@/lib/services/post-service";
import type { PostCardData } from "@/types/domain";

export function serializePost(post: PostView): PostCardData {
  return {
    id: post.id,
    title: post.title,
    description: post.description,
    likeCount: post.likeCount,
    saveCount: post.saveCount,
    viewCount: post.viewCount,
    likedByViewer: post.likedByViewer,
    savedByViewer: post.savedByViewer,
    createdAt: post.createdAt.toISOString(),
    images: post.images.map((image) => ({
      id: image.id,
      url: image.url,
      thumbnailUrl: image.thumbnailUrl,
      width: image.width,
      height: image.height,
      altText: image.altText,
    })),
    creator: {
      id: post.creator.id,
      username: post.creator.username,
      name: post.creator.name,
      image: post.creator.image,
    },
    category: {
      name: post.category.name,
      slug: post.category.slug,
      color: post.category.color,
    },
    tags: post.tags.map((tag) => ({ tag: { name: tag.tag.name, slug: tag.tag.slug } })),
  };
}
