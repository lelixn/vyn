"use client";

import { AlignCenter, AlignHorizontalDistributeCenter, AlignLeft, AlignRight, AlignVerticalDistributeCenter, AlignVerticalJustifyCenter, ChevronDown, ChevronUp, Copy, Eye, EyeOff, Image as ImageIcon, Lock, Maximize2, Minus, Square, Trash2, Type, Unlock } from "lucide-react";
import { ColorControl, ControlSection, NumberControl, SegmentedControl, SliderControl, TextControl, ToggleControl } from "@/components/studio/studio-controls";
import { templatesByCategory } from "@/lib/canvas/templates";
import type { CanvasTemplate } from "@/lib/canvas/types";
import type { AlignMode } from "@/lib/canvas/arrange";
import type { CanvasDoc, CanvasElement } from "@/lib/canvas/types";
import { cn } from "@/lib/utils";

interface Props {
  doc: CanvasDoc;
  selected: CanvasElement[];
  selectedIds: string[];
  onSelect: (ids: string[], additive?: boolean) => void;
  onUpdateDoc: (patch: Partial<CanvasDoc>) => void;
  onUpdateElement: (id: string, patch: Partial<CanvasElement>) => void;
  onRemove: (ids: string[]) => void;
  onDuplicate: (ids: string[]) => void;
  onReorder: (id: string, direction: "up" | "down" | "top" | "bottom") => void;
  onAlign: (mode: AlignMode) => void;
  onDistribute: (axis: "horizontal" | "vertical") => void;
  onApplyTemplate: (id: string) => void;
}

const ALIGN_BUTTONS: Array<{ mode: AlignMode; label: string; icon: typeof AlignLeft }> = [
  { mode: "left", label: "Align left", icon: AlignLeft },
  { mode: "center", label: "Align horizontal centre", icon: AlignCenter },
  { mode: "right", label: "Align right", icon: AlignRight },
  { mode: "top", label: "Align top", icon: AlignLeft },
  { mode: "middle", label: "Align vertical centre", icon: AlignVerticalJustifyCenter },
  { mode: "bottom", label: "Align bottom", icon: AlignLeft },
];

