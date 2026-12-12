import data from "@/data/recipes.json";
import arpitData from "@/data/arpit-recipes.json";
import arpitTags from "@/data/arpit-tags.json";
import bostonNotes from "@/data/boston-notes.json";
import bostonData from "@/data/boston-recipes.json";
import customData from "@/data/custom-recipes.json";
import sceneData from "@/data/scenes.json";
import tipsData from "@/data/tips.json";
import viData from "@/data/recipes.vi.json";
import { brandSlugOf } from "@/lib/brands";

export type RecipeSetting = {
  name: string;
  value: string;
};

export type Recipe = {
  slug: string;
  name: string;
  emulates: string;
  description: string;
  scenes: string[];
  /** Slugs of the fujirecipes.io scene categories this recipe belongs to. */
  categories: string[];
  settings: RecipeSetting[];
  cameras: string[];
  /** fujirecipes.io page, or for a custom recipe the review it was based on. */
  sourceUrl: string;
  /** Hand-made recipe from `custom-recipes.json`, not scraped from fujirecipes.io. */
  custom?: boolean;
  /** Slug from `sources`; recipes without one come from fujirecipes.io. */
  source?: string;
  /** arpitphillips.com card labels: whose film it is ("Kodak", "Original design"…). */
  origin?: string;
  /** arpitphillips.com card labels: "Colour negative", "Cinema stock", "Designed look"… */
  kind?: string;
};

export type Scene = {
  slug: string;
  name: string;
};

/** Hand-written shooting tips (our own words, not copied from the source), per language. */
export type RecipeTips = {
  bestFor: string;
  tips: string[];
  avoid?: string;
};

/**
 * Show the hand-made recipes from `custom-recipes.json` on the site. They are
 * hidden for now while the way they are made is reviewed; the data stays in
 * place, so set this back to `true` to bring them all back.
 */
export const SHOW_CUSTOM_RECIPES = false;

// The scene categories and tags of the arpitphillips.com recipes are our own assignment
// (`arpit-tags.json`), so that file survives `yarn scrape:arpit`.
const arpitRecipes: Recipe[] = arpitData.map((r) => ({
  ...r,
  ...arpitTags[r.slug as keyof typeof arpitTags],
}));

// thebostonfilm.com: only the settings are scraped, the rest is written by us. A newly
// scraped recipe has no notes yet; `yarn scrape:boston` lists which ones need them.
type Notes = Pick<Recipe, "description" | "categories" | "scenes">;
const notesBySlug: Record<string, Notes | undefined> = bostonNotes;
const NO_NOTES: Notes = { description: "", categories: [], scenes: [] };
const bostonRecipes: Recipe[] = bostonData.map((r) => ({
  ...r,
  ...(notesBySlug[r.slug] ?? NO_NOTES),
}));

// Custom recipes live in their own file because `yarn scrape` overwrites recipes.json.
export const recipes: Recipe[] = [
  ...data,
  ...arpitRecipes,
  ...bostonRecipes,
  ...(SHOW_CUSTOM_RECIPES ? customData : []),
];

/** Which website a recipe comes from: "fujirecipes", "arpit-phillips", "boston-film" or "custom". */
export function sourceOf(recipe: Pick<Recipe, "source" | "custom">) {
  return recipe.source ?? (recipe.custom ? "custom" : "fujirecipes");
}
export const scenes: Scene[] = sceneData;

const tips: Record<string, { en: RecipeTips; vi: RecipeTips } | undefined> = tipsData;

export function getTips(slug: string, locale: string): RecipeTips | undefined {
  return tips[slug]?.[locale === "vi" ? "vi" : "en"];
}

// Vietnamese text for the English fields of the data files, written in our own words.
const vi: Record<string, { description: string; emulates?: string } | undefined> = viData;

export function descriptionOf(recipe: Recipe, locale: string) {
  return (locale === "vi" && vi[recipe.slug]?.description) || recipe.description;
}

/** The film a recipe emulates; film names are shared, descriptive phrases are translated. */
export function emulatesOf(recipe: Recipe, locale: string) {
  return (locale === "vi" && vi[recipe.slug]?.emulates) || recipe.emulates;
}

export function findScene(slug: string | null | undefined) {
  return slug ? scenes.find((s) => s.slug === slug) : undefined;
}

export function findRecipe(slug: string) {
  return recipes.find((r) => r.slug === slug);
}

export function filmSimulationOf(recipe: Recipe) {
  return recipe.settings.find((s) => s.name === "Film Simulation")?.value;
}

/** Every film simulation used by at least one recipe, A→Z. */
export const filmSimulations = [
  ...new Set(recipes.map(filmSimulationOf).filter((v): v is string => !!v)),
].sort((a, b) => a.localeCompare(b));

