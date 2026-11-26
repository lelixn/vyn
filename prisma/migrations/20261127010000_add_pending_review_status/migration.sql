-- User uploads are held out of public feeds until a moderator approves them.
ALTER TYPE "PostStatus" ADD VALUE IF NOT EXISTS 'PENDING_REVIEW' AFTER 'DRAFT';
