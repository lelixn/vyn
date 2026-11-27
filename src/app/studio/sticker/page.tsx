import type { Metadata } from "next";
import { StickerStudio } from "@/components/studio/sticker/sticker-studio";

export const metadata: Metadata = {
  title: "VYN Sticker Studio",
  description: "Remove backgrounds and style transparent stickers in VYN Sticker Studio.",
};

export default function StickerStudioPage() {
  return <StickerStudio />;
}
