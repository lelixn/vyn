"use client";

import { useSession } from "next-auth/react";
import { Check, Copy, Download, FileCode2, FileJson, ImagePlus, Palette as PaletteIcon, Save, Sparkles, Trash2, Upload } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Modal } from "@/components/ui/modal";
import { createLocalId, useLocalItems } from "@/lib/browser-store";
import { apiFetch } from "@/lib/client-api";
import { ControlSection, TextControl } from "../studio-controls";
import { EmptyPanel, ErrorPanel, LoadingPanel, StudioBadge, StudioButton, StudioNote } from "../studio-primitives";
import { StudioShell, type StudioRailItem } from "../studio-shell";
import { cx, downloadText, messageOf } from "../studio-utils";
import { asPaletteColors, gradientsFromColors, paletteCss, type PaletteColor, type PaletteResult, type SavedPalette } from "./palette-types";

interface UploadAsset { url: string; key: string; width: number; height: number; mimeType: string; bytes: number }

const rail: StudioRailItem[] = [
  { id: "source", label: "Source", icon: Upload },
  { id: "swatches", label: "Swatches", icon: PaletteIcon },
  { id: "gradients", label: "Gradients", icon: Sparkles },
  { id: "library", label: "Library", icon: FileJson },
  { id: "export", label: "Export", icon: Download },
];

