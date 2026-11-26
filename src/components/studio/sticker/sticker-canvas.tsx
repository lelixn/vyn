"use client";
/* eslint-disable jsx-a11y/alt-text -- react-konva Image is a canvas node, not an HTML <img> */

import type Konva from "konva";
import { Circle, Group, Image, Layer, Rect, Shape, Stage, Star, Text } from "react-konva";
import type { RefObject } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { calculateFitScale, clamp, cx, makeTintedCanvas } from "../studio-utils";
import { borderColorOf, cropPixels, type CropRect, type StickerSettings } from "./sticker-settings";

function HeartShape({ size, color }: { size: number; color: string }) {
  return (
    <Shape
      sceneFunc={(context, shape) => {
        context.beginPath();
        context.moveTo(0, size * 0.28);
        context.bezierCurveTo(0, -size * 0.1, -size * 0.52, -size * 0.12, -size * 0.52, size * 0.2);
        context.bezierCurveTo(-size * 0.52, size * 0.52, 0, size * 0.76, 0, size);
        context.bezierCurveTo(0, size * 0.76, size * 0.52, size * 0.52, size * 0.52, size * 0.2);
        context.bezierCurveTo(size * 0.52, -size * 0.12, 0, -size * 0.1, 0, size * 0.28);
        context.closePath();
        context.fillStrokeShape(shape);
      }}
      fill={color}
      stroke="#171714"
      strokeWidth={Math.max(1, size * 0.035)}
      x={0}
      y={0}
    />
  );
}

