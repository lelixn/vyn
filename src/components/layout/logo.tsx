import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="VYN home">
      <span className="grid h-7 w-7 shrink-0 place-items-center bg-ink text-canvas transition-colors group-hover:bg-signal" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
          <path d="M3.5 5.5 7.8 18.5 12 9.8l4.2 8.7 4.3-13" />
        </svg>
      </span>
      <span className="font-sans text-2xl font-semibold tracking-[-0.08em]">VYN</span>
      {!compact ? <span className="hidden text-[9px] uppercase tracking-[0.2em] text-muted sm:inline">discover. collect. create.</span> : null}
    </Link>
  );
}
