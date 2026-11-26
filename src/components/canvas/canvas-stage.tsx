"use client";
/* eslint-disable jsx-a11y/alt-text -- react-konva Image is a canvas node */

import type Konva from "konva";
import { Ellipse, Group, Image as ImageNode, Layer, Line, Rect, Stage, Text, Transformer } from "react-konva";
import { useCallback, useEffect, useRef, useState, type DragEvent as ReactDragEvent, type RefObject } from "react";
import { templateById } from "@/lib/canvas/templates";
import type { CanvasDoc, CanvasElement, CanvasImageElement, CanvasShapeElement, CanvasTextElement } from "@/lib/canvas/types";
import { clampNumber } from "@/lib/canvas/doc";

export interface StageViewport { width: number; height: number }

interface Props {
  doc: CanvasDoc;
  selectedIds: string[];
  zoom: number;
  pan: { x: number; y: number };
  panMode: boolean;
  stageRef: RefObject<Konva.Stage | null>;
  showGrid: boolean;
  onViewport: (viewport: StageViewport) => void;
  onSelect: (ids: string[], additive?: boolean) => void;
  onUpdateElement: (id: string, patch: Partial<CanvasElement>) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onWheelZoom: (delta: number, point: { x: number; y: number }) => void;
  onDropAsset: (payload: string, point: { x: number; y: number }) => void;
}

function useImageElement(src: string, grayscale: boolean) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setImage(null);
    setFailed(false);

    function load(crossOrigin: boolean) {
      const element = new window.Image();
      if (crossOrigin) element.crossOrigin = "anonymous";
      element.onload = () => {
        if (cancelled) return;
        if (grayscale) {
          const canvas = document.createElement("canvas");
          canvas.width = element.naturalWidth;
          canvas.height = element.naturalHeight;
          const context = canvas.getContext("2d");
          if (context) {
            context.filter = "grayscale(1)";
            context.drawImage(element, 0, 0);
            const processed = new window.Image();
            processed.onload = () => { if (!cancelled) setImage(processed); };
            processed.src = canvas.toDataURL("image/png");
            return;
          }
        }
        setImage(element);
      };
      element.onerror = () => {
        if (cancelled) return;
        if (crossOrigin) load(false);
        else setFailed(true);
      };
      element.src = src;
    }

    load(true);
    return () => { cancelled = true; };
  }, [src, grayscale]);

  return { image, failed };
}

function CanvasImageNode({ element, selected, onSelect, onUpdate }: {
  element: CanvasImageElement;
  selected: boolean;
  onSelect: (id: string, additive: boolean) => void;
  onUpdate: (id: string, patch: Partial<CanvasElement>) => void;
}) {
  const { image, failed } = useImageElement(element.src, element.grayscale === true);
  return (
    <>
      {image ? (
        <ImageNode
          id={element.id}
          image={image}
          x={element.x}
          y={element.y}
          width={element.width}
          height={element.height}
          rotation={element.rotation}
          opacity={element.opacity}
          visible={element.visible}
          draggable={!element.locked}
          cornerRadius={element.cornerRadius ?? 0}
          onClick={(event) => onSelect(element.id, event.evt.shiftKey)}
          onTap={() => onSelect(element.id, false)}
          onDragEnd={(event) => onUpdate(element.id, { x: event.target.x(), y: event.target.y() })}
          onTransformEnd={(event) => {
            const node = event.target;
            const scaleX = node.scaleX();
            const scaleY = node.scaleY();
            node.scaleX(1);
            node.scaleY(1);
            onUpdate(element.id, {
              x: node.x(),
              y: node.y(),
              width: Math.max(1, element.width * scaleX),
              height: Math.max(1, element.height * scaleY),
              rotation: node.rotation(),
            });
          }}
        />
      ) : (
        <Rect
          id={element.id}
          x={element.x}
          y={element.y}
          width={element.width}
          height={element.height}
          rotation={element.rotation}
          opacity={element.opacity}
          visible={element.visible}
          fill={failed ? "#E9E4DA" : "#EFEBE3"}
          stroke={selected ? "#E4573D" : "#D8D2C6"}
          strokeWidth={1}
          draggable={!element.locked}
          onClick={(event) => onSelect(element.id, event.evt.shiftKey)}
          onDragEnd={(event) => onUpdate(element.id, { x: event.target.x(), y: event.target.y() })}
          onTransformEnd={(event) => {
            const node = event.target;
            const scaleX = node.scaleX();
            const scaleY = node.scaleY();
            node.scaleX(1);
            node.scaleY(1);
            onUpdate(element.id, {
              x: node.x(),
              y: node.y(),
              width: Math.max(1, element.width * scaleX),
              height: Math.max(1, element.height * scaleY),
              rotation: node.rotation(),
            });
          }}
        />
      )}
    </>
  );
}

