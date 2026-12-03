"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight, Search, X } from "lucide-react";

import { CATALOG_URL_KEY } from "@/components/back-to-catalog";
import { BrandSwitcher } from "@/components/brand-switcher";
import { ScopeFilters } from "@/components/scope-filters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { brandSlugOf, findBrand } from "@/lib/brands";
import { parseCatalogParams } from "@/lib/catalog-params";
import {
  filmSimulationOf,
  filmSimulations,
  filterForTag,
  filterRecipes,
  getTips,
  recipesInScope,
  type RecipeFilters,
} from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** The filters as a URL query string ("" when none). The brand lives in the path instead. */
function toSearch({ query, scene, tag, filmSimulation }: RecipeFilters) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (scene) params.set("scene", scene);
  if (tag) params.set("tag", tag);
  if (filmSimulation) params.set("sim", filmSimulation);
  return params.toString() ? `?${params}` : "";
}

function syncUrl(filters: RecipeFilters) {
  // Keep filters in the URL (browser Back) and in the session (the detail page's back link).
  const url = `${window.location.pathname}${toSearch(filters)}`;
  window.history.replaceState(null, "", url);
  rememberUrl(url);
}

const LAST_RECIPE_KEY = "catalog-last-recipe";
const recipeElementId = (slug: string) => `recipe-${slug}`;

/** Bring the recipe the user opened last back into view, then forget it. */
function restoreLastRecipe() {
  let slug: string | null = null;
  try {
    slug = sessionStorage.getItem(LAST_RECIPE_KEY);
    sessionStorage.removeItem(LAST_RECIPE_KEY);
  } catch {
    return;
  }
  const el = slug && document.getElementById(recipeElementId(slug));
  if (!el) return;
  const scroll = () => el.scrollIntoView({ block: "center" });
  // Next resets the scroll position after navigating; scroll again once it has.
  scroll();
  requestAnimationFrame(scroll);
  setTimeout(scroll, 150);
  el.classList.add("ring-2", "ring-amber-500/70");
  setTimeout(() => el.classList.remove("ring-2", "ring-amber-500/70"), 1600);
}

function rememberUrl(url: string) {
  try {
    sessionStorage.setItem(CATALOG_URL_KEY, url);
  } catch {
    // Storage blocked; the back link just opens the unfiltered list.
  }
}

