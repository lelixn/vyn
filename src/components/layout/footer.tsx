import Link from "next/link";
import { Logo } from "./logo";

const columns: Array<{ title: string; links: Array<[string, string]> }> = [
  { title: "Discover", links: [["VYN Discover", "/discover"], ["VYN Explore", "/explore"], ["VYN Collections", "/collections"], ["Categories", "/explore#categories"]] },
  { title: "VYN Studios", links: [["VYN Canvas", "/studio/canvas"], ["VYN Sticker Studio", "/studio/sticker"], ["VYN Studio", "/studio/extractor"], ["VYN Remix Lab", "/studio/remix"]] },
  { title: "Create", links: [["Publish", "/create"], ["VYN Sticker Studio", "/studio/sticker"], ["VYN Remix Lab", "/studio/remix"]] },
];

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-10">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div className="space-y-4">
            <Logo />
            <p className="max-w-xs text-sm leading-relaxed text-muted">
              A visual atlas for people who make things. Find references, build moodboards and turn ideas into finished work.
            </p>
          </div>
          {columns.map((column) => (
            <div key={column.title} className="space-y-3">
              <span className="eyebrow">{column.title}</span>
              <div className="flex flex-col gap-2">
                {column.links.map(([label, href]) => <Link key={href} href={href} className="text-sm text-muted transition hover:text-ink">{label}</Link>)}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-line pt-5 text-xs text-muted sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} VYN. Discover. Collect. Create.</span>
          <span>Built for the global creative community.</span>
        </div>
      </div>
    </footer>
  );
}
