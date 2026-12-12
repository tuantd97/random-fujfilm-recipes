"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, CloudSun, Shuffle, Sparkles } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { ForecastHighlights, ForecastOutlook, slotElementId } from "@/components/forecast-outlook";
import { RecipeDetail } from "@/components/recipe-detail";
import { RecipePickCard } from "@/components/recipe-pick-card";
import { ScopeFilters } from "@/components/scope-filters";
import { SourceFilter } from "@/components/source-switcher";
import { WeatherPanel } from "@/components/weather-panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRecipeText } from "@/hooks/use-recipe-text";
import { applyOverride, useSkyOverride } from "@/hooks/use-sky-override";
import { useWeather } from "@/hooks/use-weather";
import { usePathname } from "@/i18n/navigation";
import { parseHomeParams, withResults, type PickScope } from "@/lib/home-params";
import { findScene, findTag, pickRandomSet, recipes, recipesInScope, type Recipe } from "@/lib/recipes";
import { forecastHighlights, forecastSlots, OUTLOOK_HOURS } from "@/lib/forecast-slots";
import { phaseNow, readNow } from "@/lib/light";
import { readingProfile, recommendFor } from "@/lib/recommend";
import { findSource, type SourceSlug } from "@/lib/sources";

const PICK_COUNT = 3;

type Mode = "now" | "forecast" | "random";

