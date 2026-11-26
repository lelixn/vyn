import type { Metadata } from "next";
import { StickerStudio } from "@/components/studio/sticker/sticker-studio";

export const metadata: Metadata = {
  title: "Sticker Studio",
  description: "Remove backgrounds and style transparent stickers in the FORMA studio.",
};

export default function StickerStudioPage() {
  return <StickerStudio />;
}
