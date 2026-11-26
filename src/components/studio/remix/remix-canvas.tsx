"use client";
/* eslint-disable jsx-a11y/alt-text -- react-konva Image is a canvas node, not an HTML <img> */

import type Konva from "konva";
import { Circle, Image, Layer, Rect, Stage, Star, Text, Transformer } from "react-konva";
import type { RefObject } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { calculateFitScale, cx, loadHtmlImage } from "../studio-utils";
import type { LayerPatch, RemixDoc, RemixLayer } from "./remix-types";

interface CanvasProps {
  doc: RemixDoc;
  selectedId: string | null;
  stageRef: RefObject<Konva.Stage | null>;
  onSelect: (id: string | null) => void;
  onUpdate: (id: string, patch: LayerPatch) => void;
}

function CanvasImageLayer({ layer, onSelect, onUpdate, register }: {
  layer: Extract<RemixLayer, { kind: "image" }>;
  onSelect: (id: string) => void;
  onUpdate: (id: string, patch: LayerPatch) => void;
  register: (id: string, node: Konva.Node | null) => void;
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let active = true;
    setImage(null);
    loadHtmlImage(layer.src).then((loaded) => { if (active) setImage(loaded); }).catch(() => { if (active) setImage(null); });
    return () => { active = false; };
  }, [layer.src]);

  if (!image) return null;

  return (
    <Image
      id={layer.id}
      ref={(node) => register(layer.id, node)}
      image={image}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      rotation={layer.rotation}
      opacity={layer.opacity}
      draggable
      onClick={() => onSelect(layer.id)}
      onTap={() => onSelect(layer.id)}
      onDragEnd={(event) => onUpdate(layer.id, { x: event.target.x(), y: event.target.y() })}
      onTransformEnd={(event) => {
        const node = event.target;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
        node.scaleX(1);
        node.scaleY(1);
        onUpdate(layer.id, {
          x: node.x(),
          y: node.y(),
          rotation: node.rotation(),
          width: Math.max(8, layer.width * scaleX),
          height: Math.max(8, layer.height * scaleY),
        });
      }}
    />
  );
}

