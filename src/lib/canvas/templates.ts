import type { CanvasTemplate, TemplateCategory } from "./types";

export const CANVAS_TEMPLATES: CanvasTemplate[] = [
  // Wallpapers
  { id: "wall-desktop", label: "Desktop wallpaper", category: "wallpaper", width: 1920, height: 1080, detail: "1920 × 1080 · 16:9" },
  { id: "wall-laptop", label: "Laptop wallpaper", category: "wallpaper", width: 2560, height: 1600, detail: "2560 × 1600 · 16:10" },
  { id: "wall-mobile", label: "Mobile wallpaper", category: "wallpaper", width: 1170, height: 2532, detail: "1170 × 2532 · 19.5:9" },
  { id: "wall-tablet", label: "Tablet wallpaper", category: "wallpaper", width: 2048, height: 2732, detail: "2048 × 2732 · 3:4" },
  { id: "wall-ultrawide", label: "Ultrawide wallpaper", category: "wallpaper", width: 3440, height: 1440, detail: "3440 × 1440 · 21:9" },
  { id: "wall-custom", label: "Custom canvas", category: "wallpaper", width: 1600, height: 900, detail: "Resize freely in the inspector" },

  // Profile pictures
  { id: "pf-instagram", label: "Instagram profile", category: "profile", width: 1080, height: 1080, detail: "1080 × 1080 · circular crop", safeArea: { x: 90, y: 90, width: 900, height: 900 } },
  { id: "pf-discord", label: "Discord avatar", category: "profile", width: 512, height: 512, detail: "512 × 512", safeArea: { x: 24, y: 24, width: 464, height: 464 } },
  { id: "pf-x", label: "X profile picture", category: "profile", width: 400, height: 400, detail: "400 × 400", safeArea: { x: 20, y: 20, width: 360, height: 360 } },
  { id: "pf-square", label: "Square avatar", category: "profile", width: 1024, height: 1024, detail: "1024 × 1024", safeArea: { x: 64, y: 64, width: 896, height: 896 } },

  // Social
  { id: "social-ig-post", label: "Instagram post", category: "social", width: 1080, height: 1080, detail: "1080 × 1080 · 1:1" },
  { id: "social-ig-story", label: "Instagram story", category: "social", width: 1080, height: 1920, detail: "1080 × 1920 · 9:16" },
  { id: "social-youtube", label: "YouTube thumbnail", category: "social", width: 1280, height: 720, detail: "1280 × 720 · 16:9" },
  { id: "social-pin", label: "Pinterest pin", category: "social", width: 1000, height: 1500, detail: "1000 × 1500 · 2:3" },
  { id: "social-x-banner", label: "X banner", category: "social", width: 1500, height: 500, detail: "1500 × 500 · 3:1" },
  { id: "social-linkedin", label: "LinkedIn banner", category: "social", width: 1584, height: 396, detail: "1584 × 396 · 4:1" },
  { id: "social-youtube-banner", label: "YouTube banner", category: "social", width: 2560, height: 1440, detail: "2560 × 1440 · 16:9" },

  // Device mockups
  { id: "device-phone", label: "Smartphone screen", category: "device", width: 1290, height: 2796, detail: "1290 × 2796 · phone frame", frame: "phone" },
  { id: "device-laptop", label: "Laptop screen", category: "device", width: 2560, height: 1600, detail: "2560 × 1600 · laptop frame", frame: "laptop" },
  { id: "device-desktop", label: "Desktop screen", category: "device", width: 3840, height: 2160, detail: "3840 × 2160 · desktop frame", frame: "desktop" },
  { id: "device-tablet", label: "Tablet screen", category: "device", width: 2048, height: 2732, detail: "2048 × 2732 · tablet frame", frame: "tablet" },
];

export const TEMPLATE_CATEGORIES: Array<{ id: TemplateCategory | "all"; label: string }> = [
  { id: "all", label: "All templates" },
  { id: "wallpaper", label: "Wallpapers" },
  { id: "profile", label: "Profile pictures" },
  { id: "social", label: "Social media" },
  { id: "device", label: "Device mockups" },
];

export function templateById(id?: string | null) {
  return CANVAS_TEMPLATES.find((template) => template.id === id) ?? null;
}

export function templatesByCategory(category: TemplateCategory | "all") {
  return category === "all" ? CANVAS_TEMPLATES : CANVAS_TEMPLATES.filter((template) => template.category === category);
}
