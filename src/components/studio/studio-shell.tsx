"use client";

import { ArrowLeft, Layers3, Palette, Scissors, Sparkles } from "lucide-react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { cx } from "./studio-utils";

export interface StudioRailItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

const studios = [
  { id: "sticker", label: "Sticker", href: "/studio/sticker", icon: Scissors },
  { id: "extractor", label: "Extractor", href: "/studio/extractor", icon: Palette },
  { id: "remix", label: "Remix", href: "/studio/remix", icon: Layers3 },
] as const;

export function StudioShell({ eyebrow, title, description, active, rail, activeRail, onRailSelect, actions, children, inspector }: {
  eyebrow: string;
  title: string;
  description: string;
  active: "sticker" | "extractor" | "remix";
  rail: StudioRailItem[];
  activeRail?: string;
  onRailSelect?: (id: string) => void;
  actions?: ReactNode;
  children: ReactNode;
  inspector: ReactNode;
}) {
  const [internalRail, setInternalRail] = useState(rail[0]?.id ?? "");
  const railRef = useRef<HTMLDivElement>(null);
  const current = activeRail ?? internalRail;

  useEffect(() => {
    if (!rail.some((item) => item.id === current)) setInternalRail(rail[0]?.id ?? "");
  }, [rail, current]);

  function selectRail(id: string) {
    onRailSelect?.(id);
    setInternalRail(id);
    document.getElementById(`studio-section-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onRailKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const buttons = Array.from(railRef.current?.querySelectorAll<HTMLButtonElement>("[data-rail-button]") ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === "ArrowDown" ? (index + 1) % buttons.length : (index - 1 + buttons.length) % buttons.length;
    buttons[next]?.focus();
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] border-b border-line bg-canvas">
      <div className="border-b border-line bg-surface/70">
        <div className="mx-auto flex max-w-[1800px] flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:gap-8 lg:px-10">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Link href="/explore" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-signal-text">
                 <ArrowLeft size={14} /> Back to VYN Explore
              </Link>
              <span className="text-line">/</span>
              <span className="eyebrow">{eyebrow}</span>
            </div>
            <h1 className="font-display text-3xl leading-tight sm:text-4xl">{title}</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2 lg:justify-end">{actions}</div> : null}
        </div>
      </div>

      <div className="mx-auto grid max-w-[1800px] grid-cols-1 lg:grid-cols-[84px_minmax(0,1fr)_360px] xl:grid-cols-[96px_minmax(0,1fr)_400px]">
        <aside className="order-1 border-b border-line bg-surface lg:sticky lg:top-16 lg:order-none lg:h-[calc(100vh-4rem)] lg:border-b-0 lg:border-r">
          <div className="flex gap-2 overflow-x-auto p-3 no-scrollbar lg:h-full lg:flex-col lg:gap-6 lg:overflow-visible lg:p-4">
            <nav aria-label="Studios" className="flex shrink-0 gap-2 lg:flex-col">
              {studios.map((studio) => {
                const Icon = studio.icon;
                return (
                  <Link
                    key={studio.id}
                    href={studio.href}
                    aria-current={active === studio.id ? "page" : undefined}
                    title={studio.label}
                    className={cx(
                      "flex h-12 w-12 shrink-0 flex-col items-center justify-center gap-1 rounded-md border text-[9px] font-medium uppercase tracking-[0.06em] transition lg:h-14 lg:w-full",
                      active === studio.id ? "border-signal/40 bg-signal/10 text-signal-text" : "border-transparent text-muted hover:bg-canvas hover:text-ink",
                    )}
                  >
                    <Icon size={18} />
                    <span className="hidden lg:block">{studio.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="hidden border-t border-line pt-5 lg:block">
              <span className="eyebrow block px-2 pb-3 text-center">Tool</span>
            </div>

            <div ref={railRef} onKeyDown={onRailKeyDown} aria-label="Tool sections" className="flex shrink-0 gap-2 lg:flex-col lg:gap-1">
              {rail.map((item) => {
                const Icon = item.icon;
                const selected = current === item.id;
                return (
                  <button
                    key={item.id}
                    data-rail-button
                    type="button"
                    aria-pressed={selected}
                    title={item.label}
                    onClick={() => selectRail(item.id)}
                    className={cx(
                      "flex h-12 w-12 shrink-0 flex-col items-center justify-center gap-1 rounded-md border text-[9px] font-medium uppercase tracking-[0.06em] transition lg:h-14 lg:w-full",
                      selected ? "border-ink bg-ink text-canvas" : "border-transparent text-muted hover:bg-canvas hover:text-ink",
                    )}
                  >
                    <Icon size={18} />
                    <span className="hidden max-w-full truncate px-1 lg:block">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="hidden border-t border-line px-4 py-4 lg:block">
            <span className="flex items-center gap-2 eyebrow"><Sparkles size={12} /> VYN Studios</span>
          </div>
        </aside>

        <section aria-label={`${title} canvas`} className="order-2 min-w-0 border-b border-line lg:order-none lg:border-b-0 lg:border-r">
          {children}
        </section>

        <aside aria-label={`${title} inspector`} className="order-3 bg-surface lg:sticky lg:top-16 lg:order-none lg:h-[calc(100vh-4rem)] lg:overflow-y-auto">
          {inspector}
        </aside>
      </div>
    </div>
  );
}
