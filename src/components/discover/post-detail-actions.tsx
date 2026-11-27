"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Bookmark, Flag, Heart, Layers3, Link2, Palette, UserPlus, UserCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { AddToCanvasDialog, type CanvasImportInput } from "@/components/discover/add-to-canvas-dialog";
import { useLocalBookmarks } from "@/lib/browser-store";
import { apiFetch } from "@/lib/client-api";
import { isGuestUsername } from "@/lib/identity";
import { cn, formatCount } from "@/lib/utils";

interface Props {
  postId: string;
  title: string;
  imageUrl: string;
  fullImageUrl?: string;
  imageWidth?: number | null;
  imageHeight?: number | null;
  creatorUsername: string;
  creatorName: string;
  categoryName: string;
  imageId?: string;
  liked: boolean;
  saved: boolean;
  likeCount: number;
  saveCount: number;
  following: boolean;
}

const reasons = ["SPAM", "HARASSMENT", "ADULT", "COPYRIGHT", "VIOLENCE", "OTHER"] as const;

export function PostDetailActions(props: Props) {
  const { status } = useSession();
  const authenticated = status === "authenticated";
  const localBookmarks = useLocalBookmarks();
  const router = useRouter();
  const [liked, setLiked] = useState(props.liked);
  const [saved, setSaved] = useState(props.saved);
  const [likes, setLikes] = useState(props.likeCount);
  const [saves, setSaves] = useState(props.saveCount);
  const [following, setFollowing] = useState(props.following);
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState<(typeof reasons)[number]>("SPAM");
  const [details, setDetails] = useState("");
  const [canvasOpen, setCanvasOpen] = useState(false);
  const savedActive = authenticated ? saved : localBookmarks.has(props.postId);
  const creatorIsGuest = isGuestUsername(props.creatorUsername);
  const canvasItem: CanvasImportInput = {
    id: props.imageId ?? props.postId,
    source: "community",
    title: props.title,
    previewUrl: props.imageUrl,
    fullUrl: props.fullImageUrl || props.imageUrl,
    sourceUrl: `/post/${props.postId}`,
    creator: props.creatorName,
    license: null,
    width: props.imageWidth ?? null,
    height: props.imageHeight ?? null,
    color: null,
  };

  function requireAuth() {
    if (!authenticated) { toast.info("This action needs an optional account"); return false; }
    return true;
  }

  async function toggle(kind: "like" | "save") {
    if (!authenticated && kind === "save") {
      const result = localBookmarks.toggle({
        postId: props.postId,
        title: props.title,
        imageUrl: props.imageUrl,
        creatorUsername: props.creatorUsername,
        creatorName: props.creatorName,
        categoryName: props.categoryName,
      });
      if (!result.ok) {
        toast.error("Browser storage is full — remove an older save and try again.");
        return;
      }
      toast.success(result.saved ? "Saved on this device" : "Removed from local saves");
      return;
    }
    if (!requireAuth() || busy) return;
    const active = kind === "like" ? liked : saved;
    setBusy(true);
    if (kind === "like") { setLiked(!active); setLikes((v) => v + (active ? -1 : 1)); }
    else { setSaved(!active); setSaves((v) => v + (active ? -1 : 1)); }
    try {
      await apiFetch(`/api/posts/${props.postId}/${kind}`, { method: active ? "DELETE" : "POST" });
    } catch {
      if (kind === "like") { setLiked(active); setLikes(props.likeCount); }
      else { setSaved(active); setSaves(props.saveCount); }
      toast.error("Could not update. Please try again.");
    } finally { setBusy(false); }
  }

  async function toggleFollow() {
    if (!requireAuth() || busy) return;
    setBusy(true);
    setFollowing(!following);
    try {
      await apiFetch(`/api/users/${props.creatorUsername}/follow`, { method: following ? "DELETE" : "POST" });
      router.refresh();
    } catch { setFollowing(following); toast.error("Could not update follow"); }
    finally { setBusy(false); }
  }

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: "VYN reference", url }).catch(() => undefined);
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    }
  }

  async function submitReport() {
    try {
      await apiFetch("/api/reports", { method: "POST", body: JSON.stringify({ postId: props.postId, reason, details }) });
      toast.success("Report sent. Thank you for looking out for the community.");
      setReportOpen(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not send report"); }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => toggle("like")} variant={liked ? "signal" : "secondary"} size="md">
          <Heart size={16} fill={liked ? "currentColor" : "none"} /> {formatCount(likes)}
        </Button>
        <Button onClick={() => toggle("save")} variant={savedActive ? "signal" : "secondary"} size="md">
          <Bookmark size={16} fill={savedActive ? "currentColor" : "none"} /> {savedActive ? "Saved" : "Save"} · {formatCount(saves)}
        </Button>
        <Button onClick={() => setCanvasOpen(true)} variant="secondary" size="md">
          <Layers3 size={16} /> Add to Canvas
        </Button>
        <IconButton label="Copy or share link" onClick={share}><Link2 size={16} /></IconButton>
        {props.imageId ? (
          <IconButton label="Extract colors" onClick={() => window.open(`/studio/extractor?imageId=${props.imageId}`, "_blank")}><Palette size={16} /></IconButton>
        ) : null}
        <IconButton label="Report this post" onClick={() => setReportOpen(true)}><Flag size={16} /></IconButton>
      </div>

      {!creatorIsGuest ? (
        <button
          onClick={toggleFollow}
          className={cn(
            "mt-4 inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.1em] transition hover:text-signal-text",
            following ? "text-sea" : "text-ink",
          )}
        >
          {following ? <UserCheck size={14} /> : <UserPlus size={14} />}
          {following ? "Following creator" : `Follow @${props.creatorUsername}`}
        </button>
      ) : null}

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report this reference">
        <div className="space-y-5">
          <Field label="Reason">
            <Select value={reason} onChange={(event) => setReason(event.target.value as (typeof reasons)[number])}>
              {reasons.map((item) => <option key={item} value={item}>{item.toLowerCase()}</option>)}
            </Select>
          </Field>
          <Field label="Details" hint="Optional context helps our moderators.">
            <Textarea value={details} onChange={(event) => setDetails(event.target.value)} placeholder="What should we know?" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button variant="signal" onClick={submitReport}>Send report</Button>
          </div>
        </div>
      </Modal>
      <AddToCanvasDialog open={canvasOpen} onClose={() => setCanvasOpen(false)} items={[canvasItem]} />
    </>
  );
}
