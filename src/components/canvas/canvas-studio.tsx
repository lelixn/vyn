"use client";

import type Konva from "konva";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Circle,
  Cloud,
  CloudOff,
  Download,
  Eye,
  Hand,
  Images,
  Layers3,
  LayoutTemplate,
  LoaderCircle,
  Maximize,
  Menu,
  Minus,
  MousePointer2,
  PanelRight,
  Plus,
  Redo2,
  Save,
  Share2,
  Square,
  Type,
  Undo2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CanvasInspector } from "@/components/canvas/canvas-inspector";
import { CanvasStage, fitViewport, type StageViewport } from "@/components/canvas/canvas-stage";
import { AssetsPanel, AssistantPanel, BoardsPanel, TemplatesPanel } from "@/components/canvas/canvas-panels";
import { useCanvasWorkspace } from "@/components/canvas/use-canvas-workspace";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { apiFetch } from "@/lib/client-api";
import { alignPatches, distributePatches, type AlignMode } from "@/lib/canvas/arrange";
import { clampNumber, createShapeElement, createTextElement } from "@/lib/canvas/doc";
import { canvasThumbnail, exportCanvas, type ExportFormat } from "@/lib/canvas/export";
import { composeBoard, type ComposeStyle } from "@/lib/canvas/layout";
import { templateById } from "@/lib/canvas/templates";
import type { CanvasDoc } from "@/lib/canvas/types";
import type { VisualItem } from "@/types/visual";
import { cn } from "@/lib/utils";

type PanelId = "assets" | "templates" | "boards" | "assistant";

const PANELS: Array<{ id: PanelId; label: string; icon: typeof Images }> = [
  { id: "assets", label: "Assets", icon: Images },
  { id: "templates", label: "Templates", icon: LayoutTemplate },
  { id: "boards", label: "Boards", icon: Layers3 },
  { id: "assistant", label: "Assistant", icon: Wand2 },
];

const EXPORT_FORMATS: Array<{ id: ExportFormat; label: string; detail: string }> = [
  { id: "png", label: "PNG", detail: "Lossless, keeps transparency" },
  { id: "jpeg", label: "JPEG", detail: "Smaller file, uses background" },
  { id: "pdf", label: "PDF", detail: "Print-ready single page" },
];

function visualToPending(item: VisualItem) {
  return {
    id: item.id,
    source: item.source,
    title: item.title,
    previewUrl: item.previewUrl,
    fullUrl: item.fullUrl,
    sourceUrl: item.sourceUrl,
    creator: item.creator,
    license: item.license,
    width: item.width,
    height: item.height,
    color: item.color,
  };
}

