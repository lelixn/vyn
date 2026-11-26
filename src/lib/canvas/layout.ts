import { clampNumber, createImageElement, createShapeElement, createTextElement } from "./doc";
import type { CanvasDoc, CanvasElement, CanvasImageElement, CanvasTemplate } from "./types";

export type ComposeStyle = "auto" | "hero" | "grid" | "collage" | "strip";

export interface ComposeOptions {
  prompt: string;
  doc: CanvasDoc;
  images: CanvasImageElement[];
  style?: ComposeStyle;
}

export interface ComposeResult {
  doc: CanvasDoc;
  summary: string;
  style: Exclude<ComposeStyle, "auto">;
}

const STOPWORDS = new Set([
  "create", "make", "design", "build", "generate", "arrange", "turn", "use", "using",
  "a", "an", "the", "of", "for", "with", "into", "these", "this", "images", "image",
  "references", "reference", "my", "our", "please", "and", "to", "in", "on", "as",
]);

function titleFromPrompt(prompt: string) {
  const quoted = prompt.match(/["“']([^"”']{3,60})["”']/);
  if (quoted?.[1]) return quoted[1].trim().toUpperCase();
  const words = prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word));
  return words.slice(0, 4).join(" ").toUpperCase();
}

interface Theme {
  background: string;
  text: string;
  accent: string;
  secondary: string;
  font: string;
  dark: boolean;
  grayscale: boolean;
}

function themeFor(prompt: string): Theme {
  const value = prompt.toLowerCase();
  if (value.includes("cyberpunk") || value.includes("neon")) {
    return { background: "#0B0B12", text: "#F5F2EC", accent: "#00E5FF", secondary: "#FF2D95", font: "Inter Variable", dark: true, grayscale: false };
  }
  if (value.includes("japanese") || value.includes("japan") || value.includes("zen")) {
    return { background: "#F3EDE2", text: "#1E1B18", accent: "#C8402F", secondary: "#7C8B74", font: "Fraunces Variable", dark: false, grayscale: false };
  }
  if (value.includes("monochrome") || value.includes("black and white") || value.includes("grayscale")) {
    return { background: "#101010", text: "#F5F5F5", accent: "#F5F5F5", secondary: "#77746E", font: "Inter Variable", dark: true, grayscale: true };
  }
  if (value.includes("dark") || value.includes("night")) {
    return { background: "#0E0E0C", text: "#F5F2EC", accent: "#E4573D", secondary: "#B8893B", font: "Inter Variable", dark: true, grayscale: false };
  }
  if (value.includes("minimal") || value.includes("clean") || value.includes("quiet")) {
    return { background: "#F7F5F1", text: "#171714", accent: "#E4573D", secondary: "#77746E", font: "Inter Variable", dark: false, grayscale: false };
  }
  return { background: "#F7F5F1", text: "#171714", accent: "#E4573D", secondary: "#1F6F63", font: "Inter Variable", dark: false, grayscale: false };
}

function chooseStyle(prompt: string, doc: CanvasDoc, count: number, requested: ComposeStyle): Exclude<ComposeStyle, "auto"> {
  if (requested !== "auto") return requested;
  const value = prompt.toLowerCase();
  if (value.includes("collage") || value.includes("moodboard")) return "collage";
  if (value.includes("grid") || value.includes("contact sheet")) return "grid";
  if (value.includes("strip") || value.includes("banner") || value.includes("row")) return "strip";
  if (value.includes("wallpaper") && count > 2) return "collage";
  if (count <= 2) return "hero";
  if (doc.width / doc.height > 2.2) return "strip";
  return count >= 4 ? "collage" : "hero";
}

function inputOf(image: CanvasImageElement, grayscale: boolean) {
  return {
    src: image.src,
    title: image.name,
    remoteUrl: image.remoteUrl,
    sourceUrl: image.sourceUrl,
    attribution: image.attribution,
    source: image.source,
    width: image.naturalWidth ?? image.width,
    height: image.naturalHeight ?? image.height,
    grayscale,
  };
}

