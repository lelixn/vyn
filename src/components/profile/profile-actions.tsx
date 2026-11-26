"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Ban, Check, Settings2, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { apiFetch } from "@/lib/client-api";

interface Props {
  id: string;
  username: string;
  name: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  isOwner: boolean;
  following: boolean;
  blocked: boolean;
}

export function ProfileActions(props: Props) {
  const { status } = useSession();
  const router = useRouter();
  const [following, setFollowing] = useState(props.following);
  const [blocked, setBlocked] = useState(props.blocked);
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(props.name ?? "");
  const [bio, setBio] = useState(props.bio ?? "");
  const [location, setLocation] = useState(props.location ?? "");
  const [website, setWebsite] = useState(props.website ?? "");

  async function follow() {
    if (status !== "authenticated") { toast.info("Sign in to follow creators"); return; }
    setBusy(true);
    setFollowing(!following);
    try {
      await apiFetch(`/api/users/${props.username}/follow`, { method: following ? "DELETE" : "POST" });
      router.refresh();
    } catch { setFollowing(following); toast.error("Could not update follow"); }
    finally { setBusy(false); }
  }

  async function block() {
    if (status !== "authenticated" || busy) return;
    setBusy(true);
    setBlocked(!blocked);
    try {
      await apiFetch(`/api/blocks?userId=${props.id}`, { method: blocked ? "DELETE" : "POST" });
      toast.success(blocked ? "Creator unblocked" : "Creator blocked");
      router.refresh();
    } catch { setBlocked(blocked); toast.error("Could not update block"); }
    finally { setBusy(false); }
  }

  async function saveProfile() {
    setBusy(true);
    try {
      await apiFetch("/api/me", { method: "PATCH", body: JSON.stringify({ name, bio, location, website }) });
      setEditOpen(false);
      toast.success("Profile updated");
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save profile"); }
    finally { setBusy(false); }
  }

  if (props.isOwner) {
    return (
      <>
        <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}><Settings2 size={15} /> Edit profile</Button>
        <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit profile">
          <div className="space-y-5">
            <Field label="Name"><Input value={name} onChange={(event) => setName(event.target.value)} /></Field>
            <Field label="Bio"><Textarea value={bio} onChange={(event) => setBio(event.target.value)} /></Field>
            <Field label="Location"><Input value={location} onChange={(event) => setLocation(event.target.value)} /></Field>
            <Field label="Website"><Input value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://" /></Field>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button variant="signal" onClick={saveProfile} disabled={busy}>Save</Button>
            </div>
          </div>
        </Modal>
      </>
    );
  }

  return (
    <div className="flex gap-2">
      <Button variant={following ? "secondary" : "signal"} size="sm" onClick={follow} disabled={busy}>
        {following ? <><Check size={15} /> Following</> : <><UserPlus size={15} /> Follow</>}
      </Button>
      <Button variant="ghost" size="sm" onClick={block} disabled={busy} aria-label={blocked ? "Unblock creator" : "Block creator"}>
        <Ban size={15} /> {blocked ? "Unblock" : "Block"}
      </Button>
      {blocked ? <span className="self-center text-xs text-muted">You won't see this creator in your feed.</span> : null}
      <Link href={`/collections?username=${props.username}`} className="sr-only">Collections</Link>
    </div>
  );
}
