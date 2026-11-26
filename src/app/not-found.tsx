import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-3xl flex-col justify-center px-4">
      <span className="eyebrow">404 / Off the map</span>
      <h1 className="mt-4 font-display text-6xl sm:text-7xl">Nothing here.</h1>
      <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted">This reference may have been moved, made private, or never existed. There is plenty more to find.</p>
      <div className="mt-8 flex gap-3"><Button href="/explore" variant="signal">Explore the atlas</Button><Button href="/" variant="secondary">Back home</Button></div>
    </div>
  );
}
