import { findScene, findTag, recipesInScope } from "@/lib/recipes";
import { findSource, type SourceSlug } from "@/lib/sources";

/** What the home page picks from: the scene and tag filters plus the chosen source. */
export type PickScope = { scene?: string; tag?: string; source?: SourceSlug };

type SearchParams = Record<string, string | string[] | undefined>;

/** Drops the tag, then the scene, when the combination would leave nothing to pick from. */
export function withResults(scope: PickScope): PickScope {
  if (recipesInScope(scope).length > 0) return scope;
  const withoutTag = { ...scope, tag: undefined };
  return recipesInScope(withoutTag).length > 0 ? withoutTag : { source: scope.source };
}

/** Reads and validates the home filters from the URL (`scene`, `tag`, `source`). */
export function parseHomeParams({ scene, tag, source }: SearchParams): PickScope {
  return withResults({
    scene: findScene(typeof scene === "string" ? scene : undefined)?.slug,
    tag: findTag(typeof tag === "string" ? tag : undefined)?.slug,
    source: findSource(typeof source === "string" ? source : undefined)?.slug,
  });
}
