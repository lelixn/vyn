import { describe, expect, it } from "vitest";
import { createCanvasDoc, createImageElement, parseCanvasDoc, pdfPageSize } from "@/lib/canvas/doc";
import { composeBoard, fitDocToTemplate } from "@/lib/canvas/layout";
import { templateById } from "@/lib/canvas/templates";

describe("canvas document helpers", () => {
  it("creates and safely parses a template document", () => {
    const doc = createCanvasDoc("wall-mobile");
    expect(doc.width).toBe(1170);
    expect(doc.height).toBe(2532);

    const parsed = parseCanvasDoc({
      ...doc,
      width: 90000,
      elements: [{
        id: "safe",
        kind: "rect",
        name: "Shape",
        x: 0,
        y: 0,
        width: 20,
        height: 20,
        rotation: 0,
        opacity: 2,
        visible: true,
        fill: "#E4573D",
        strokeWidth: 0,
      }, {
        id: "invalid",
        kind: "image",
        name: "Unsafe",
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        rotation: 0,
        opacity: 1,
        visible: true,
        src: "data:image/png;base64,not-persistable",
      }],
    });

    expect(parsed?.width).toBe(8192);
    expect(parsed?.elements).toHaveLength(1);
    expect(parsed?.elements[0]?.opacity).toBe(1);
  });

  it("places images within a bounded frame", () => {
    const image = createImageElement(
      { src: "https://images.example/reference.jpg", width: 1600, height: 800, title: "Reference" },
      { x: 100, y: 100, maxWidth: 400, maxHeight: 400 },
    );
    expect(image.width).toBe(400);
    expect(image.height).toBe(200);
    expect(image.x).toBe(100);
    expect(image.y).toBe(200);
  });

  it("fits compositions to a new template and composes selected images", () => {
    const doc = createCanvasDoc("social-ig-post");
    const image = createImageElement(
      { src: "https://images.example/reference.jpg", width: 1200, height: 900, title: "Motorcycle" },
      { x: 0, y: 0, maxWidth: 600, maxHeight: 600 },
    );
    const composed = composeBoard({
      prompt: "Create a dark minimal motorcycle wallpaper",
      doc: { ...doc, elements: [image] },
      images: [image],
      style: "auto",
    });
    expect(composed.doc.background).toBe("#0E0E0C");
    expect(composed.doc.elements.some((element) => element.kind === "image")).toBe(true);

    const template = templateById("wall-desktop")!;
    const fitted = fitDocToTemplate(composed.doc, template);
    expect(fitted.width).toBe(1920);
    expect(fitted.height).toBe(1080);
    expect(fitted.template).toBe("wall-desktop");
  });

  it("returns usable PDF page dimensions", () => {
    const page = pdfPageSize(3840, 2160);
    expect(page.width).toBeGreaterThan(72);
    expect(page.height).toBeGreaterThan(72);
    expect(page.width / page.height).toBeCloseTo(3840 / 2160, 3);
  });
});