export type RecipeFilters = {
  query?: string;
  scene?: string;
  /** Slug of one of `extraTags`. */
  tag?: string;
  filmSimulation?: string;
  /** Slug from `brands`: the maker of the film a recipe emulates. */
  brand?: string;
  /** Slug from `sources`; set by the source pages. */
  source?: string;
};

const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

/**
 * Filters for the catalog page. The text query is matched against `textOf`, so
 * callers can search the language on screen.
 */
export function filterRecipes(
  { query, scene, tag, filmSimulation, brand, source }: RecipeFilters,
  textOf: (r: Recipe) => string = (r) =>
    `${r.name} ${r.emulates} ${r.description} ${r.scenes.join(" ")}`,
) {
  const q = query ? normalize(query.trim()) : "";
  return recipesInScope({ scene, tag, brand, source }).filter((r) => {
    if (filmSimulation && filmSimulationOf(r) !== filmSimulation) return false;
    if (!q) return true;
    return normalize(textOf(r)).includes(q);
  });
}

/** Recipes in a scene category, or every recipe when no scene is given. */
export function recipesInScene(sceneSlug?: string) {
  return recipesInScope({ scene: sceneSlug });
}

/** Recipes matching a scene category, tag, brand and/or source; every recipe when none is set. */
export function recipesInScope({
  scene,
  tag,
  brand,
  source,
}: Pick<RecipeFilters, "scene" | "tag" | "brand" | "source">) {
  if (!scene && !tag && !brand && !source) return recipes;
  return recipes.filter(
    (r) =>
      (!source || sourceOf(r) === source) &&
      (!brand || brandSlugOf(r) === brand) &&
      (!scene || r.categories.includes(scene)) &&
      (!tag || r.scenes.some((t) => tagSlug(t) === tag)),
  );
}

// Tags that share a name with a scene category. Every recipe carrying one also
// sits in that category, so the category filter already covers them.
const CATEGORY_TAGS: Record<string, string> = {
  night: "night",
  portraits: "portraits",
  street: "street-photography",
  "golden-hour": "golden-hour",
  travel: "travel",
  "black-white": "black-and-white",
  cinematic: "cinematic",
  overcast: "overcast",
};

export type Tag = { slug: string; name: string };

export function tagSlug(name: string) {
  return normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Recipe tags that no scene category covers, most used first. */
export const extraTags: Tag[] = (() => {
  const counts = new Map<string, Tag & { count: number }>();
  for (const name of recipes.flatMap((r) => r.scenes)) {
    const slug = tagSlug(name);
    if (CATEGORY_TAGS[slug]) continue;
    const entry = counts.get(slug) ?? { slug, name, count: 0 };
    entry.count++;
    counts.set(slug, entry);
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .map(({ slug, name }) => ({ slug, name }));
})();

export function findTag(slug: string | null | undefined) {
  return slug ? extraTags.find((t) => t.slug === slug) : undefined;
}

/** Where a recipe's tag badge should lead: its tag filter, or the matching category. */
export function filterForTag(name: string): Pick<RecipeFilters, "scene" | "tag"> {
  const slug = tagSlug(name);
  return CATEGORY_TAGS[slug] ? { scene: CATEGORY_TAGS[slug] } : { tag: slug };
}

export function filterHrefForTag(name: string) {
  const { scene, tag } = filterForTag(name);
  return scene ? `/recipes?scene=${scene}` : `/recipes?tag=${tag}`;
}

/** `label` is a key of the `SettingGroups` messages. */
const SETTING_GROUPS: { label: string; names: string[] }[] = [
  { label: "base", names: ["Film Simulation", "Dynamic Range"] },
  { label: "tone", names: ["Highlight", "Shadow"] },
  {
    label: "color",
    names: ["Color", "Monochromatic Color", "Color Chrome FX", "Color Chrome FX Blue"],
  },
  { label: "white-balance", names: ["White Balance", "WB Shift"] },
  { label: "detail", names: ["Sharpness", "Noise Reduction", "Clarity", "Grain Effect"] },
  { label: "exposure", names: ["ISO", "Exposure Comp."] },
];

export function groupSettings(settings: RecipeSetting[]) {
  const groups = SETTING_GROUPS.map((group) => ({
    label: group.label,
    settings: settings.filter((s) => group.names.includes(s.name)),
  }));
  const known = new Set(SETTING_GROUPS.flatMap((g) => g.names));
  const other = settings.filter((s) => !known.has(s.name));
  if (other.length > 0) groups.push({ label: "other", settings: other });
  return groups.filter((g) => g.settings.length > 0);
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks `count` distinct random recipes, preferring ones not in `avoid`
 * (the previous draw) so a re-roll actually shows something new.
 */
export function pickRandomSet(from: Recipe[], count: number, avoid: string[] = []): Recipe[] {
  const fresh = shuffled(from.filter((r) => !avoid.includes(r.slug)));
  const seen = shuffled(from.filter((r) => avoid.includes(r.slug)));
  return [...fresh, ...seen].slice(0, count);
}
