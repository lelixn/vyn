"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/form";
import { apiFetch } from "@/lib/client-api";
import { relativeTime } from "@/lib/utils";

interface CommentData {
  id: string;
  body: string;
  createdAt: string;
  user: { id: string; username: string; name: string | null; image: string | null };
  replies: CommentData[];
}

function CommentItem({ comment, onReply }: { comment: CommentData; onReply?: (id: string, name: string) => void }) {
  return (
    <div className="border-t border-line py-5">
      <div className="flex gap-3">
        <Avatar src={comment.user.image} name={comment.user.name ?? comment.user.username} size={32} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium">{comment.user.name ?? comment.user.username}</span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{relativeTime(comment.createdAt)}</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed">{comment.body}</p>
          {onReply ? <button onClick={() => onReply(comment.id, comment.user.username ?? "")} className="mt-2 text-xs text-muted hover:text-signal-text">Reply</button> : null}
        </div>
      </div>
      {comment.replies.length ? (
        <div className="ml-11 mt-3 space-y-1 border-l border-line pl-4">
          {comment.replies.map((reply) => <CommentItem key={reply.id} comment={reply} />)}
        </div>
      ) : null}
    </div>
  );
}

export function CommentSection({ postId, initialComments }: { postId: string; initialComments: CommentData[] }) {
  const { status } = useSession();
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [parent, setParent] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (status !== "authenticated") { toast.info("Sign in to comment"); return; }
    if (!body.trim() || busy) return;
    setBusy(true);
    try {
      await apiFetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body, parentId: parent?.id }),
      });
      const fresh = await apiFetch<CommentData[]>(`/api/posts/${postId}/comments`);
      setComments(fresh);
      setBody("");
      setParent(null);
      toast.success("Comment added");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not add comment"); }
    finally { setBusy(false); }
  }

  return (
    <section className="mt-16">
      <div className="flex items-baseline justify-between border-b border-line pb-4">
        <h2 className="font-display text-3xl">Conversation</h2>
        <span className="eyebrow">{comments.length} notes</span>
      </div>

      <div className="mt-6 max-w-2xl">
        {parent ? (
          <div className="mb-3 flex items-center justify-between border border-line bg-surface px-3 py-2 text-xs text-muted">
            Replying to @{parent.name}
            <button onClick={() => setParent(null)} className="hover:text-signal-text">Cancel</button>
          </div>
        ) : null}
        <Field label="Add a note">
          <Textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="What does this remind you of?" />
        </Field>
        <div className="mt-3 flex justify-end">
          <Button onClick={submit} variant="signal" disabled={busy || !body.trim()}>{busy ? "Posting…" : "Post note"}</Button>
        </div>
      </div>

      <div className="mt-10 max-w-2xl">
        {comments.length ? comments.map((comment) => (
          <CommentItem key={comment.id} comment={comment} onReply={(id, name) => setParent({ id, name })} />
        )) : <p className="py-8 text-sm text-muted">No notes yet. Start the conversation.</p>}
      </div>
    </section>
  );
}
