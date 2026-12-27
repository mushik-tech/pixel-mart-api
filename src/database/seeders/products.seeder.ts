import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Long, ObjectId } from "mongodb";

import {
  connectToMongoDB,
  db,
  disconnectFromMongoDB,
} from "../../config/db.ts";
import {
  type ProductDocument,
  type ProductFileType,
  type ProductVersionContent,
} from "../../modules/products/models/product.model.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

type SellerKey =
  | "studioKotha"
  | "pixelAndPencil"
  | "renderRoom"
  | "tasniaWorks"
  | "typecha"
  | "byteBazaar"
  | "soundfolio";

type SeedSeller = {
  name: string;
  email: string;
  phone: string;
  storeName: string;
  storeDescription: string;
  avatarUrl: string;
  bio: string;
};

const SELLERS: Record<SellerKey, SeedSeller> = {
  studioKotha: {
    name: "Nabil Hasan",
    email: "nabil@studiokotha.pixelmart.example",
    phone: "+8801711000101",
    storeName: "Studio Kotha",
    storeDescription:
      "Interface systems and landing pages that make SaaS products feel effortless.",
    avatarUrl: "/images/creators/studio-kotha.jpg",
    bio: "Product designer from Dhaka crafting Figma systems, dashboards, and landing pages for ambitious software teams.",
  },
  pixelAndPencil: {
    name: "Sadia Rahman",
    email: "sadia@pixelandpencil.pixelmart.example",
    phone: "+8801711000102",
    storeName: "Pixel & Pencil",
    storeDescription:
      "Vector icon sets and illustration systems for teams who care about the details.",
    avatarUrl: "/images/creators/pixel-pencil.jpg",
    bio: "Illustrator and icon designer from Chattogram. Every pack is drawn on a strict grid and ships with editable sources.",
  },
  renderRoom: {
    name: "Arman Chowdhury",
    email: "arman@renderroom.pixelmart.example",
    phone: "+8801711000103",
    storeName: "Render Room",
    storeDescription:
      "Dimensional shapes, mockups, and motion scenes for bold digital brands.",
    avatarUrl: "/images/creators/render-room.jpg",
    bio: "3D artist and motion designer from Sylhet building Blender scenes, product mockups, and launch-ready video packs.",
  },
  tasniaWorks: {
    name: "Tasnia Ahmed",
    email: "tasnia@tasniaworks.pixelmart.example",
    phone: "+8801711000104",
    storeName: "Tasnia Works",
    storeDescription:
      "Calm, practical productivity templates and guides for creators and small teams.",
    avatarUrl: "/images/creators/tasnia-works.jpg",
    bio: "Operations consultant turned template maker. I turn messy workflows into simple systems people actually use.",
  },
  typecha: {
    name: "Farhan Kabir",
    email: "farhan@typecha.pixelmart.example",
    phone: "+8801711000105",
    storeName: "Typecha",
    storeDescription:
      "Distinctive display type and dependable text families for modern brands.",
    avatarUrl: "/images/creators/typecha.jpg",
    bio: "Type designer releasing small-batch font families with careful kerning, generous language support, and clear licensing.",
  },
  byteBazaar: {
    name: "Rafiul Islam",
    email: "rafiul@bytebazaar.pixelmart.example",
    phone: "+8801711000106",
    storeName: "Byte Bazaar",
    storeDescription:
      "Production-ready starter kits, templates, and components for developers.",
    avatarUrl: "/images/creators/byte-bazaar.jpg",
    bio: "Full-stack engineer shipping clean, typed codebases with sensible defaults so founders can launch faster.",
  },
  soundfolio: {
    name: "Nusrat Tara",
    email: "nusrat@soundfolio.pixelmart.example",
    phone: "+8801711000107",
    storeName: "Soundfolio",
    storeDescription:
      "Royalty-free music, sound effects, and synth presets for digital storytellers.",
    avatarUrl: "/images/creators/soundfolio.jpg",
    bio: "Composer and sound designer blending warm analog textures with crisp modern production for podcasts and video.",
  },
};

type SeedProduct = {
  slug: string;
  name: string;
  seller: SellerKey;
  categorySlug: string;
  shortDescription: string;
  fullDescription: string;
  tags: string[];
  software: string[];
  assetType: string;
  fileType: ProductFileType;
  sizeMb: number;
  /** BDT; converted to integer poisha when inserted. */
  regularPrice: number;
  discountPrice: number | null;
  salesCount: number;
  ratingAverage: number;
  ratingCount: number;
};

