import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VYN — Discover. Collect. Create.",
    short_name: "VYN",
    description: "A visual discovery workspace for designers, artists and curious minds.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F7F5",
    theme_color: "#111111",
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