function CanvasTextNode({ element, onSelect, onUpdate }: {
  element: CanvasTextElement;
  onSelect: (id: string, additive: boolean) => void;
  onUpdate: (id: string, patch: Partial<CanvasElement>) => void;
}) {
  return (
    <Text
      id={element.id}
      text={element.text}
      x={element.x}
      y={element.y}
      width={element.width}
      rotation={element.rotation}
      opacity={element.opacity}
      visible={element.visible}
      draggable={!element.locked}
      fontSize={element.fontSize}
      fontFamily={element.fontFamily}
      fontStyle={Number(element.fontWeight) >= 600 ? "bold" : "normal"}
      fill={element.fill}
      align={element.align}
      lineHeight={element.lineHeight}
      letterSpacing={element.letterSpacing}
      onClick={(event) => onSelect(element.id, event.evt.shiftKey)}
      onTap={() => onSelect(element.id, false)}
      onDragEnd={(event) => onUpdate(element.id, { x: event.target.x(), y: event.target.y() })}
      onTransformEnd={(event) => {
        const node = event.target;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
        node.scaleX(1);
        node.scaleY(1);
        onUpdate(element.id, {
          x: node.x(),
          y: node.y(),
          width: Math.max(8, element.width * scaleX),
          fontSize: Math.max(4, element.fontSize * scaleY),
          rotation: node.rotation(),
        });
      }}
    />
  );
}

function CanvasShapeNode({ element, onSelect, onUpdate }: {
  element: CanvasShapeElement;
  onSelect: (id: string, additive: boolean) => void;
  onUpdate: (id: string, patch: Partial<CanvasElement>) => void;
}) {
  const common = {
    id: element.id,
    x: element.x,
    y: element.y,
    rotation: element.rotation,
    opacity: element.opacity,
    visible: element.visible,
    draggable: !element.locked,
    onClick: (event: Konva.KonvaEventObject<MouseEvent>) => onSelect(element.id, event.evt.shiftKey),
    onTap: () => onSelect(element.id, false),
    onDragEnd: (event: Konva.KonvaEventObject<DragEvent>) => onUpdate(element.id, { x: event.target.x(), y: event.target.y() }),
    onTransformEnd: (event: Konva.KonvaEventObject<Event>) => {
      const node = event.target;
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      node.scaleX(1);
      node.scaleY(1);
      onUpdate(element.id, {
        x: node.x(),
        y: node.y(),
        width: Math.max(1, element.width * scaleX),
        height: Math.max(1, element.height * scaleY),
        rotation: node.rotation(),
      });
    },
  };

  if (element.kind === "ellipse") {
    return (
      <Ellipse
        {...common}
        radiusX={element.width / 2}
        radiusY={element.height / 2}
        fill={element.fill}
        stroke={element.stroke}
        strokeWidth={element.strokeWidth}
      />
    );
  }
  if (element.kind === "line") {
    return (
      <Line
        {...common}
        points={[0, 0, element.width, element.height]}
        stroke={element.stroke ?? element.fill}
        strokeWidth={Math.max(1, element.strokeWidth)}
        lineCap="round"
      />
    );
  }
  return (
    <Rect
      {...common}
      width={element.width}
      height={element.height}
      fill={element.fill}
      stroke={element.stroke}
      strokeWidth={element.strokeWidth}
      cornerRadius={element.cornerRadius ?? 0}
    />
  );
}

