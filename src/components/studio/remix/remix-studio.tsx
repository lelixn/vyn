"use client";

import { useSession } from "next-auth/react";
import { ArrowDown, ArrowUp, Circle, Download, Eye, EyeOff, ImagePlus, Layers3, Monitor, Save, Smartphone, Sparkles, Square, Trash2, Type, Upload } from "lucide-react";
import { toast } from "sonner";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import type Konva from "konva";
import { Modal } from "@/components/ui/modal";
import { useLocalItems } from "@/lib/browser-store";
import { apiFetch } from "@/lib/client-api";
import { ColorControl, ControlSection, NumberControl, SegmentedControl, SliderControl, TextControl, ToggleControl } from "../studio-controls";
import { ErrorPanel, StudioBadge, StudioButton, StudioNote } from "../studio-primitives";
import { StudioShell, type StudioRailItem } from "../studio-shell";
import { clamp, createId, cx, dataUrlToBlob, downloadDataUrl, messageOf, normalizeHex, readFileAsDataUrl } from "../studio-utils";
import { RemixCanvas } from "./remix-canvas";
import { createDoc, layerLabel, parseDoc, REMIX_PRESETS, type LayerPatch, type RemixDoc, type RemixDraft, type RemixLayer, type RemixTool } from "./remix-types";

interface UploadAsset { url: string; key: string; width: number; height: number; mimeType: string; bytes: number }

const rail: StudioRailItem[] = [
  { id: "canvas", label: "Canvas", icon: Square },
  { id: "elements", label: "Elements", icon: Sparkles },
  { id: "layers", label: "Layers", icon: Layers3 },
  { id: "drafts", label: "Drafts", icon: Save },
  { id: "export", label: "Export", icon: Download },
];

