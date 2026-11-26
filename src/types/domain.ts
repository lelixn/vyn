export interface PostImageData {
  id?: string;
  url: string;
  thumbnailUrl: string;
  width: number;
  height: number;
  altText?: string | null;
}

export interface PostCardData {
  id: string;
  title: string;
  description?: string | null;
  likeCount: number;
  saveCount: number;
  viewCount: number;
  likedByViewer: boolean;
  savedByViewer: boolean;
  createdAt: string;
  images: PostImageData[];
  creator: { id?: string; username: string; name: string | null; image?: string | null };
  category: { name: string; slug: string; color?: string };
  tags: Array<{ tag: { name: string; slug: string } }>;
}

export interface FeedResponse {
  posts: PostCardData[];
  nextCursor: string | null;
}