export function RecipeCatalog({
  initialFilters,
  brand,
}: {
  initialFilters: RecipeFilters;
  /** Set on a brand page; limits the list and every count to that brand. */
  brand?: string;
}) {
  const [filters, setFilters] = useState<RecipeFilters>(initialFilters);
  // Next keeps visited pages alive, so follow the URL when it changes from outside
  // (header submenu, tag badge, back link) instead of showing stale filters.
  const searchParams = useSearchParams();
  const urlSearch = searchParams.toString();
  const [seenSearch, setSeenSearch] = useState(urlSearch);
  if (urlSearch !== seenSearch) {
    setSeenSearch(urlSearch);
    const next = parseCatalogParams(Object.fromEntries(searchParams));
    if (toSearch(next) !== toSearch(filters)) setFilters(next);
  }
  const results = filterRecipes({ ...filters, brand }).sort((a, b) => a.name.localeCompare(b.name));
  const inBrand = recipesInScope({ brand });
  // Only offer simulations this brand uses, plus whatever is already selected.
  const simulations = filmSimulations.filter(
    (sim) => sim === filters.filmSimulation || inBrand.some((r) => filmSimulationOf(r) === sim),
  );
  const hasFilters = !!(
    filters.query?.trim() ||
    filters.scene ||
    filters.tag ||
    filters.filmSimulation
  );

  // Filters may also arrive via the URL (shared link, browser Back): remember those too.
  // Runs again when Next shows this page from its cache (Back), not only on first load.
  useEffect(() => {
    rememberUrl(window.location.pathname + window.location.search);
    restoreLastRecipe();
  }, []);

  function update(patch: Partial<RecipeFilters>) {
    const next = { ...filters, ...patch };
    setFilters(next);
    syncUrl(next);
  }

  /** A recipe's tag badge: filter by that tag, or by its category when one covers it. */
  function filterByBadge(name: string) {
    const target = filterForTag(name);
    if (target.tag) {
      update({ tag: target.tag });
    } else {
      const keepTag =
        filters.tag && recipesInScope({ scene: target.scene, tag: filters.tag, brand }).length > 0;
      update({ scene: target.scene, tag: keepTag ? filters.tag : undefined });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="flex flex-col gap-5">
      <BrandSwitcher active={brand} search={toSearch(filters)} />

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={filters.query ?? ""}
              onChange={(e) => update({ query: e.target.value })}
              placeholder="Tìm theo tên, film, mô tả…"
              aria-label="Tìm recipe"
              className="pl-8"
            />
          </div>
          <select
            value={filters.filmSimulation ?? ""}
            onChange={(e) => update({ filmSimulation: e.target.value || undefined })}
            aria-label="Lọc theo film simulation"
            className="h-8 cursor-pointer rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          >
            <option value="">Mọi film simulation</option>
            {simulations.map((sim) => (
              <option key={sim} value={sim}>
                {sim}
              </option>
            ))}
          </select>
        </div>

        <ScopeFilters scene={filters.scene} tag={filters.tag} brand={brand} onChange={update} />
      </div>

      <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <p aria-live="polite">
          {results.length} / {inBrand.length} recipes
        </p>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              update({ query: "", scene: undefined, tag: undefined, filmSimulation: undefined })
            }
          >
            <X /> Xoá bộ lọc
          </Button>
        )}
      </div>

      {results.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          Không có recipe nào khớp bộ lọc.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {results.map((recipe) => {
            const sim = filmSimulationOf(recipe);
            const tips = getTips(recipe.slug);
            return (
              // The title link stretches over the whole card; tag buttons sit above it.
              <li
                key={recipe.slug}
                id={recipeElementId(recipe.slug)}
                className="group relative flex items-center gap-3 rounded-xl border bg-card p-4 transition-all duration-500 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50 hover:border-foreground/30 hover:bg-muted/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h2 className="font-semibold">
                      <Link
                        href={`/recipes/${recipe.slug}`}
                        onClick={() => {
                          try {
                            sessionStorage.setItem(LAST_RECIPE_KEY, recipe.slug);
                          } catch {
                            // Storage blocked: Back just won't scroll to the recipe.
                          }
                        }}
                        className="outline-none after:absolute after:inset-0 after:rounded-xl"
                      >
                        {recipe.name}
                      </Link>
                    </h2>
                    {sim && <span className="font-mono text-xs text-muted-foreground">{sim}</span>}
                    {!brand && (
                      <span className="rounded border px-1.5 text-[11px] text-muted-foreground">
                        {findBrand(brandSlugOf(recipe))?.name}
                      </span>
                    )}
                  </div>
                  {recipe.emulates && recipe.emulates !== recipe.name && (
                    <p className="text-xs text-muted-foreground">Emulates {recipe.emulates}</p>
                  )}
                  <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
                    {recipe.description}
                  </p>
                  {tips && (
                    <p className="mt-1.5 line-clamp-1 text-sm">
                      <span className="font-medium">Ánh sáng hợp: </span>
                      <span className="text-muted-foreground">{tips.bestFor}</span>
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {recipe.scenes.map((tag) => {
                      const target = filterForTag(tag);
                      const active = target.tag
                        ? filters.tag === target.tag
                        : filters.scene === target.scene;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => filterByBadge(tag)}
                          title={`Lọc theo ${tag}`}
                          className={cn(
                            "relative z-10 rounded-md bg-secondary px-2 py-0.5 text-xs text-secondary-foreground transition-colors hover:bg-foreground/15",
                            active && "bg-primary text-primary-foreground hover:bg-primary/80",
                          )}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
