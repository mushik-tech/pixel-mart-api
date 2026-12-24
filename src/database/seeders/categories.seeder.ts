import {
  connectToMongoDB,
  db,
  disconnectFromMongoDB,
} from "../../config/db.ts";

const CATEGORY_SEEDS = [
  {
    name: "UI Kits & Templates",
    slug: "ui-kits-templates",
    description: "Ready-to-use interface kits, dashboards, and wireframes.",
  },
  {
    name: "Graphics & Illustrations",
    slug: "graphics-illustrations",
    description: "Illustrations, icons, patterns, and vector artwork.",
  },
  {
    name: "Fonts & Typography",
    slug: "fonts-typography",
    description: "Display fonts, text families, and typography assets.",
  },
  {
    name: "Photoshop & Design Assets",
    slug: "photoshop-design-assets",
    description: "Photoshop files, actions, brushes, and design resources.",
  },
  {
    name: "E-books & Guides",
    slug: "ebooks-guides",
    description: "Digital books, tutorials, and practical guides.",
  },
  {
    name: "Music & Audio",
    slug: "music-audio",
    description: "Music tracks, sound effects, and audio packs.",
  },
  {
    name: "Video & Motion",
    slug: "video-motion",
    description: "Video templates, motion graphics, and stock footage.",
  },
  {
    name: "3D Models & Assets",
    slug: "3d-models-assets",
    description: "3D models, textures, materials, and scenes.",
  },
  {
    name: "Presentations",
    slug: "presentations",
    description: "Pitch decks, slide templates, and presentation kits.",
  },
  {
    name: "Code & Web Templates",
    slug: "code-web-templates",
    description: "Website templates, components, and source code.",
  },
];

async function seedCategories() {
  await connectToMongoDB();
  const categories = db.collection("categories");
  await categories.createIndex({ slug: 1 }, { unique: true });

  const now = new Date();

  for (const [index, category] of CATEGORY_SEEDS.entries()) {
    await categories.updateOne(
      { slug: category.slug },
      {
        $set: {
          name: category.name,
          sortOrder: index + 1,
          parentId: null,
          description: category.description,
          updatedAt: now,
        },
        $setOnInsert: {
          slug: category.slug,
          isActive: true,
          createdAt: now,
        },
      },
      { upsert: true },
    );
  }

  console.log(`Seeded ${CATEGORY_SEEDS.length} categories`);
}

try {
  await seedCategories();
} finally {
  await disconnectFromMongoDB();
}
