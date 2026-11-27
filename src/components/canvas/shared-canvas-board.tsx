"use client";

import type Konva from "konva";
import { ArrowUpRight, LoaderCircle, Maximize, ZoomIn, ZoomOut } from "lucide-react";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { CanvasStage, fitViewport, type StageViewport } from "@/components/canvas/canvas-stage";
import type { CanvasDoc, CanvasElement } from "@/lib/canvas/types";
import { clampNumber } from "@/lib/canvas/doc";

export function SharedCanvasBoard({
  doc,
  name,
  creator,
  creatorImage,
  updatedAt,
}: {
  doc: CanvasDoc;
  name: string;
  creator: string;
  creatorImage?: string | null;
  updatedAt: string;
}) {
  const stageRef = useRef<Konva.Stage>(null);
  const viewportRef = useRef<StageViewport>({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [ready, setReady] = useState(false);

  const onViewport = useCallback((viewport: StageViewport) => {
    viewportRef.current = viewport;
    if (!ready && viewport.width > 0 && viewport.height > 0) {
      const fitted = fitViewport(doc, viewport);
      setZoom(fitted.zoom);
      setPan(fitted.pan);
      setReady(true);
    }
  }, [doc, ready]);

  const zoomBy = useCallback((factor: number) => {
    const viewport = viewportRef.current;
    const current = zoom;
    const next = clampNumber(current * factor, 0.04, 4);
    const point = { x: viewport.width / 2, y: viewport.height / 2 };
    setPan({
      x: point.x - (point.x - pan.x) * (next / current),
      y: point.y - (point.y - pan.y) * (next / current),
    });
    setZoom(next);
  }, [pan, zoom]);

  const fit = useCallback(() => {
    const fitted = fitViewport(doc, viewportRef.current);
    setZoom(fitted.zoom);
    setPan(fitted.pan);
  }, [doc]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-canvas">
      <div className="mx-auto flex max-w-[1600px] flex-col px-4 py-6 sm:px-6 lg:px-10">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div className="flex items-center gap-3">
            {creatorImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={creatorImage} alt="" className="h-10 w-10 rounded-full border border-line object-cover" />
            ) : null}
            <div>
              <span className="eyebrow">Shared VYN Canvas</span>
              <h1 className="mt-1 font-display text-3xl sm:text-4xl">{name}</h1>
              <p className="mt-1 text-xs text-muted">by {creator} · updated {new Date(updatedAt).toLocaleDateString()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1 rounded border border-line bg-surface p-1 sm:flex">
              <button type="button" onClick={() => zoomBy(0.88)} aria-label="Zoom out" className="rounded p-1.5 text-muted hover:text-ink"><ZoomOut size={14} /></button>
              <span className="min-w-11 text-center font-mono text-[10px] text-muted">{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => zoomBy(1.14)} aria-label="Zoom in" className="rounded p-1.5 text-muted hover:text-ink"><ZoomIn size={14} /></button>
              <button type="button" onClick={fit} aria-label="Fit to screen" className="rounded p-1.5 text-muted hover:text-ink"><Maximize size={14} /></button>
            </div>
              <Link href="/studio/canvas" className="inline-flex h-9 items-center gap-2 rounded-md border border-signal bg-signal px-3 text-xs font-medium text-[var(--signal-ink)] transition hover:brightness-95">
                Open VYN Canvas <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>

        <div className="relative h-[min(76vh,900px)] overflow-hidden border border-line bg-surface">
          <CanvasStage
            doc={doc}
            selectedIds={[]}
            zoom={zoom}
            pan={pan}
            panMode
            stageRef={stageRef}
            showGrid={false}
            onViewport={onViewport}
            onSelect={() => undefined}
            onUpdateElement={(_id: string, _patch: Partial<CanvasElement>) => undefined}
            onPanChange={setPan}
            onWheelZoom={(delta, point) => {
              const current = zoom;
              const next = clampNumber(current * (delta < 0 ? 1.12 : 0.89), 0.04, 4);
              setPan({
                x: point.x - (point.x - pan.x) * (next / current),
                y: point.y - (point.y - pan.y) * (next / current),
              });
              setZoom(next);
            }}
            onDropAsset={() => undefined}
          />
          {!ready ? <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><LoaderCircle size={18} className="animate-spin text-muted" /></div> : null}
        </div>
      </div>
    </div>
  );
}
