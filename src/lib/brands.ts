// Groups recipes by the maker of the film stock they emulate, for the
// "Recipes" submenu. Derived from `emulates`, so scraped data needs no changes.
import type { Recipe } from "@/lib/recipes";

export type Brand = { slug: string; name: string; description: string };

export const brands: Brand[] = [
  {
    slug: "kodak",
    name: "Kodak",
    description: "Mô phỏng các film Kodak: Portra, Gold, Ektar, Tri-X, Kodachrome…",
  },
  {
    slug: "fujifilm",
    name: "Fujifilm",
    description: "Mô phỏng các film của chính Fujifilm: Provia, Velvia, Superia, Pro 400H…",
  },
  {
    slug: "cine",
    name: "Cine",
    description: "Film điện ảnh: CineStill và Kodak Vision3.",
  },
  {
    slug: "ilford-harman",
    name: "Ilford & Harman",
    description: "Mô phỏng film Ilford và Harman.",
  },
  {
    slug: "other",
    name: "Hãng khác",
    description: "Các film khác như Agfa, Polaroid, Lucky.",
  },
  {
    slug: "looks",
    name: "Looks",
    description: "Recipe theo phong cách, không mô phỏng một cuộn film cụ thể.",
  },
];

// Recipes that describe a look rather than a film stock.
const LOOK_SLUGS = new Set([
  "provia-honest-daylight",
  "pro-neg-hi-editorial-portrait",
  "classic-chrome-overcast-moody",
  "eterna-overcast-rain",
  "eterna-bleach-bypass-gritty-cinematic",
  "astia-soft-skin-portrait",
]);

// First match wins: Vision3 is Kodak-made but belongs to "cine".
const RULES: [brand: string, pattern: RegExp][] = [
  ["cine", /cinestill|vision3/i],
  ["kodak", /kodak|tri-x|kodachrome|portra|ektar|ektachrome/i],
  ["fujifilm", /fujifilm|fujicolor|fujichrome|fortia|reala|velvia|provia|astia|superia|natura|pro 400h/i],
  ["ilford-harman", /ilford|harman/i],
  ["other", /agfa|polaroid|lucky/i],
];

export function brandSlugOf(recipe: Pick<Recipe, "slug" | "emulates">) {
  if (LOOK_SLUGS.has(recipe.slug)) return "looks";
  const rule = RULES.find(([, pattern]) => pattern.test(recipe.emulates));
  // A newly scraped recipe that matches nothing still lands somewhere sensible.
  return rule?.[0] ?? (recipe.emulates ? "other" : "looks");
}

export function findBrand(slug: string | null | undefined) {
  return slug ? brands.find((b) => b.slug === slug) : undefined;
}

export function brandHref(slug?: string) {
  return slug ? `/recipes/brand/${slug}` : "/recipes";
}
