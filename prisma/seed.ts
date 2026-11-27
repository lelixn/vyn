import { randomBytes } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { PrismaClient, type Prisma } from "@prisma/client";
import { slugify } from "../src/lib/utils";

const db = new PrismaClient();

const categories = [
  ["Graphic Design", "#E4573D", "Composition, systems and visual language."],
  ["UI/UX", "#1F6F63", "Interfaces with clarity and intent."],
  ["Architecture", "#7C6A55", "Space, structure and light."],
  ["Photography", "#3F5F7A", "Light caught at the right moment."],
  ["Fashion", "#A5546B", "Silhouette, texture and attitude."],
  ["Interior Design", "#B8893B", "Rooms that tell a story."],
  ["Typography", "#4A4A68", "Letterforms as identity."],
  ["Branding", "#C05A3A", "Marks, systems and recognition."],
  ["3D Art", "#5A4FCF", "Objects beyond the physical."],
  ["Digital Art", "#2F8A80", "Pixels as a medium."],
  ["Illustration", "#D07A3C", "Drawn worlds and ideas."],
  ["Web Design", "#3671B5", "The web as a design surface."],
  ["Technology", "#4B5563", "Tools, hardware and code."],
  ["Automotive", "#8C3F3F", "Form in motion."],
  ["Lifestyle", "#7A6F4F", "Everyday references worth keeping."],
] as const;

const creators = [
  { username: "mira-sol", name: "Mira Sol", email: "mira@vyn.local", bio: "Art director building quiet visual systems.", location: "Copenhagen", role: "ADMIN" as const },
  { username: "kenji-a", name: "Kenji Aoki", email: "kenji@vyn.local", bio: "Architect. Obsessed with concrete and daylight.", location: "Tokyo", role: "USER" as const },
  { username: "noor-studio", name: "Noor Studio", email: "noor@vyn.local", bio: "Brand systems for cultural institutions.", location: "Beirut", role: "MODERATOR" as const },
  { username: "leo-frame", name: "Leo Marchetti", email: "leo@vyn.local", bio: "Photographer of streets and silhouettes.", location: "Milan", role: "USER" as const },
  { username: "ana-pixels", name: "Ana Ribeiro", email: "ana@vyn.local", bio: "3D artist and digital craftsperson.", location: "Lisbon", role: "USER" as const },
];

type SeedPost = {
  id: string;
  title: string;
  description: string;
  category: string;
  creator: string;
  photoId: string;
  tags: string[];
  ratio: [number, number];
  attribution: string;
};

