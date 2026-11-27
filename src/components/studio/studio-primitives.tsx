"use client";

import { AlertCircle, LoaderCircle, Sparkles } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./studio-utils";

type Variant = "primary" | "secondary" | "ghost" | "signal";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-canvas border border-ink hover:opacity-90",
  secondary: "bg-surface text-ink border border-line hover:bg-canvas",
  ghost: "bg-transparent text-ink border border-transparent hover:bg-line/40",
  signal: "bg-signal text-[var(--signal-ink)] border border-signal hover:brightness-95",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-sm",
};

interface StudioButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

export function StudioButton({ variant = "secondary", size = "md", className, children, type = "button", ...props }: StudioButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-45",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function StudioIconButton({ label, className, children, type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx("inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface/80 text-ink transition hover:bg-canvas disabled:opacity-45", className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function StudioBadge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "signal" | "sea" | "gold"; className?: string }) {
  const tones = {
    neutral: "border-line text-muted",
    signal: "border-signal/40 text-signal-text",
    sea: "border-sea/40 text-sea",
    gold: "border-gold/40 text-gold",
  };
  return (
    <span className={cx("inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em]", tones[tone], className)}>
      {children}
    </span>
  );
}

export function EmptyPanel({ title, description, action, icon }: { title: string; description: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center gap-5 border border-dashed border-line bg-surface/40 p-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface text-signal-text">
        {icon ?? <Sparkles size={20} />}
      </span>
      <div className="space-y-2">
        <span className="eyebrow">VYN Studio canvas</span>
        <h3 className="font-display text-2xl sm:text-3xl">{title}</h3>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 border border-signal/30 bg-signal/5 p-6" role="alert">
      <span className="flex items-center gap-2 eyebrow text-signal-text"><AlertCircle size={14} /> Something went wrong</span>
      <p className="text-sm leading-relaxed">{message}</p>
      {onRetry ? (
        <StudioButton variant="ghost" size="sm" onClick={onRetry} className="px-0 underline underline-offset-4">Try again</StudioButton>
      ) : null}
    </div>
  );
}

export function LoadingPanel({ label }: { label: string }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 border border-line bg-surface/60" role="status" aria-live="polite">
      <LoaderCircle size={26} className="animate-spin text-signal-text" />
      <span className="eyebrow">{label}</span>
    </div>
  );
}

export function StudioNote({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-relaxed text-muted">{children}</p>;
}