export function CanvasStage(props: Props) {
  const { doc, selectedIds, zoom, pan, panMode, stageRef, showGrid, onViewport, onSelect, onUpdateElement, onPanChange, onWheelZoom, onDropAsset } = props;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const [middlePan, setMiddlePan] = useState(false);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [viewport, setViewport] = useState<StageViewport>({ width: 0, height: 0 });
  const template = templateById(doc.template);

  useEffect(() => {
    const node = wrapperRef.current;
    if (!node) return;
    const measure = () => {
      const next = { width: node.clientWidth, height: node.clientHeight };
      setViewport(next);
      onViewport(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [onViewport]);

  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    const nodes = selectedIds
      .map((id) => stage.findOne(`#${id}`))
      .filter((node): node is Konva.Node => Boolean(node));
    transformer.nodes(nodes);
    transformer.getLayer()?.batchDraw();
  }, [selectedIds, doc.elements, stageRef]);

  const worldPoint = useCallback((clientX: number, clientY: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  }, [pan.x, pan.y, zoom]);

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const payload = event.dataTransfer.getData("application/x-forma-visual");
    if (!payload) return;
    onDropAsset(payload, worldPoint(event.clientX, event.clientY));
  };

  const gridStep = doc.grid && doc.grid > 0 ? doc.grid : 0;
  const gridLines: number[] = [];
  if (showGrid && gridStep) {
    const step = Math.max(gridStep, Math.max(doc.width, doc.height) / 120);
    for (let x = step; x < doc.width; x += step) gridLines.push(x);
    for (let y = step; y < doc.height; y += step) gridLines.push(-y);
  }

  const handleDragMove = (node: Konva.Node) => {
    const id = node.id();
    const element = doc.elements.find((entry) => entry.id === id);
    if (!element) return;
    const threshold = 8 / zoom;
    const others = doc.elements.filter((entry) => entry.id !== id && entry.visible);
    const xTargets = [0, doc.width / 2, doc.width, ...others.flatMap((entry) => [entry.x, entry.x + entry.width / 2, entry.x + entry.width])];
    const yTargets = [0, doc.height / 2, doc.height, ...others.flatMap((entry) => [entry.y, entry.y + entry.height / 2, entry.y + entry.height])];
    const left = node.x();
    const top = node.y();
    const xEdges = [left, left + element.width / 2, left + element.width];
    const yEdges = [top, top + element.height / 2, top + element.height];

    let bestX: { delta: number; guide: number } | null = null;
    for (const target of xTargets) {
      for (const edge of xEdges) {
        const delta = target - edge;
        if (Math.abs(delta) <= threshold && (!bestX || Math.abs(delta) < Math.abs(bestX.delta))) bestX = { delta, guide: target };
      }
    }
    let bestY: { delta: number; guide: number } | null = null;
    for (const target of yTargets) {
      for (const edge of yEdges) {
        const delta = target - edge;
        if (Math.abs(delta) <= threshold && (!bestY || Math.abs(delta) < Math.abs(bestY.delta))) bestY = { delta, guide: target };
      }
    }

    let nextX = left + (bestX?.delta ?? 0);
    let nextY = top + (bestY?.delta ?? 0);
    if (gridStep) {
      if (!bestX) nextX = Math.round(nextX / gridStep) * gridStep;
      if (!bestY) nextY = Math.round(nextY / gridStep) * gridStep;
    }
    node.position({ x: nextX, y: nextY });
    setGuides({ x: bestX?.guide ?? null, y: bestY?.guide ?? null });
  };

  return (
    <div
      ref={wrapperRef}
      className="canvas-checker relative h-full w-full overflow-hidden"
      onDragOver={(event) => { if (event.dataTransfer.types.includes("application/x-forma-visual")) event.preventDefault(); }}
      onDrop={handleDrop}
      onWheel={(event) => {
        event.preventDefault();
        const rect = wrapperRef.current?.getBoundingClientRect();
        if (!rect) return;
        onWheelZoom(event.deltaY, { x: event.clientX - rect.left, y: event.clientY - rect.top });
      }}
    >
      {viewport.width > 0 ? (
        <Stage
          ref={stageRef}
          width={viewport.width}
          height={viewport.height}
          onMouseDown={(event) => { if (event.evt.button === 1) setMiddlePan(true); }}
          onMouseUp={() => setMiddlePan(false)}
          onClick={(event) => { if (event.target === event.target.getStage()) onSelect([]); }}
          onTap={(event) => { if (event.target === event.target.getStage()) onSelect([]); }}
        >
          <Layer>
            <Group
              id="canvas-world"
              x={pan.x}
              y={pan.y}
              scaleX={zoom}
              scaleY={zoom}
              draggable={panMode || middlePan}
              onDragMove={(event) => {
                if (event.target === event.currentTarget) return;
                handleDragMove(event.target);
              }}
              onDragEnd={(event) => {
                if (event.target === event.currentTarget) {
                  onPanChange({ x: event.target.x(), y: event.target.y() });
                } else {
                  setGuides({ x: null, y: null });
                }
              }}
            >
              {!doc.transparent ? (
                <Rect x={0} y={0} width={doc.width} height={doc.height} fill={doc.background} listening={false} />
              ) : null}
              {gridLines.map((position) => position >= 0 ? (
                <Line key={`vx-${position}`} points={[position, 0, position, doc.height]} stroke="rgba(23,23,20,0.09)" strokeWidth={1} listening={false} />
              ) : (
                <Line key={`hy-${position}`} points={[0, -position, doc.width, -position]} stroke="rgba(23,23,20,0.09)" strokeWidth={1} listening={false} />
              ))}
              {doc.safeArea ? (
                <Rect
                  x={template?.safeArea?.x ?? doc.width * 0.08}
                  y={template?.safeArea?.y ?? doc.height * 0.08}
                  width={template?.safeArea?.width ?? doc.width * 0.84}
                  height={template?.safeArea?.height ?? doc.height * 0.84}
                  stroke="#E4573D"
                  strokeWidth={2}
                  dash={[12, 10]}
                  listening={false}
                />
              ) : null}
              {guides.x !== null ? (
                <Line points={[guides.x, 0, guides.x, doc.height]} stroke="#E4573D" strokeWidth={1 / zoom} dash={[6, 6]} listening={false} />
              ) : null}
              {guides.y !== null ? (
                <Line points={[0, guides.y, doc.width, guides.y]} stroke="#E4573D" strokeWidth={1 / zoom} dash={[6, 6]} listening={false} />
              ) : null}
              {doc.elements.map((element) => {
                if (!element.visible) return null;
                if (element.kind === "image") {
                  return (
                    <CanvasImageNode
                      key={element.id}
                      element={element}
                      selected={selectedIds.includes(element.id)}
                      onSelect={(id, additive) => onSelect([id], additive)}
                      onUpdate={onUpdateElement}
                    />
                  );
                }
                if (element.kind === "text") {
                  return (
                    <CanvasTextNode
                      key={element.id}
                      element={element}
                      onSelect={(id, additive) => onSelect([id], additive)}
                      onUpdate={onUpdateElement}
                    />
                  );
                }
                return (
                  <CanvasShapeNode
                    key={element.id}
                    element={element}
                    onSelect={(id, additive) => onSelect([id], additive)}
                    onUpdate={onUpdateElement}
                  />
                );
              })}
              <Transformer
                ref={transformerRef}
                rotateEnabled
                borderStroke="#E4573D"
                borderDash={[4, 3]}
                anchorStroke="#E4573D"
                anchorFill="#F7F5F1"
                anchorSize={9}
                padding={4}
                boundBoxFunc={(oldBox, newBox) => {
                  if (Math.abs(newBox.width) < 12 || Math.abs(newBox.height) < 12) return oldBox;
                  return newBox;
                }}
              />
            </Group>
          </Layer>
        </Stage>
      ) : null}
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-line bg-surface/90 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-muted">
        {Math.round(zoom * 100)}% · {doc.width} × {doc.height}
      </div>
    </div>
  );
}

export function fitViewport(doc: CanvasDoc, viewport: StageViewport) {
  if (!viewport.width || !viewport.height) return { zoom: 1, pan: { x: 0, y: 0 } };
  const zoom = clampNumber(Math.min((viewport.width - 96) / doc.width, (viewport.height - 96) / doc.height), 0.05, 1.5);
  return {
    zoom,
    pan: {
      x: (viewport.width - doc.width * zoom) / 2,
      y: (viewport.height - doc.height * zoom) / 2,
    },
  };
}