const CATALOG: SeedProduct[] = [
  // UI Kits & Templates
  {
    slug: "nova-dashboard-ui-kit",
    name: "Nova Dashboard UI Kit",
    seller: "studioKotha",
    categorySlug: "ui-kits-templates",
    shortDescription:
      "A modular Figma dashboard kit with charts, tables, and polished light and dark themes.",
    fullDescription:
      "Nova is a complete dashboard system for SaaS founders and product designers. It ships with 140+ responsive screens covering analytics, billing, team management, onboarding, and settings, all built from one tidy set of auto-layout components and variables.\n\nEvery chart, table, and form state is included in both light and dark themes, so you can move from wireframe to high-fidelity prototype in a single afternoon. The file is organized with clear page names, reusable component properties, and a documented type and color scale.",
    tags: ["dashboard", "figma", "saas", "admin", "design system"],
    software: ["Figma"],
    assetType: "Figma UI Kit",
    fileType: "FIG",
    sizeMb: 48,
    regularPrice: 3200,
    discountPrice: 2490,
    salesCount: 840,
    ratingAverage: 4.9,
    ratingCount: 184,
  },
  {
    slug: "launchpad-landing-page-templates",
    name: "Launchpad Landing Page Templates",
    seller: "studioKotha",
    categorySlug: "ui-kits-templates",
    shortDescription:
      "Twelve conversion-focused Figma landing page layouts for SaaS and product launches.",
    fullDescription:
      "Launchpad gives you twelve complete landing page layouts designed around real conversion goals: waitlists, free trials, demo bookings, feature launches, and app downloads. Each layout includes hero options, social proof strips, feature grids, pricing tables, FAQs, and footer variations.\n\nAll sections use auto-layout and shared styles, so swapping your brand colors and copy takes minutes. The pack also includes a simple component library, responsive breakpoints for desktop and mobile, and a short written guide on adapting the pages to your product story.",
    tags: ["landing page", "figma", "startup", "conversion", "template"],
    software: ["Figma"],
    assetType: "Landing Page Kit",
    fileType: "FIG",
    sizeMb: 62,
    regularPrice: 2800,
    discountPrice: 1990,
    salesCount: 640,
    ratingAverage: 4.8,
    ratingCount: 88,
  },
  {
    slug: "orbit-mobile-banking-ui-kit",
    name: "Orbit Mobile Banking UI Kit",
    seller: "studioKotha",
    categorySlug: "ui-kits-templates",
    shortDescription:
      "A fintech-ready mobile UI kit with 90+ screens for wallets, cards, transfers, and insights.",
    fullDescription:
      "Orbit covers the full mobile banking journey, from onboarding and KYC to card controls, instant transfers, spending insights, and support chat. The kit contains 90+ high-fidelity screens in a clean, trustworthy visual style with carefully considered data density.\n\nBuilt with reusable Figma components, variables, and sensible variants, Orbit is easy to rebrand and extend. You will also find empty states, loading skeletons, error messages, and a compact icon set so your prototypes feel like a real product.",
    tags: ["fintech", "mobile app", "wallet", "figma", "banking"],
    software: ["Figma"],
    assetType: "Mobile UI Kit",
    fileType: "FIG",
    sizeMb: 86,
    regularPrice: 3600,
    discountPrice: 2890,
    salesCount: 412,
    ratingAverage: 4.8,
    ratingCount: 73,
  },
  {
    slug: "aurora-design-system-for-saas",
    name: "Aurora Design System for SaaS",
    seller: "studioKotha",
    categorySlug: "ui-kits-templates",
    shortDescription:
      "A token-driven design system with components, patterns, and documentation for scaling teams.",
    fullDescription:
      "Aurora is a foundation for product teams who want consistency without slowing down. It pairs a complete Figma component library with design tokens for color, spacing, radius, elevation, and typography, plus documentation pages you can hand to new designers on day one.\n\nThe system includes 60+ components with every interaction state, a marketing page kit that shares the same tokens, and practical usage notes for accessibility and responsive behavior. Update a variable once and every component follows.",
    tags: ["design system", "tokens", "components", "saas", "figma"],
    software: ["Figma"],
    assetType: "Design System Kit",
    fileType: "FIG",
    sizeMb: 74,
    regularPrice: 4200,
    discountPrice: null,
    salesCount: 356,
    ratingAverage: 4.9,
    ratingCount: 61,
  },

  // Graphics & Illustrations
  {
    slug: "glyphflow-icon-library",
    name: "Glyphflow Icon Library",
    seller: "pixelAndPencil",
    categorySlug: "graphics-illustrations",
    shortDescription:
      "1,400 consistent SVG icons across 48 categories, ready for web and product UI.",
    fullDescription:
      "Glyphflow is a carefully drawn icon library with 1,400 pixel-perfect icons spanning 48 everyday categories, from navigation and commerce to files, media, and weather. Every icon shares the same 24px grid, stroke weight, and corner rhythm so your interface stays visually calm.\n\nYou receive individual SVG files, a ready-to-use Figma component library with variants, and an icon font for legacy projects. Icons are provided in outline and solid styles, with search-friendly names that make finding the right glyph effortless.",
    tags: ["icons", "svg", "vector", "ui", "line icons"],
    software: ["Figma", "Adobe Illustrator"],
    assetType: "Icon Pack",
    fileType: "ZIP",
    sizeMb: 14,
    regularPrice: 1200,
    discountPrice: 890,
    salesCount: 1480,
    ratingAverage: 4.9,
    ratingCount: 212,
  },
  {
    slug: "midnight-city-illustration-pack",
    name: "Midnight City Illustration Pack",
    seller: "pixelAndPencil",
    categorySlug: "graphics-illustrations",
    shortDescription:
      "30 moody neon city scenes for editorial layouts, landing pages, and brand storytelling.",
    fullDescription:
      "Bring atmosphere to your next landing page or article with 30 original night-time city illustrations. Each scene is built from clean vector shapes with a restrained neon palette, soft gradients, and plenty of copy space for headlines or product screens.\n\nThe pack includes 16:9, 4:5, and 1:1 crops for web and social use, along with layered source files so you can recolor scenes or hide elements. Use them for blog headers, onboarding screens, case studies, or event promos.",
    tags: ["illustration", "city", "neon", "vector", "editorial"],
    software: ["Adobe Illustrator", "Procreate"],
    assetType: "Illustration Pack",
    fileType: "ZIP",
    sizeMb: 210,
    regularPrice: 1900,
    discountPrice: 1490,
    salesCount: 530,
    ratingAverage: 4.8,
    ratingCount: 96,
  },
  {
    slug: "hand-drawn-texture-pattern-kit",
    name: "Hand-drawn Texture & Pattern Kit",
    seller: "pixelAndPencil",
    categorySlug: "graphics-illustrations",
    shortDescription:
      "120 seamless patterns and organic textures for packaging, brands, and backgrounds.",
    fullDescription:
      "Add warmth and character to brand projects with 120 hand-drawn patterns and textures. The set includes organic dots, cross-hatching, brush marks, paper grain, torn-paper edges, and playful geometric repeats, all carefully cleaned up for digital use.\n\nPatterns are provided as seamless tiles in SVG and PNG formats, and textures ship as high-resolution transparent overlays. Use them on packaging, social posts, presentation covers, or website backgrounds without worrying about visible seams.",
    tags: ["patterns", "textures", "seamless", "branding", "background"],
    software: ["Adobe Illustrator", "Adobe Photoshop"],
    assetType: "Pattern Pack",
    fileType: "ZIP",
    sizeMb: 380,
    regularPrice: 1400,
    discountPrice: null,
    salesCount: 287,
    ratingAverage: 4.7,
    ratingCount: 44,
  },
  {
    slug: "isometric-tech-illustration-set",
    name: "Isometric Tech Illustration Set",
    seller: "pixelAndPencil",
    categorySlug: "graphics-illustrations",
    shortDescription:
      "48 isometric SaaS scenes covering analytics, security, automation, and teamwork.",
    fullDescription:
      "Explain complex products clearly with 48 isometric illustrations covering analytics, cloud infrastructure, security, payments, automation, and remote collaboration. Each scene uses a consistent perspective, friendly shapes, and a flexible color system that adapts to your brand palette.\n\nAll illustrations ship as editable vector files with grouped layers, plus PNG exports at 2x and 3x for quick use in slides and web pages. A monochrome set is included for subtle section backgrounds.",
    tags: ["isometric", "tech", "saas", "illustration", "vector"],
    software: ["Adobe Illustrator"],
    assetType: "Illustration Set",
    fileType: "ZIP",
    sizeMb: 120,
    regularPrice: 2200,
    discountPrice: 1690,
    salesCount: 395,
    ratingAverage: 4.8,
    ratingCount: 70,
  },

  // Fonts & Typography
  {
    slug: "editorial-display-font-duo",
    name: "Editorial Display Font Duo",
    seller: "typecha",
    categorySlug: "fonts-typography",
    shortDescription:
      "A confident serif display face paired with a sharp italic for covers and campaigns.",
    fullDescription:
      "Editorial Display is a high-contrast serif family designed for big, memorable headlines. The duo pairs a stately roman with a lively, sharply cut italic that brings energy to magazine covers, campaign titles, and hero sections.\n\nThe family includes six weights in roman and italic, expanded Latin language support, and a set of practical ligatures and alternates. Use it for editorial layouts, event posters, and premium brand identities that need a point of view.",
    tags: ["font", "display", "serif", "italic", "editorial"],
    software: ["Figma", "Adobe Illustrator"],
    assetType: "Font Duo",
    fileType: "ZIP",
    sizeMb: 8,
    regularPrice: 1200,
    discountPrice: null,
    salesCount: 510,
    ratingAverage: 4.8,
    ratingCount: 54,
  },
  {
    slug: "mono-grid-coding-font-family",
    name: "Mono Grid Coding Font Family",
    seller: "typecha",
    categorySlug: "fonts-typography",
    shortDescription:
      "A clear monospace family with coding ligatures and seven carefully balanced weights.",
    fullDescription:
      "Mono Grid is a workhorse programming font built for long sessions in the editor. Character shapes are distinct and easy to scan, punctuation is generously spaced, and the optional coding ligatures turn common operators into clean, readable glyphs.\n\nThe family includes seven weights with matching italics, a variable font, and powerline symbols for terminal prompts. Tested in popular editors on high-DPI and standard displays, it keeps code comfortable from 11px to 24px.",
    tags: ["monospace", "coding", "ligatures", "font", "developer"],
    software: ["VS Code", "Figma"],
    assetType: "Font Family",
    fileType: "ZIP",
    sizeMb: 6,
    regularPrice: 990,
    discountPrice: 740,
    salesCount: 446,
    ratingAverage: 4.9,
    ratingCount: 63,
  },
  {
    slug: "bengali-modern-type-collection",
    name: "Bengali Modern Type Collection",
    seller: "typecha",
    categorySlug: "fonts-typography",
    shortDescription:
      "Four contemporary Bengali typefaces crafted for bilingual brands, posters, and digital products.",
    fullDescription:
      "Bengali Modern is a collection of four original typefaces that bring contemporary character to Bengali typography. The set covers a bold display face for posters, a friendly rounded style for consumer brands, a refined text family for editorial reading, and a compact UI weight for interfaces.\n\nEach typeface includes Latin companion glyphs so bilingual layouts feel balanced, along with conjunct-aware shaping and careful matra spacing. Ideal for cultural brands, publishing, event identities, and apps serving Bengali-speaking audiences.",
    tags: ["bengali", "typography", "font", "bilingual", "display"],
    software: ["Adobe Illustrator", "Figma"],
    assetType: "Type Collection",
    fileType: "ZIP",
    sizeMb: 22,
    regularPrice: 1800,
    discountPrice: 1290,
    salesCount: 318,
    ratingAverage: 4.9,
    ratingCount: 47,
  },

  // Photoshop & Design Assets
  {
    slug: "mono-device-mockup-pack",
    name: "Mono Device Mockup Pack",
    seller: "renderRoom",
    categorySlug: "photoshop-design-assets",
    shortDescription:
      "Clean phone, tablet, and desktop mockups with smart layers for fast, realistic previews.",
    fullDescription:
      "Present your app or website in seconds with a pack of 36 clean device mockups. The set covers modern phones, tablets, laptops, and desktop displays in front-facing, angled, and floating arrangements, all lit with soft studio highlights.\n\nEvery mockup uses embedded smart objects, editable background colors, and adjustable shadow layers, so your screens update instantly without losing quality. Files are organized by orientation and ready for both light and dark brand palettes.",
    tags: ["mockup", "device", "photoshop", "presentation", "app"],
    software: ["Adobe Photoshop"],
    assetType: "Mockup Pack",
    fileType: "PSD",
    sizeMb: 240,
    regularPrice: 1800,
    discountPrice: 1450,
    salesCount: 760,
    ratingAverage: 4.9,
    ratingCount: 67,
  },
  {
    slug: "studio-branding-mockup-bundle",
    name: "Studio Branding Mockup Bundle",
    seller: "renderRoom",
    categorySlug: "photoshop-design-assets",
    shortDescription:
      "42 realistic branding mockups for stationery, packaging, signage, and social kits.",
    fullDescription:
      "Show off a complete identity with 42 studio-quality branding mockups. The bundle includes business cards, letterheads, folders, mailers, packaging boxes, tote bags, phone cases, storefront signage, and social media frames, each photographed-style scene built with editable smart objects.\n\nAll 42 scenes are 4500px wide with separate shadow, highlight, and background layers. Swap in your artwork once, adjust the scene tone to match your palette, and export web-ready images in minutes.",
    tags: ["branding", "mockup", "stationery", "packaging", "photoshop"],
    software: ["Adobe Photoshop"],
    assetType: "Branding Mockup",
    fileType: "PSD",
    sizeMb: 420,
    regularPrice: 2600,
    discountPrice: 1990,
    salesCount: 342,
    ratingAverage: 4.8,
    ratingCount: 59,
  },
  {
    slug: "cinematic-light-leak-grain-overlays",
    name: "Cinematic Light Leak & Grain Overlays",
    seller: "renderRoom",
    categorySlug: "photoshop-design-assets",
    shortDescription:
      "80 film-inspired light leaks, dust textures, and grain overlays for photos and video frames.",
    fullDescription:
      "Give photos and video stills a warm analog finish with 80 hand-crafted overlays. The collection includes soft light leaks, golden hour flares, subtle film grain, dust specks, and paper textures, each captured and refined at high resolution.\n\nOverlays are supplied as transparent PNGs and Photoshop-ready layered files with blend modes already set to Screen or Soft Light. Stack them, lower the opacity, or mask them to taste for editorial portraits, thumbnails, and title cards.",
    tags: ["overlays", "light leak", "grain", "photo", "film"],
    software: ["Adobe Photoshop", "Lightroom"],
    assetType: "Photo Overlay Pack",
    fileType: "PSD",
    sizeMb: 560,
    regularPrice: 1300,
    discountPrice: 950,
    salesCount: 612,
    ratingAverage: 4.7,
    ratingCount: 81,
  },

  // E-books & Guides
  {
    slug: "freelance-launch-playbook",
    name: "The Freelance Launch Playbook",
    seller: "tasniaWorks",
    categorySlug: "ebooks-guides",
    shortDescription:
      "A practical 120-page guide to pricing, finding clients, and running a calm freelance business.",
    fullDescription:
      "The Freelance Launch Playbook is a no-fluff field guide for designers, developers, and writers going independent. It walks through positioning, portfolio basics, pricing conversations, proposals, contracts, and a simple weekly routine for finding steady work.\n\nInside you will find 120 pages of clear advice, 18 reusable templates, real proposal examples, and a 30-day launch checklist. Written from years of freelance practice, it focuses on sustainable systems instead of hustle culture.",
    tags: ["freelance", "business", "pricing", "clients", "guide"],
    software: ["Notion", "Adobe Acrobat"],
    assetType: "E-book",
    fileType: "PDF",
    sizeMb: 18,
    regularPrice: 850,
    discountPrice: 590,
    salesCount: 925,
    ratingAverage: 4.8,
    ratingCount: 132,
  },
  {
    slug: "notion-productivity-os",
    name: "Notion Productivity OS",
    seller: "tasniaWorks",
    categorySlug: "ebooks-guides",
    shortDescription:
      "A calm Notion workspace for planning projects, clients, and weekly reviews in one place.",
    fullDescription:
      "Notion Productivity OS is a connected workspace that keeps projects, tasks, clients, notes, and weekly reviews in one calm place. Dashboards roll up what matters today, while linked databases handle deadlines, invoices, and meeting notes without duplicate entry.\n\nThe download includes a 30-page setup guide, a duplicate-ready template link, and short videos explaining how to adapt each area to your own workflow. Start with the simple daily view and grow into the full system at your own pace.",
    tags: ["notion", "productivity", "planner", "template", "workflow"],
    software: ["Notion"],
    assetType: "Notion Template & Guide",
    fileType: "PDF",
    sizeMb: 26,
    regularPrice: 990,
    discountPrice: 690,
    salesCount: 720,
    ratingAverage: 4.7,
    ratingCount: 121,
  },
  {
    slug: "ui-design-fundamentals-field-guide",
    name: "UI Design Fundamentals Field Guide",
    seller: "tasniaWorks",
    categorySlug: "ebooks-guides",
    shortDescription:
      "An illustrated handbook covering layout, type, color, spacing, and interaction basics.",
    fullDescription:
      "Build a stronger eye for interface design with this illustrated field guide. Each chapter breaks down a core topic, including grid and layout, typographic hierarchy, color systems, spacing rhythm, visual feedback, and accessibility, using clear before-and-after examples.\n\nDesigned for new designers and self-taught developers, the book keeps theory short and practical. You will finish with a checklist you can run against any screen, plus small exercises to sharpen your judgment on real projects.",
    tags: ["ui design", "fundamentals", "typography", "color", "ebook"],
    software: ["Figma", "Apple Books"],
    assetType: "E-book",
    fileType: "EPUB",
    sizeMb: 32,
    regularPrice: 1100,
    discountPrice: null,
    salesCount: 408,
    ratingAverage: 4.8,
    ratingCount: 58,
  },

  // Music & Audio
  {
    slug: "loopwave-audio-toolkit",
    name: "Loopwave Audio Toolkit",
    seller: "soundfolio",
    categorySlug: "music-audio",
    shortDescription:
      "Royalty-free loops, textures, and mix presets for podcasts and product videos.",
    fullDescription:
      "Loopwave is an all-round audio toolbox for creators who publish podcasts, product videos, and tutorials. It includes 450 tempo-labelled music loops, 120 tactile sound effects, 30 ambience beds, and 25 mix presets for cleaning up voice recordings.\n\nEvery file is recorded and mixed at 48kHz / 24-bit WAV, with key and BPM noted in the file names. The loops are organized into song-starter folders so you can assemble a polished backing track in minutes, and everything is cleared for commercial use.",
    tags: ["loops", "podcast", "sound design", "music", "royalty free"],
    software: ["Ableton Live", "Logic Pro"],
    assetType: "Audio Toolkit",
    fileType: "MP3",
    sizeMb: 300,
    regularPrice: 1350,
    discountPrice: null,
    salesCount: 430,
    ratingAverage: 4.7,
    ratingCount: 38,
  },
  {
    slug: "lofi-study-beats-vol-2",
    name: "Lofi Study Beats Vol. 2",
    seller: "soundfolio",
    categorySlug: "music-audio",
    shortDescription:
      "Twenty warm, dusty instrumental tracks for streams, study sessions, and cozy brand videos.",
    fullDescription:
      "Vol. 2 brings twenty new lofi instrumentals built around mellow keys, soft vinyl crackle, and unhurried drum grooves. Each track has a relaxed intro and outro, making it easy to loop in streams, study playlists, or background sound for product demos.\n\nTracks are delivered as mastered MP3s with full instrumentals and clean edits, plus 15-second and 30-second cutdowns for social clips. The pack is royalty-free for commercial and personal projects.",
    tags: ["lofi", "beats", "study", "chill", "music"],
    software: ["FL Studio", "Logic Pro"],
    assetType: "Music Pack",
    fileType: "MP3",
    sizeMb: 180,
    regularPrice: 950,
    discountPrice: 690,
    salesCount: 688,
    ratingAverage: 4.8,
    ratingCount: 104,
  },
  {
    slug: "cinematic-trailer-sound-effects",
    name: "Cinematic Trailer Sound Effects",
    seller: "soundfolio",
    categorySlug: "music-audio",
    shortDescription:
      "A 420-effect library of risers, hits, whooshes, and atmospheres for trailers and promos.",
    fullDescription:
      "Build real momentum in your next promo with a focused library of 420 cinematic sound effects. The collection covers tension risers, sub drops, braams, impact hits, whooshes, reverse swells, and dark ambience beds, recorded and processed in wide stereo.\n\nFiles are tagged by mood, length, and intensity so you can find the right accent quickly in any editor. High-sample-rate WAV masters are included alongside lightweight MP3 previews, all cleared for YouTube, client work, and broadcast-friendly projects.",
    tags: ["sound effects", "cinematic", "trailer", "sfx", "audio"],
    software: ["Pro Tools", "Adobe Premiere Pro"],
    assetType: "SFX Library",
    fileType: "MP3",
    sizeMb: 640,
    regularPrice: 2100,
    discountPrice: 1590,
    salesCount: 375,
    ratingAverage: 4.9,
    ratingCount: 52,
  },
  {
    slug: "ambient-synth-presets-for-serum",
    name: "Ambient Synth Presets for Serum",
    seller: "soundfolio",
    categorySlug: "music-audio",
    shortDescription:
      "Eighty lush pads, evolving textures, and cinematic keys for Serum with macro controls.",
    fullDescription:
      "Explore wide, evolving soundscapes with 80 hand-programmed Serum presets. The pack leans into warm analog pads, glassy bells, moving textures, and deep cinematic keys, with every preset mapped to four macros so sounds stay playable and expressive.\n\nYou also receive custom wavetables, 24 looped phrase MIDI files, and a short walkthrough showing how the sounds are built. Compatible with recent Serum versions and suitable for ambient, electronica, game scores, and film work.",
    tags: ["serum", "synth", "presets", "ambient", "sound design"],
    software: ["Serum", "Ableton Live"],
    assetType: "Synth Preset Pack",
    fileType: "ZIP",
    sizeMb: 45,
    regularPrice: 1500,
    discountPrice: 1090,
    salesCount: 264,
    ratingAverage: 4.7,
    ratingCount: 31,
  },

  // Video & Motion
  {
    slug: "kinetic-typography-titles-pack",
    name: "Kinetic Typography Titles Pack",
    seller: "renderRoom",
    categorySlug: "video-motion",
    shortDescription:
      "60 animated title sequences and lower thirds with editable text and color controls.",
    fullDescription:
      "Make every intro feel intentional with 60 kinetic typography titles built for After Effects. The pack covers bold openers, minimal lower thirds, chapter cards, quote reveals, and callout labels, each animated with smooth timing and clean easing.\n\nText and colors are driven by essential controls, so you can match your brand in seconds. Previews are included for every sequence, and files are organized into clearly named folders with a PDF guide covering fonts and customization tips.",
    tags: ["after effects", "titles", "typography", "motion", "intro"],
    software: ["Adobe After Effects", "Adobe Premiere Pro"],
    assetType: "Motion Graphics Pack",
    fileType: "MP4",
    sizeMb: 420,
    regularPrice: 1600,
    discountPrice: 1190,
    salesCount: 545,
    ratingAverage: 4.8,
    ratingCount: 74,
  },
  {
    slug: "product-launch-video-templates",
    name: "Product Launch Video Templates",
    seller: "renderRoom",
    categorySlug: "video-motion",
    shortDescription:
      "Twelve polished promo video templates for app launches, feature drops, and crowdfunding.",
    fullDescription:
      "Announce something new with twelve ready-to-edit promo templates for Premiere Pro and After Effects. Each template includes a complete story structure: hook, problem, product reveal, feature highlights, social proof, and call to action, with space for your own screen recordings.\n\nThe projects use clean transitions, subtle 3D camera moves, and automatically adjusting text layers. Replace the media placeholders, update the brand colors, and export in vertical, square, or widescreen formats from the same timeline.",
    tags: ["video template", "launch", "promo", "premiere", "motion"],
    software: ["Adobe Premiere Pro", "Adobe After Effects"],
    assetType: "Video Template Pack",
    fileType: "MP4",
    sizeMb: 680,
    regularPrice: 2400,
    discountPrice: 1790,
    salesCount: 388,
    ratingAverage: 4.8,
    ratingCount: 62,
  },
  {
    slug: "3d-abstract-loops-background-pack",
    name: "3D Abstract Loops Background Pack",
    seller: "renderRoom",
    categorySlug: "video-motion",
    shortDescription:
      "Thirty seamless 4K motion backgrounds featuring soft gradients, glass, and floating shapes.",
    fullDescription:
      "Add depth to presentations, websites, and event screens with thirty seamless 3D loop backgrounds. The collection features softly lit glass forms, flowing gradient ribbons, floating spheres, and gentle particle drifts, all rendered at 4K and designed to loop without a visible seam.\n\nEvery clip is delivered as a high-quality MP4 with ten-second and thirty-second versions. Use them behind titles, on live event screens, or as hero backgrounds on landing pages.",
    tags: ["3d loop", "background", "motion", "abstract", "video"],
    software: ["Blender", "After Effects"],
    assetType: "Motion Background Pack",
    fileType: "MP4",
    sizeMb: 850,
    regularPrice: 1900,
    discountPrice: null,
    salesCount: 460,
    ratingAverage: 4.9,
    ratingCount: 69,
  },
  {
    slug: "social-media-motion-toolkit",
    name: "Social Media Motion Toolkit",
    seller: "renderRoom",
    categorySlug: "video-motion",
    shortDescription:
      "90 ready-to-post reels, story, and carousel animations sized for every major platform.",
    fullDescription:
      "Create a week of polished social content in an afternoon with 90 motion templates for Reels, Stories, Shorts, and carousel posts. The toolkit includes text hooks, product callouts, before-and-after frames, testimonial layouts, and animated stat cards, all designed to stop the scroll.\n\nProjects are grouped by platform and aspect ratio with editable text, colors, and media placeholders. A quick-start guide walks through swapping your clips and exporting for each channel, no advanced motion skills required.",
    tags: ["social media", "reels", "motion", "template", "creator"],
    software: ["After Effects", "CapCut"],
    assetType: "Motion Toolkit",
    fileType: "MP4",
    sizeMb: 310,
    regularPrice: 1450,
    discountPrice: 990,
    salesCount: 802,
    ratingAverage: 4.7,
    ratingCount: 113,
  },

  // 3D Models & Assets
  {
    slug: "orbit-abstract-3d-shape-pack",
    name: "Orbit Abstract 3D Shape Pack",
    seller: "renderRoom",
    categorySlug: "3d-models-assets",
    shortDescription:
      "Sixty abstract 3D shapes with editable source files and ready-to-use studio renders.",
    fullDescription:
      "Orbit is a collection of 60 abstract 3D shapes built for modern brand visuals and hero sections. The set includes twisted rings, soft blobs, stacked arches, faceted orbs, and flowing ribbons, each finished with a balanced studio lighting setup.\n\nYou receive Blender source files with clean topology and organized materials, plus transparent PNG renders and looping turntable previews. Recolor, reshape, or drop them straight into landing pages, decks, and social posts.",
    tags: ["3d", "abstract", "shapes", "blender", "render"],
    software: ["Blender", "Cinema 4D"],
    assetType: "3D Asset Pack",
    fileType: "ZIP",
    sizeMb: 335,
    regularPrice: 1750,
    discountPrice: null,
    salesCount: 1310,
    ratingAverage: 4.8,
    ratingCount: 143,
  },
  {
    slug: "isometric-smart-home-3d-scenes",
    name: "Isometric Smart Home 3D Scenes",
    seller: "renderRoom",
    categorySlug: "3d-models-assets",
    shortDescription:
      "Twelve detailed isometric rooms and device scenes for IoT and smart-home storytelling.",
    fullDescription:
      "Tell a smart-home story at a glance with twelve detailed isometric scenes. Each scene shows a different room or moment, from a connected living room and secure front door to a voice-controlled kitchen and energy dashboard, with individual props you can rearrange.\n\nScenes come as Blender files with linked materials and a consistent palette, alongside high-resolution transparent renders. They are ideal for product pages, investor decks, explainer videos, and IoT app onboarding.",
    tags: ["3d", "isometric", "smart home", "scenes", "blender"],
    software: ["Blender"],
    assetType: "3D Scene Pack",
    fileType: "ZIP",
    sizeMb: 520,
    regularPrice: 2900,
    discountPrice: 2290,
    salesCount: 286,
    ratingAverage: 4.8,
    ratingCount: 48,
  },
  {
    slug: "realistic-product-render-kit",
    name: "Realistic Product Render Kit",
    seller: "renderRoom",
    categorySlug: "3d-models-assets",
    shortDescription:
      "Twelve studio lighting scenes and 40 materials for photorealistic product renders in Blender.",
    fullDescription:
      "Turn simple models into premium product shots with twelve ready-made studio lighting scenes. The kit covers softbox, dramatic rim light, glass pedestal, floating podium, and lifestyle table setups, each with tested camera angles and a clean backdrop.\n\nYou also get 40 procedural materials including brushed metal, frosted glass, matte plastic, marble, and soft-touch fabric, along with a lighting cheat sheet. Built for Cycles with Eevee-friendly alternatives, the scenes scale to any product shape.",
    tags: ["3d", "product render", "studio lighting", "blender", "materials"],
    software: ["Blender", "Cinema 4D"],
    assetType: "3D Render Kit",
    fileType: "ZIP",
    sizeMb: 610,
    regularPrice: 3200,
    discountPrice: 2490,
    salesCount: 354,
    ratingAverage: 4.9,
    ratingCount: 57,
  },
  {
    slug: "low-poly-city-builder-asset-pack",
    name: "Low-Poly City Builder Asset Pack",
    seller: "renderRoom",
    categorySlug: "3d-models-assets",
    shortDescription:
      "220 modular low-poly buildings, props, and vehicles for game prototypes and city scenes.",
    fullDescription:
      "Kick-start your next game or visualization with 220 modular low-poly assets. The pack includes residential and commercial buildings, road tiles, street furniture, trees, vehicles, and small props, all built on a consistent grid so pieces snap together cleanly.\n\nEvery asset has clean topology, simple UVs, and a compact shared texture atlas. Files are provided in Blender, FBX, and GLB formats with a demo scene, making the pack ready for Unity, Unreal, Godot, or web-based 3D experiences.",
    tags: ["low poly", "city", "game assets", "3d", "unity"],
    software: ["Blender", "Unity"],
    assetType: "Game Asset Pack",
    fileType: "ZIP",
    sizeMb: 240,
    regularPrice: 1800,
    discountPrice: 1390,
    salesCount: 472,
    ratingAverage: 4.7,
    ratingCount: 66,
  },

  // Presentations
  {
    slug: "venture-pitch-deck-template",
    name: "Venture Pitch Deck Template",
    seller: "tasniaWorks",
    categorySlug: "presentations",
    shortDescription:
      "A 32-slide investor pitch deck with clear narrative flow and editable charts.",
    fullDescription:
      "Tell your startup story with confidence using a 32-slide pitch deck designed around how investors actually read. The template covers problem, insight, solution, market, product, traction, business model, competition, team, financials, and the ask, with concise prompts for each slide.\n\nEvery chart and table is editable, and layouts come in PowerPoint, Google Slides, and Figma versions. Swap the sample content for your own metrics, apply your brand colors, and you have a polished deck ready for the next partner meeting.",
    tags: ["pitch deck", "startup", "presentation", "investor", "slides"],
    software: ["PowerPoint", "Google Slides", "Figma"],
    assetType: "Pitch Deck Template",
    fileType: "ZIP",
    sizeMb: 28,
    regularPrice: 1500,
    discountPrice: 1090,
    salesCount: 563,
    ratingAverage: 4.8,
    ratingCount: 77,
  },
  {
    slug: "minimal-agency-portfolio-deck",
    name: "Minimal Agency Portfolio Deck",
    seller: "tasniaWorks",
    categorySlug: "presentations",
    shortDescription:
      "A restrained 40-slide portfolio and capabilities deck for studios and freelancers.",
    fullDescription:
      "Win better clients with a portfolio deck that lets the work speak first. This 40-slide template balances generous whitespace with flexible case study layouts, team pages, service overviews, process diagrams, and pricing slides, all in a calm editorial style.\n\nShips in PowerPoint, Keynote, and Figma with editable vector shapes and image masks. Duplicate the layouts you need, drop in project screenshots, and keep your studio name front and center.",
    tags: ["portfolio", "agency", "presentation", "minimal", "slides"],
    software: ["PowerPoint", "Keynote", "Figma"],
    assetType: "Presentation Template",
    fileType: "ZIP",
    sizeMb: 22,
    regularPrice: 1200,
    discountPrice: null,
    salesCount: 298,
    ratingAverage: 4.7,
    ratingCount: 41,
  },
  {
    slug: "quarterly-business-review-slides",
    name: "Quarterly Business Review Slides",
    seller: "tasniaWorks",
    categorySlug: "presentations",
    shortDescription:
      "A clean 26-slide QBR pack with data charts, scorecards, and next-quarter planning pages.",
    fullDescription:
      "Make quarterly reviews faster to prepare and easier to follow. This 26-slide pack includes executive summary, KPI scorecards, revenue and pipeline charts, wins and risks, customer insights, and next-quarter roadmap layouts, all built with clear hierarchy.\n\nCharts use native editable data so you can paste in your own numbers, and color themes update the whole deck at once. Available for PowerPoint and Google Slides with a short slide-by-slide presenter guide.",
    tags: ["business", "report", "slides", "charts", "presentation"],
    software: ["PowerPoint", "Google Slides"],
    assetType: "Slide Template",
    fileType: "ZIP",
    sizeMb: 19,
    regularPrice: 1100,
    discountPrice: 790,
    salesCount: 411,
    ratingAverage: 4.7,
    ratingCount: 53,
  },

  // Code & Web Templates
  {
    slug: "saas-starter-code-kit",
    name: "SaaS Starter Code Kit",
    seller: "byteBazaar",
    categorySlug: "code-web-templates",
    shortDescription:
      "A typed Next.js starter with auth-ready routes, billing stubs, and clean documentation.",
    fullDescription:
      "Skip the repetitive setup and start building your product. The SaaS Starter Code Kit is a typed Next.js codebase with a marketing site, authentication-ready routes, protected dashboard shell, billing stubs, email helpers, and a component library wired to a clean design system.\n\nEverything is documented in a practical README with environment setup, folder conventions, and deployment notes. Code is organized by feature, fully typed, and easy to trim down if you do not need every module.",
    tags: ["saas", "nextjs", "typescript", "starter", "auth"],
    software: ["Next.js", "TypeScript", "Tailwind CSS"],
    assetType: "Code Starter Kit",
    fileType: "ZIP",
    sizeMb: 86,
    regularPrice: 3200,
    discountPrice: null,
    salesCount: 1180,
    ratingAverage: 4.9,
    ratingCount: 156,
  },
  {
    slug: "mern-ecommerce-boilerplate",
    name: "MERN E-commerce Boilerplate",
    seller: "byteBazaar",
    categorySlug: "code-web-templates",
    shortDescription:
      "A complete MongoDB, Express, React, and Node shop starter with admin dashboard and checkout.",
    fullDescription:
      "Launch an online store without starting from zero. This MERN boilerplate includes a responsive storefront, product search and filters, cart, checkout flow, order tracking, and a full admin dashboard for products, orders, and customers.\n\nThe codebase uses TypeScript on both ends, sensible validation, and a clean folder structure with shared types. Sample seed data and clear setup instructions get the app running locally in a few minutes, ready for your own payment and shipping integrations.",
    tags: ["mern", "ecommerce", "react", "node", "mongodb"],
    software: ["React", "Node.js", "MongoDB", "Express"],
    assetType: "Full-stack Template",
    fileType: "ZIP",
    sizeMb: 112,
    regularPrice: 3800,
    discountPrice: 2990,
    salesCount: 694,
    ratingAverage: 4.8,
    ratingCount: 97,
  },
  {
    slug: "portfolio-blog-nextjs-template",
    name: "Portfolio & Blog Next.js Template",
    seller: "byteBazaar",
    categorySlug: "code-web-templates",
    shortDescription:
      "A fast, content-first personal site with MDX writing, project pages, and dark mode.",
    fullDescription:
      "A personal site should be easy to update and pleasant to read. This Next.js template pairs a refined portfolio with a Markdown-powered blog, project case study layouts, an about page, and a contact form, all tuned for performance and accessibility.\n\nContent lives in simple MDX files with frontmatter, so publishing a post is as easy as adding a new file. The template includes dark mode, Open Graph image helpers, RSS, sitemap support, and clear docs for customizing colors and typography.",
    tags: ["portfolio", "nextjs", "blog", "mdx", "tailwind"],
    software: ["Next.js", "Tailwind CSS", "MDX"],
    assetType: "Website Template",
    fileType: "ZIP",
    sizeMb: 64,
    regularPrice: 2200,
    discountPrice: 1690,
    salesCount: 527,
    ratingAverage: 4.8,
    ratingCount: 84,
  },
  {
    slug: "laravel-booking-system-source-code",
    name: "Laravel Booking System Source Code",
    seller: "byteBazaar",
    categorySlug: "code-web-templates",
    shortDescription:
      "A full Laravel booking platform with calendars, availability rules, and admin management.",
    fullDescription:
      "Run appointments and rentals with a production-minded Laravel codebase. The system includes service and resource management, a clean booking calendar, availability rules, email-ready notifications, customer accounts, and an admin panel for schedules, bookings, and reports.\n\nBuilt with modern Laravel conventions, clear service classes, form requests, and seeders for a realistic demo. Setup is documented step by step, with notes for customizing time slots, deposit rules, and payment provider hooks.",
    tags: ["laravel", "booking", "php", "mysql", "admin dashboard"],
    software: ["Laravel", "PHP", "MySQL", "Tailwind CSS"],
    assetType: "Source Code Kit",
    fileType: "ZIP",
    sizeMb: 148,
    regularPrice: 3400,
    discountPrice: 2590,
    salesCount: 318,
    ratingAverage: 4.7,
    ratingCount: 55,
  },
];

