"use client";

import Image from "next/image";
import Link from "next/link";
import { GripVertical, Link2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { apiFetch } from "@/lib/client-api";
import { cn } from "@/lib/utils";

interface Item {
  id: string;
  kind: "IMAGE" | "TEXT";
  note: string | null;
  position: number;
  post?: {
    id: string;
    title: string;
    creator: { username: string; name: string | null };
    images: Array<{ url: string; thumbnailUrl: string; width: number; height: number }>;
    category: { name: string };
  } | null;
}

interface BoardProps {
  collectionId: string;
  title: string;
  description: string | null;
  visibility: "PUBLIC" | "UNLISTED" | "PRIVATE";
  shareToken: string;
  isMoodboard: boolean;
  isOwner: boolean;
  items: Item[];
}

export function CollectionBoard(props: BoardProps) {
  const [items, setItems] = useState(props.items);
  const [dragging, setDragging] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState(props.title);
  const [description, setDescription] = useState(props.description ?? "");
  const [visibility, setVisibility] = useState(props.visibility);
  const [busy, setBusy] = useState(false);

  async function persistOrder(next: Item[]) {
    setItems(next);
    if (!props.isOwner) return;
    try {
      await apiFetch(`/api/collections/${props.collectionId}/items`, {
        method: "PATCH",
        body: JSON.stringify({ orderedIds: next.map((item) => item.id) }),
      });
    } catch { toast.error("Could not save the new order"); }
  }

  function drop(targetId: string) {
    if (!dragging || dragging === targetId) return;
    const next = [...items];
    const from = next.findIndex((item) => item.id === dragging);
    const to = next.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    void persistOrder(next.map((item, position) => ({ ...item, position })));
    setDragging(null);
  }

  async function addNote() {
    if (!note.trim()) return;
    setBusy(true);
    try {
      const created = await apiFetch<Item>(`/api/collections/${props.collectionId}/items`, {
        method: "POST",
        body: JSON.stringify({ kind: "TEXT", note }),
      });
      setItems((current) => [...current, created]);
      setNote("");
      setNoteOpen(false);
      toast.success("Note added");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not add note"); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    const previous = items;
    setItems((current) => current.filter((item) => item.id !== id));
    try {
      await apiFetch(`/api/collections/${props.collectionId}/items/${id}`, { method: "DELETE" });
      toast.success("Item removed");
    } catch { setItems(previous); toast.error("Could not remove item"); }
  }

  async function saveDetails() {
    setBusy(true);
    try {
      await apiFetch(`/api/collections/${props.collectionId}`, {
        method: "PATCH",
        body: JSON.stringify({ title, description, visibility }),
      });
      setEditOpen(false);
      toast.success("Collection updated");
      window.location.reload();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save changes"); }
    finally { setBusy(false); }
  }

  async function copyShareLink() {
    const url = `${window.location.origin}/collections/shared/${props.shareToken}`;
    await navigator.clipboard.writeText(url);
    toast.success("Share link copied");
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-8">
        <div className="max-w-2xl">
          <span className="eyebrow">{props.isMoodboard ? "Moodboard" : "Collection"} · {props.visibility.toLowerCase()}</span>
          <h1 className="mt-3 font-display text-5xl sm:text-6xl">{props.title}</h1>
          {props.description ? <p className="mt-4 text-sm leading-relaxed text-muted">{props.description}</p> : null}
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{items.length} pieces</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={copyShareLink}><Link2 size={14} /> Copy share link</Button>
          {props.isOwner ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setNoteOpen(true)}><Plus size={14} /> Add note</Button>
              <Button variant="signal" size="sm" onClick={() => setEditOpen(true)}>Edit board</Button>
            </>
          ) : null}
        </div>
      </div>

      {items.length ? (
        <div className={cn("mt-10 gap-4", props.isMoodboard ? "columns-1 sm:columns-2 lg:columns-3" : "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4")}>
          {items.map((item) => (
            <article
              key={item.id}
              draggable={props.isOwner}
              onDragStart={() => setDragging(item.id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => drop(item.id)}
              className={cn(
                "group relative mb-4 break-inside-avoid border border-line bg-surface p-2 transition",
                dragging === item.id ? "opacity-40" : "opacity-100",
                props.isOwner ? "cursor-grab active:cursor-grabbing" : "",
              )}
            >
              {item.post?.images[0] ? (
                <>
                  <div className="relative overflow-hidden bg-canvas" style={{ aspectRatio: `${item.post.images[0].width} / ${item.post.images[0].height}` }}>
                    <Image src={item.post.images[0].thumbnailUrl} alt={item.post.title} fill sizes="33vw" className="object-cover transition duration-500 group-hover:scale-105" />
                  </div>
                  <div className="mt-3 px-1 pb-1">
                    <Link href={`/post/${item.post.id}`} className="line-clamp-1 text-sm font-medium hover:text-signal-text">{item.post.title}</Link>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-muted">
                      <span>@{item.post.creator.username}</span>
                      <span>{item.post.category.name}</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex min-h-40 flex-col justify-between bg-canvas p-5 font-display text-xl italic leading-snug">
                  <p>{item.note}</p>
                  <span className="eyebrow mt-6 not-italic">Note</span>
                </div>
              )}
              {item.note && item.post ? <p className="mt-2 border-t border-line px-1 pt-2 text-xs italic text-muted">{item.note}</p> : null}
              {props.isOwner ? (
                <div className="absolute right-3 top-3 flex gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                  <span className="rounded-full bg-black/60 p-1.5 text-white"><GripVertical size={13} /></span>
                  <button onClick={() => remove(item.id)} aria-label="Remove item" className="rounded-full bg-black/60 p-1.5 text-white hover:bg-signal"><Trash2 size={13} /></button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-10 border border-dashed border-line p-16 text-center">
          <p className="font-display text-2xl">An empty board.</p>
          <p className="mt-2 text-sm text-muted">Save references from Explore, then arrange them here.</p>
          <Button href="/explore" variant="secondary" size="sm" className="mt-5">Find references</Button>
        </div>
      )}

      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title="Add a note">
        <div className="space-y-5">
          <Field label="Note"><Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="A thought to keep with this board…" /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNoteOpen(false)}>Cancel</Button>
            <Button variant="signal" onClick={addNote} disabled={busy || !note.trim()}>Add note</Button>
          </div>
        </div>
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit collection">
        <div className="space-y-5">
          <Field label="Title"><Input value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
          <Field label="Description"><Textarea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
          <Field label="Visibility">
            <Select value={visibility} onChange={(event) => setVisibility(event.target.value as BoardProps["visibility"])}>
              <option value="PUBLIC">Public</option>
              <option value="UNLISTED">Unlisted</option>
              <option value="PRIVATE">Private</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button variant="signal" onClick={saveDetails} disabled={busy}>Save changes</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
