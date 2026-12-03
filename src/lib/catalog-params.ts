import { filmSimulations, findScene, findTag, type RecipeFilters } from "@/lib/recipes";

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads and validates the catalog filters from the URL (`q`, `scene`, `tag`, `sim`). */
export function parseCatalogParams({ q, scene, tag, sim }: SearchParams): RecipeFilters {
  return {
    query: typeof q === "string" ? q : undefined,
    scene: findScene(typeof scene === "string" ? scene : undefined)?.slug,
    tag: findTag(typeof tag === "string" ? tag : undefined)?.slug,
    filmSimulation: typeof sim === "string" && filmSimulations.includes(sim) ? sim : undefined,
  };
}