export function composeBoard(options: ComposeOptions): ComposeResult {
  const { prompt, doc } = options;
  const images = options.images.filter((image) => image.visible);
  const theme = themeFor(prompt);
  const style = chooseStyle(prompt, doc, images.length, options.style ?? "auto");
  const padding = Math.round(Math.min(doc.width, doc.height) * 0.06);
  const innerX = padding;
  const innerY = padding;
  const innerW = doc.width - padding * 2;
  const innerH = doc.height - padding * 2;
  const elements: CanvasElement[] = doc.elements.filter((element) => element.kind !== "image");
  const title = titleFromPrompt(prompt);

  if (!images.length) {
    return {
      doc: { ...doc, background: theme.background, elements },
      summary: "No images selected. Add references to the canvas first.",
      style,
    };
  }

  if (style === "hero") {
    const portrait = doc.height > doc.width;
    if (images.length === 1 || portrait) {
      const primary = images[0]!;
      elements.push(createImageElement(inputOf(primary, theme.grayscale), {
        x: innerX,
        y: innerY,
        maxWidth: innerW,
        maxHeight: images.length > 1 ? innerH * 0.68 : innerH,
      }));
      images.slice(1, 4).forEach((image, index, rest) => {
        const gap = padding * 0.5;
        const cellW = (innerW - gap * (rest.length - 1)) / rest.length;
        elements.push(createImageElement(inputOf(image, theme.grayscale), {
          x: innerX + index * (cellW + gap),
          y: innerY + innerH * 0.7,
          maxWidth: cellW,
          maxHeight: innerH * 0.28,
        }));
      });
    } else {
      const primary = images[0]!;
      const split = innerW * 0.64;
      elements.push(createImageElement(inputOf(primary, theme.grayscale), {
        x: innerX,
        y: innerY,
        maxWidth: split - padding * 0.5,
        maxHeight: innerH,
      }));
      const rest = images.slice(1, 4);
      const gap = padding * 0.4;
      const cellH = (innerH - gap * (rest.length - 1)) / rest.length;
      rest.forEach((image, index) => {
        elements.push(createImageElement(inputOf(image, theme.grayscale), {
          x: innerX + split,
          y: innerY + index * (cellH + gap),
          maxWidth: innerW - split,
          maxHeight: cellH,
        }));
      });
    }
  } else if (style === "grid") {
    const count = images.length;
    const columns = clampNumber(Math.ceil(Math.sqrt(count * (doc.width / doc.height))), 1, 4);
    const rows = Math.ceil(count / columns);
    const gap = padding * 0.5;
    const cellW = (innerW - gap * (columns - 1)) / columns;
    const cellH = (innerH - gap * (rows - 1)) / rows;
    images.forEach((image, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      elements.push(createImageElement(inputOf(image, theme.grayscale), {
        x: innerX + column * (cellW + gap),
        y: innerY + row * (cellH + gap),
        maxWidth: cellW,
        maxHeight: cellH,
      }));
    });
  } else if (style === "strip") {
    const vertical = doc.height > doc.width;
    const gap = padding * 0.4;
    const count = images.length;
    if (vertical) {
      const cellH = (innerH - gap * (count - 1)) / count;
      images.forEach((image, index) => {
        elements.push(createImageElement(inputOf(image, theme.grayscale), {
          x: innerX,
          y: innerY + index * (cellH + gap),
          maxWidth: innerW,
          maxHeight: cellH,
        }));
      });
    } else {
      const cellW = (innerW - gap * (count - 1)) / count;
      images.forEach((image, index) => {
        elements.push(createImageElement(inputOf(image, theme.grayscale), {
          x: innerX + index * (cellW + gap),
          y: innerY,
          maxWidth: cellW,
          maxHeight: innerH * 0.82,
        }));
      });
    }
  } else {
    const rotations = [-7, 5, -3, 8, -5, 3, 6, -4];
    const columns = doc.width >= doc.height ? 2 : 1;
    const rows = Math.ceil(images.length / columns);
    const cellW = (innerW * 0.72) / columns;
    const cellH = (innerH * 0.62) / Math.max(1, Math.min(rows, 3));
    images.forEach((image, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns) % 3;
      const drift = (index % 3) * padding * 0.35;
      elements.push(createImageElement(inputOf(image, theme.grayscale), {
        x: innerX + column * (cellW + padding * 0.6) + drift,
        y: innerY + row * (cellH + padding * 0.45) + drift,
        maxWidth: cellW,
        maxHeight: cellH,
        rotation: rotations[index % rotations.length] ?? 0,
      }));
    });
  }

  if (title) {
    const fontSize = Math.round(clampNumber(Math.min(doc.width, doc.height) * 0.06, 24, 140));
    const textWidth = Math.min(innerW * 0.9, doc.width - padding * 2);
    const textY = doc.height - padding - fontSize * 1.5;
    if (style === "grid" || style === "strip" || style === "collage") {
      elements.push(createShapeElement({
        kind: "rect",
        x: padding * 0.8,
        y: textY - fontSize * 0.45,
        width: Math.min(innerW * 0.95, textWidth + padding * 0.8),
        height: fontSize * 1.65,
        fill: theme.background,
      }));
      elements[elements.length - 1]!.opacity = theme.dark ? 0.82 : 0.9;
    }
    elements.push(createTextElement({
      text: title,
      x: padding,
      y: textY,
      width: textWidth,
      fontSize,
      fill: theme.text,
      fontFamily: theme.font,
      fontWeight: style === "collage" ? "700" : "600",
      letterSpacing: style === "collage" ? -1 : 2,
    }));
  }

  elements.push(createShapeElement({
    kind: "rect",
    x: padding,
    y: padding,
    width: Math.max(24, innerW * 0.12),
    height: Math.max(4, Math.round(padding * 0.08)),
    fill: theme.accent,
  }));

  const docResult: CanvasDoc = {
    ...doc,
    background: theme.background,
    elements,
  };

  return {
    doc: docResult,
    summary: `Arranged ${images.length} ${images.length === 1 ? "image" : "images"} as a ${style} composition with a ${theme.dark ? "dark" : "light"} palette.`,
    style,
  };
}

export function fitDocToTemplate(doc: CanvasDoc, template: CanvasTemplate): CanvasDoc {
  const scale = Math.min(template.width / doc.width, template.height / doc.height);
  const offsetX = (template.width - doc.width * scale) / 2;
  const offsetY = (template.height - doc.height * scale) / 2;
  return {
    ...doc,
    width: template.width,
    height: template.height,
    template: template.id,
    safeArea: template.category === "profile",
    elements: doc.elements.map((element) => ({
      ...element,
      x: element.x * scale + offsetX,
      y: element.y * scale + offsetY,
      width: element.width * scale,
      height: element.height * scale,
      ...(element.kind === "text" ? { fontSize: element.fontSize * scale } : {}),
      ...(element.kind === "rect" || element.kind === "ellipse" || element.kind === "line"
        ? { strokeWidth: element.strokeWidth * scale }
        : {}),
    })),
  };
}
