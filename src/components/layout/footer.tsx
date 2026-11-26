import Link from "next/link";
import { Logo } from "./logo";

const columns: Array<{ title: string; links: Array<[string, string]> }> = [
  { title: "Discover", links: [["Visual discovery", "/discover"], ["Explore", "/explore"], ["Collections", "/collections"], ["Categories", "/explore#categories"]] },
  { title: "Studios", links: [["Canvas", "/studio/canvas"], ["Sticker Studio", "/studio/sticker"], ["Design Extractor", "/studio/extractor"], ["Remix Lab", "/studio/remix"]] },
  { title: "Create", links: [["Publish", "/create"], ["Sticker Studio", "/studio/sticker"], ["Remix Lab", "/studio/remix"]] },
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
          <span>© {new Date().getFullYear()} FORMA. Where ideas take form.</span>
          <span>Built for the global creative community.</span>
        </div>
      </div>
    </footer>
  );
}