export function CanvasInspector(props: Props) {
  const { doc, selected, selectedIds, onSelect, onUpdateDoc, onUpdateElement, onRemove, onDuplicate, onReorder, onAlign, onDistribute, onApplyTemplate } = props;
  const single = selected.length === 1 ? selected[0]! : null;

  return (
    <div className="pb-24">
      {single ? (
        <>
          <ControlSection title={single.name} description={`${single.kind} layer`}>
            <div className="grid grid-cols-2 gap-3">
              <NumberControl label="X" value={single.x} min={-20000} max={20000} onChange={(value) => onUpdateElement(single.id, { x: value })} />
              <NumberControl label="Y" value={single.y} min={-20000} max={20000} onChange={(value) => onUpdateElement(single.id, { y: value })} />
              <NumberControl label="Width" value={single.width} min={1} max={20000} onChange={(value) => onUpdateElement(single.id, { width: value })} />
              <NumberControl label="Height" value={single.height} min={1} max={20000} onChange={(value) => onUpdateElement(single.id, { height: value })} />
            </div>
            <SliderControl label="Rotation" value={single.rotation} min={-180} max={180} suffix="°" onChange={(value) => onUpdateElement(single.id, { rotation: value })} />
            <SliderControl label="Opacity" value={single.opacity} min={0} max={1} step={0.01} onChange={(value) => onUpdateElement(single.id, { opacity: value })} />
            <div className="grid grid-cols-2 gap-2">
              <ToggleControl label="Visible" checked={single.visible} onChange={(value) => onUpdateElement(single.id, { visible: value })} />
              <ToggleControl label="Locked" checked={single.locked} onChange={(value) => onUpdateElement(single.id, { locked: value })} />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => onDuplicate([single.id])} className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-[10px] hover:border-ink"><Copy size={11} /> Duplicate</button>
              <button type="button" onClick={() => onReorder(single.id, "up")} className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-[10px] hover:border-ink"><ChevronUp size={11} /> Forward</button>
              <button type="button" onClick={() => onReorder(single.id, "down")} className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-[10px] hover:border-ink"><ChevronDown size={11} /> Back</button>
              <button type="button" onClick={() => onRemove([single.id])} className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-[10px] text-signal-text hover:border-signal"><Trash2 size={11} /> Delete</button>
            </div>
          </ControlSection>

          {single.kind === "image" ? (
            <ControlSection title="Image" description={single.attribution ?? "Placed reference"}>
              <SliderControl label="Corner radius" value={single.cornerRadius ?? 0} min={0} max={Math.round(Math.min(single.width, single.height) / 2)} onChange={(value) => onUpdateElement(single.id, { cornerRadius: value })} />
              <ToggleControl label="Grayscale" checked={single.grayscale === true} onChange={(value) => onUpdateElement(single.id, { grayscale: value })} description="Applies to preview and exported files." />
              {single.sourceUrl ? (
                <a href={single.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-muted underline decoration-line underline-offset-2 hover:text-signal-text">
                  Open original source
                </a>
              ) : null}
            </ControlSection>
          ) : null}

          {single.kind === "text" ? (
            <ControlSection title="Typography">
              <TextControl label="Text" value={single.text} onChange={(value) => onUpdateElement(single.id, { text: value })} multiline />
              <div className="grid grid-cols-2 gap-3">
                <NumberControl label="Size" value={single.fontSize} min={4} max={500} onChange={(value) => onUpdateElement(single.id, { fontSize: value })} />
                <label className="block space-y-2">
                  <span className="eyebrow">Weight</span>
                  <select value={single.fontWeight} onChange={(event) => onUpdateElement(single.id, { fontWeight: event.target.value })} className="w-full rounded-md border border-line bg-canvas px-2 py-2 text-xs">
                    <option value="400">Regular</option>
                    <option value="500">Medium</option>
                    <option value="600">Semibold</option>
                    <option value="700">Bold</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-2">
                <span className="eyebrow">Typeface</span>
                <select value={single.fontFamily} onChange={(event) => onUpdateElement(single.id, { fontFamily: event.target.value })} className="w-full rounded-md border border-line bg-canvas px-2 py-2 text-xs">
                  <option value="Inter Variable">Inter</option>
                  <option value="Fraunces Variable">Fraunces</option>
                  <option value="ui-monospace">Mono</option>
                </select>
              </label>
              <SegmentedControl label="Alignment" value={single.align} options={[{ value: "left", label: "Left" }, { value: "center", label: "Centre" }, { value: "right", label: "Right" }]} onChange={(value) => onUpdateElement(single.id, { align: value })} />
              <ColorControl label="Colour" value={single.fill} onChange={(value) => onUpdateElement(single.id, { fill: value })} />
              <SliderControl label="Line height" value={single.lineHeight} min={0.6} max={3} step={0.05} onChange={(value) => onUpdateElement(single.id, { lineHeight: value })} />
              <SliderControl label="Letter spacing" value={single.letterSpacing} min={-10} max={60} onChange={(value) => onUpdateElement(single.id, { letterSpacing: value })} />
            </ControlSection>
          ) : null}

          {single.kind === "rect" || single.kind === "ellipse" || single.kind === "line" ? (
            <ControlSection title="Shape">
              <ColorControl label="Fill" value={single.fill} onChange={(value) => onUpdateElement(single.id, { fill: value })} />
              {single.kind === "rect" ? <SliderControl label="Corner radius" value={single.cornerRadius ?? 0} min={0} max={Math.round(Math.min(single.width, single.height) / 2)} onChange={(value) => onUpdateElement(single.id, { cornerRadius: value })} /> : null}
              <SliderControl label="Stroke width" value={single.strokeWidth} min={0} max={40} onChange={(value) => onUpdateElement(single.id, { strokeWidth: value })} />
            </ControlSection>
          ) : null}
        </>
      ) : selected.length > 1 ? (
        <ControlSection title={`${selected.length} layers selected`} description="Align, distribute or transform the selection.">
          <div className="grid grid-cols-3 gap-1">
            {ALIGN_BUTTONS.map(({ mode, label, icon: Icon }) => (
              <button key={mode} type="button" onClick={() => onAlign(mode)} title={label} className="flex h-9 items-center justify-center rounded border border-line hover:border-ink">
                <Icon size={15} />
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => onDistribute("horizontal")} className="inline-flex items-center justify-center gap-1.5 rounded border border-line py-2 text-[10px] hover:border-ink"><AlignHorizontalDistributeCenter size={13} /> Horizontal</button>
            <button type="button" onClick={() => onDistribute("vertical")} className="inline-flex items-center justify-center gap-1.5 rounded border border-line py-2 text-[10px] hover:border-ink"><AlignVerticalDistributeCenter size={13} /> Vertical</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => onDuplicate(selectedIds)} className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-[10px] hover:border-ink"><Copy size={11} /> Duplicate</button>
            <button type="button" onClick={() => onRemove(selectedIds)} className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-[10px] text-signal-text hover:border-signal"><Trash2 size={11} /> Delete</button>
          </div>
        </ControlSection>
      ) : (
        <ControlSection title="Canvas" description="Nothing selected. Adjust the board itself.">
          <div className="grid grid-cols-2 gap-3">
            <NumberControl label="Width" value={doc.width} min={64} max={8192} onChange={(value) => onUpdateDoc({ width: value })} />
            <NumberControl label="Height" value={doc.height} min={64} max={8192} onChange={(value) => onUpdateDoc({ height: value })} />
          </div>
          <label className="block space-y-2">
            <span className="eyebrow">Template</span>
            <select value={doc.template ?? ""} onChange={(event) => event.target.value && onApplyTemplate(event.target.value)} className="w-full rounded-md border border-line bg-canvas px-2 py-2 text-xs">
              <option value="">Custom size</option>
              {templatesByCategory("all").map((template: CanvasTemplate) => <option key={template.id} value={template.id}>{template.label} · {template.detail}</option>)}
            </select>
          </label>
          <ColorControl label="Background" value={doc.background} onChange={(value) => onUpdateDoc({ background: value })} />
          <ToggleControl label="Transparent background" checked={doc.transparent === true} onChange={(value) => onUpdateDoc({ transparent: value })} description="PNG exports keep transparency; JPEG and PDF use the background colour." />
          <NumberControl label="Grid" value={doc.grid ?? 0} min={0} max={200} onChange={(value) => onUpdateDoc({ grid: value })} />
          <ToggleControl label="Safe area" checked={doc.safeArea === true} onChange={(value) => onUpdateDoc({ safeArea: value })} description="Shows the crop-safe region for profile pictures." />
        </ControlSection>
      )}

      <ControlSection title={`Layers · ${doc.elements.length}`} description="Top layers render above lower layers.">
        {doc.elements.length ? (
          <div className="space-y-1">
            {[...doc.elements].reverse().map((element) => {
              const active = selectedIds.includes(element.id);
              const Icon = element.kind === "image" ? ImageIcon : element.kind === "text" ? Type : element.kind === "line" ? Minus : Square;
              return (
                <div key={element.id} className={cn("group flex items-center gap-1 border px-1.5 py-1.5 transition", active ? "border-signal bg-signal/5" : "border-transparent hover:border-line")}>
                  <button
                    type="button"
                    onClick={(event) => onSelect([element.id], event.shiftKey)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <Icon size={13} className="shrink-0 text-muted" />
                    <span className="truncate text-[11px]">{element.name || element.kind}</span>
                  </button>
                  <button type="button" onClick={() => onUpdateElement(element.id, { visible: !element.visible })} aria-label={element.visible ? "Hide layer" : "Show layer"} className="rounded p-1 text-muted hover:text-ink">
                    {element.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                  </button>
                  <button type="button" onClick={() => onUpdateElement(element.id, { locked: !element.locked })} aria-label={element.locked ? "Unlock layer" : "Lock layer"} className="rounded p-1 text-muted hover:text-ink">
                    {element.locked ? <Lock size={12} /> : <Unlock size={12} />}
                  </button>
                  <button type="button" onClick={() => onReorder(element.id, "up")} aria-label="Move layer forward" className="rounded p-1 text-muted hover:text-ink"><ChevronUp size={12} /></button>
                  <button type="button" onClick={() => onReorder(element.id, "down")} aria-label="Move layer back" className="rounded p-1 text-muted hover:text-ink"><ChevronDown size={12} /></button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="border border-dashed border-line p-5 text-center">
            <Maximize2 size={18} className="mx-auto text-muted" />
            <p className="mt-2 text-[11px] text-muted">Add references, text or shapes to start a composition.</p>
          </div>
        )}
      </ControlSection>
    </div>
  );
}
