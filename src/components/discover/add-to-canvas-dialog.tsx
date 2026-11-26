"use client";

import { useRouter } from "next/navigation";
import { FolderPlus, Layers3, LoaderCircle, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { createBoardRecord, readActiveBoardId, readLocalBoards, upsertLocalBoard, writePendingImport } from "@/lib/canvas/store";
import { createCanvasDoc } from "@/lib/canvas/doc";
import type { CanvasBoardLocal } from "@/lib/canvas/types";
import { cn } from "@/lib/utils";

export interface CanvasImportInput {
  id: string;
  source: string;
  title: string;
  previewUrl: string;
  fullUrl: string;
  sourceUrl: string;
  creator: string | null;
  license: string | null;
  width: number | null;
  height: number | null;
  color: string | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  items: CanvasImportInput[];
}

export function AddToCanvasDialog({ open, onClose, items }: Props) {
  const router = useRouter();
  const [boards, setBoards] = useState<CanvasBoardLocal[]>([]);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [selectedId, setSelectedId] = useState<string>("");
  const [newName, setNewName] = useState("New canvas");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const local = readLocalBoards();
    setBoards(local);
    const active = readActiveBoardId();
    setSelectedId(local.find((board) => board.id === active)?.id ?? local[0]?.id ?? "");
    setMode(local.length ? "existing" : "new");
    setNewName(items.length > 1 ? "Reference collection" : (items[0]?.title ?? "New canvas").slice(0, 60));
  }, [open, items]);

  const count = items.length;
  const selectedBoard = useMemo(() => boards.find((board) => board.id === selectedId) ?? null, [boards, selectedId]);

  const confirm = async () => {
    if (!count) return;
    setBusy(true);
    try {
      let targetId = selectedId;
      if (mode === "new" || !targetId) {
        const board = createBoardRecord(newName.trim() || "New canvas", createCanvasDoc());
        if (!upsertLocalBoard(board)) throw new Error("Browser storage is full. Remove an old board first.");
        targetId = board.id;
      }
      const ok = writePendingImport({
        boardId: targetId,
        boardName: mode === "new" ? newName.trim() : selectedBoard?.name,
        items: items.map((item) => ({ ...item })),
        createdAt: new Date().toISOString(),
      });
      if (!ok) throw new Error("Browser storage is full. Remove an old board first.");
      toast.success(`${count} ${count === 1 ? "reference" : "references"} queued for the canvas`);
      onClose();
      router.push(`/studio/canvas?board=${targetId}`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not add to canvas");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={count > 1 ? `Add ${count} references to canvas` : "Add to canvas"}>
      <div className="space-y-5">
        {count ? (
          <div className="flex items-center gap-2 overflow-x-auto border border-line bg-canvas p-2">
            {items.slice(0, 6).map((item) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={item.id} src={item.previewUrl} alt="" className="h-14 w-14 shrink-0 border border-line object-cover" />
            ))}
            {count > 6 ? <span className="shrink-0 font-mono text-[11px] text-muted">+{count - 6}</span> : null}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-1 rounded-md border border-line bg-canvas p-1">
          <button
            type="button"
            onClick={() => setMode("existing")}
            disabled={!boards.length}
            className={cn("rounded px-2 py-2 text-xs font-medium transition disabled:opacity-40", mode === "existing" ? "bg-ink text-canvas" : "text-muted hover:text-ink")}
          >
            Existing board
          </button>
          <button
            type="button"
            onClick={() => setMode("new")}
            className={cn("rounded px-2 py-2 text-xs font-medium transition", mode === "new" ? "bg-ink text-canvas" : "text-muted hover:text-ink")}
          >
            New board
          </button>
        </div>

        {mode === "existing" ? (
          boards.length ? (
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {boards.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => setSelectedId(board.id)}
                  className={cn("flex w-full items-center gap-3 border p-2 text-left transition", selectedId === board.id ? "border-signal bg-signal/5" : "border-line hover:border-ink")}
                >
                  {board.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={board.thumbnailUrl} alt="" className="h-10 w-10 border border-line object-cover" />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center border border-line bg-canvas text-muted"><Layers3 size={15} /></span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{board.name}</span>
                    <span className="block font-mono text-[9px] uppercase tracking-wider text-muted">{board.doc.elements.length} layers · {board.remoteId ? "cloud" : "local"}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No boards on this device yet. Create one instead.</p>
          )
        ) : (
          <Field label="Board name" hint="A fresh canvas will be created with these references placed inside.">
            <Input value={newName} onChange={(event) => setNewName(event.target.value)} maxLength={80} placeholder="New canvas" autoFocus />
          </Field>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted"><FolderPlus size={13} /> Boards save on this device; sign in to sync.</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
            <Button variant="signal" size="sm" onClick={confirm} disabled={busy || !count || (mode === "existing" && !selectedId)}>
              {busy ? <LoaderCircle size={13} className="animate-spin" /> : <Plus size={13} />}
              {mode === "new" ? "Create & add" : "Add to board"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
