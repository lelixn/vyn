"use client";

import { useSession } from "next-auth/react";
import JSZip from "jszip";
import { Circle, Download, Heart, ImagePlus, Layers3, Package, RotateCcw, Save, Scissors, SlidersHorizontal, Sparkles, Star, Trash2, Type, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import type Konva from "konva";
import { Modal } from "@/components/ui/modal";
import { createLocalId, useLocalItems } from "@/lib/browser-store";
import { apiFetch } from "@/lib/client-api";
import { ColorControl, ControlSection, NumberControl, SegmentedControl, SliderControl, TextControl, ToggleControl } from "../studio-controls";
import { EmptyPanel, ErrorPanel, LoadingPanel, StudioBadge, StudioButton, StudioNote } from "../studio-primitives";
import { StudioShell, type StudioRailItem } from "../studio-shell";
import { createId, dataUrlToBlob, downloadBlob, downloadDataUrl, loadHtmlImage, messageOf } from "../studio-utils";
import { StickerCanvas } from "./sticker-canvas";
import { clampCropNext, cropPixels, DEFAULT_STICKER_SETTINGS, type BorderMode, type CropRect, type DecorationKind, type StickerSettings } from "./sticker-settings";

interface UploadAsset { url: string; key: string; width: number; height: number; mimeType: string; bytes: number }
interface StickerPackItem { id: string; name: string; dataUrl: string; settings: StickerSettings }
interface LocalStickerProject {
  id: string;
  name: string;
  resultImageUrl: string;
  settings: StickerSettings;
  imageWidth: number;
  imageHeight: number;
  savedAt: string;
}

const LOCAL_IMAGE_LIMIT = 1_500_000;

const rail: StudioRailItem[] = [
  { id: "source", label: "Source", icon: Upload },
  { id: "cutout", label: "Cutout", icon: Scissors },
  { id: "style", label: "Style", icon: SlidersHorizontal },
  { id: "text", label: "Text", icon: Type },
  { id: "crop", label: "Crop", icon: Layers3 },
  { id: "pack", label: "Pack", icon: Package },
  { id: "projects", label: "Projects", icon: Save },
];

export function StickerStudio() {
  const { status } = useSession();
  const authenticated = status === "authenticated";
  const localProjects = useLocalItems<LocalStickerProject>("sticker-projects");
  const stageRef = useRef<Konva.Stage>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sourceObjectUrl = useRef<string | null>(null);
  const resultObjectUrl = useRef<string | null>(null);

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [cutout, setCutout] = useState<{ image: HTMLImageElement; width: number; height: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<StickerSettings>(DEFAULT_STICKER_SETTINGS);
  const [pack, setPack] = useState<StickerPackItem[]>([]);
  const [name, setName] = useState("Sticker study 01");
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [packing, setPacking] = useState(false);

  useEffect(() => () => {
    if (sourceObjectUrl.current) URL.revokeObjectURL(sourceObjectUrl.current);
    if (resultObjectUrl.current) URL.revokeObjectURL(resultObjectUrl.current);
  }, []);

  const runRemoval = useCallback(async (file: File) => {
    setLoading(true);
    setError(null);
    setCutout(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/tools/sticker/remove-background", { method: "POST", body: form, credentials: "same-origin" });
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok) {
        let message = "Background removal failed";
        try {
          const payload = await response.json() as { error?: { message?: string } };
          message = payload.error?.message ?? message;
        } catch { /* keep the default message */ }
        throw new Error(message);
      }
      if (!contentType.includes("image/png")) throw new Error("The segmentation service returned an unexpected response");
      const blob = await response.blob();
      if (resultObjectUrl.current) URL.revokeObjectURL(resultObjectUrl.current);
      const url = URL.createObjectURL(blob);
      resultObjectUrl.current = url;
      const image = await loadHtmlImage(url);
      setCutout({ image, width: image.naturalWidth, height: image.naturalHeight });
      toast.success("Cutout ready", { description: `${image.naturalWidth} × ${image.naturalHeight} transparent PNG` });
    } catch (caught) {
      setError(messageOf(caught, "Background removal could not be completed"));
    } finally {
      setLoading(false);
    }
  }, []);

  const acceptFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file");
      return;
    }
    setSourceFile(file);
    if (sourceObjectUrl.current) URL.revokeObjectURL(sourceObjectUrl.current);
    const url = URL.createObjectURL(file);
    sourceObjectUrl.current = url;
    setSourceUrl(url);
    await runRemoval(file);
  }, [runRemoval]);

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void acceptFile(file);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) void acceptFile(file);
  }

  function patchSettings(patch: Partial<StickerSettings>) {
    setSettings((current) => ({ ...current, ...patch }));
  }

  function patchCrop(patch: Partial<CropRect>) {
    setSettings((current) => ({ ...current, crop: clampCropNext(current.crop, patch) }));
  }

  function currentDataUrl(): string | null {
    const stage = stageRef.current;
    if (!stage || !cutout) return null;
    const rect = cropPixels(settings.crop, stage.width(), stage.height());
    return stage.toDataURL({ x: rect.x, y: rect.y, width: rect.width, height: rect.height, pixelRatio: 2, mimeType: "image/png" });
  }

  function currentLocalDataUrl(): string | null {
    const stage = stageRef.current;
    if (!stage || !cutout) return null;
    const rect = cropPixels(settings.crop, stage.width(), stage.height());
    const pixelRatio = Math.min(1, 1200 / Math.max(rect.width, rect.height, 1));
    const dataUrl = stage.toDataURL({ x: rect.x, y: rect.y, width: rect.width, height: rect.height, pixelRatio, mimeType: "image/png" });
    return dataUrl.length <= LOCAL_IMAGE_LIMIT ? dataUrl : null;
  }

  function exportPng() {
    const dataUrl = currentDataUrl();
    if (!dataUrl) return;
    downloadDataUrl(dataUrl, `vyn-sticker-${Date.now()}.png`);
    toast.success("Transparent PNG exported at 2×");
  }

  function addToPack() {
    const dataUrl = currentDataUrl();
    if (!dataUrl) return;
    setPack((current) => [...current, { id: createId(), name: `Sticker ${current.length + 1}`, dataUrl, settings: { ...settings, crop: { ...settings.crop } } }]);
    toast.success("Sticker added to pack");
  }

  async function exportPack() {
    if (!pack.length) return;
    setPacking(true);
    try {
      const zip = new JSZip();
      pack.forEach((item, index) => {
        const base64 = item.dataUrl.split(",")[1] ?? "";
        zip.file(`sticker-${String(index + 1).padStart(2, "0")}.png`, base64, { base64: true });
      });
      zip.file("settings.json", JSON.stringify(pack.map((item) => ({ name: item.name, settings: item.settings })), null, 2));
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(blob, "vyn-sticker-pack.zip");
      toast.success(`Pack of ${pack.length} stickers downloaded`);
    } catch (caught) {
      toast.error(messageOf(caught, "The pack could not be created"));
    } finally {
      setPacking(false);
    }
  }

  async function saveProject() {
    if (!currentDataUrl()) return;
    const stage = stageRef.current;

    if (!authenticated) {
      const dataUrl = currentLocalDataUrl();
      if (!dataUrl) {
        toast.error("This image is too large for browser storage — export it as a PNG instead");
        return;
      }
      const savedAtValue = new Date().toISOString();
      const localId = `local-${createLocalId()}`;
      const saved = localProjects.upsert({
        id: localId,
        name: name.trim() || "Untitled sticker",
        resultImageUrl: dataUrl,
        settings: { ...settings, crop: { ...settings.crop } },
        imageWidth: stage?.width() ?? 0,
        imageHeight: stage?.height() ?? 0,
        savedAt: savedAtValue,
      });
      if (!saved) return;
      setProjectId(localId);
      setSavedAt(savedAtValue);
      setSaveOpen(false);
      toast.success("Sticker project saved on this device");
      return;
    }

    setSaving(true);
    try {
      const blob = dataUrlToBlob(currentDataUrl()!);
      const form = new FormData();
      form.append("file", blob, `sticker-${Date.now()}.png`);
      const uploaded = await apiFetch<UploadAsset>("/api/uploads", { method: "POST", body: form });
      const saved = await apiFetch<{ id: string }>("/api/sticker-projects", {
        method: "POST",
        body: JSON.stringify({
          ...(projectId && !projectId.startsWith("local-") ? { id: projectId } : {}),
          name: name.trim() || "Untitled sticker",
          resultImageUrl: uploaded.url,
          settings: {
            ...settings,
            version: 1,
            imageWidth: stage?.width() ?? 0,
            imageHeight: stage?.height() ?? 0,
            crop: { ...settings.crop },
            stagedStickers: pack.length,
          },
        }),
      });
      setProjectId(saved.id);
      setSavedAt(new Date().toISOString());
      setSaveOpen(false);
      toast.success("Sticker project saved");
    } catch (caught) {
      toast.error(messageOf(caught, "The project could not be saved"));
    } finally {
      setSaving(false);
    }
  }

  async function loadLocalProject(project: LocalStickerProject) {
    try {
      const image = await loadHtmlImage(project.resultImageUrl);
      setCutout({ image, width: project.imageWidth || image.naturalWidth, height: project.imageHeight || image.naturalHeight });
      setSettings(project.settings);
      setName(project.name);
      setProjectId(project.id);
      setSavedAt(project.savedAt);
      setPack([]);
      if (resultObjectUrl.current) URL.revokeObjectURL(resultObjectUrl.current);
      resultObjectUrl.current = null;
      setSourceUrl(project.resultImageUrl);
      toast.success(`Loaded “${project.name}”`);
    } catch {
      toast.error("That project could not be loaded");
    }
  }

  const inspector = (
    <div className="divide-y divide-line">
      <ControlSection
        id="studio-section-source"
        title="01 — Source image"
        description="Your file is sent to the real segmentation service. Nothing is faked."
      >
        <input ref={fileInputRef} type="file" accept="image/*" className="sr-only" onChange={onFileChange} aria-label="Choose a source image" />
        <StudioButton variant="secondary" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={loading}>
          <ImagePlus size={15} /> {sourceFile ? "Replace image" : "Choose image"}
        </StudioButton>
        {sourceUrl ? (
          <div className="flex items-center gap-3 border border-line bg-canvas p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sourceUrl} alt="Source preview" className="h-14 w-14 rounded object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{sourceFile?.name ?? "Source image"}</p>
              <StudioNote>Original upload</StudioNote>
            </div>
            <StudioBadge tone="sea">Ready</StudioBadge>
          </div>
        ) : <StudioNote>PNG, JPG, WebP or AVIF. Drag and drop works on the canvas too.</StudioNote>}
      </ControlSection>

      <ControlSection id="studio-section-cutout" title="02 — Cutout" description="Segment the subject and prepare the transparent layer." action={cutout ? <StudioBadge tone="sea">{cutout.width} × {cutout.height}</StudioBadge> : null}>
        {loading ? <LoadingPanel label="Removing background…" /> : null}
        {error ? <ErrorPanel message={error} onRetry={sourceFile ? () => void runRemoval(sourceFile) : undefined} /> : null}
        {cutout ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StudioBadge tone="sea"><Sparkles size={10} /> Transparent</StudioBadge>
              <StudioBadge>Segmented</StudioBadge>
            </div>
            <StudioButton variant="ghost" size="sm" onClick={() => { setCutout(null); setError(null); }} className="px-0">
              <RotateCcw size={14} /> Clear result
            </StudioButton>
          </div>
        ) : null}
      </ControlSection>

      <ControlSection id="studio-section-style" title="03 — Outline & shadow" description="Konva redraws every change instantly.">
        <SegmentedControl<BorderMode>
          label="Border color"
          value={settings.borderMode}
          onChange={(borderMode) => patchSettings({ borderMode })}
          options={[
            { value: "white", label: "White", icon: <span className="h-2.5 w-2.5 rounded-full border border-line bg-white" /> },
            { value: "black", label: "Black", icon: <span className="h-2.5 w-2.5 rounded-full border border-line bg-black" /> },
            { value: "custom", label: "Custom", icon: <span className="h-2.5 w-2.5 rounded-full border border-line bg-[var(--signal)]" /> },
          ]}
        />
        {settings.borderMode === "custom" ? <ColorControl label="Custom outline" value={settings.borderColor} onChange={(borderColor) => patchSettings({ borderColor })} /> : null}
        <SliderControl label="Outline thickness" value={settings.borderWidth} min={0} max={28} suffix=" px" onChange={(borderWidth) => patchSettings({ borderWidth })} />
        <ToggleControl label="Drop shadow" description="Soft offset beneath the sticker" checked={settings.shadowEnabled} onChange={(shadowEnabled) => patchSettings({ shadowEnabled })} />
        <SliderControl label="Shadow blur" value={settings.shadowBlur} min={0} max={48} suffix=" px" disabled={!settings.shadowEnabled} onChange={(shadowBlur) => patchSettings({ shadowBlur })} />
        <SliderControl label="Shadow opacity" value={settings.shadowOpacity} min={0} max={1} step={0.05} disabled={!settings.shadowEnabled} onChange={(shadowOpacity) => patchSettings({ shadowOpacity })} />
        <SliderControl label="Rotation" value={settings.rotation} min={-180} max={180} suffix="°" onChange={(rotation) => patchSettings({ rotation })} />
        <SegmentedControl<DecorationKind>
          label="Decoration"
          value={settings.decoration}
          onChange={(decoration) => patchSettings({ decoration })}
          options={[
            { value: "none", label: "None" },
            { value: "circle", label: "Circle", icon: <Circle size={12} /> },
            { value: "star", label: "Star", icon: <Star size={12} /> },
            { value: "heart", label: "Heart", icon: <Heart size={12} /> },
          ]}
        />
        {settings.decoration !== "none" ? <ColorControl label="Decoration color" value={settings.decorationColor} onChange={(decorationColor) => patchSettings({ decorationColor })} /> : null}
      </ControlSection>

      <ControlSection id="studio-section-text" title="04 — Sticker text" description="Type over the cutout; the canvas updates as you write.">
        <TextControl label="Text" value={settings.text} placeholder="Add a short phrase…" onChange={(text) => patchSettings({ text: text.slice(0, 60) })} />
        <ColorControl label="Text color" value={settings.textColor} onChange={(textColor) => patchSettings({ textColor })} />
        <SliderControl label="Text size" value={settings.fontSize} min={2} max={16} step={0.5} suffix="%" onChange={(fontSize) => patchSettings({ fontSize })} />
      </ControlSection>

      <ControlSection
        id="studio-section-crop"
        title="05 — Crop"
        description="Drag the rectangle on the canvas or use precise values."
        action={<StudioButton variant="ghost" size="sm" onClick={() => setSettings((current) => ({ ...current, crop: { x: 0, y: 0, width: 100, height: 100 } }))} className="px-0">Reset</StudioButton>}
      >
        <div className="grid grid-cols-2 gap-3">
          <NumberControl label="X" value={settings.crop.x} min={0} max={100} suffix="%" onChange={(x) => patchCrop({ x })} />
          <NumberControl label="Y" value={settings.crop.y} min={0} max={100} suffix="%" onChange={(y) => patchCrop({ y })} />
          <NumberControl label="Width" value={settings.crop.width} min={1} max={100} suffix="%" onChange={(width) => patchCrop({ width })} />
          <NumberControl label="Height" value={settings.crop.height} min={1} max={100} suffix="%" onChange={(height) => patchCrop({ height })} />
        </div>
        <StudioNote>Export uses this rectangle with a 2× pixel ratio.</StudioNote>
      </ControlSection>

      <ControlSection id="studio-section-pack" title="06 — Sticker pack" description="Stage several results and download them together." action={<StudioBadge>{pack.length} staged</StudioBadge>}>
        <StudioButton variant="secondary" className="w-full" onClick={addToPack} disabled={!cutout}>
          <Package size={15} /> Add to pack
        </StudioButton>
        {pack.length ? (
          <div className="grid grid-cols-3 gap-2">
            {pack.map((item) => (
              <div key={item.id} className="group relative checkerboard overflow-hidden rounded border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.dataUrl} alt={item.name} className="aspect-square w-full object-contain" />
                <button
                  type="button"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => setPack((current) => current.filter((entry) => entry.id !== item.id))}
                  className="absolute right-1 top-1 rounded-full bg-surface/90 p-1 text-ink opacity-0 transition group-hover:opacity-100 focus:opacity-100"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <StudioButton variant="signal" className="w-full" onClick={() => void exportPack()} disabled={!pack.length || packing}>
          <Download size={15} /> {packing ? "Building ZIP…" : "Download pack (.zip)"}
        </StudioButton>
      </ControlSection>

      {!authenticated ? (
        <ControlSection id="studio-section-projects" title="07 — Local projects" description="Temporary projects stay in this browser. No account required." action={<StudioBadge>{localProjects.items.length} saved</StudioBadge>}>
          {localProjects.error ? <StudioNote>{localProjects.error}</StudioNote> : null}
          {!localProjects.items.length ? <StudioNote>No local projects yet.</StudioNote> : null}
          <div className="space-y-2">
            {localProjects.items.map((project) => (
              <div key={project.id} className="flex items-center gap-2 border border-line bg-canvas p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={project.resultImageUrl} alt="" className="h-12 w-12 rounded border border-line object-contain" />
                <button type="button" onClick={() => void loadLocalProject(project)} className="min-w-0 flex-1 truncate text-left text-xs font-medium hover:text-signal-text">{project.name}</button>
                <button type="button" aria-label={`Delete ${project.name}`} onClick={() => localProjects.remove(project.id)} className="text-muted transition hover:text-signal-text"><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        </ControlSection>
      ) : null}
    </div>
  );

  const actions = (
    <>
      {savedAt ? <StudioBadge tone="sea">Saved {new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</StudioBadge> : null}
      <StudioButton variant="secondary" size="sm" onClick={() => setSaveOpen(true)} disabled={!cutout}>
        <Save size={14} /> Save project
      </StudioButton>
      <StudioButton variant="signal" size="sm" onClick={exportPng} disabled={!cutout}>
        <Download size={14} /> Export PNG
      </StudioButton>
    </>
  );

  return (
    <>
      <StudioShell
        eyebrow="Creative studio / 01"
        title="VYN Sticker Studio"
        description="Cut a subject out of any image, style it, then export a crisp transparent sticker or a whole pack."
        active="sticker"
        rail={rail}
        actions={actions}
        inspector={inspector}
      >
        <div
          className="studio-grid relative p-4 sm:p-6 lg:p-8"
          onDragOver={(event) => event.preventDefault()}
          onDrop={onDrop}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="eyebrow">Canvas</span>
              {cutout ? <StudioBadge tone="signal">Transparent PNG</StudioBadge> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StudioButton size="sm" variant="ghost" onClick={() => { setSettings(DEFAULT_STICKER_SETTINGS); setPack([]); }} disabled={!cutout}>
                <RotateCcw size={14} /> Reset style
              </StudioButton>
              <StudioButton size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={loading}>
                <Upload size={14} /> Upload
              </StudioButton>
            </div>
          </div>
          {loading ? (
            <LoadingPanel label="Segmenting subject — real background removal in progress" />
          ) : error ? (
            <div className="space-y-4">
              <ErrorPanel message={error} onRetry={sourceFile ? () => void runRemoval(sourceFile) : undefined} />
              <StudioButton variant="secondary" onClick={() => fileInputRef.current?.click()}><Upload size={15} /> Try another image</StudioButton>
            </div>
          ) : cutout ? (
            <>
              <StickerCanvas image={cutout.image} settings={settings} stageRef={stageRef} onCropChange={patchCrop} />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <StudioNote>Crop rectangle is for export only — it is never baked into the preview.</StudioNote>
                <div className="flex items-center gap-2">
                  <StudioButton size="sm" variant="secondary" onClick={addToPack}><Package size={14} /> Add to pack</StudioButton>
                  <StudioButton size="sm" variant="signal" onClick={exportPng}><Download size={14} /> Export PNG</StudioButton>
                </div>
              </div>
            </>
          ) : (
            <EmptyPanel
              icon={<Scissors size={20} />}
              title="Make a sticker from any photo"
              description="Upload a subject and our segmentation model will remove the background for real. Then add outlines, text, shadows and decorations."
              action={<StudioButton variant="signal" onClick={() => fileInputRef.current?.click()}><ImagePlus size={15} /> Choose an image</StudioButton>}
            />
          )}
        </div>
      </StudioShell>

      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title="Save sticker project">
        <div className="space-y-5">
          <p className="text-sm text-muted">{authenticated ? "The transparent PNG is uploaded to your library and the full styling settings are stored with the project." : "The styled cutout and settings are saved in this browser for temporary editing."}</p>
          <label className="block space-y-2">
            <span className="eyebrow">Project name</span>
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              className="w-full rounded-md border border-line bg-canvas px-3 py-2.5 text-sm outline-none focus:border-signal"
            />
          </label>
          <div className="flex justify-end gap-2">
            <StudioButton variant="ghost" onClick={() => setSaveOpen(false)}>Cancel</StudioButton>
            <StudioButton variant="signal" onClick={() => void saveProject()} disabled={saving || name.trim().length < 2}>
              <Save size={14} /> {saving ? "Saving…" : "Save project"}
            </StudioButton>
          </div>
        </div>
      </Modal>
    </>
  );
}
