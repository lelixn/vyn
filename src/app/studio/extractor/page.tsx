import type { Metadata } from "next";
import { Suspense } from "react";
import { ExtractorStudio } from "@/components/studio/extractor/extractor-studio";

export const metadata: Metadata = {
  title: "VYN Studio",
  description: "Extract real color palettes, RGB values and gradients from any image in VYN Studio.",
};

function ExtractorFallback() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center" role="status" aria-live="polite">
       <span className="eyebrow">Loading VYN Studio…</span>
    </div>
  );
}

export default function ExtractorPage() {
  return (
    <Suspense fallback={<ExtractorFallback />}>
      <ExtractorStudio />
    </Suspense>
  );
}
