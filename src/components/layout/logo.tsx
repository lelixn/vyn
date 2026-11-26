import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-baseline gap-2", className)} aria-label="FORMA home">
      <span className="font-display text-2xl font-semibold tracking-[-0.06em]">FORMA</span>
      {!compact ? <span className="hidden text-[9px] uppercase tracking-[0.22em] text-muted sm:inline">where ideas take form</span> : null}
      <span className="h-1.5 w-1.5 rounded-full bg-signal transition-transform group-hover:scale-150" />
    </Link>
  );
}