function seedObjectId(value: string): ObjectId {
  return new ObjectId(
    createHash("sha1").update(value).digest("hex").slice(0, 24),
  );
}

function bdtToPoisha(amount: number): number {
  return Math.round(amount * 100);
}

function productImageUrl(slug: string, kind: "cover" | "preview-1" | "preview-2") {
  return `/images/products/seed/${slug}-${kind}.jpg`;
}

function placeholderBytes(fileType: ProductFileType, name: string): Buffer {
  if (fileType === "PDF") {
    return Buffer.from(
      `%PDF-1.4\n% PixelMart demo deliverable: ${name}\n%%EOF\n`,
      "utf8",
    );
  }

  if (fileType === "ZIP") {
    // Empty ZIP archive (end of central directory record).
    return Buffer.from([
      0x50, 0x4b, 0x05, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ]);
  }

  return Buffer.from(`PixelMart demo deliverable for ${name}\n`, "utf8");
}

const FILE_META: Record<ProductFileType, { ext: string; mime: string }> = {
  ZIP: { ext: "zip", mime: "application/zip" },
  PDF: { ext: "pdf", mime: "application/pdf" },
  PSD: { ext: "psd", mime: "image/vnd.adobe.photoshop" },
  FIG: { ext: "fig", mime: "application/octet-stream" },
  MP4: { ext: "mp4", mime: "video/mp4" },
  MP3: { ext: "mp3", mime: "audio/mpeg" },
  EPUB: { ext: "epub", mime: "application/epub+zip" },
};