export function ExtractorStudio() {
  const searchParams = useSearchParams();
  const imageId = searchParams.get("imageId");
  const { status } = useSession();
  const authenticated = status === "authenticated";
  const localPalettes = useLocalItems<SavedPalette>("palettes");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrl = useRef<string | null>(null);

  const [sourceName, setSourceName] = useState(imageId ? "Post image" : "");
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(Boolean(imageId));
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PaletteResult | null>(null);
  const [name, setName] = useState("Extracted palette");
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedPalettes, setSavedPalettes] = useState<SavedPalette[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [libraryLoading, setLibraryLoading] = useState(true);

  const refreshLibrary = useCallback(async () => {
    if (!authenticated) {
      setSavedPalettes([]);
      setLibraryLoading(false);
      return;
    }
    try {
      const items = await apiFetch<SavedPalette[]>("/api/saved-palettes");
      setSavedPalettes(items);
    } catch {
      /* the library is supplementary; palette extraction still works */
    } finally {
      setLibraryLoading(false);
    }
  }, [authenticated]);

  const analyse = useCallback(async (payload: { file: File } | { imageId: string }) => {
    setLoading(true);
    setError(null);
    try {
      const body = "file" in payload
        ? (() => { const form = new FormData(); form.append("file", payload.file); return form; })()
        : JSON.stringify({ imageId: payload.imageId });
      const data = await apiFetch<PaletteResult>("/api/tools/palette", { method: "POST", body });
      setResult(data);
      toast.success("Palette extracted", { description: `${data.colors.length} colors · ${data.gradients.length} gradients` });
    } catch (caught) {
      setError(messageOf(caught, "Colors could not be extracted"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (imageId) void analyse({ imageId });
    void refreshLibrary();
  }, [imageId, analyse, refreshLibrary]);

  useEffect(() => () => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, []);

  async function copyValue(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      toast.success(`${value} copied`);
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1_400);
    } catch {
      toast.error("Clipboard access is unavailable");
    }
  }

  const acceptFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file");
      return;
    }
    setSourceFile(file);
    setSourceName(file.name);
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    const url = URL.createObjectURL(file);
    objectUrl.current = url;
    setSourceUrl(url);
    await analyse({ file });
  }, [analyse]);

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

  function downloadJson() {
    if (!result) return;
    downloadText(JSON.stringify({ name, sourcePostId: result.sourcePostId ?? null, ...result }, null, 2), "vyn-palette.json", "application/json");
    toast.success("Palette JSON downloaded");
  }

  function downloadCss() {
    if (!result) return;
    downloadText(paletteCss(result, name), "vyn-palette.css", "text/css");
    toast.success("CSS variables downloaded");
  }

  async function savePalette() {
    if (!result) return;
    if (result.colors.length < 3) {
      toast.error("At least three colors are required to save");
      return;
    }
    const paletteName = name.trim() || "Untitled palette";
    const colors = result.colors.map((color) => ({ hex: color.hex, rgb: color.rgb, population: color.population }));

    if (!authenticated) {
      const saved = localPalettes.upsert({
        id: `local-${createLocalId()}`,
        name: paletteName,
        colors,
        imageUrl: null,
        createdAt: new Date().toISOString(),
      });
      setSaveOpen(false);
      if (saved) toast.success("Palette saved on this device");
      return;
    }

    setSaving(true);
    try {
      let imageUrl: string | undefined;
      if (sourceFile) {
        const form = new FormData();
        form.append("file", sourceFile);
        const uploaded = await apiFetch<UploadAsset>("/api/uploads", { method: "POST", body: form });
        imageUrl = uploaded.url;
      }
      await apiFetch("/api/saved-palettes", {
        method: "POST",
        body: JSON.stringify({
          name: paletteName,
          colors,
          ...(imageUrl ? { imageUrl } : {}),
          ...(result.sourcePostId ? { sourcePostId: result.sourcePostId } : {}),
        }),
      });
      setSaveOpen(false);
      await refreshLibrary();
      toast.success("Palette saved to your library");
    } catch (caught) {
      toast.error(messageOf(caught, "The palette could not be saved"));
    } finally {
      setSaving(false);
    }
  }

  function loadSaved(palette: SavedPalette) {
    const colors = asPaletteColors(palette.colors);
    if (!colors?.length) {
      toast.error("That palette has no usable colors");
      return;
    }
    setResult({ colors, gradients: gradientsFromColors(colors), dimensions: { width: 0, height: 0 } });
    setName(palette.name);
    setSourceName(palette.name);
    setSourceUrl(palette.imageUrl);
    toast.success(`Loaded “${palette.name}”`);
  }

  async function deleteSaved(palette: SavedPalette) {
    if (palette.id.startsWith("local-")) {
      if (localPalettes.remove(palette.id)) toast.success("Palette deleted");
      return;
    }
    try {
      await apiFetch(`/api/saved-palettes/${palette.id}`, { method: "DELETE" });
      await refreshLibrary();
      toast.success("Palette deleted");
    } catch (caught) {
      toast.error(messageOf(caught, "The palette could not be deleted"));
    }
  }

  function swatchLabel(color: PaletteColor, index: number) {
    return `Swatch ${index + 1}, ${color.hex}`;
  }

  const library = authenticated ? savedPalettes : localPalettes.items;

  const inspector = (
    <div className="divide-y divide-line">
      <ControlSection id="studio-section-source" title="01 — Source" description="Drop in an image, or use a palette link from a post.">
        <input ref={fileInputRef} type="file" accept="image/*" className="sr-only" onChange={onFileChange} aria-label="Choose an image to extract colors from" />
        <StudioButton variant="secondary" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={loading}>
          <ImagePlus size={15} /> {sourceFile ? "Replace image" : "Choose image"}
        </StudioButton>
        {imageId ? <StudioBadge tone="sea">Post image · {imageId.slice(0, 8)}…</StudioBadge> : null}
        <div className="border-t border-line pt-4">
          <StudioNote>
            {sourceName ? `Source: ${sourceName}` : "Supported: PNG, JPG, WebP, AVIF. Extraction runs on the server."}
          </StudioNote>
        </div>
      </ControlSection>

      <ControlSection id="studio-section-swatches" title="02 — Swatches" description="Click any value to copy it." action={result ? <StudioBadge>{result.colors.length} colors</StudioBadge> : null}>
        {result ? (
          <div className="space-y-2">
            {result.colors.map((color, index) => (
              <div key={`${color.hex}-${index}`} className="flex items-center gap-3 rounded-md border border-line bg-canvas p-2">
                <span className="h-10 w-10 shrink-0 rounded border border-line" style={{ background: color.hex }} aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs">{color.hex.toUpperCase()}</span>
                    <button type="button" aria-label={`Copy ${swatchLabel(color, index)}`} onClick={() => void copyValue(color.hex, `hex-${index}`)} className="text-muted transition hover:text-signal-text">
                      {copied === `hex-${index}` ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyValue(`rgb(${color.rgb.r}, ${color.rgb.g}, ${color.rgb.b})`, `rgb-${index}`)}
                    className="flex items-center gap-2 font-mono text-[10px] text-muted transition hover:text-ink"
                    aria-label={`Copy RGB for ${swatchLabel(color, index)}`}
                  >
                    rgb({color.rgb.r}, {color.rgb.g}, {color.rgb.b})
                    {copied === `rgb-${index}` ? <Check size={11} /> : <Copy size={11} />}
                  </button>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(2, Math.min(100, color.population * 100))}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <StudioNote>Extract a palette to see HEX, RGB and population for each color.</StudioNote>}
      </ControlSection>

      <ControlSection id="studio-section-gradients" title="03 — Gradients" description="Suggested pairings drawn from the extracted colors." action={result ? <StudioBadge>{result.gradients.length} pairs</StudioBadge> : null}>
        {result?.gradients.length ? (
          <div className="space-y-2">
            {result.gradients.map((gradient, index) => (
              <button
                key={`${gradient.from}-${gradient.to}-${index}`}
                type="button"
                onClick={() => void copyValue(gradient.css, `gradient-${index}`)}
                className="group block w-full space-y-2 text-left"
                aria-label={`Copy CSS gradient ${index + 1}`}
              >
                <span className="block h-16 rounded-md border border-line transition group-hover:brightness-95" style={{ background: gradient.css }} />
                <span className="flex items-center justify-between font-mono text-[10px] text-muted group-hover:text-ink">
                  <span className="truncate">{gradient.from} → {gradient.to}</span>
                  {copied === `gradient-${index}` ? <Check size={12} /> : <Copy size={12} />}
                </span>
              </button>
            ))}
          </div>
        ) : <StudioNote>Gradient suggestions appear after extraction.</StudioNote>}
      </ControlSection>

      <ControlSection id="studio-section-library" title="04 — Saved palettes" description={authenticated ? "Your library, synced to your account." : "Saved locally in this browser — no account needed."} action={<StudioBadge>{library.length} saved</StudioBadge>}>
        {libraryLoading ? <StudioNote>Loading library…</StudioNote> : null}
        {!libraryLoading && !library.length ? <StudioNote>No saved palettes yet.</StudioNote> : null}
        {localPalettes.error ? <StudioNote>{localPalettes.error}</StudioNote> : null}
        <div className="space-y-2">
          {library.map((palette) => (
            <div key={palette.id} className="flex items-center gap-2 border border-line bg-canvas p-2">
              <div className="flex -space-x-1">
                {asPaletteColors(palette.colors)?.slice(0, 4).map((color, index) => (
                  <span key={`${palette.id}-${index}`} className="h-6 w-6 rounded-full border border-line" style={{ background: color.hex }} />
                ))}
              </div>
              <button type="button" onClick={() => loadSaved(palette)} className="min-w-0 flex-1 truncate text-left text-xs font-medium hover:text-signal-text">{palette.name}</button>
              <button type="button" aria-label={`Delete ${palette.name}`} onClick={() => void deleteSaved(palette)} className="text-muted transition hover:text-signal-text"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      </ControlSection>

      <ControlSection id="studio-section-export" title="05 — Save & export" description="Download tokens or keep this palette in your library.">
        <TextControl label="Palette name" value={name} onChange={setName} />
        <div className="grid grid-cols-2 gap-2">
          <StudioButton variant="secondary" onClick={downloadJson} disabled={!result}><FileJson size={14} /> JSON</StudioButton>
          <StudioButton variant="secondary" onClick={downloadCss} disabled={!result}><FileCode2 size={14} /> CSS</StudioButton>
        </div>
        <StudioButton variant="signal" className="w-full" onClick={() => setSaveOpen(true)} disabled={!result}>
          <Save size={15} /> Save palette
        </StudioButton>
      </ControlSection>
    </div>
  );

  const actions = (
    <>
      <StudioButton variant="secondary" size="sm" onClick={downloadCss} disabled={!result}><FileCode2 size={14} /> CSS variables</StudioButton>
      <StudioButton variant="secondary" size="sm" onClick={downloadJson} disabled={!result}><FileJson size={14} /> JSON</StudioButton>
      <StudioButton variant="signal" size="sm" onClick={() => setSaveOpen(true)} disabled={!result}><Save size={14} /> Save palette</StudioButton>
    </>
  );

  return (
    <>
      <StudioShell
        eyebrow="Creative studio / 02"
        title="VYN Studio"
        description="Pull a real, quantized color system from any reference image — swatches, RGB values, population and ready-to-use gradients."
        active="extractor"
        rail={rail}
        actions={actions}
        inspector={inspector}
      >
        <div className="studio-grid min-h-[calc(100vh-15rem)] p-4 sm:p-6 lg:p-8" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <span className="eyebrow">Reference canvas</span>
            {result ? <StudioBadge tone="sea">{result.dimensions.width} × {result.dimensions.height} px</StudioBadge> : null}
          </div>

          {loading ? <LoadingPanel label="Quantizing colors…" /> : error ? (
            <div className="space-y-4">
              <ErrorPanel message={error} onRetry={sourceFile ? () => void analyse({ file: sourceFile }) : imageId ? () => void analyse({ imageId }) : undefined} />
              <StudioButton variant="secondary" onClick={() => fileInputRef.current?.click()}><Upload size={15} /> Choose another image</StudioButton>
            </div>
          ) : !result ? (
            <EmptyPanel
              icon={<PaletteIcon size={20} />}
              title="Find the colors inside your references"
              description="Upload an image and we'll extract its dominant palette on the server, with HEX, RGB, population and suggested gradients."
              action={<StudioButton variant="signal" onClick={() => fileInputRef.current?.click()}><ImagePlus size={15} /> Choose an image</StudioButton>}
            />
          ) : (
            <div className="space-y-6">
              <div className="overflow-hidden rounded-md border border-line bg-surface">
                {sourceUrl ? (
                  <div className="relative h-[min(38vh,380px)] w-full bg-canvas">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sourceUrl} alt="Source reference" className="h-full w-full object-contain" />
                  </div>
                ) : (
                  <div className="grid h-[min(38vh,380px)] w-full grid-cols-3">
                    {result.colors.map((color, index) => (
                      <div key={`mosaic-${index}`} style={{ background: color.hex }} className="relative">
                        <span className="absolute bottom-2 left-2 font-mono text-[10px] text-black/60 mix-blend-luminosity">{color.hex}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
                  <span className="truncate text-xs text-muted">{sourceName || "Reference image"}</span>
                  <span className="eyebrow">{result.colors.length} colors · {result.gradients.length} gradients</span>
                </div>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="eyebrow">Color system</span>
                  <StudioNote>Click a swatch to copy its HEX.</StudioNote>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                  {result.colors.map((color, index) => (
                    <button
                      key={`card-${color.hex}-${index}`}
                      type="button"
                      onClick={() => void copyValue(color.hex, `card-${index}`)}
                      className="group overflow-hidden rounded-md border border-line bg-surface text-left transition hover:-translate-y-0.5 hover:shadow-[var(--shadow)]"
                      aria-label={`Copy ${swatchLabel(color, index)}`}
                    >
                      <span className={cx("relative block h-28 w-full", copied === `card-${index}` && "ring-2 ring-signal ring-inset")} style={{ background: color.hex }} />
                      <span className="block space-y-1 p-3">
                        <span className="flex items-center justify-between font-mono text-xs">{color.hex.toUpperCase()}{copied === `card-${index}` ? <Check size={13} /> : <Copy size={13} className="text-muted" />}</span>
                        <span className="block font-mono text-[10px] text-muted">rgb({color.rgb.r}, {color.rgb.g}, {color.rgb.b})</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {result.gradients.length ? (
                <div>
                  <span className="eyebrow mb-3 block">Gradient suggestions</span>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {result.gradients.map((gradient, index) => (
                      <button
                        key={`gradient-card-${index}`}
                        type="button"
                        onClick={() => void copyValue(gradient.css, `card-gradient-${index}`)}
                        className="group h-28 rounded-md border border-line p-3 text-left transition hover:-translate-y-0.5"
                        style={{ background: gradient.css }}
                        aria-label={`Copy gradient ${index + 1} CSS`}
                      >
                        <span className="inline-flex items-center gap-2 rounded-full bg-black/15 px-2 py-1 font-mono text-[10px] text-white backdrop-blur-sm">
                          {copied === `card-gradient-${index}` ? <Check size={11} /> : <Copy size={11} />} GRADIENT {String(index + 1).padStart(2, "0")}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </StudioShell>

      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title="Save palette">
        <div className="space-y-5">
          <p className="text-sm text-muted">{authenticated ? "Saved to your account with exact HEX, RGB and population values." : "Saved in this browser with exact HEX, RGB and population values."}</p>
          <TextControl label="Palette name" value={name} onChange={setName} />
          <div className="flex justify-end gap-2">
            <StudioButton variant="ghost" onClick={() => setSaveOpen(false)}>Cancel</StudioButton>
            <StudioButton variant="signal" onClick={() => void savePalette()} disabled={saving || name.trim().length < 2}>
              <Save size={14} /> {saving ? "Saving…" : "Save palette"}
            </StudioButton>
          </div>
        </div>
      </Modal>
    </>
  );
}
