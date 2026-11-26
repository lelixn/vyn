"use client";

import type { ChangeEvent, ReactNode } from "react";
import { useEffect, useState } from "react";
import { StudioNote } from "./studio-primitives";
import { clamp, cx, normalizeHex } from "./studio-utils";

export function ControlSection({ id, title, description, children, action }: {
  id?: string;
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-line px-5 py-6 first:border-t-0">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="eyebrow text-ink">{title}</h3>
          {description ? <StudioNote>{description}</StudioNote> : null}
        </div>
        {action}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function SliderControl({ label, value, min, max, step = 1, suffix = "", onChange, disabled = false }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={`slider-${label.replace(/\s+/g, "-").toLowerCase()}`} className="text-xs font-medium">{label}</label>
        <span className="font-mono text-[11px] text-muted">{Math.round(value * 100) / 100}{suffix}</span>
      </div>
      <input
        id={`slider-${label.replace(/\s+/g, "-").toLowerCase()}`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(clamp(Number(event.target.value), min, max))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-[var(--signal)] disabled:opacity-40"
      />
    </div>
  );
}

export function NumberControl({ label, value, min, max, suffix = "px", onChange, disabled = false }: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <label className="block space-y-2">
      <span className="eyebrow">{label}</span>
      <span className="relative block">
        <input
          type="number"
          min={min}
          max={max}
          value={Math.round(value)}
          disabled={disabled}
          onChange={(event) => onChange(clamp(Number(event.target.value) || 0, min, max))}
          className="w-full rounded-md border border-line bg-canvas px-3 py-2 pr-10 font-mono text-xs text-ink outline-none focus:border-signal"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-muted">{suffix}</span>
      </span>
    </label>
  );
}

export function ColorControl({ label, value, onChange, disabled = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => { setDraft(value); }, [value]);

  return (
    <div className="space-y-2">
      <span className="eyebrow">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={normalizeHex(value) ?? "#FFFFFF"}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="h-10 w-10 shrink-0 cursor-pointer rounded-md border border-line bg-transparent p-1 disabled:opacity-40"
        />
        <input
          aria-label={`${label} hex value`}
          value={draft}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value;
            setDraft(next);
            const hex = normalizeHex(next);
            if (hex) onChange(hex);
          }}
          onBlur={() => setDraft(value)}
          className="w-full rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs uppercase text-ink outline-none focus:border-signal disabled:opacity-40"
        />
      </div>
    </div>
  );
}

export function ToggleControl({ label, checked, onChange, description }: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-0.5">
        <span className="text-xs font-medium">{label}</span>
        {description ? <StudioNote>{description}</StudioNote> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cx("relative h-6 w-11 shrink-0 rounded-full border transition", checked ? "border-signal bg-signal" : "border-line bg-canvas")}
      >
        <span className={cx("absolute top-0.5 h-4.5 w-4.5 rounded-full bg-surface transition-all", checked ? "left-[22px]" : "left-0.5")} />
      </button>
    </div>
  );
}

export function SegmentedControl<T extends string>({ label, value, options, onChange, columns }: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string; icon?: ReactNode }>;
  onChange: (value: T) => void;
  columns?: number;
}) {
  return (
    <div className="space-y-2" role="group" aria-label={label}>
      <span className="eyebrow">{label}</span>
      <div className="grid gap-1 rounded-md border border-line bg-canvas p-1" style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={cx(
              "flex items-center justify-center gap-1.5 rounded px-2 py-2 text-[11px] font-medium transition",
              value === option.value ? "bg-ink text-canvas" : "text-muted hover:bg-surface hover:text-ink",
            )}
          >
            {option.icon}
            <span className="truncate">{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function TextControl({ label, value, placeholder, onChange, multiline = false }: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  const shared = {
    value,
    placeholder,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
    className: "w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-signal",
  };
  return (
    <label className="block space-y-2">
      <span className="eyebrow">{label}</span>
      {multiline ? <textarea {...shared} rows={3} /> : <input {...shared} />}
    </label>
  );
}