async function seedProducts() {
  await connectToMongoDB();

  const users = db.collection("users");
  const categories = db.collection("categories");
  const products = db.collection<ProductDocument>("products");

  const admin = await users.findOne(
    { role: "admin", accountStatus: "active" },
    { projection: { _id: 1 } },
  );
  if (!admin) {
    throw new Error(
      "No active admin account found. Create the initial Admin account before seeding products.",
    );
  }
  const adminId = admin._id as ObjectId;

  const categoryDocs = await categories.find({ isActive: true }).toArray();
  const categoriesBySlug = new Map(
    categoryDocs.map((category) => [String(category.slug), category]),
  );

  const requiredSlugs = [...new Set(CATALOG.map((item) => item.categorySlug))];
  const missingSlugs = requiredSlugs.filter((slug) => !categoriesBySlug.has(slug));
  if (missingSlugs.length > 0) {
    throw new Error(
      `Missing categories: ${missingSlugs.join(", ")}. Run "npm run seed" first.`,
    );
  }

  const now = new Date();
  const seedSellerIds = new Set<ObjectId>();
  const sellerIdByKey = new Map<SellerKey, ObjectId>();

  for (const [key, seller] of Object.entries(SELLERS) as [
    SellerKey,
    SeedSeller,
  ][]) {
    const email = seller.email.toLowerCase();
    const existing = await users.findOne(
      { email },
      { projection: { _id: 1 } },
    );
    const sellerId =
      (existing?._id as ObjectId | undefined) ??
      seedObjectId(`pixelmart-seed-seller:${key}`);
    seedSellerIds.add(sellerId);
    sellerIdByKey.set(key, sellerId);

    await users.updateOne(
      { _id: sellerId },
      {
        $set: {
          name: seller.name,
          email,
          image: seller.avatarUrl,
          role: "seller",
          accountStatus: "active",
          sellerStatus: "active",
          phone: seller.phone,
          bio: seller.bio,
          sellerProfile: {
            storeName: seller.storeName,
            storeDescription: seller.storeDescription,
            contactEmail: email,
            contactPhone: seller.phone,
          },
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
          emailVerified: true,
        },
      },
      { upsert: true },
    );
  }

  // Existing sellers created before sellerStatus/sellerProfile existed still
  // need these fields to be visible in public discovery.
  const otherSellers = await users
    .find(
      {
        role: "seller",
        _id: { $nin: [...seedSellerIds] },
        $or: [
          { sellerStatus: { $exists: false } },
          { sellerProfile: { $exists: false } },
        ],
      },
      {
        projection: {
          _id: 1,
          name: 1,
          email: 1,
          sellerStatus: 1,
          sellerProfile: 1,
        },
      },
    )
    .toArray();

  for (const seller of otherSellers) {
    const updates: Record<string, unknown> = { updatedAt: now };
    if (
      seller.sellerStatus !== "active" &&
      seller.sellerStatus !== "suspended"
    ) {
      updates.sellerStatus = "active";
    }
    if (!seller.sellerProfile) {
      const name =
        typeof seller.name === "string" && seller.name.trim()
          ? seller.name.trim()
          : "PixelMart Seller";
      updates.sellerProfile = {
        storeName: name,
        storeDescription: "Independent digital creator on PixelMart.",
        contactEmail: typeof seller.email === "string" ? seller.email : null,
        contactPhone: null,
      };
    }
    await users.updateOne({ _id: seller._id }, { $set: updates });
  }

  const privateDir = path.join(
    process.cwd(),
    "storage",
    "private",
    "products",
  );
  await mkdir(privateDir, { recursive: true });

  const seenSlugs = new Set<string>();
  const bulkOps = [];

  for (const [index, seed] of CATALOG.entries()) {
    if (seenSlugs.has(seed.slug)) {
      throw new Error(`Duplicate product slug in catalog: ${seed.slug}`);
    }
    seenSlugs.add(seed.slug);

    const category = categoriesBySlug.get(seed.categorySlug);
    const sellerId = sellerIdByKey.get(seed.seller);
    if (!category || !sellerId) {
      throw new Error(`Catalog references unknown category or seller for ${seed.slug}`);
    }

    const meta = FILE_META[seed.fileType];
    const fileSizeBytes = Long.fromNumber(seed.sizeMb * 1024 * 1024);
    const regularPrice = bdtToPoisha(seed.regularPrice);
    const discountPrice =
      seed.discountPrice === null ? null : bdtToPoisha(seed.discountPrice);
    const effectivePrice = discountPrice ?? regularPrice;

    // Spread catalog approval dates across the last ~10 weeks so "newest"
    // and "recently added" sections have a natural mix of categories.
    const ageDays = 2 + ((index * 17) % CATALOG.length) * 2;
    const submittedAt = new Date(now.getTime() - ageDays * DAY_MS);
    const approvedAt = new Date(submittedAt.getTime() + 8 * 60 * 60 * 1000);

    const thumbnailUrl = productImageUrl(seed.slug, "cover");
    const previewImageUrls = [
      productImageUrl(seed.slug, "preview-1"),
      productImageUrl(seed.slug, "preview-2"),
    ];

    const content: ProductVersionContent = {
      name: seed.name,
      categoryId: category._id as ObjectId,
      shortDescription: seed.shortDescription,
      fullDescription: seed.fullDescription,
      thumbnailUrl,
      previewImageUrls,
      tags: seed.tags,
      software: seed.software,
      assetType: seed.assetType,
      fileType: seed.fileType,
      fileSizeBytes,
      regularPrice,
      discountPrice,
    };

    const storageKey = `products/seed-${seed.slug}.${meta.ext}`;
    const originalName = `${seed.slug}.${meta.ext}`;
    const filePath = path.join(privateDir, `seed-${seed.slug}.${meta.ext}`);

    const productId = seedObjectId(`pixelmart-seed-product:${seed.slug}`);
    const document: ProductDocument = {
      _id: productId,
      sellerId,
      categoryId: category._id as ObjectId,
      name: seed.name,
      shortDescription: seed.shortDescription,
      fullDescription: seed.fullDescription,
      thumbnailUrl,
      previewImageUrls,
      tags: seed.tags,
      software: seed.software,
      assetType: seed.assetType,
      fileType: seed.fileType,
      fileSizeBytes,
      regularPrice,
      discountPrice,
      effectivePrice,
      currency: "BDT",
      status: "approved",
      currentVersionNumber: 1,
      versions: [
        {
          versionNumber: 1,
          status: "approved",
          content,
          files: [
            {
              storageKey,
              originalName,
              mimeType: meta.mime,
              sizeBytes: fileSizeBytes,
            },
          ],
          changeSummary: "Initial release",
          submittedAt,
          reviewedBy: adminId,
          reviewedAt: approvedAt,
          rejectionReason: null,
          approvedAt,
          supersededAt: null,
        },
      ],
      moderationHistory: [
        { action: "submitted", actorId: sellerId, at: submittedAt },
        { action: "approved", actorId: adminId, at: approvedAt },
      ],
      rejectionReason: null,
      submittedAt,
      approvedAt,
      archivedAt: null,
      salesCount: seed.salesCount,
      ratingSummary: {
        average: seed.ratingAverage,
        count: seed.ratingCount,
      },
      createdAt: submittedAt,
      updatedAt: approvedAt,
    };

    bulkOps.push({
      replaceOne: {
        filter: { _id: productId },
        replacement: document,
        upsert: true,
      },
    });

    await writeFile(filePath, placeholderBytes(seed.fileType, seed.name));
  }

  const result = await products.bulkWrite(bulkOps);
  const totalApproved = await products.countDocuments({ status: "approved" });

  console.log(
    `Seeded ${CATALOG.length} approved products (${result.upsertedCount} inserted, ${result.modifiedCount} refreshed).`,
  );
  console.log(`Total approved products in database: ${totalApproved}`);
  console.log(
    `Sellers ready: ${CATALOG.length > 0 ? Object.keys(SELLERS).length : 0} creator stores`,
  );
}

try {
  await seedProducts();
} finally {
  await disconnectFromMongoDB();
}
