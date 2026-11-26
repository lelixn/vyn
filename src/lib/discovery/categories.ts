export interface DiscoveryCategory {
  id: string;
  label: string;
  /** Extra terms appended to the user's query for provider searches. */
  query: string;
  color: string;
  description: string;
  /** Matching FORMA category slug, when one exists. */
  communitySlug?: string;
}

/**
 * A single taxonomy shared by the discovery UI, provider adapters and the
 * community feed. `query` is intentionally short and descriptive so upstream
 * relevance stays high.
 */
export const DISCOVERY_CATEGORIES: DiscoveryCategory[] = [
  { id: "wallpapers", label: "Wallpapers", query: "wallpaper", color: "#E4573D", description: "Desktop, mobile and ultrawide backdrops.", communitySlug: "digital-art" },
  { id: "photography", label: "Photography", query: "photography", color: "#1F6F63", description: "Documentary, portrait and street frames.", communitySlug: "photography" },
  { id: "anime", label: "Anime & Illustration", query: "anime illustration", color: "#B8893B", description: "Illustrated worlds and character art.", communitySlug: "illustration" },
  { id: "automotive", label: "Cars & Motorcycles", query: "car motorcycle", color: "#3D5A80", description: "Automotive form, motion and detail.", communitySlug: "automotive" },
  { id: "architecture", label: "Architecture", query: "architecture", color: "#8A817C", description: "Facades, structures and urban geometry.", communitySlug: "architecture" },
  { id: "interiors", label: "Interiors", query: "interior design", color: "#A47148", description: "Rooms, materials and spatial calm.", communitySlug: "interior-design" },
  { id: "fashion", label: "Fashion & Outfits", query: "fashion outfit", color: "#C06C84", description: "Editorial styling and wearable form.", communitySlug: "fashion" },
  { id: "nature", label: "Nature & Landscape", query: "nature landscape", color: "#52796F", description: "Terrain, weather and natural light.", communitySlug: "photography" },
  { id: "graphic-design", label: "Graphic Design", query: "graphic design poster", color: "#E4573D", description: "Layout, print and visual systems.", communitySlug: "graphic-design" },
  { id: "typography", label: "Typography", query: "typography lettering", color: "#171714", description: "Type as image, texture and voice.", communitySlug: "typography" },
  { id: "ui-ux", label: "UI/UX", query: "user interface design", color: "#4361EE", description: "Interfaces, dashboards and product craft.", communitySlug: "ui-ux" },
  { id: "3d", label: "3D Renders", query: "3d render", color: "#9B5DE5", description: "Materials, lighting and synthetic space.", communitySlug: "3d-art" },
  { id: "minimal", label: "Minimalism", query: "minimalist", color: "#77746E", description: "Restraint, negative space and precision.", communitySlug: "graphic-design" },
  { id: "abstract", label: "Abstract Art", query: "abstract art", color: "#F15BB5", description: "Colour, gesture and non-representation.", communitySlug: "digital-art" },
  { id: "gaming", label: "Gaming", query: "video game art", color: "#00BBF9", description: "Worlds, characters and play spaces.", communitySlug: "digital-art" },
  { id: "technology", label: "Technology", query: "technology", color: "#2A9D8F", description: "Tools, hardware and future interfaces.", communitySlug: "technology" },
  { id: "branding", label: "Branding & Logos", query: "brand identity logo", color: "#B8893B", description: "Identity systems and marks.", communitySlug: "branding" },
  { id: "textures", label: "Textures & Patterns", query: "texture pattern", color: "#6D597A", description: "Surface, repetition and material.", communitySlug: "graphic-design" },
  { id: "illustration", label: "Illustration", query: "illustration drawing", color: "#F4A261", description: "Drawn worlds and visual storytelling.", communitySlug: "illustration" },
  { id: "digital-art", label: "Digital Art", query: "digital art", color: "#8338EC", description: "Screen-native experiments and renders.", communitySlug: "digital-art" },
  { id: "web-design", label: "Web Design", query: "web design website", color: "#3A86FF", description: "Sites, portfolios and editorial layout.", communitySlug: "web-design" },
  { id: "lifestyle", label: "Lifestyle", query: "lifestyle", color: "#D4A373", description: "Objects, rituals and everyday beauty.", communitySlug: "lifestyle" },
];

export const ORIENTATIONS = [
  { id: "", label: "Any" },
  { id: "landscape", label: "Landscape" },
  { id: "portrait", label: "Portrait" },
  { id: "square", label: "Square" },
] as const;

export const COLOR_FILTERS = [
  { id: "", label: "Any colour", hex: "" },
  { id: "#171714", label: "Black", hex: "#171714" },
  { id: "#F7F5F1", label: "White", hex: "#F7F5F1" },
  { id: "#77746E", label: "Grey", hex: "#77746E" },
  { id: "#E4573D", label: "Red", hex: "#E4573D" },
  { id: "#E9A23B", label: "Orange", hex: "#E9A23B" },
  { id: "#E4C441", label: "Yellow", hex: "#E4C441" },
  { id: "#3F8F5B", label: "Green", hex: "#3F8F5B" },
  { id: "#2A9D8F", label: "Teal", hex: "#2A9D8F" },
  { id: "#3D5A80", label: "Blue", hex: "#3D5A80" },
  { id: "#8338EC", label: "Violet", hex: "#8338EC" },
  { id: "#C06C84", label: "Pink", hex: "#C06C84" },
  { id: "#8B5E3C", label: "Brown", hex: "#8B5E3C" },
] as const;

export const RESOLUTION_FILTERS = [
  { id: "", label: "Any size", minWidth: 0, minHeight: 0 },
  { id: "hd", label: "HD+", minWidth: 1280, minHeight: 720 },
  { id: "fhd", label: "Full HD+", minWidth: 1920, minHeight: 1080 },
  { id: "4k", label: "4K+", minWidth: 3840, minHeight: 2160 },
] as const;

export function categoryById(id?: string | null) {
  return DISCOVERY_CATEGORIES.find((category) => category.id === id) ?? null;
}

export function buildProviderQuery(query: string, categoryId?: string | null) {
  const category = categoryById(categoryId);
  return [query.trim(), category?.query ?? ""].filter(Boolean).join(" ").trim();
}
