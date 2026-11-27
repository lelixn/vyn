"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileUp, FolderOpen, GripVertical, ImagePlus, Layers3, LoaderCircle, Plus, RefreshCw, Search, Sparkles, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { apiFetch } from "@/lib/client-api";
import { useLocalVisualSaves } from "@/lib/discovery/local";
import { DISCOVERY_CATEGORIES } from "@/lib/discovery/categories";
import { readProjectFile, exportProject } from "@/lib/canvas/export";
import { TEMPLATE_CATEGORIES, templatesByCategory } from "@/lib/canvas/templates";
import type { ComposeStyle } from "@/lib/canvas/layout";
import type { CanvasBoardLocal, CanvasBoardSummaryRemote, CanvasVersion, TemplateCategory } from "@/lib/canvas/types";
import type { VisualItem, VisualSearchResponse, VisualCapabilities } from "@/types/visual";
import { cn } from "@/lib/utils";

const DRAG_TYPE = "application/x-forma-visual";

interface CollectionResponse {
  id: string;
  title: string;
  owner: { username: string; name: string | null };
  items: Array<{
    id: string;
    post?: {
      id: string;
      title: string;
      creator: { username: string; name: string | null };
      images: Array<{ url: string; thumbnailUrl: string; width: number; height: number }>;
    } | null;
    image?: { id: string; url: string; thumbnailUrl: string } | null;
  }>;
}

function VisualThumb({ item, onAdd, onRemove }: { item: VisualItem; onAdd: () => void; onRemove?: () => void }) {
  return (
    <div className="group relative overflow-hidden border border-line bg-surface">
      <button
        type="button"
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData(DRAG_TYPE, JSON.stringify(item));
          event.dataTransfer.setData("text/uri-list", item.fullUrl);
          event.dataTransfer.effectAllowed = "copy";
        }}
        onClick={onAdd}
        className="block w-full text-left"
        title={`${item.title} — drag or click to add`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.thumbnailUrl}
          alt={item.title}
          loading="lazy"
          decoding="async"
          className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:opacity-90"
        />
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 text-[10px] font-medium text-white opacity-0 transition group-hover:opacity-100">
          {item.sourceLabel}
        </span>
      </button>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove saved reference"
          className="absolute right-1.5 top-1.5 rounded-full bg-black/55 p-1.5 text-white opacity-0 transition group-hover:opacity-100"
        >
          <Trash2 size={12} />
        </button>
      ) : null}
      <span className="absolute left-1.5 top-1.5 rounded-full bg-black/55 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-white">
        {item.sourceLabel}
      </span>
    </div>
  );
}

