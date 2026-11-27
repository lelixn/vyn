import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VYN — Discover. Collect. Create.",
    short_name: "VYN",
    description: "A visual discovery workspace for designers, artists and curious minds.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F5F1",
    theme_color: "#E4573D",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
