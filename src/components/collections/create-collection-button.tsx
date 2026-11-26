"use client";

import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { apiFetch } from "@/lib/client-api";

export function CreateCollectionButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("PUBLIC");
  const [isMoodboard, setMoodboard] = useState(true);
  const [busy, setBusy] = useState(false);

  async function create() {
    if (title.trim().length < 2) { toast.error("Give your collection a title"); return; }
    setBusy(true);
    try {
      const collection = await apiFetch<{ id: string }>("/api/collections", {
        method: "POST",
        body: JSON.stringify({ title, description, visibility, isMoodboard }),
      });
      toast.success("Collection created");
      setOpen(false);
      router.push(`/collections/${collection.id}`);
      router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create collection"); }
    finally { setBusy(false); }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="signal"><Plus size={16} /> New collection</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Create a collection">
        <div className="space-y-5">
          <Field label="Title"><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Material Library" /></Field>
          <Field label="Description"><Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What ties these references together?" /></Field>
          <Field label="Visibility">
            <Select value={visibility} onChange={(event) => setVisibility(event.target.value)}>
              <option value="PUBLIC">Public — shareable</option>
              <option value="UNLISTED">Unlisted — link only</option>
              <option value="PRIVATE">Private</option>
            </Select>
          </Field>
          <label className="flex items-center justify-between border-t border-line pt-4 text-sm">
            Moodboard layout
            <input type="checkbox" checked={isMoodboard} onChange={(event) => setMoodboard(event.target.checked)} className="h-4 w-4 accent-[var(--signal)]" />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="signal" onClick={create} disabled={busy}>{busy ? "Creating…" : "Create"}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