export function RemixStudio() {
  const { status } = useSession();
  const authenticated = status === "authenticated";
  const localDrafts = useLocalItems<RemixDraft>("remix-projects");
  const stageRef = useRef<Konva.Stage>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [doc, setDoc] = useState<RemixDoc>(() => createDoc());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<RemixTool>("select");
  const [name, setName] = useState("Untitled remix");
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accountDrafts, setAccountDrafts] = useState<RemixDraft[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selected = doc.layers.find((layer) => layer.id === selectedId) ?? null;

  const refreshDrafts = useCallback(async () => {
    if (!authenticated) {
      setAccountDrafts([]);
      setDraftsLoading(false);
      return;
    }
    try {
      const items = await apiFetch<RemixDraft[]>("/api/remix-projects");
      setAccountDrafts(items);
    } catch {
      /* drafts are supplementary; the editor keeps working */
    } finally {
      setDraftsLoading(false);
    }
  }, [authenticated]);

  useEffect(() => { void refreshDrafts(); }, [refreshDrafts]);

  const addLayer = useCallback((kind: Exclude<RemixTool, "select">) => {
    const id = createId();
    const base = {
      id,
      name: kind === "text" ? "Text" : layerLabel(kind),
      x: 0,
      y: 0,
      rotation: 0,
      opacity: 1,
      visible: true,
    };
    setDoc((current) => {
      const cxPos = current.width / 2;
      const cyPos = current.height / 2;
      const size = Math.round(Math.min(current.width, current.height) * 0.32);
      const layer: RemixLayer = kind === "text"
        ? { ...base, kind: "text", text: "Your headline", fontSize: Math.round(current.width * 0.055), fill: "#171714", width: Math.round(current.width * 0.7), x: cxPos - current.width * 0.35, y: cyPos - current.width * 0.03 }
        : { ...base, kind, fill: "#E4573D", width: size, height: size, x: cxPos - size / 2, y: cyPos - size / 2 };
      return { ...current, layers: [...current.layers, layer] };
    });
    setSelectedId(id);
    setTool("select");
  }, []);

  const handleImage = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file");
      return;
    }
    setError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      let uploaded: UploadAsset | null = null;
      try {
        const form = new FormData();
        form.append("file", file);
        uploaded = await apiFetch<UploadAsset>("/api/uploads", { method: "POST", body: form });
      } catch {
        toast.warning("Image added locally — storage upload failed");
      }
      const id = createId();
      setDoc((current) => {
        const sourceWidth = uploaded?.width ?? 1200;
        const sourceHeight = uploaded?.height ?? 1200;
        const scale = Math.min(1, (current.width * 0.7) / sourceWidth, (current.height * 0.7) / sourceHeight);
        const width = Math.max(8, Math.round(sourceWidth * scale));
        const height = Math.max(8, Math.round(sourceHeight * scale));
        const layer: RemixLayer = {
          id,
          kind: "image",
          name: file.name.replace(/\.[^.]+$/, "").slice(0, 32) || "Image",
          src: dataUrl,
          ...(uploaded ? { remoteUrl: uploaded.url } : {}),
          x: Math.round((current.width - width) / 2),
          y: Math.round((current.height - height) / 2),
          width,
          height,
          rotation: 0,
          opacity: 1,
          visible: true,
        };
        return { ...current, layers: [...current.layers, layer] };
      });
      setSelectedId(id);
      setTool("select");
      toast.success("Image added to canvas");
    } catch (caught) {
      setError(messageOf(caught, "That image could not be added"));
    }
  }, []);

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void handleImage(file);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) void handleImage(file);
  }

  function updateLayer(id: string, patch: LayerPatch) {
    setDoc((current) => ({
      ...current,
      layers: current.layers.map((layer) => (layer.id === id ? { ...layer, ...patch } as RemixLayer : layer)),
    }));
  }

  function deleteLayer(id: string) {
    setDoc((current) => ({ ...current, layers: current.layers.filter((layer) => layer.id !== id) }));
    setSelectedId((current) => (current === id ? null : current));
  }

  function moveLayer(id: string, direction: "up" | "down" | "front" | "back") {
    setDoc((current) => {
      const index = current.layers.findIndex((layer) => layer.id === id);
      if (index < 0) return current;
      const layers = [...current.layers];
      const [layer] = layers.splice(index, 1);
      if (!layer) return current;
      const target = direction === "front" ? layers.length : direction === "back" ? 0 : direction === "up" ? Math.min(layers.length, index + 1) : Math.max(0, index - 1);
      layers.splice(target, 0, layer);
      return { ...current, layers };
    });
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (!selectedId) return;
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteLayer(selectedId);
        return;
      }
      const step = event.shiftKey ? 10 : 1;
      const offsets: Record<string, { x: number; y: number }> = {
        ArrowLeft: { x: -step, y: 0 },
        ArrowRight: { x: step, y: 0 },
        ArrowUp: { x: 0, y: -step },
        ArrowDown: { x: 0, y: step },
      };
      const offset = offsets[event.key];
      if (!offset) return;
      event.preventDefault();
      const layer = doc.layers.find((entry) => entry.id === selectedId);
      if (layer) updateLayer(selectedId, { x: layer.x + offset.x, y: layer.y + offset.y });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, doc.layers]);

  function applyPreset(presetId: string) {
    const preset = REMIX_PRESETS.find((entry) => entry.id === presetId);
    if (!preset) return;
    setDoc((current) => ({ ...current, width: preset.width, height: preset.height }));
    toast.success(`Canvas set to ${preset.label.toLowerCase()}`);
  }

  function exportPng() {
    const stage = stageRef.current;
    if (!stage) return;
    downloadDataUrl(stage.toDataURL({ pixelRatio: 2, mimeType: "image/png" }), `vyn-remix-${Date.now()}.png`);
    toast.success("PNG exported at 2×");
  }

  function serializedCanvas() {
    const children = doc.layers.map((layer) => layer.kind === "image" && layer.remoteUrl ? { ...layer, src: layer.remoteUrl } : { ...layer });
    return {
      version: 1,
      width: doc.width,
      height: doc.height,
      background: doc.background,
      transparent: doc.transparent,
      layers: children,
      children,
    };
  }

  async function saveDraft() {
    if (!stageRef.current) return;
    const canvas = serializedCanvas();

    if (!authenticated) {
      if (JSON.stringify(canvas).length > 3_000_000) {
        toast.error("This canvas is too large for browser storage — export a PNG instead");
        return;
      }
      const localId = `local-${createId()}`;
      const savedAtValue = new Date().toISOString();
      const saved = localDrafts.upsert({
        id: localId,
        name: name.trim() || "Untitled remix",
        canvas,
        thumbnailUrl: null,
        updatedAt: savedAtValue,
      });
      if (!saved) return;
      setProjectId(localId);
      setSavedAt(savedAtValue);
      setSaveOpen(false);
      toast.success("Remix draft saved on this device");
      return;
    }

    setSaving(true);
    try {
      const stage = stageRef.current;
      if (!stage) return;
      const thumbnail = dataUrlToBlob(stage.toDataURL({ pixelRatio: 0.25, mimeType: "image/png" }));
      const form = new FormData();
      form.append("file", thumbnail, `remix-${Date.now()}.png`);
      const uploaded = await apiFetch<UploadAsset>("/api/uploads", { method: "POST", body: form });
      const saved = await apiFetch<{ id: string }>("/api/remix-projects", {
        method: "POST",
        body: JSON.stringify({
          ...(projectId && !projectId.startsWith("local-") ? { id: projectId } : {}),
          name: name.trim() || "Untitled remix",
          canvas,
          thumbnailUrl: uploaded.url,
        }),
      });
      setProjectId(saved.id);
      setSavedAt(new Date().toISOString());
      setSaveOpen(false);
      await refreshDrafts();
      toast.success("Remix draft saved");
    } catch (caught) {
      toast.error(messageOf(caught, "The draft could not be saved"));
    } finally {
      setSaving(false);
    }
  }

  async function loadDraft(draft: RemixDraft) {
    const parsed = parseDoc(draft.canvas);
    if (!parsed) {
      toast.error("That draft uses an unsupported canvas format");
      return;
    }
    setDoc(parsed);
    setSelectedId(null);
    setName(draft.name);
    setProjectId(draft.id);
    toast.success(`Loaded “${draft.name}”`);
  }

  const drafts = authenticated ? accountDrafts : localDrafts.items;

  const inspector = (
    <div className="divide-y divide-line">
      <ControlSection id="studio-section-canvas" title="01 — Canvas" description="Choose a format and a base fill.">
        <div className="grid grid-cols-3 gap-2">
          {REMIX_PRESETS.map((preset) => {
            const active = doc.width === preset.width && doc.height === preset.height;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => applyPreset(preset.id)}
                className={cx("flex h-16 flex-col items-center justify-center gap-1 rounded-md border text-[10px] transition", active ? "border-signal bg-signal/10 text-signal-text" : "border-line text-muted hover:bg-canvas hover:text-ink")}
              >
                {preset.id === "square" ? <Square size={16} /> : preset.id === "story" ? <Smartphone size={16} /> : <Monitor size={16} />}
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <NumberControl label="Width" value={doc.width} min={64} max={4096} onChange={(width) => setDoc((current) => ({ ...current, width: clamp(width, 64, 4096) }))} />
          <NumberControl label="Height" value={doc.height} min={64} max={4096} onChange={(height) => setDoc((current) => ({ ...current, height: clamp(height, 64, 4096) }))} />
        </div>
        <ColorControl label="Background" value={normalizeHex(doc.background) ?? "#F7F5F1"} onChange={(background) => setDoc((current) => ({ ...current, background }))} disabled={doc.transparent} />
        <ToggleControl label="Transparent background" description="Show the checkerboard and export with alpha" checked={doc.transparent} onChange={(transparent) => setDoc((current) => ({ ...current, transparent }))} />
      </ControlSection>

      <ControlSection id="studio-section-elements" title="02 — Elements" description="Add layers, then drag or transform them on the canvas.">
        <input ref={fileInputRef} type="file" accept="image/*" className="sr-only" onChange={onFileChange} aria-label="Upload an image layer" />
        <div className="grid grid-cols-2 gap-2">
          <StudioButton variant="secondary" onClick={() => fileInputRef.current?.click()}><ImagePlus size={14} /> Image</StudioButton>
          <StudioButton variant="secondary" onClick={() => addLayer("text")}><Type size={14} /> Text</StudioButton>
          <StudioButton variant="secondary" onClick={() => addLayer("rect")}><Square size={14} /> Rect</StudioButton>
          <StudioButton variant="secondary" onClick={() => addLayer("circle")}><Circle size={14} /> Circle</StudioButton>
        </div>
        <StudioButton variant="secondary" className="w-full" onClick={() => addLayer("star")}>
          <Sparkles size={14} /> Star
        </StudioButton>
        <SegmentedControl<RemixTool>
          label="Quick add"
          value={tool}
          onChange={(next) => { setTool(next); if (next !== "select") addLayer(next); }}
          options={[
            { value: "select", label: "Select" },
            { value: "text", label: "Text", icon: <Type size={12} /> },
            { value: "rect", label: "Rect", icon: <Square size={12} /> },
            { value: "circle", label: "Circle", icon: <Circle size={12} /> },
          ]}
        />
        {error ? <ErrorPanel message={error} onRetry={() => setError(null)} /> : null}
      </ControlSection>

      <ControlSection id="studio-section-layers" title="03 — Layers" description="Top of the list renders on top of the canvas." action={<StudioBadge>{doc.layers.length} layers</StudioBadge>}>
        {!doc.layers.length ? <StudioNote>No layers yet. Add an image, text or a shape above.</StudioNote> : null}
        <div className="space-y-1.5">
          {[...doc.layers].reverse().map((layer) => (
            <div
              key={layer.id}
              className={cx("flex items-center gap-1.5 rounded-md border p-1.5", selectedId === layer.id ? "border-signal bg-signal/5" : "border-line bg-canvas")}
            >
              <button type="button" onClick={() => setSelectedId(layer.id)} className="min-w-0 flex-1 truncate text-left text-xs font-medium">
                <span className="mr-1.5 text-muted">{layer.kind === "image" ? <ImagePlus size={12} className="inline" /> : layer.kind === "text" ? <Type size={12} className="inline" /> : layer.kind === "circle" ? <Circle size={12} className="inline" /> : <Square size={12} className="inline" />}</span>
                {layer.name}
              </button>
              <button type="button" aria-label={`${layer.visible ? "Hide" : "Show"} ${layer.name}`} onClick={() => updateLayer(layer.id, { visible: !layer.visible })} className="p-1 text-muted hover:text-ink">
                {layer.visible ? <Eye size={13} /> : <EyeOff size={13} />}
              </button>
              <button type="button" aria-label={`Move ${layer.name} up`} onClick={() => moveLayer(layer.id, "up")} className="p-1 text-muted hover:text-ink"><ArrowUp size={13} /></button>
              <button type="button" aria-label={`Move ${layer.name} down`} onClick={() => moveLayer(layer.id, "down")} className="p-1 text-muted hover:text-ink"><ArrowDown size={13} /></button>
              <button type="button" aria-label={`Delete ${layer.name}`} onClick={() => deleteLayer(layer.id)} className="p-1 text-muted hover:text-signal-text"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      </ControlSection>

      <ControlSection id="studio-section-properties" title="04 — Selected layer" description={selected ? `${layerLabel(selected.kind)} · ${selected.name}` : "Select a layer on the canvas to edit it."}>
        {selected ? (
          <div className="space-y-4">
            <TextControl label="Layer name" value={selected.name} onChange={(value) => updateLayer(selected.id, { name: value.slice(0, 40) })} />
            {selected.kind === "text" ? (
              <>
                <TextControl label="Text" value={selected.text} onChange={(value) => updateLayer(selected.id, { text: value.slice(0, 120) })} multiline />
                <NumberControl label="Font size" value={selected.fontSize} min={8} max={600} onChange={(fontSize) => updateLayer(selected.id, { fontSize })} />
              </>
            ) : null}
            {selected.kind !== "image" ? <ColorControl label={selected.kind === "text" ? "Text color" : "Fill color"} value={normalizeHex(selected.fill) ?? "#E4573D"} onChange={(fill) => updateLayer(selected.id, { fill })} /> : null}
            <div className="grid grid-cols-2 gap-3">
              <NumberControl label="X" value={selected.x} min={-4000} max={4000} onChange={(x) => updateLayer(selected.id, { x })} />
              <NumberControl label="Y" value={selected.y} min={-4000} max={4000} onChange={(y) => updateLayer(selected.id, { y })} />
              {selected.kind !== "text" ? <NumberControl label="Width" value={selected.width} min={8} max={4096} onChange={(width) => updateLayer(selected.id, { width })} /> : null}
              {selected.kind !== "text" ? <NumberControl label="Height" value={selected.height} min={8} max={4096} onChange={(height) => updateLayer(selected.id, { height })} /> : null}
            </div>
            <SliderControl label="Opacity" value={selected.opacity} min={0} max={1} step={0.05} onChange={(opacity) => updateLayer(selected.id, { opacity })} />
            <SliderControl label="Rotation" value={selected.rotation} min={-180} max={180} suffix="°" onChange={(rotation) => updateLayer(selected.id, { rotation })} />
            <div className="grid grid-cols-2 gap-2">
              <StudioButton variant="secondary" size="sm" onClick={() => moveLayer(selected.id, "front")}>Bring front</StudioButton>
              <StudioButton variant="secondary" size="sm" onClick={() => moveLayer(selected.id, "back")}>Send back</StudioButton>
            </div>
            <StudioButton variant="ghost" size="sm" className="px-0 text-signal-text" onClick={() => deleteLayer(selected.id)}><Trash2 size={14} /> Delete layer</StudioButton>
            <StudioNote>Delete removes the selected layer. Arrow keys nudge it; hold Shift for 10px steps.</StudioNote>
          </div>
        ) : <StudioNote>Click any element on the canvas to reveal its properties.</StudioNote>}
      </ControlSection>

      <ControlSection id="studio-section-drafts" title="05 — Drafts" description={authenticated ? "Saved remix projects, synced to your account." : "Temporary drafts saved in this browser — no account needed."} action={<StudioBadge>{drafts.length} drafts</StudioBadge>}>
        {authenticated && draftsLoading ? <StudioNote>Loading drafts…</StudioNote> : null}
        {!draftsLoading && !drafts.length ? <StudioNote>No drafts yet.</StudioNote> : null}
        {localDrafts.error ? <StudioNote>{localDrafts.error}</StudioNote> : null}
        <div className="space-y-2">
          {drafts.map((draft) => (
            <div key={draft.id} className="flex items-center gap-2 rounded-md border border-line bg-canvas p-2">
              <button type="button" onClick={() => void loadDraft(draft)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-line bg-surface">
                  {draft.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={draft.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                  ) : <Layers3 size={14} className="text-muted" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium">{draft.name}</span>
                  <span className="block font-mono text-[10px] text-muted">{new Date(draft.updatedAt).toLocaleDateString()}</span>
                </span>
              </button>
              {!authenticated ? (
                <button type="button" aria-label={`Delete ${draft.name}`} onClick={() => localDrafts.remove(draft.id)} className="p-1 text-muted transition hover:text-signal-text"><Trash2 size={13} /></button>
              ) : null}
            </div>
          ))}
        </div>
      </ControlSection>

      <ControlSection id="studio-section-export" title="06 — Save & export" description="Download a 2× PNG or save an editable draft.">
        <TextControl label="Project name" value={name} onChange={setName} />
        <StudioButton variant="signal" className="w-full" onClick={exportPng}><Download size={15} /> Export PNG · 2×</StudioButton>
        <StudioButton variant="secondary" className="w-full" onClick={() => setSaveOpen(true)}><Save size={15} /> Save draft</StudioButton>
      </ControlSection>
    </div>
  );

  const actions = (
    <>
      {savedAt ? <StudioBadge tone="sea">Saved {new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</StudioBadge> : null}
      <StudioButton variant="secondary" size="sm" onClick={() => setSaveOpen(true)}><Save size={14} /> Save draft</StudioButton>
      <StudioButton variant="signal" size="sm" onClick={exportPng}><Download size={14} /> Export PNG</StudioButton>
    </>
  );

  return (
    <>
      <StudioShell
        eyebrow="Creative studio / 03"
        title="VYN Remix Lab"
        description="Compose images, type and shapes on a real Konva canvas. Drag, transform, reorder, then export or save an editable draft."
        active="remix"
        rail={rail}
        actions={actions}
        inspector={inspector}
      >
        <div className="p-4 sm:p-6 lg:p-8" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="eyebrow">Composition</span>
              <StudioBadge>{doc.width} × {doc.height}</StudioBadge>
              {doc.transparent ? <StudioBadge tone="signal">Transparent</StudioBadge> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StudioButton size="sm" variant="ghost" onClick={() => { setDoc(createDoc()); setSelectedId(null); }}><Sparkles size={14} /> New canvas</StudioButton>
              <StudioButton size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()}><Upload size={14} /> Upload image</StudioButton>
            </div>
          </div>
          <RemixCanvas doc={doc} selectedId={selectedId} stageRef={stageRef} onSelect={setSelectedId} onUpdate={updateLayer} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <StudioNote>{selected ? `Editing ${selected.name}` : doc.layers.length ? "Select a layer to transform it · Delete to remove · Shift + arrows to nudge" : "Empty canvas — upload an image or add text and shapes from the element rail."}</StudioNote>
            {!doc.layers.length ? <StudioButton size="sm" variant="signal" onClick={() => fileInputRef.current?.click()}><ImagePlus size={14} /> Upload image</StudioButton> : null}
          </div>
        </div>
      </StudioShell>

      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title="Save remix draft">
        <div className="space-y-5">
          <p className="text-sm text-muted">{authenticated ? "Layers, canvas size and background are serialized with the draft. A thumbnail is uploaded for the draft list." : "Layers, canvas size and background are saved in this browser for temporary editing."}</p>
          <TextControl label="Draft name" value={name} onChange={setName} />
          <div className="flex justify-end gap-2">
            <StudioButton variant="ghost" onClick={() => setSaveOpen(false)}>Cancel</StudioButton>
            <StudioButton variant="signal" onClick={() => void saveDraft()} disabled={saving || name.trim().length < 2}>
              <Save size={14} /> {saving ? "Saving…" : "Save draft"}
            </StudioButton>
          </div>
        </div>
      </Modal>
    </>
  );
}