export function AssetsPanel({ signedIn, onAdd, onUpload }: {
  signedIn: boolean;
  onAdd: (item: VisualItem) => void;
  onUpload: (file: File) => Promise<void>;
}) {
  const [mode, setMode] = useState<"discover" | "saved" | "collections">("discover");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [source, setSource] = useState("");
  const [results, setResults] = useState<VisualItem[]>([]);
  const [providers, setProviders] = useState<VisualSearchResponse["providers"]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [collectionAssets, setCollectionAssets] = useState<VisualItem[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(false);
  const saved = useLocalVisualSaves();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== "discover") return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({ perPage: "18", sort: "trending" });
      if (query.trim()) params.set("q", query.trim());
      if (category) params.set("category", category);
      if (source) params.set("source", source);
      apiFetch<VisualSearchResponse>(`/api/visuals?${params}`)
        .then((result) => {
          if (cancelled) return;
          setResults(result.items);
          setProviders(result.providers);
        })
        .catch((cause) => { if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not search references"); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, query ? 350 : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [mode, query, category, source]);

  useEffect(() => {
    if (mode !== "collections") return;
    let cancelled = false;
    setCollectionsLoading(true);
    setError(null);
    apiFetch<CollectionResponse[]>("/api/collections")
      .then((collections) => {
        if (cancelled) return;
        const assets = collections.flatMap((collection) => collection.items.flatMap((item) => {
          const image = item.image;
          const postImage = item.post?.images[0];
          if (!image && !postImage) return [];
          return [{
            id: `collection-${collection.id}-${item.id}`,
            source: "collection",
            sourceLabel: collection.title,
            title: item.post?.title ?? collection.title,
            description: null,
            thumbnailUrl: image?.thumbnailUrl ?? postImage!.thumbnailUrl,
            previewUrl: image?.url ?? postImage!.url,
            fullUrl: image?.url ?? postImage!.url,
            sourceUrl: item.post ? `/post/${item.post.id}` : `/collections/${collection.id}`,
            creator: item.post?.creator.name ?? item.post?.creator.username ?? collection.owner.name ?? collection.owner.username,
            creatorUrl: null,
            license: null,
            licenseUrl: null,
            width: postImage?.width ?? null,
            height: postImage?.height ?? null,
            orientation: null,
            color: null,
            tags: [],
            attribution: `From ${collection.title}`,
          } satisfies VisualItem];
        }));
        setCollectionAssets(assets);
      })
      .catch((cause) => { if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load collections"); })
      .finally(() => { if (!cancelled) setCollectionsLoading(false); });
    return () => { cancelled = true; };
  }, [mode]);

  const configured = providers.filter((provider) => provider.configured);
  const missing = providers.filter((provider) => !provider.configured);

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 border-b border-line p-4">
        <div className="grid grid-cols-3 gap-1 rounded-md border border-line bg-canvas p-1">
          {(["discover", "saved", "collections"] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={cn("rounded px-2 py-1.5 text-[11px] font-medium capitalize transition", mode === id ? "bg-ink text-canvas" : "text-muted hover:text-ink")}
            >
              {id === "saved" ? `Saved (${saved.items.length})` : id === "collections" ? "Boards" : "Discover"}
            </button>
          ))}
        </div>

        {mode === "discover" ? (
          <>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search open image libraries" className="h-9 pl-8 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select value={category} onChange={(event) => setCategory(event.target.value)} className="h-8 px-2 py-0 text-[11px]" aria-label="Category">
                <option value="">All categories</option>
                {DISCOVERY_CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </Select>
              <Select value={source} onChange={(event) => setSource(event.target.value)} className="h-8 px-2 py-0 text-[11px]" aria-label="Source">
                <option value="">All sources</option>
                {configured.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
              </Select>
            </div>
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted transition hover:text-signal-text">
                <ImagePlus size={13} /> Upload image
              </button>
              {uploading ? <span className="inline-flex items-center gap-1 text-[10px] text-muted"><LoaderCircle size={12} className="animate-spin" /> Uploading</span> : null}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                setUploading(true);
                try { await onUpload(file); }
                catch (cause) { toast.error(cause instanceof Error ? cause.message : "Upload failed"); }
                finally { setUploading(false); }
              }}
            />
            {missing.length ? (
              <p className="text-[10px] leading-relaxed text-muted">
                {missing.map((provider) => provider.label).join(", ")} {missing.length === 1 ? "is" : "are"} not configured. {signedIn ? "" : "Add keys on the server to widen results."}
              </p>
            ) : null}
          </>
        ) : mode === "collections" ? (
          <p className="text-[11px] leading-relaxed text-muted">Import references from your saved VYN collections and moodboards.</p>
        ) : (
          <p className="text-[11px] leading-relaxed text-muted">References saved on this device. Click one to place it on the canvas.</p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {error ? <p className="p-2 text-xs text-signal-text">{error}</p> : null}
        {mode === "discover" ? (
          loading && !results.length ? (
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: 6 }).map((_, index) => <div key={index} className="aspect-[4/5] animate-pulse bg-line/40" />)}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {results.map((item) => <VisualThumb key={`${item.source}-${item.id}`} item={item} onAdd={() => onAdd(item)} />)}
            </div>
          )
        ) : mode === "collections" ? (
          collectionsLoading ? (
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: 6 }).map((_, index) => <div key={index} className="aspect-[4/5] animate-pulse bg-line/40" />)}
            </div>
          ) : collectionAssets.length ? (
            <div className="grid grid-cols-2 gap-2">
              {collectionAssets.map((item) => <VisualThumb key={item.id} item={item} onAdd={() => onAdd(item)} />)}
            </div>
          ) : (
            <div className="border border-dashed border-line p-6 text-center">
              <FolderOpen size={20} className="mx-auto text-muted" />
              <p className="mt-2 text-xs font-medium">No saved collection images</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">Save images to a VYN collection and they will be available here.</p>
            </div>
          )
        ) : saved.items.length ? (
          <div className="grid grid-cols-2 gap-2">
            {saved.items.map((entry) => {
              const item: VisualItem = {
                ...entry,
                sourceLabel: entry.source,
                previewUrl: entry.fullUrl,
                description: null,
                creatorUrl: null,
                licenseUrl: null,
                orientation: null,
                tags: [],
                attribution: entry.creator,
              };
              return <VisualThumb key={entry.id} item={item} onAdd={() => onAdd(item)} onRemove={() => saved.toggle(item)} />;
            })}
          </div>
        ) : (
          <div className="border border-dashed border-line p-6 text-center">
            <GripVertical size={20} className="mx-auto text-muted" />
            <p className="mt-2 text-xs font-medium">No saved references yet</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">Save images in Discover and they will appear here for quick placement.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function TemplatesPanel({ current, onApply }: { current: string | null | undefined; onApply: (id: string) => void }) {
  const [category, setCategory] = useState<TemplateCategory | "all">("all");
  const templates = templatesByCategory(category);
  return (
    <div className="space-y-4 p-4">
      <div className="no-scrollbar flex gap-1 overflow-x-auto">
        {TEMPLATE_CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCategory(item.id)}
            className={cn("shrink-0 rounded-full border px-2.5 py-1 text-[10px] transition", category === item.id ? "border-signal bg-signal text-[var(--signal-ink)]" : "border-line text-muted hover:text-ink")}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="grid gap-2">
        {templates.map((template) => {
          const active = current === template.id;
          const ratio = template.width / template.height;
          return (
            <button
              key={template.id}
              type="button"
              onClick={() => onApply(template.id)}
              className={cn("group flex items-center gap-3 border p-2 text-left transition", active ? "border-signal bg-signal/5" : "border-line bg-surface hover:border-ink")}
            >
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center border border-line bg-canvas"
                aria-hidden
              >
                <span
                  className="border border-ink/25 bg-gradient-to-br from-signal/25 via-gold/20 to-sea/25"
                  style={{ width: ratio >= 1 ? 44 : Math.max(12, 44 * ratio), height: ratio >= 1 ? Math.max(12, 44 / ratio) : 44 }}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium">{template.label}</span>
                <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-wider text-muted">{template.detail}</span>
              </span>
              {active ? <span className="font-mono text-[9px] uppercase text-signal-text">Active</span> : <Plus size={14} className="text-muted" />}
            </button>
          );
        })}
      </div>
      <p className="text-[10px] leading-relaxed text-muted">
        Switching templates scales and centres the current composition. Undo is available from the toolbar.
      </p>
    </div>
  );
}

export function BoardsPanel({
  boards,
  cloudBoards,
  activeId,
  versions,
  signedIn,
  onSelect,
  onOpenCloud,
  onNew,
  onDuplicate,
  onDelete,
  onRestore,
  onRefreshCloud,
  onImport,
}: {
  boards: CanvasBoardLocal[];
  cloudBoards: CanvasBoardSummaryRemote[];
  activeId: string | null;
  versions: CanvasVersion[];
  signedIn: boolean;
  onSelect: (id: string) => void;
  onOpenCloud: (id: string) => void;
  onNew: () => void;
  onDuplicate: () => void;
  onDelete: (id: string) => void;
  onRestore: (id: string) => void;
  onRefreshCloud: () => void;
  onImport: (name: string, doc: CanvasBoardLocal["doc"]) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const active = boards.find((board) => board.id === activeId) ?? null;
  const cloudOnly = cloudBoards.filter((cloud) => !boards.some((board) => board.remoteId === cloud.id));

  return (
    <div className="space-y-5 p-4">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="signal" onClick={onNew}><Plus size={13} /> New</Button>
        <Button size="sm" variant="secondary" onClick={onDuplicate}>Duplicate</Button>
        <Button size="sm" variant="secondary" onClick={() => active && exportProject(active)}><Download size={13} /> Project</Button>
        <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}><FileUp size={13} /> Import</Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            const parsed = readProjectFile(await file.text());
            if (!parsed) { toast.error("That is not a VYN Canvas project"); return; }
            onImport(parsed.name, parsed.doc);
          }}
        />
      </div>

      <div className="space-y-2">
        <span className="eyebrow">This device</span>
        {boards.map((board) => (
          <div key={board.id} className={cn("group flex items-center gap-2 border p-2", board.id === activeId ? "border-signal bg-signal/5" : "border-line bg-surface")}>
            <button type="button" onClick={() => onSelect(board.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
              {board.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={board.thumbnailUrl} alt="" className="h-10 w-10 shrink-0 border border-line object-cover" />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-line bg-canvas text-muted"><Layers3 size={15} /></span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium">{board.name}</span>
                <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-wider text-muted">
                  {board.remoteId ? "Cloud" : "Local"} · {new Date(board.updatedAt).toLocaleDateString()}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(board.id)}
              aria-label={`Delete ${board.name}`}
              className="rounded p-1 text-muted opacity-0 transition hover:text-signal-text group-hover:opacity-100"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>

      {signedIn ? (
        <div className="space-y-2 border-t border-line pt-4">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Cloud boards</span>
            <button type="button" onClick={onRefreshCloud} className="inline-flex items-center gap-1 text-[10px] text-muted hover:text-signal-text"><RefreshCw size={11} /> Refresh</button>
          </div>
          {cloudOnly.length ? cloudOnly.map((board) => (
            <button key={board.id} type="button" onClick={() => onOpenCloud(board.id)} className="flex w-full items-center gap-2 border border-line bg-surface p-2 text-left transition hover:border-ink">
              {board.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={board.thumbnailUrl} alt="" className="h-9 w-9 border border-line object-cover" />
              ) : <span className="flex h-9 w-9 items-center justify-center border border-line bg-canvas text-muted"><Layers3 size={14} /></span>}
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium">{board.name}</span>
                <span className="font-mono text-[9px] uppercase tracking-wider text-muted">{board.visibility.toLowerCase()}</span>
              </span>
            </button>
          )) : <p className="text-[10px] text-muted">All cloud boards are available on this device.</p>}
        </div>
      ) : (
        <p className="border-t border-line pt-4 text-[10px] leading-relaxed text-muted">
          Boards save in this browser without an account. Sign in to sync them across devices and publish share links.
        </p>
      )}

      <div className="space-y-2 border-t border-line pt-4">
        <span className="eyebrow">Version history</span>
        {versions.length ? versions.slice(0, 6).map((version) => (
          <button key={version.id} type="button" onClick={() => onRestore(version.id)} className="flex w-full items-center justify-between gap-2 border border-line bg-surface px-2 py-1.5 text-left text-[10px] transition hover:border-ink">
            <span>{new Date(version.at).toLocaleString()}</span>
            <span className="font-mono uppercase tracking-wider text-muted">Restore</span>
          </button>
        )) : <p className="text-[10px] text-muted">Snapshots appear before compositions and template changes.</p>}
      </div>
    </div>
  );
}

export function AssistantPanel({ imageCount, selectedCount, signedIn, onCompose, onGenerate }: {
  imageCount: number;
  selectedCount: number;
  signedIn: boolean;
  onCompose: (prompt: string, style: ComposeStyle, selectedOnly: boolean) => void;
  onGenerate: (prompt: string, size: "1024x1024" | "1536x1024" | "1024x1536") => Promise<void>;
}) {
  const [prompt, setPrompt] = useState("Create a dark minimal desktop wallpaper using these images");
  const [style, setStyle] = useState<ComposeStyle>("auto");
  const [selectedOnly, setSelectedOnly] = useState(selectedCount > 0);
  const [capabilities, setCapabilities] = useState<VisualCapabilities | null>(null);
  const [generating, setGenerating] = useState(false);
  const [size, setSize] = useState<"1024x1024" | "1536x1024" | "1024x1536">("1536x1024");

  useEffect(() => {
    apiFetch<VisualCapabilities>("/api/visuals/capabilities").then(setCapabilities).catch(() => undefined);
  }, []);

  useEffect(() => { if (selectedCount > 0) setSelectedOnly(true); }, [selectedCount]);

  return (
    <div className="space-y-5 p-4">
      <div className="border border-line bg-surface p-4">
        <span className="inline-flex items-center gap-2 eyebrow text-ink"><Wand2 size={12} /> Composition assistant</span>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          Describe the result and VYN arranges your references into a real, editable composition. This runs locally and does not need an AI key.
        </p>
        <div className="mt-3 space-y-3">
          <Field label="Direction">
            <Textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={3} className="min-h-20 text-xs" />
          </Field>
          <Field label="Layout">
            <Select value={style} onChange={(event) => setStyle(event.target.value as ComposeStyle)} className="h-9 text-xs">
              <option value="auto">Auto</option>
              <option value="hero">Hero + supporting</option>
              <option value="grid">Grid</option>
              <option value="collage">Collage</option>
              <option value="strip">Strip</option>
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-[11px] text-muted">
            <input type="checkbox" checked={selectedOnly} onChange={(event) => setSelectedOnly(event.target.checked)} disabled={!selectedCount} />
            Use selected images only ({selectedCount})
          </label>
          <Button
            size="sm"
            variant="signal"
            className="w-full"
            onClick={() => onCompose(prompt, style, selectedOnly)}
            disabled={!imageCount}
          >
            <Sparkles size={13} /> Compose {imageCount ? `with ${selectedOnly && selectedCount ? selectedCount : imageCount} images` : "— add images first"}
          </Button>
        </div>
      </div>

      <div className="border border-line bg-surface p-4">
        <span className="eyebrow text-ink">Original image generation</span>
        {capabilities?.imageGeneration ? (
          signedIn ? (
            <div className="mt-3 space-y-3">
              <p className="text-[11px] leading-relaxed text-muted">An OpenAI image model is configured. Generated assets are stored with your uploads and added to the canvas.</p>
              <Select value={size} onChange={(event) => setSize(event.target.value as typeof size)} className="h-9 text-xs" aria-label="Generated image size">
                <option value="1536x1024">Landscape · 1536 × 1024</option>
                <option value="1024x1024">Square · 1024 × 1024</option>
                <option value="1024x1536">Portrait · 1024 × 1536</option>
              </Select>
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                disabled={generating || prompt.trim().length < 3}
                onClick={async () => {
                  setGenerating(true);
                  try { await onGenerate(prompt, size); }
                  finally { setGenerating(false); }
                }}
              >
                {generating ? <LoaderCircle size={13} className="animate-spin" /> : <Sparkles size={13} />} Generate image
              </Button>
            </div>
          ) : (
            <p className="mt-2 text-[11px] leading-relaxed text-muted">Image generation is configured. Sign in to use it; composition tools remain available without an account.</p>
          )
        ) : (
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            No image-generation key is configured on this server, so generation is disabled. The composition assistant and templates above are fully operational.
          </p>
        )}
      </div>
    </div>
  );
}