export function CanvasStudio({ initialBoardId }: { initialBoardId?: string }) {
  const { status } = useSession();
  const signedIn = status === "authenticated";
  const workspace = useCanvasWorkspace({ signedIn, initialBoardId });
  const {
    ready,
    boards,
    cloudBoards,
    activeId,
    name,
    doc,
    dirty,
    saveState,
    savedAt,
    error,
    visibility,
    shareToken,
    versions,
    canUndo,
    canRedo,
    updateElement,
    updateElements,
    addElement,
    removeElements,
    duplicateElements,
    reorder,
    undo,
    redo,
    createBoard,
    selectBoard,
    openCloudBoard,
    renameBoard,
    duplicateBoard,
    deleteBoard,
    applyTemplate,
    restoreVersion,
    compose,
    addAsset,
    saveNow,
    share,
    unshare,
    imageElements,
  } = workspace;

  const stageRef = useRef<Konva.Stage>(null);
  const viewportRef = useRef<StageViewport>({ width: 0, height: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const fittedRef = useRef(false);

  const [panel, setPanel] = useState<PanelId>("assets");
  const [panelOpen, setPanelOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panMode, setPanMode] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewBackground, setPreviewBackground] = useState("#E9E4DA");
  const [previewFrame, setPreviewFrame] = useState("#171714");
  const [shareOpen, setShareOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nameDraft, setNameDraft] = useState(name);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { panRef.current = pan; }, [pan]);
  useEffect(() => { setNameDraft(name); }, [name]);

  useEffect(() => {
    setSelectedIds((ids) => ids.filter((id) => doc.elements.some((element) => element.id === id)));
  }, [doc.elements]);

  const selected = useMemo(
    () => doc.elements.filter((element) => selectedIds.includes(element.id)),
    [doc.elements, selectedIds],
  );

  const updateDoc = useCallback((patch: Partial<CanvasDoc>) => {
    workspace.setDoc({ ...doc, ...patch });
  }, [doc, workspace]);

  const docRef = useRef(doc);
  useEffect(() => { docRef.current = doc; }, [doc]);

  const handleViewport = useCallback((next: StageViewport) => {
    viewportRef.current = next;
    if (!fittedRef.current && next.width > 0 && next.height > 0) {
      const fitted = fitViewport(docRef.current, next);
      fittedRef.current = true;
      zoomRef.current = fitted.zoom;
      panRef.current = fitted.pan;
      setZoom(fitted.zoom);
      setPan(fitted.pan);
    }
  }, []);

  const fitToScreen = useCallback(() => {
    const fitted = fitViewport(doc, viewportRef.current);
    zoomRef.current = fitted.zoom;
    panRef.current = fitted.pan;
    setZoom(fitted.zoom);
    setPan(fitted.pan);
  }, [doc]);

  const zoomAt = useCallback((delta: number, point: { x: number; y: number }) => {
    const current = zoomRef.current;
    const next = clampNumber(current * (delta < 0 ? 1.12 : 0.89), 0.04, 4);
    const previousPan = panRef.current;
    const nextPan = {
      x: point.x - (point.x - previousPan.x) * (next / current),
      y: point.y - (point.y - previousPan.y) * (next / current),
    };
    zoomRef.current = next;
    panRef.current = nextPan;
    setZoom(next);
    setPan(nextPan);
  }, []);

  const zoomBy = useCallback((factor: number) => {
    const viewport = viewportRef.current;
    zoomAt(factor < 1 ? -1 : 1, { x: viewport.width / 2, y: viewport.height / 2 });
  }, [zoomAt]);

  const handleSelect = useCallback((ids: string[], additive = false) => {
    if (!ids.length) { setSelectedIds([]); return; }
    setSelectedIds((current) => {
      if (!additive) return ids;
      const exists = ids.every((id) => current.includes(id));
      return exists ? current.filter((id) => !ids.includes(id)) : [...new Set([...current, ...ids])];
    });
  }, []);

  const addText = useCallback(() => {
    const size = Math.round(Math.min(doc.width, doc.height) * 0.08);
    const width = Math.round(doc.width * 0.7);
    const element = createTextElement({
      text: "Your headline",
      x: Math.round((doc.width - width) / 2),
      y: Math.round(doc.height / 2 - size / 2),
      width,
      fontSize: size,
      fill: "#171714",
    });
    addElement(element);
    setSelectedIds([element.id]);
  }, [addElement, doc]);

  const addShape = useCallback((kind: "rect" | "ellipse" | "line") => {
    const size = Math.round(Math.min(doc.width, doc.height) * 0.3);
    const element = createShapeElement({
      kind,
      x: Math.round((doc.width - size) / 2),
      y: Math.round((doc.height - size) / 2),
      width: size,
      height: kind === "line" ? Math.max(2, size * 0.04) : size,
      fill: "#E4573D",
      cornerRadius: kind === "rect" ? 0 : undefined,
    });
    addElement(element);
    setSelectedIds([element.id]);
  }, [addElement, doc]);

  const handleDropAsset = useCallback((payload: string, point: { x: number; y: number }) => {
    try {
      const item = JSON.parse(payload) as VisualItem;
      if (!item?.fullUrl) return;
      const size = Math.min(doc.width, doc.height) * 0.45;
      const element = addAsset(visualToPending(item), {
        x: point.x - size / 2,
        y: point.y - size / 2,
      });
      if (element) setSelectedIds([element.id]);
    } catch {
      toast.error("That reference could not be placed");
    }
  }, [addAsset, doc]);

  const handleAddVisual = useCallback((item: VisualItem) => {
    const element = addAsset(visualToPending(item));
    if (element) setSelectedIds([element.id]);
  }, [addAsset]);

  const handleUpload = useCallback(async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const uploaded = await apiFetch<{ url: string; width: number; height: number }>("/api/uploads", { method: "POST", body: form });
    const element = addAsset({
      id: `upload-${Date.now()}`,
      source: "upload",
      title: file.name.replace(/\.[^.]+$/, "") || "Upload",
      previewUrl: uploaded.url,
      fullUrl: uploaded.url,
      sourceUrl: "",
      creator: null,
      license: null,
      width: uploaded.width,
      height: uploaded.height,
      color: null,
    });
    if (element) setSelectedIds([element.id]);
  }, [addAsset]);

  const handleCompose = useCallback((prompt: string, style: ComposeStyle, selectedOnly: boolean) => {
    const images = selectedOnly
      ? imageElements.filter((element) => selectedIds.includes(element.id))
      : imageElements;
    const result = composeBoard({ prompt, doc, images, style });
    compose(result.doc);
    setSelectedIds([]);
    toast.success(result.summary);
  }, [compose, doc, imageElements, selectedIds]);

  const handleGenerate = useCallback(async (prompt: string, size: "1024x1024" | "1536x1024" | "1024x1536") => {
    const asset = await apiFetch<{ url: string; width: number; height: number }>("/api/canvas/generate", {
      method: "POST",
      body: JSON.stringify({ prompt, size }),
    });
    const element = addAsset({
      id: `generated-${Date.now()}`,
      source: "generated",
      title: prompt.slice(0, 60),
      previewUrl: asset.url,
      fullUrl: asset.url,
      sourceUrl: "",
      creator: null,
      license: null,
      width: asset.width,
      height: asset.height,
      color: null,
    });
    if (element) setSelectedIds([element.id]);
    toast.success("Generated image added to the canvas");
  }, [addAsset]);

  const align = useCallback((mode: AlignMode) => {
    updateElements(alignPatches(doc.elements, doc, selectedIds, mode));
  }, [doc, selectedIds, updateElements]);

  const distribute = useCallback((axis: "horizontal" | "vertical") => {
    updateElements(distributePatches(doc.elements, selectedIds, axis));
  }, [doc.elements, selectedIds, updateElements]);

  const captureThumbnail = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    try { return canvasThumbnail(stage, doc); } catch { return undefined; }
  }, [doc]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await saveNow(captureThumbnail());
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }, [captureThumbnail, saveNow]);

  const handleExport = useCallback(async (format: ExportFormat) => {
    const stage = stageRef.current;
    if (!stage) return;
    setExportOpen(false);
    const previous = selectedIds;
    setSelectedIds([]);
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    try {
      await exportCanvas(stage, doc, format, name);
      toast.success(`${format.toUpperCase()} exported`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Export failed");
    } finally {
      setSelectedIds(previous);
    }
  }, [doc, name, selectedIds]);

  const handlePreview = useCallback(() => {
    const thumbnail = captureThumbnail();
    if (!thumbnail) {
      toast.error("Preview is not available yet");
      return;
    }
    setPreviewDataUrl(thumbnail);
    setPreviewOpen(true);
  }, [captureThumbnail]);

  const handleShare = useCallback(async () => {
    setSharing(true);
    try {
      await share("PUBLIC", captureThumbnail());
      setShareOpen(true);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not create a share link");
    } finally {
      setSharing(false);
    }
  }, [captureThumbnail, share]);

  const shareUrl = useMemo(() => {
    if (!shareToken || typeof window === "undefined") return "";
    return `${window.location.origin}/canvas/${shareToken}`;
  }, [shareToken]);

  const copyShare = useCallback(async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      toast.success("Share link copied");
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link");
    }
  }, [shareUrl]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo(); else undo();
        return;
      }
      if (meta && event.key.toLowerCase() === "y") { event.preventDefault(); redo(); return; }
      if (meta && event.key.toLowerCase() === "d") {
        event.preventDefault();
        if (selectedIds.length) duplicateElements(selectedIds);
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selectedIds.length) {
        event.preventDefault();
        removeElements(selectedIds);
        setSelectedIds([]);
        return;
      }
      if (event.key === "Escape") { setSelectedIds([]); return; }
      if (event.key.startsWith("Arrow") && selectedIds.length) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        updateElements(selectedIds.map((id) => {
          const element = doc.elements.find((entry) => entry.id === id);
          return element ? { id, patch: { x: element.x + dx, y: element.y + dy } } : { id, patch: {} };
        }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc.elements, duplicateElements, redo, removeElements, selectedIds, undo, updateElements]);

  const statusLabel = error
    ? "Save failed"
    : saveState === "saving"
      ? "Saving"
      : dirty
        ? "Unsaved changes"
        : savedAt
          ? `Saved ${new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
          : "Ready";

  if (!ready) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center bg-canvas">
        <div className="flex items-center gap-3 text-muted"><LoaderCircle size={18} className="animate-spin" /> Preparing your VYN Canvas workspace</div>
      </div>
    );
  }

  return (
    <div aria-label="VYN Canvas workspace" className="flex h-[calc(100vh-4rem)] flex-col overflow-hidden bg-canvas">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2">
        <button
          type="button"
          onClick={() => setPanelOpen((value) => !value)}
          className="inline-flex h-8 w-8 items-center justify-center rounded border border-line md:hidden"
          aria-label="Toggle panels"
        >
          <Menu size={15} />
        </button>

        <input
          value={nameDraft}
          onChange={(event) => setNameDraft(event.target.value)}
          onBlur={() => { if (nameDraft.trim() !== name) renameBoard(nameDraft); }}
          onKeyDown={(event) => {
            if (event.key === "Enter") { event.currentTarget.blur(); }
          }}
          aria-label="Board name"
          className="h-8 w-40 rounded border border-transparent bg-transparent px-2 font-display text-lg outline-none transition hover:border-line focus:border-signal sm:w-56"
        />

        <span className={cn("hidden items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider sm:inline-flex", error ? "text-signal-text" : dirty ? "text-gold" : "text-muted")}>
          {saveState === "saving" ? <LoaderCircle size={11} className="animate-spin" /> : error ? <CloudOff size={11} /> : <Cloud size={11} />}
          {statusLabel}
        </span>

        <div className="mx-1 hidden h-6 w-px bg-line sm:block" />

        <div className="flex items-center gap-1">
          <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)" className="inline-flex h-8 w-8 items-center justify-center rounded border border-line text-ink transition hover:bg-canvas disabled:opacity-35"><Undo2 size={14} /></button>
          <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" className="inline-flex h-8 w-8 items-center justify-center rounded border border-line text-ink transition hover:bg-canvas disabled:opacity-35"><Redo2 size={14} /></button>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setPanMode((value) => !value)} aria-pressed={panMode} aria-label="Pan tool" title="Pan tool (hold space)" className={cn("inline-flex h-8 w-8 items-center justify-center rounded border transition", panMode ? "border-signal bg-signal/10 text-signal-text" : "border-line text-ink hover:bg-canvas")}><Hand size={14} /></button>
          <button type="button" onClick={() => setPanMode(false)} aria-label="Select tool" title="Select tool" className={cn("inline-flex h-8 w-8 items-center justify-center rounded border transition", panMode ? "border-line text-ink hover:bg-canvas" : "border-signal bg-signal/10 text-signal-text")}><MousePointer2 size={14} /></button>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => addText()} aria-label="Add text" title="Add text" className="inline-flex h-8 w-8 items-center justify-center rounded border border-line text-ink transition hover:bg-canvas"><Type size={14} /></button>
          <button type="button" onClick={() => addShape("rect")} aria-label="Add rectangle" title="Add rectangle" className="inline-flex h-8 w-8 items-center justify-center rounded border border-line text-ink transition hover:bg-canvas"><Square size={14} /></button>
          <button type="button" onClick={() => addShape("ellipse")} aria-label="Add ellipse" title="Add ellipse" className="inline-flex h-8 w-8 items-center justify-center rounded border border-line text-ink transition hover:bg-canvas"><Circle size={14} /></button>
          <button type="button" onClick={() => addShape("line")} aria-label="Add line" title="Add line" className="inline-flex h-8 w-8 items-center justify-center rounded border border-line text-ink transition hover:bg-canvas"><Minus size={14} /></button>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <div className="hidden items-center gap-1 rounded border border-line px-1 py-0.5 sm:flex">
            <button type="button" onClick={() => zoomBy(0.89)} aria-label="Zoom out" className="rounded p-1 text-muted hover:text-ink"><ZoomOut size={13} /></button>
            <span className="min-w-10 text-center font-mono text-[10px] text-muted">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => zoomBy(1.12)} aria-label="Zoom in" className="rounded p-1 text-muted hover:text-ink"><ZoomIn size={13} /></button>
            <button type="button" onClick={fitToScreen} aria-label="Fit to screen" className="rounded p-1 text-muted hover:text-ink"><Maximize size={13} /></button>
          </div>

          <button
            type="button"
            onClick={() => setShowGrid((value) => !value)}
            aria-pressed={showGrid}
            aria-label="Toggle grid overlay"
            title="Toggle grid overlay"
            className={cn("inline-flex h-8 items-center gap-1 rounded border px-2 text-[10px] uppercase tracking-wider transition", showGrid ? "border-signal text-signal-text" : "border-line text-muted hover:text-ink")}
          >
            Grid
          </button>

          <Button size="sm" variant="secondary" onClick={handleSave} disabled={saving}>
            {saving ? <LoaderCircle size={13} className="animate-spin" /> : <Save size={13} />} Save
          </Button>

          <div className="relative">
            <Button size="sm" variant="secondary" onClick={handlePreview}>
              <Eye size={13} /> Preview
            </Button>
          </div>

          <div className="relative">
            <Button size="sm" variant="secondary" onClick={() => setExportOpen((value) => !value)}>
              <Download size={13} /> Export <ChevronDown size={12} />
            </Button>
            {exportOpen ? (
              <>
                <button type="button" aria-label="Close export menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setExportOpen(false)} />
                <div className="absolute right-0 top-10 z-40 w-56 border border-line bg-surface p-1 shadow-[var(--shadow)]">
                  {EXPORT_FORMATS.map((format) => (
                    <button
                      key={format.id}
                      type="button"
                      onClick={() => void handleExport(format.id)}
                      className="flex w-full flex-col gap-0.5 px-3 py-2 text-left transition hover:bg-canvas"
                    >
                      <span className="text-xs font-medium">{format.label}</span>
                      <span className="text-[10px] text-muted">{format.detail}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>

          <Button size="sm" variant="signal" onClick={handleShare} disabled={sharing}>
            {sharing ? <LoaderCircle size={13} className="animate-spin" /> : <Share2 size={13} />} Share
          </Button>

          <button
            type="button"
            onClick={() => setInspectorOpen((value) => !value)}
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-line xl:hidden"
            aria-label="Toggle inspector"
          >
            <PanelRight size={15} />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1">
        <nav className="hidden w-14 shrink-0 flex-col items-center gap-1 border-r border-line bg-surface py-3 md:flex">
          {PANELS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { setPanel(item.id); setPanelOpen(true); }}
                title={item.label}
                aria-label={item.label}
                className={cn(
                  "flex h-10 w-10 flex-col items-center justify-center gap-0.5 rounded transition",
                  panel === item.id ? "bg-ink text-canvas" : "text-muted hover:bg-canvas hover:text-ink",
                )}
              >
                <Icon size={16} />
                <span className="text-[8px] uppercase tracking-wide">{item.label.slice(0, 4)}</span>
              </button>
            );
          })}
        </nav>

        <aside
          className={cn(
            "absolute inset-y-0 left-0 z-40 flex w-[300px] flex-col border-r border-line bg-surface transition-transform md:static md:z-auto md:translate-x-0",
            panelOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-line px-3 py-2 md:hidden">
            <div className="flex gap-1">
              {PANELS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPanel(item.id)}
                    aria-label={item.label}
                    className={cn("rounded p-1.5", panel === item.id ? "bg-ink text-canvas" : "text-muted")}
                  >
                    <Icon size={15} />
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => setPanelOpen(false)} aria-label="Close panels" className="rounded p-1.5 text-muted"><X size={15} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {panel === "assets" ? <AssetsPanel signedIn={signedIn} onAdd={handleAddVisual} onUpload={handleUpload} /> : null}
            {panel === "templates" ? <TemplatesPanel current={doc.template} onApply={applyTemplate} /> : null}
            {panel === "boards" ? (
              <BoardsPanel
                boards={boards}
                cloudBoards={cloudBoards}
                activeId={activeId}
                versions={versions}
                signedIn={signedIn}
                onSelect={(id) => { selectBoard(id); setPanelOpen(false); }}
                onOpenCloud={(id) => { void openCloudBoard(id); setPanelOpen(false); }}
                onNew={() => { createBoard(); setPanelOpen(false); }}
                onDuplicate={duplicateBoard}
                onDelete={deleteBoard}
                onRestore={restoreVersion}
                onRefreshCloud={workspace.refreshCloud}
                onImport={(importName, importDoc) => { createBoard(importName, importDoc); setPanelOpen(false); }}
              />
            ) : null}
            {panel === "assistant" ? (
              <AssistantPanel
                imageCount={imageElements.length}
                selectedCount={selectedIds.length}
                signedIn={signedIn}
                onCompose={handleCompose}
                onGenerate={handleGenerate}
              />
            ) : null}
          </div>
        </aside>

        <div className="relative min-w-0 flex-1">
          <CanvasStage
            doc={doc}
            selectedIds={selectedIds}
            zoom={zoom}
            pan={pan}
            panMode={panMode}
            stageRef={stageRef}
            showGrid={showGrid}
            onViewport={handleViewport}
            onSelect={handleSelect}
            onUpdateElement={updateElement}
            onPanChange={(next) => { panRef.current = next; setPan(next); }}
            onWheelZoom={zoomAt}
            onDropAsset={handleDropAsset}
          />
          {!doc.elements.length ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="pointer-events-auto max-w-xs border border-dashed border-line bg-surface/90 p-6 text-center shadow-[var(--shadow)]">
                <Plus size={20} className="mx-auto text-muted" />
                <p className="mt-2 text-sm font-medium">Start your composition</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">Drag references from the Assets panel, upload an image, or add text and shapes.</p>
                <Button size="sm" variant="secondary" className="mt-3" onClick={() => setPanelOpen(true)}>Open assets</Button>
              </div>
            </div>
          ) : null}
          {panMode ? (
            <div className="pointer-events-none absolute right-3 top-3 rounded-full border border-signal/40 bg-signal/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-signal-text">
              Pan mode · drag to move the canvas
            </div>
          ) : null}
        </div>

        <aside
          className={cn(
            "absolute inset-y-0 right-0 z-40 w-[320px] overflow-y-auto border-l border-line bg-surface transition-transform xl:static xl:z-auto xl:translate-x-0",
            inspectorOpen ? "translate-x-0" : "translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-line px-3 py-2 xl:hidden">
            <span className="eyebrow">Inspector</span>
            <button type="button" onClick={() => setInspectorOpen(false)} aria-label="Close inspector" className="rounded p-1.5 text-muted"><X size={15} /></button>
          </div>
          <CanvasInspector
            doc={doc}
            selected={selected}
            selectedIds={selectedIds}
            onSelect={handleSelect}
            onUpdateDoc={updateDoc}
            onUpdateElement={updateElement}
            onRemove={(ids) => { removeElements(ids); setSelectedIds([]); }}
            onDuplicate={duplicateElements}
            onReorder={reorder}
            onAlign={align}
            onDistribute={distribute}
            onApplyTemplate={applyTemplate}
          />
        </aside>
      </div>

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title="Share this board">
        <div className="space-y-5">
          {shareToken ? (
            <>
              <p className="text-sm leading-relaxed text-muted">
                Anyone with this link can view the board in read-only mode. {visibility === "UNLISTED" ? "It is unlisted and not shown in the public gallery." : "It is public and may appear in shared boards."}
              </p>
              <div className="flex items-center gap-2">
                <input readOnly value={shareUrl} aria-label="Share link" className="w-full rounded-md border border-line bg-canvas px-3 py-2 font-mono text-[11px]" />
                <Button size="sm" variant="secondary" onClick={copyShare}>
                  {linkCopied ? <Check size={13} /> : null} Copy
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" href={`/canvas/${shareToken}`}><ArrowUpRight size={13} /> Open view</Button>
                <Button size="sm" variant="ghost" onClick={async () => { await unshare(); setShareOpen(false); toast.success("Sharing disabled"); }}>
                  Stop sharing
                </Button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm leading-relaxed text-muted">Create a read-only link so anyone can view this board. {signedIn ? "Cloud sync keeps it up to date." : "Your board stays stored on this device; the shared copy is a snapshot."}</p>
              <Button variant="signal" onClick={handleShare} disabled={sharing}>
                {sharing ? <LoaderCircle size={14} className="animate-spin" /> : <Share2 size={14} />} Create share link
              </Button>
            </div>
          )}
          {error ? <p className="text-xs text-signal-text">{error}</p> : null}
        </div>
      </Modal>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Real-world preview">
        <div className="space-y-5">
          <div className="flex min-h-72 items-center justify-center p-8" style={{ background: previewBackground }}>
            {previewDataUrl ? (
              <div
                className={cn(
                  "relative overflow-hidden border shadow-2xl transition",
                  templateById(doc.template)?.frame === "phone" && "w-44 rounded-[2rem] border-[10px] sm:w-52",
                  templateById(doc.template)?.frame === "tablet" && "w-64 rounded-[1.5rem] border-[8px] sm:w-80",
                  templateById(doc.template)?.frame === "laptop" && "w-full max-w-lg rounded-t-xl border-[7px] border-b-[14px]",
                  templateById(doc.template)?.frame === "desktop" && "w-full max-w-xl rounded-lg border-[8px] border-b-[18px]",
                  !templateById(doc.template)?.frame && "w-full max-w-md",
                )}
                style={{ borderColor: previewFrame, background: previewFrame }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewDataUrl} alt={`${name} preview`} className="block aspect-auto w-full object-contain" />
              </div>
            ) : <span className="text-sm text-muted">Preview unavailable</span>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-2 text-xs">
              <span className="eyebrow">Preview background</span>
              <input type="color" value={previewBackground} onChange={(event) => setPreviewBackground(event.target.value)} className="h-10 w-full cursor-pointer rounded border border-line bg-canvas p-1" />
            </label>
            <label className="space-y-2 text-xs">
              <span className="eyebrow">Frame colour</span>
              <input type="color" value={previewFrame} onChange={(event) => setPreviewFrame(event.target.value)} className="h-10 w-full cursor-pointer rounded border border-line bg-canvas p-1" />
            </label>
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            {templateById(doc.template)?.frame
              ? `Previewing this composition inside a ${templateById(doc.template)?.frame} frame.`
              : "This preview shows the current composition at its selected canvas size."}
          </p>
        </div>
      </Modal>
    </div>
  );
}