function syncUrl({ scene, tag, source }: PickScope, recipeSlug?: string) {
  const params = new URLSearchParams();
  if (source) params.set("source", source);
  if (scene) params.set("scene", scene);
  if (tag) params.set("tag", tag);
  if (recipeSlug) params.set("r", recipeSlug);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

export function RecipeExplorer({
  initialSlug,
  initialScope,
}: {
  initialSlug?: string;
  initialScope: PickScope;
}) {
  const t = useTranslations("Home");
  const tLight = useTranslations("Light");
  const tSources = useTranslations("Sources");
  const text = useRecipeText();
  const weather = useWeather();
  const [scope, setScope] = useState<PickScope>(initialScope);
  const [mode, setMode] = useState<Mode>("now");
  const [randomPicks, setRandomPicks] = useState<Recipe[]>([]);
  // A recipe the user clicked (or opened via ?r=). Undefined = show the first card.
  const [selectedSlug, setSelectedSlug] = useState<string | undefined>(initialSlug);
  const [rolls, setRolls] = useState(0);
  const [flashSlot, setFlashSlot] = useState<number>();
  const detailRef = useRef<HTMLElement>(null);

  // Next keeps this page mounted, so follow the URL when it changes from outside (the Home
  // link, browser Back). Other pages' URLs don't count while this one is kept in the background.
  const onHome = usePathname() === "/";
  const searchParams = useSearchParams();
  const urlSearch = searchParams.toString();
  const [seenSearch, setSeenSearch] = useState(urlSearch);
  if (onHome && urlSearch !== seenSearch) {
    setSeenSearch(urlSearch);
    const next = parseHomeParams(Object.fromEntries(searchParams));
    if (next.scene !== scope.scene || next.tag !== scope.tag || next.source !== scope.source) {
      setScope(next);
      setMode("now");
      setRandomPicks([]);
      setSelectedSlug(searchParams.get("r") ?? undefined);
    }
  }

  const pool = recipesInScope(scope);
  const activeScene = findScene(scope.scene);
  const activeTag = findTag(scope.tag);
  const activeSource = findSource(scope.source);
  // A narrow filter can leave fewer recipes than we normally show.
  const picks = Math.min(PICK_COUNT, pool.length);
  const scopeLabel = [
    activeSource && tSources(`${activeSource.slug}.name`),
    activeScene && text.sceneName(activeScene.slug, activeScene.name),
    activeTag && text.tagName(activeTag.name),
  ]
    .filter(Boolean)
    .join(" + ");

  // What the data says about the light, then the user's correction on top of it.
  const predicted = useMemo(
    () => (weather.weather ? readNow(weather.weather) : undefined),
    [weather.weather],
  );
  const override = useSkyOverride(weather.weather);
  const current = useMemo(
    () => (predicted ? applyOverride(predicted, override.override) : undefined),
    [predicted, override.override],
  );

  const profile = useMemo(
    () =>
      weather.weather && current ? readingProfile(phaseNow(weather.weather), current) : undefined,
    [weather.weather, current],
  );
  const recommendations = useMemo(
    () =>
      profile && weather.weather
        ? recommendFor(recipesInScope(scope), profile, weather.weather.time.slice(0, 10), PICK_COUNT)
        : [],
    [profile, weather.weather, scope],
  );

  const slots = useMemo(
    () => (weather.weather && current ? forecastSlots(weather.weather, current) : []),
    [weather.weather, current],
  );
  const slotRecommendations = useMemo(
    () =>
      weather.weather
        ? slots.map((slot) =>
            recommendFor(recipesInScope(scope), slot.profile, weather.weather!.time.slice(0, 10), PICK_COUNT),
          )
        : [],
    [slots, weather.weather, scope],
  );
  const highlights = useMemo(() => forecastHighlights(slots), [slots]);

  const list =
    mode === "now"
      ? recommendations.map((r) => r.recipe)
      : mode === "forecast"
        ? (slotRecommendations[0] ?? []).map((r) => r.recipe)
        : randomPicks;
  const selected =
    recipes.find((r) => r.slug === selectedSlug) ?? (list.length > 0 ? list[0] : undefined);

  const roll = useCallback(
    (inScope: PickScope, avoid: string[]) => {
      setRandomPicks(pickRandomSet(recipesInScope(inScope), PICK_COUNT, avoid));
      setSelectedSlug(undefined);
      setRolls((n) => n + 1);
      syncUrl(inScope);
    },
    [],
  );

  function changeMode(next: Mode) {
    setMode(next);
    setSelectedSlug(undefined);
    syncUrl(scope);
    if (next === "random" && randomPicks.length === 0) roll(scope, []);
  }

  function openSlot(index: number) {
    if (mode !== "forecast") changeMode("forecast");
    // Show the recipe the heads-up recommended, not the first pick of "now".
    const top = slotRecommendations[index]?.[0]?.recipe;
    if (top) {
      setSelectedSlug(top.slug);
      syncUrl(scope, top.slug);
    }
    setFlashSlot(index);
    // Wait for the tab panel to render before scrolling to the slot.
    setTimeout(() => {
      document.getElementById(slotElementId(index))?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
    setTimeout(() => setFlashSlot(undefined), 1600);
  }

  /** Switching source keeps the other filters unless they'd leave nothing to pick from. */
  function changeSource(source?: SourceSlug) {
    changeScope(withResults({ ...scope, source }));
  }

  function changeScope(next: PickScope) {
    setScope(next);
    setSelectedSlug(undefined);
    syncUrl(next);
    // Picks from the old filters must not show up when the random tab is opened later.
    if (mode === "random") roll(next, randomPicks.map((r) => r.slug));
    else setRandomPicks([]);
  }

  function selectRecipe(recipe: Recipe) {
    setSelectedSlug(recipe.slug);
    syncUrl(scope, recipe.slug);
    // On phones the cards stack, so bring the details into view if they're below the fold.
    requestAnimationFrame(() => {
      const el = detailRef.current;
      if (el && el.getBoundingClientRect().top > window.innerHeight * 0.6) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  // Space / R: jump to the random tab and draw a new set.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, button, a, [role=menu], [role=tab]")) return;
      if (e.code === "Space" || e.key.toLowerCase() === "r") {
        e.preventDefault();
        setMode("random");
        roll(scope, randomPicks.map((r) => r.slug));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [roll, scope, randomPicks]);

  return (
    <div className="flex w-full flex-col gap-6">
      <WeatherPanel
        weather={weather}
        light={predicted && current ? { predicted, current, override } : undefined}
      />

      <ForecastHighlights
        highlights={highlights}
        slots={slots}
        recommendations={slotRecommendations}
        onOpen={openSlot}
      />

      <SourceFilter active={scope.source} onChange={changeSource} />

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">{t("filterHeading")}</h2>
        <ScopeFilters
          scene={scope.scene}
          tag={scope.tag}
          source={scope.source}
          onChange={(next) => changeScope({ ...next, source: scope.source })}
        />
      </section>

      <Tabs value={mode} onValueChange={(value) => changeMode(value as Mode)} className="gap-4">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="now" className="px-3">
            <CloudSun /> {t("tabNow")}
          </TabsTrigger>
          <TabsTrigger value="forecast" className="px-3">
            <CalendarClock /> {t("tabForecast", { hours: OUTLOOK_HOURS })}
          </TabsTrigger>
          <TabsTrigger value="random" className="px-3">
            <Shuffle /> {t("tabRandom")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="now" className="flex flex-col gap-3">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <Sparkles className="size-4 text-amber-500" />
            {profile ? (
              <>
                <span>
                  {t.rich("topFor", {
                    count: picks,
                    summary: `${tLight(profile.summary.phase)} · ${tLight(profile.summary.sky)}`,
                    b: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
                  })}
                </span>{" "}
                <span>
                  {scopeLabel
                    ? t("poolCountIn", { count: pool.length, scope: scopeLabel })
                    : t("poolCount", { count: pool.length })}
                </span>
              </>
            ) : weather.status === "loading" ? (
              t("readingWeather")
            ) : (
              t("needWeather")
            )}
          </p>
          {recommendations.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {recommendations.map((rec, i) => (
                <RecipePickCard
                  key={rec.recipe.slug}
                  recipe={rec.recipe}
                  rank={i + 1}
                  reasons={rec.reasons}
                  ifSky={rec.ifSky}
                  selected={selected?.slug === rec.recipe.slug}
                  onSelect={() => selectRecipe(rec.recipe)}
                />
              ))}
            </div>
          ) : (
            weather.status === "loading" && (
              <div className="grid gap-3 sm:grid-cols-3">
                {Array.from({ length: PICK_COUNT }, (_, i) => (
                  <Skeleton key={i} className="h-32 rounded-xl" />
                ))}
              </div>
            )
          )}
        </TabsContent>

        <TabsContent value="forecast" className="flex flex-col gap-4">
          <p className="flex gap-2 text-sm text-muted-foreground">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-amber-500" />
            {slots.length > 0
              ? t(scopeLabel ? "forecastIntroIn" : "forecastIntro", {
                  hours: OUTLOOK_HOURS,
                  top: picks,
                  count: pool.length,
                  scope: scopeLabel,
                })
              : weather.status === "loading"
                ? t("readingForecast")
                : t("needForecast")}
          </p>
          {slots.length > 0 ? (
            <ForecastOutlook
              slots={slots}
              recommendations={slotRecommendations}
              selectedSlug={selected?.slug}
              flashIndex={flashSlot}
              onSelect={selectRecipe}
            />
          ) : (
            weather.status === "loading" && <Skeleton className="h-64 rounded-xl" />
          )}
        </TabsContent>

        <TabsContent value="random" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {t(scopeLabel ? "randomIntroIn" : "randomIntro", {
                picks,
                count: pool.length,
                scope: scopeLabel,
              })}
              <span className="hidden sm:inline">
                {" "}
                {t.rich("pressSpace", {
                  kbd: (chunks) => (
                    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">{chunks}</kbd>
                  ),
                })}
              </span>
            </p>
            <Button variant="outline" onClick={() => roll(scope, randomPicks.map((r) => r.slug))}>
              <Shuffle /> {t("reroll")}
            </Button>
          </div>
          <div key={rolls} className="grid gap-3 sm:grid-cols-3">
            {randomPicks.map((recipe, i) => (
              <div key={recipe.slug} className="animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
                <RecipePickCard
                  recipe={recipe}
                  rank={i + 1}
                  selected={selected?.slug === recipe.slug}
                  onSelect={() => selectRecipe(recipe)}
                />
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {selected && (
        <section ref={detailRef} className="flex scroll-mt-20 flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">{t("detailHeading")}</h2>
          <RecipeDetail key={selected.slug} recipe={selected} showPageLink />
        </section>
      )}
    </div>
  );
}