export function StickerCanvas({ image, settings, stageRef, onCropChange }: {
  image: HTMLImageElement | null;
  settings: StickerSettings;
  stageRef: RefObject<Konva.Stage | null>;
  onCropChange: (crop: CropRect) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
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

  const dimensions = useMemo(() => {
    const width = image?.naturalWidth ?? image?.width ?? 0;
    const height = image?.naturalHeight ?? image?.height ?? 0;
    const scale = Math.min(1, 1400 / Math.max(width, 1), 1400 / Math.max(height, 1));
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
  }, [image]);

  const fit = calculateFitScale(containerSize.width, containerSize.height, dimensions.width, dimensions.height);
  const borderColor = borderColorOf(settings);
  const silhouette = useMemo(
    () => image ? makeTintedCanvas(image, borderColor, dimensions.width, dimensions.height) : null,
    [image, borderColor, dimensions.width, dimensions.height],
  );

  const outlineOffsets = useMemo(() => {
    if (!silhouette || settings.borderWidth <= 0) return [];
    const count = clamp(Math.round(settings.borderWidth * 2.5), 8, 52);
    return Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2;
      return { x: Math.cos(angle) * settings.borderWidth, y: Math.sin(angle) * settings.borderWidth };
    });
  }, [silhouette, settings.borderWidth]);

  const crop = cropPixels(settings.crop, dimensions.width, dimensions.height);
  const fontSize = Math.max(10, (settings.fontSize / 100) * dimensions.width);
  const decorationSize = Math.min(dimensions.width, dimensions.height) * 0.2;
  const shadow = settings.shadowEnabled
    ? { shadowColor: "#000000", shadowBlur: settings.shadowBlur, shadowOpacity: settings.shadowOpacity, shadowOffsetY: Math.round(settings.shadowBlur / 3) }
    : { shadowColor: "transparent", shadowBlur: 0, shadowOpacity: 0, shadowOffsetY: 0 };

  return (
    <div ref={containerRef} className="checkerboard relative flex h-[min(68vh,720px)] min-h-[420px] w-full items-center justify-center overflow-hidden studio-grid">
      {image ? (
        <div
          className="relative shrink-0"
          style={{ width: dimensions.width * fit, height: dimensions.height * fit }}
        >
          <div
            className="absolute left-0 top-0"
            style={{ width: dimensions.width, height: dimensions.height, transform: `scale(${fit})`, transformOrigin: "top left" }}
          >
            <Stage ref={stageRef} width={dimensions.width} height={dimensions.height} className="absolute left-0 top-0" style={{ position: "absolute" }}>
              <Layer>
                <Group x={dimensions.width / 2} y={dimensions.height / 2} rotation={settings.rotation}>
                  {outlineOffsets.map((offset, index) => (
                    <Image
                      key={`outline-${index}`}
                      image={silhouette ?? undefined}
                      x={-dimensions.width / 2 + offset.x}
                      y={-dimensions.height / 2 + offset.y}
                      width={dimensions.width}
                      height={dimensions.height}
                      listening={false}
                    />
                  ))}
                  <Image
                    image={image}
                    x={-dimensions.width / 2}
                    y={-dimensions.height / 2}
                    width={dimensions.width}
                    height={dimensions.height}
                    {...shadow}
                  />
                  {settings.decoration !== "none" ? (
                    <Group x={dimensions.width / 2 - decorationSize * 0.45} y={-dimensions.height / 2 + decorationSize * 0.45}>
                      {settings.decoration === "circle" ? <Circle radius={decorationSize / 2} fill={settings.decorationColor} stroke="#171714" strokeWidth={Math.max(1, decorationSize * 0.05)} /> : null}
                      {settings.decoration === "star" ? <Star numPoints={5} innerRadius={decorationSize * 0.23} outerRadius={decorationSize * 0.5} fill={settings.decorationColor} stroke="#171714" strokeWidth={Math.max(1, decorationSize * 0.05)} /> : null}
                      {settings.decoration === "heart" ? <HeartShape size={decorationSize} color={settings.decorationColor} /> : null}
                    </Group>
                  ) : null}
                  {settings.text.trim() ? (
                    <Text
                      text={settings.text}
                      x={-dimensions.width / 2}
                      y={dimensions.height / 2 - fontSize * 1.7}
                      width={dimensions.width}
                      align="center"
                      fontFamily="Inter Variable, Arial, sans-serif"
                      fontStyle="bold"
                      fontSize={fontSize}
                      fill={settings.textColor}
                      stroke="#171714"
                      strokeWidth={Math.max(1, fontSize * 0.06)}
                      {...shadow}
                      listening={false}
                    />
                  ) : null}
                </Group>
              </Layer>
            </Stage>

            <Stage width={dimensions.width} height={dimensions.height} className={cx("absolute left-0 top-0")} style={{ position: "absolute" }}>
              <Layer>
                <Rect
                  x={0}
                  y={0}
                  width={crop.x}
                  height={dimensions.height}
                  fill="rgba(0,0,0,0.28)"
                  listening={false}
                />
                <Rect
                  x={crop.x + crop.width}
                  y={0}
                  width={Math.max(0, dimensions.width - crop.x - crop.width)}
                  height={dimensions.height}
                  fill="rgba(0,0,0,0.28)"
                  listening={false}
                />
                <Rect
                  x={crop.x}
                  y={0}
                  width={crop.width}
                  height={crop.y}
                  fill="rgba(0,0,0,0.28)"
                  listening={false}
                />
                <Rect
                  x={crop.x}
                  y={crop.y + crop.height}
                  width={crop.width}
                  height={Math.max(0, dimensions.height - crop.y - crop.height)}
                  fill="rgba(0,0,0,0.28)"
                  listening={false}
                />
                <Rect
                  x={crop.x}
                  y={crop.y}
                  width={crop.width}
                  height={crop.height}
                  stroke="#E4573D"
                  strokeWidth={2}
                  dash={[10, 6]}
                  draggable
                  onDragEnd={(event) => {
                    const node = event.target;
                    onCropChange({
                      x: clamp((node.x() / dimensions.width) * 100, 0, 100 - settings.crop.width),
                      y: clamp((node.y() / dimensions.height) * 100, 0, 100 - settings.crop.height),
                      width: settings.crop.width,
                      height: settings.crop.height,
                    });
                    node.position({ x: crop.x, y: crop.y });
                  }}
                />
              </Layer>
            </Stage>
          </div>
        </div>
      ) : null}
    </div>
  );
}