export function RemixCanvas({ doc, selectedId, stageRef, onSelect, onUpdate }: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const nodesRef = useRef<Map<string, Konva.Node>>(new Map());
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    setContainerSize({ width: element.clientWidth, height: element.clientHeight });
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setContainerSize({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fit = calculateFitScale(containerSize.width, containerSize.height, doc.width, doc.height);
  const transformerStroke = useMemo(() => {
    if (typeof window === "undefined") return "#E4573D";
    return getComputedStyle(document.documentElement).getPropertyValue("--signal").trim() || "#E4573D";
  }, []);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;
    const node = selectedId ? nodesRef.current.get(selectedId) ?? null : null;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedId, doc.layers]);

  function register(id: string, node: Konva.Node | null) {
    if (node) nodesRef.current.set(id, node);
    else nodesRef.current.delete(id);
  }

  function select(id: string) { onSelect(id); }

  return (
    <div ref={containerRef} className={cx("relative flex h-[min(68vh,740px)] min-h-[460px] w-full items-center justify-center overflow-hidden p-6 studio-grid", doc.transparent && "checkerboard")}>
      <div className="relative shrink-0 shadow-[var(--shadow)]" style={{ width: doc.width * fit, height: doc.height * fit }}>
        <div
          className="absolute left-0 top-0"
          style={{ width: doc.width, height: doc.height, transform: `scale(${fit})`, transformOrigin: "top left" }}
        >
          <Stage
            ref={stageRef}
            width={doc.width}
            height={doc.height}
            style={{ position: "absolute" }}
            onClick={(event) => { if (event.target === event.target.getStage()) onSelect(null); }}
          >
            <Layer>
              {!doc.transparent ? (
                <Rect width={doc.width} height={doc.height} fill={doc.background} onClick={() => onSelect(null)} />
              ) : null}
              {doc.layers.filter((layer) => layer.visible).map((layer) => {
                if (layer.kind === "image") {
                  return (
                    <CanvasImageLayer
                      key={layer.id}
                      layer={layer}
                      onSelect={select}
                      onUpdate={onUpdate}
                      register={register}
                    />
                  );
                }
                if (layer.kind === "text") {
                  return (
                    <Text
                      key={layer.id}
                      id={layer.id}
                      ref={(node) => register(layer.id, node)}
                      text={layer.text || "Type something"}
                      x={layer.x}
                      y={layer.y}
                      width={layer.width}
                      fontSize={layer.fontSize}
                      fontFamily="Inter Variable, Arial, sans-serif"
                      fontStyle="bold"
                      fill={layer.fill}
                      rotation={layer.rotation}
                      opacity={layer.opacity}
                      draggable
                      onClick={() => select(layer.id)}
                      onTap={() => select(layer.id)}
                      onDragEnd={(event) => onUpdate(layer.id, { x: event.target.x(), y: event.target.y() })}
                      onTransformEnd={(event) => {
                        const node = event.target;
                        const scaleX = node.scaleX();
                        const scaleY = node.scaleY();
                        node.scaleX(1);
                        node.scaleY(1);
                        onUpdate(layer.id, {
                          x: node.x(),
                          y: node.y(),
                          rotation: node.rotation(),
                          width: Math.max(40, layer.width * scaleX),
                          fontSize: Math.max(8, layer.fontSize * scaleY),
                        });
                      }}
                    />
                  );
                }
                const radius = Math.min(layer.width, layer.height) / 2;
                return layer.kind === "rect" ? (
                  <Rect
                    key={layer.id}
                    id={layer.id}
                    ref={(node) => register(layer.id, node)}
                    x={layer.x}
                    y={layer.y}
                    width={layer.width}
                    height={layer.height}
                    fill={layer.fill}
                    rotation={layer.rotation}
                    opacity={layer.opacity}
                    cornerRadius={Math.min(12, radius * 0.12)}
                    draggable
                    onClick={() => select(layer.id)}
                    onTap={() => select(layer.id)}
                    onDragEnd={(event) => onUpdate(layer.id, { x: event.target.x(), y: event.target.y() })}
                    onTransformEnd={(event) => {
                      const node = event.target;
                      const scaleX = node.scaleX();
                      const scaleY = node.scaleY();
                      node.scaleX(1);
                      node.scaleY(1);
                      onUpdate(layer.id, { x: node.x(), y: node.y(), rotation: node.rotation(), width: Math.max(8, layer.width * scaleX), height: Math.max(8, layer.height * scaleY) });
                    }}
                  />
                ) : layer.kind === "circle" ? (
                  <Circle
                    key={layer.id}
                    id={layer.id}
                    ref={(node) => register(layer.id, node)}
                    x={layer.x}
                    y={layer.y}
                    radius={radius}
                    fill={layer.fill}
                    rotation={layer.rotation}
                    opacity={layer.opacity}
                    draggable
                    onClick={() => select(layer.id)}
                    onTap={() => select(layer.id)}
                    onDragEnd={(event) => onUpdate(layer.id, { x: event.target.x(), y: event.target.y() })}
                    onTransformEnd={(event) => {
                      const node = event.target;
                      const scaleX = node.scaleX();
                      const scaleY = node.scaleY();
                      node.scaleX(1);
                      node.scaleY(1);
                      onUpdate(layer.id, { x: node.x(), y: node.y(), rotation: node.rotation(), width: Math.max(8, layer.width * scaleX), height: Math.max(8, layer.height * scaleY) });
                    }}
                  />
                ) : (
                  <Star
                    key={layer.id}
                    id={layer.id}
                    ref={(node) => register(layer.id, node)}
                    x={layer.x}
                    y={layer.y}
                    numPoints={5}
                    innerRadius={radius * 0.45}
                    outerRadius={radius}
                    fill={layer.fill}
                    rotation={layer.rotation}
                    opacity={layer.opacity}
                    draggable
                    onClick={() => select(layer.id)}
                    onTap={() => select(layer.id)}
                    onDragEnd={(event) => onUpdate(layer.id, { x: event.target.x(), y: event.target.y() })}
                    onTransformEnd={(event) => {
                      const node = event.target;
                      const scaleX = node.scaleX();
                      const scaleY = node.scaleY();
                      node.scaleX(1);
                      node.scaleY(1);
                      onUpdate(layer.id, { x: node.x(), y: node.y(), rotation: node.rotation(), width: Math.max(8, layer.width * scaleX), height: Math.max(8, layer.height * scaleY) });
                    }}
                  />
                );
              })}
              <Transformer
                ref={transformerRef}
                rotateEnabled
                flipEnabled={false}
                anchorSize={9}
                anchorStroke={transformerStroke}
                anchorFill="#FFFFFF"
                borderStroke={transformerStroke}
                borderDash={[5, 4]}
                boundBoxFunc={(oldBox, newBox) => (Math.abs(newBox.width) < 12 || Math.abs(newBox.height) < 12 ? oldBox : newBox)}
              />
            </Layer>
          </Stage>
        </div>
      </div>
    </div>
  );
}
