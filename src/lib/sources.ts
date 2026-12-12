// Where the recipes come from. Names and descriptions live in the `Sources`
// messages, keyed by slug.
export type Source = { slug: SourceSlug; url: string };
export type SourceSlug = "fujirecipes" | "arpit-phillips" | "boston-film";

export const sources: Source[] = [
  { slug: "fujirecipes", url: "https://fujirecipes.io/recipes" },
  { slug: "arpit-phillips", url: "https://arpitphillips.com/recipes/" },
  { slug: "boston-film", url: "https://thebostonfilm.com/recipes/" },
];

export function findSource(slug: string | null | undefined) {
  return slug ? sources.find((s) => s.slug === slug) : undefined;
}

export function sourceHref(slug?: string) {
  return slug ? `/recipes/source/${slug}` : "/recipes";
}
