import { PostCard } from "./post-card";
import { EmptyState } from "@/components/ui/display";
import type { PostCardData } from "@/types/domain";

export function MasonryGrid({ posts, columns = "auto" }: { posts: PostCardData[]; columns?: "auto" | "three" }) {
  if (!posts.length) {
    return <EmptyState title="A blank canvas" description="Nothing matches these filters yet. Try another category or be the first to publish here." />;
  }
  return (
    <div className={columns === "three" ? "columns-1 gap-4 sm:columns-2 lg:columns-3" : "masonry"}>
      {posts.map((post, index) => <PostCard key={post.id} post={post} priority={index < 4} />)}
    </div>
  );
}
