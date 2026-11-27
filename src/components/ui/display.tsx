import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Badge({ children, className, tone = "neutral" }: { children: ReactNode; className?: string; tone?: "neutral" | "signal" | "sea" | "gold" }) {
  const tones = {
    neutral: "border-line text-muted",
    signal: "border-signal/40 text-signal-text",
    sea: "border-sea/40 text-sea",
    gold: "border-gold/40 text-gold",
  };
  return <span className={cn("inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em]", tones[tone], className)}>{children}</span>;
}

export function Avatar({ src, name, size = 36, className }: { src?: string | null; name: string; size?: number; className?: string }) {
  const initials = name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-canvas font-display text-xs text-ink", className)}
      style={{ width: size, height: size }}
    >
      {src ? <Image src={src} alt={name} fill sizes={`${size}px`} className="object-cover" /> : initials}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-line/50", className)} />;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 border-y border-line py-16">
      <span className="eyebrow">Nothing here yet</span>
      <h3 className="font-display text-3xl">{title}</h3>
      <p className="max-w-lg text-sm leading-relaxed text-muted">{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 border border-signal/30 bg-signal/5 p-6">
      <span className="eyebrow text-signal-text">Something went wrong</span>
      <p className="text-sm">{message}</p>
      {onRetry ? <button onClick={onRetry} className="text-sm font-medium underline underline-offset-4">Try again</button> : null}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h2 className="font-display text-3xl sm:text-4xl">{title}</h2>
        {description ? <p className="max-w-2xl text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border-t border-line pt-3">
      <div className="font-display text-3xl">{value}</div>
      <div className="eyebrow mt-1">{label}</div>
    </div>
  );
}