const posts: SeedPost[] = [
  { id: "seed-post-01", title: "Quiet Geometry", description: "A study in restraint, negative space and one decisive line.", category: "Graphic Design", creator: "mira-sol", photoId: "photo-1558655146-9f40138edfeb", tags: ["editorial", "grid", "minimal"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-02", title: "Concrete Ribbon", description: "Curved concrete facade that turns daylight into material.", category: "Architecture", creator: "kenji-a", photoId: "photo-1487958449943-2429e8be8625", tags: ["concrete", "facade", "light"], ratio: [1200, 1600], attribution: "Unsplash" },
  { id: "seed-post-03", title: "Signal Red", description: "A single accent colour applied with total confidence.", category: "Branding", creator: "noor-studio", photoId: "photo-1561070791-2526d30994b5", tags: ["identity", "poster", "red"], ratio: [1200, 1400], attribution: "Unsplash" },
  { id: "seed-post-04", title: "Crossing, 7am", description: "Street geometry before the city fully wakes.", category: "Photography", creator: "leo-frame", photoId: "photo-1498050108023-c5249f4df085", tags: ["street", "morning", "shadow"], ratio: [1200, 800], attribution: "Unsplash" },
  { id: "seed-post-05", title: "Soft Machine", description: "Sculptural forms with an almost tactile softness.", category: "3D Art", creator: "ana-pixels", photoId: "photo-1618005182384-a83a8bd57fbe", tags: ["3d", "abstract", "render"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-06", title: "The Reading Room", description: "Warm materials and a deliberate absence of noise.", category: "Interior Design", creator: "kenji-a", photoId: "photo-1600210492486-724fe5c67fb0", tags: ["interior", "warm", "wood"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-07", title: "Type as Texture", description: "Oversized lettering becomes architecture.", category: "Typography", creator: "mira-sol", photoId: "photo-1545235617-9465d2a55698", tags: ["type", "lettering", "poster"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-08", title: "Utility Wear", description: "Functional fashion with honest construction.", category: "Fashion", creator: "noor-studio", photoId: "photo-1523381210434-271e8be1f52b", tags: ["utility", "fashion", "texture"], ratio: [1200, 1600], attribution: "Unsplash" },
  { id: "seed-post-09", title: "Deep Interface", description: "Dark UI with precise hierarchy and generous rhythm.", category: "UI/UX", creator: "ana-pixels", photoId: "photo-1550745165-9bc0b252726f", tags: ["dark-ui", "interface", "product"], ratio: [1200, 900], attribution: "Unsplash" },
  { id: "seed-post-10", title: "Chromatic Field", description: "Colour studies for a digital exhibition.", category: "Digital Art", creator: "ana-pixels", photoId: "photo-1541701494587-cb58502866ab", tags: ["colour", "gradient", "abstract"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-11", title: "Line Drawing", description: "A single-line illustration exploring movement.", category: "Illustration", creator: "mira-sol", photoId: "photo-1547891654-e66ed7ebb968", tags: ["line", "drawing", "minimal"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-12", title: "Portfolio Grid", description: "A calm portfolio layout with editorial pacing.", category: "Web Design", creator: "noor-studio", photoId: "photo-1574158622682-e40e69881006", tags: ["web", "portfolio", "grid"], ratio: [1200, 900], attribution: "Unsplash" },
  { id: "seed-post-13", title: "Morning Driver", description: "Automotive form in low winter light.", category: "Automotive", creator: "leo-frame", photoId: "photo-1503376780353-7e6692767b70", tags: ["car", "motion", "light"], ratio: [1200, 800], attribution: "Unsplash" },
  { id: "seed-post-14", title: "Slow Living", description: "Objects and rituals that reward attention.", category: "Lifestyle", creator: "mira-sol", photoId: "photo-1490481651871-ab68de25d43d", tags: ["slow", "ritual", "objects"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-15", title: "Code as Craft", description: "A workspace arranged around deep focus.", category: "Technology", creator: "ana-pixels", photoId: "photo-1517694712202-14dd9538aa97", tags: ["code", "workspace", "focus"], ratio: [1200, 800], attribution: "Unsplash" },
  { id: "seed-post-16", title: "Monolith", description: "A vertical mass against an open sky.", category: "Architecture", creator: "kenji-a", photoId: "photo-1511818966892-d7d671e672a2", tags: ["monolith", "concrete", "sky"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-17", title: "Folded Poster", description: "A print system built from folded paper.", category: "Graphic Design", creator: "noor-studio", photoId: "photo-1531058020387-3be344556be6", tags: ["print", "poster", "paper"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-18", title: "Studio Chair", description: "A chair with a surprisingly gentle profile.", category: "Interior Design", creator: "kenji-a", photoId: "photo-1503602642458-232111445657", tags: ["furniture", "chair", "form"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-19", title: "After Rain", description: "Reflections that reorganise the frame.", category: "Photography", creator: "leo-frame", photoId: "photo-1506744038136-46273834b3fb", tags: ["landscape", "reflection", "nature"], ratio: [1200, 800], attribution: "Unsplash" },
  { id: "seed-post-20", title: "Render Study 04", description: "Material exploration in a synthetic space.", category: "3D Art", creator: "ana-pixels", photoId: "photo-1633356122544-f134324a6cee", tags: ["render", "material", "3d"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-21", title: "Editorial Silhouette", description: "Fashion photography with graphic restraint.", category: "Fashion", creator: "leo-frame", photoId: "photo-1529139574466-a303027c1d8b", tags: ["editorial", "silhouette", "fashion"], ratio: [1200, 1600], attribution: "Unsplash" },
  { id: "seed-post-22", title: "Warm Minimal", description: "A palette of clay, linen and weak afternoon sun.", category: "Interior Design", creator: "mira-sol", photoId: "photo-1618221195710-dd6b41faaea6", tags: ["minimal", "warm", "interior"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-23", title: "Dashboard Calm", description: "Data density without visual shouting.", category: "UI/UX", creator: "noor-studio", photoId: "photo-1460925895917-afdab827c52f", tags: ["dashboard", "data", "product"], ratio: [1200, 900], attribution: "Unsplash" },
  { id: "seed-post-24", title: "Abstract Clay", description: "Soft sculptural forms for a brand world.", category: "Digital Art", creator: "ana-pixels", photoId: "photo-1620121692029-d088224ddc74", tags: ["clay", "abstract", "form"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-25", title: "Letterpress Notes", description: "Tactile type on heavy paper.", category: "Typography", creator: "mira-sol", photoId: "photo-1558655146-d09347e92766", tags: ["letterpress", "type", "paper"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-26", title: "Storefront Study", description: "Retail space as a carefully staged grid.", category: "Branding", creator: "noor-studio", photoId: "photo-1441986300917-64674bd600d8", tags: ["retail", "brand", "space"], ratio: [1200, 900], attribution: "Unsplash" },
  { id: "seed-post-27", title: "Night Portrait", description: "A portrait shaped by available light.", category: "Photography", creator: "leo-frame", photoId: "photo-1524504388940-b1c1722653e1", tags: ["portrait", "night", "light"], ratio: [1200, 1500], attribution: "Unsplash" },
  { id: "seed-post-28", title: "Vintage Lines", description: "Automotive curves from another decade.", category: "Automotive", creator: "kenji-a", photoId: "photo-1492144534655-ae79c964c9d7", tags: ["vintage", "car", "curve"], ratio: [1200, 800], attribution: "Unsplash" },
  { id: "seed-post-29", title: "Worktable", description: "A studio table holding the evidence of making.", category: "Lifestyle", creator: "mira-sol", photoId: "photo-1497366216548-37526070297c", tags: ["studio", "work", "process"], ratio: [1200, 800], attribution: "Unsplash" },
  { id: "seed-post-30", title: "Kinetic Type", description: "Type in motion for a cultural campaign.", category: "Graphic Design", creator: "ana-pixels", photoId: "photo-1561214115-f2f134cc4912", tags: ["motion", "type", "campaign"], ratio: [1200, 1500], attribution: "Unsplash" },
];

async function main() {
  const seedPassword = process.env.SEED_DEMO_PASSWORD || randomBytes(24).toString("base64url");
  const passwordHash = await hash(seedPassword, {
    memoryCost: 12_288,
    timeCost: 2,
    outputLen: 32,
    parallelism: 1,
  });
  if (process.env.SEED_DEMO_PASSWORD) {
    console.log("Seed accounts use SEED_DEMO_PASSWORD from the local environment.");
  } else {
    console.log(`Generated seed password (save it locally; it is not persisted): ${seedPassword}`);
  }

  const categoryMap = new Map<string, string>();
  for (const [name, color, description] of categories) {
    const slug = slugify(name);
    const category = await db.category.upsert({
      where: { slug },
      create: { name, slug, color, description, sortOrder: categories.findIndex((c) => c[0] === name) },
      update: { color, description, isActive: true },
      select: { id: true },
    });
    categoryMap.set(name, category.id);
  }

  const userMap = new Map<string, string>();
  for (const creator of creators) {
    const user = await db.user.upsert({
      where: { username: creator.username },
      create: {
        email: creator.email,
        username: creator.username,
        name: creator.name,
        bio: creator.bio,
        location: creator.location,
        passwordHash,
        emailVerified: new Date(),
        role: creator.role,
        coverImage: `https://images.unsplash.com/${creator.username === "kenji-a" ? "photo-1511818966892-d7d671e672a2" : "photo-1541701494587-cb58502866ab"}?auto=format&fit=crop&w=1600&q=70`,
        collections: {
          create: {
            title: "Saves",
            description: "Everything worth returning to.",
            visibility: "PRIVATE",
            isDefault: true,
          },
        },
      },
      update: {
        name: creator.name,
        email: creator.email,
        bio: creator.bio,
        role: creator.role,
        emailVerified: new Date(),
      },
      select: { id: true },
    });
    userMap.set(creator.username, user.id);
  }

  for (const post of posts) {
    const categoryId = categoryMap.get(post.category)!;
    const creatorId = userMap.get(post.creator)!;
    const [width, height] = post.ratio;
    const url = `https://images.unsplash.com/${post.photoId}?auto=format&fit=crop&w=${width}&q=82`;

    const tagIds: string[] = [];
    for (const tagName of post.tags) {
      const tag = await db.tag.upsert({
        where: { slug: slugify(tagName) },
        create: { name: tagName, slug: slugify(tagName) },
        update: {},
        select: { id: true },
      });
      tagIds.push(tag.id);
    }

    await db.post.upsert({
      where: { id: post.id },
      create: {
        id: post.id,
        title: post.title,
        description: post.description,
        categoryId,
        creatorId,
        status: "PUBLISHED",
        visibility: "PUBLIC",
        attribution: post.attribution,
        sourceUrl: `https://unsplash.com/photos/${post.photoId.replace("photo-", "")}`,
        publishedAt: new Date(Date.now() - (Number(post.id.slice(-2)) + 1) * 3_600_000),
        images: {
          create: {
            id: `${post.id}-image`,
            storageKey: `seed/${post.id}`,
            url,
            thumbnailUrl: `https://images.unsplash.com/${post.photoId}?auto=format&fit=crop&w=640&q=70`,
            width,
            height,
            format: "jpeg",
            mimeType: "image/jpeg",
            bytes: 180_000,
            position: 0,
          },
        },
      },
      update: {
        title: post.title,
        description: post.description,
        categoryId,
        creatorId,
        status: "PUBLISHED",
        visibility: "PUBLIC",
      },
    });

    for (const tagId of tagIds) {
      await db.postTag.upsert({
        where: { postId_tagId: { postId: post.id, tagId } },
        create: { postId: post.id, tagId },
        update: {},
      });
    }
  }

  for (const tag of await db.tag.findMany({ select: { id: true } })) {
    const usageCount = await db.postTag.count({ where: { tagId: tag.id } });
    await db.tag.update({ where: { id: tag.id }, data: { usageCount } });
  }

  const allUsers = [...userMap.values()];
  for (const [index, post] of posts.entries()) {
    const likers = allUsers.filter((_, userIndex) => (userIndex + index) % 3 !== 0).slice(0, 3);
    for (const liker of likers) {
      await db.like.upsert({
        where: { userId_postId: { userId: liker, postId: post.id } },
        create: { userId: liker, postId: post.id },
        update: {},
      });
    }
  }

  const mira = userMap.get("mira-sol")!;
  for (const target of [userMap.get("kenji-a")!, userMap.get("noor-studio")!, userMap.get("ana-pixels")!]) {
    await db.follow.upsert({
      where: { followerId_followingId: { followerId: mira, followingId: target } },
      create: { followerId: mira, followingId: target },
      update: {},
    });
  }

  const moodboard = await db.collection.upsert({
    where: { id: "seed-moodboard" },
    create: {
      id: "seed-moodboard",
      ownerId: mira,
      title: "Material Library",
      description: "Concrete, paper, clay and light — a working moodboard.",
      visibility: "PUBLIC",
      isMoodboard: true,
      coverImage: posts[1] ? `https://images.unsplash.com/${posts[1].photoId}?auto=format&fit=crop&w=800&q=75` : null,
    },
    update: {},
  });

  await db.collectionItem.deleteMany({ where: { collectionId: moodboard.id } });
  for (const [index, id] of ["seed-post-01", "seed-post-02", "seed-post-05", "seed-post-06", "seed-post-10"].entries()) {
    await db.collectionItem.create({
      data: { collectionId: moodboard.id, postId: id, addedById: mira, kind: "IMAGE", position: index },
    });
  }
  await db.collectionItem.create({
    data: {
      collectionId: moodboard.id,
      addedById: mira,
      kind: "TEXT",
      position: 5,
      note: "Look for this warmth in every interface we ship.",
    },
  });

  await db.userInterest.deleteMany({ where: { userId: mira } });
  for (const name of ["Graphic Design", "Architecture", "3D Art", "Typography"]) {
    await db.userInterest.create({ data: { userId: mira, categoryId: categoryMap.get(name)!, weight: 1.5 } });
  }

  await db.savedPalette.upsert({
    where: { id: "seed-palette" },
    create: {
      id: "seed-palette",
      userId: mira,
      name: "Concrete & Clay",
      colors: JSON.parse(JSON.stringify([
        { hex: "#E7E1D7", rgb: { r: 231, g: 225, b: 215 }, population: 0.38 },
        { hex: "#B8893B", rgb: { r: 184, g: 137, b: 59 }, population: 0.21 },
        { hex: "#E4573D", rgb: { r: 228, g: 87, b: 61 }, population: 0.17 },
        { hex: "#1F6F63", rgb: { r: 31, g: 111, b: 99 }, population: 0.13 },
        { hex: "#171714", rgb: { r: 23, g: 23, b: 20 }, population: 0.11 },
      ])) as Prisma.InputJsonValue,
      sourcePostId: "seed-post-02",
    },
    update: {},
  });

  console.log(`Seeded ${categories.length} categories, ${creators.length} creators, ${posts.length} posts.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
