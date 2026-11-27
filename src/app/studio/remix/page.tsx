import type { Metadata } from "next";
import { RemixStudio } from "@/components/studio/remix/remix-studio";

export const metadata: Metadata = {
  title: "VYN Remix Lab",
  description: "Compose images, type and shapes on a Konva canvas and export or save your remix.",
};

export default function RemixPage() {
  return <RemixStudio />;
}
