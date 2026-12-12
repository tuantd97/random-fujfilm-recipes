// Groups recipes by the maker of the film stock they emulate, for the brand filter.
// Derived from `emulates` (fujirecipes.io, thebostonfilm.com) or from the card labels (arpitphillips.com),
// so scraped data needs no changes.
import type { Recipe } from "@/lib/recipes";

/** Names live in the `Brands` messages, keyed by slug. */
export type Brand = { slug: string };

export const brands: Brand[] = ["kodak", "fujifilm", "cine", "ilford-harman", "other", "looks"].map(
  (slug) => ({ slug }),
);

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
  ["other", /agfa|polaroid|lucky|yes!star/i],
];

const ORIGIN_BRANDS: Record<string, string> = {
  Kodak: "kodak",
  Fujifilm: "fujifilm",
  Ilford: "ilford-harman",
};

export function brandSlugOf(recipe: Pick<Recipe, "slug" | "emulates" | "origin" | "kind">) {
  if (LOOK_SLUGS.has(recipe.slug)) return "looks";
  if (recipe.origin) {
    // arpitphillips.com: designed looks and artist series are styles, cinema stock is "cine".
    if (recipe.kind === "Designed look" || recipe.kind === "Artist series") return "looks";
    if (recipe.kind === "Cinema stock") return "cine";
    return ORIGIN_BRANDS[recipe.origin] ?? "looks";
  }
  const rule = RULES.find(([, pattern]) => pattern.test(recipe.emulates));
  // A newly scraped recipe that matches nothing still lands somewhere sensible.
  return rule?.[0] ?? (recipe.emulates ? "other" : "looks");
}

export function findBrand(slug: string | null | undefined) {
  return slug ? brands.find((b) => b.slug === slug) : undefined;
}
