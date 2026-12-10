import type { LightReading, SkyState } from "@/lib/light";
import { lightFit } from "@/lib/recipe-traits";
import type { Recipe } from "@/lib/recipes";
import type { LightPhase } from "@/lib/sun";
import type { Sky } from "@/lib/weather";

/**
 * A signal matches a recipe by scene category ("cat:night"), free-form tag
 * ("tag:low light") or slug ("slug:eterna-overcast-rain") and adds `weight`
 * to its score. Positive signals double as the "why" shown to the user:
 * `reason` is a key of the `Reasons` messages.
 */
type Signal = { match: string; weight: number; reason: string };

export type WeatherProfile = {
  phase: LightPhase;
  sky: Sky;
  harshSun: boolean;
  /** Keys of the `Light` messages describing the conditions. */
  summary: { phase: string; sky: string };
  signals: Signal[];
  /** The other likely light, when the weather models disagree. */
  alternative?: WeatherProfile;
};

export type Recommendation = {
  recipe: Recipe;
  score: number;
  reasons: string[];
  /** Set on a pick for the less likely sky: the `Light` message key of that sky. */
  ifSky?: string;
};

function skySignals(sky: Sky, phase: LightPhase, harshSun: boolean): Signal[] {
  switch (sky) {
    case "clear":
      if (phase === "night" || phase === "blue") return [];
      return [
        { match: "tag:daylight", weight: 3, reason: "sunny" },
        { match: "tag:vivid color", weight: 3, reason: "vividSun" },
        { match: "tag:midday sun", weight: harshSun ? 5 : 3, reason: "harshSun" },
        { match: "cat:travel", weight: 2, reason: "sunnyOuting" },
        ...(harshSun
          ? [{ match: "cat:black-and-white", weight: 1, reason: "bwHarsh" }]
          : []),
        { match: "cat:overcast", weight: -2, reason: "" },
      ];
    case "partly":
      if (phase === "night" || phase === "blue") return [];
      return [
        { match: "tag:daylight", weight: 3, reason: "daylight" },
        { match: "cat:street-photography", weight: 2, reason: "street" },
        { match: "tag:everyday", weight: 2, reason: "everyday" },
        { match: "cat:travel", weight: 2, reason: "outing" },
        { match: "cat:portraits", weight: 1, reason: "cloudPortrait" },
      ];
    case "overcast":
      return [
        { match: "cat:overcast", weight: 5, reason: "madeOvercast" },
        { match: "cat:black-and-white", weight: 2, reason: "bwFlat" },
        { match: "tag:moody", weight: 2, reason: "moody" },
        { match: "cat:cinematic", weight: 1, reason: "cinematic" },
        { match: "cat:portraits", weight: phase === "night" ? 0 : 1, reason: "softPortrait" },
        { match: "tag:midday sun", weight: -3, reason: "" },
        { match: "tag:vivid color", weight: -2, reason: "" },
      ];
    case "fog":
      return [
        { match: "cat:cinematic", weight: 3, reason: "fogFilm" },
        { match: "tag:moody", weight: 3, reason: "moody" },
        { match: "cat:overcast", weight: 3, reason: "diffused" },
        { match: "cat:black-and-white", weight: 2, reason: "bwFog" },
        { match: "tag:vivid color", weight: -2, reason: "" },
      ];
    case "rain":
    case "storm":
      return [
        { match: "slug:eterna-overcast-rain", weight: 4, reason: "rainyDay" },
        { match: "cat:overcast", weight: 4, reason: "rainGrey" },
        { match: "cat:cinematic", weight: 2, reason: "rainStreet" },
        { match: "tag:moody", weight: sky === "storm" ? 4 : 2, reason: "moody" },
        { match: "cat:black-and-white", weight: 1, reason: "bwRain" },
        { match: "cat:street-photography", weight: 1, reason: "street" },
        { match: "tag:midday sun", weight: -3, reason: "" },
        { match: "tag:vivid color", weight: -2, reason: "" },
        { match: "tag:daylight", weight: -1, reason: "" },
      ];
    case "snow":
      return [
        { match: "cat:black-and-white", weight: 3, reason: "bwSnow" },
        { match: "cat:overcast", weight: 2, reason: "snowFlat" },
        { match: "cat:cinematic", weight: 1, reason: "cinematic" },
        { match: "tag:vivid color", weight: -1, reason: "" },
      ];
  }
}

function phaseSignals(phase: LightPhase, sky: Sky): Signal[] {
  const sunVisible = sky === "clear" || sky === "partly";
  switch (phase) {
    case "blue":
      return [
        { match: "cat:cinematic", weight: 3, reason: "blueCinematic" },
        { match: "cat:night", weight: 3, reason: "blueNight" },
        { match: "tag:neon & city lights", weight: 3, reason: "neon" },
        { match: "tag:moody", weight: 2, reason: "moody" },
        { match: "tag:midday sun", weight: -4, reason: "" },
        { match: "tag:vivid color", weight: -1, reason: "" },
        { match: "cat:golden-hour", weight: -1, reason: "" },
      ];
    case "night":
      return [
        { match: "cat:night", weight: 5, reason: "night" },
        { match: "tag:low light", weight: 3, reason: "lowLight" },
        { match: "tag:neon & city lights", weight: 2, reason: "neon" },
        { match: "tag:indoor portraits", weight: 1, reason: "indoorPortrait" },
        { match: "tag:daylight", weight: -4, reason: "" },
        { match: "tag:midday sun", weight: -4, reason: "" },
        { match: "tag:vivid color", weight: -2, reason: "" },
        { match: "cat:golden-hour", weight: -2, reason: "" },
      ];
    case "golden":
      return [
        { match: "cat:golden-hour", weight: sunVisible ? 5 : 2, reason: "goldenNow" },
        { match: "tag:warm tones", weight: sunVisible ? 2 : 1, reason: "warmGolden" },
        { match: "cat:night", weight: -2, reason: "" },
      ];
    case "day":
      return [
        { match: "cat:night", weight: -4, reason: "" },
        { match: "tag:low light", weight: -2, reason: "" },
      ];
  }
}

export type LightConditions = Pick<WeatherProfile, "phase" | "sky" | "harshSun"> & {
  alternative?: SkyState;
};

/** Weighted signals for a light situation: now, or any slot of the hourly outlook. */
export function profileFor({ phase, sky, harshSun, alternative }: LightConditions): WeatherProfile {
  const dark = phase === "night" || phase === "blue";
  const skyKey = harshSun ? "harsh" : sky === "clear" && dark ? "clearNight" : sky;
  return {
    phase,
    sky,
    harshSun,
    summary: { phase: `phase.${phase}`, sky: `sky.${skyKey}` },
    signals: [...phaseSignals(phase, sky), ...skySignals(sky, phase, harshSun)],
    alternative: alternative
      ? profileFor({ phase, sky: alternative.sky, harshSun: alternative.harsh && phase === "day" })
      : undefined,
  };
}

export function readingProfile(phase: LightPhase, reading: LightReading): WeatherProfile {
  return profileFor({
    phase,
    sky: reading.sky,
    harshSun: reading.harsh && phase === "day",
    alternative: reading.alternative,
  });
}

function recipeKeys(recipe: Recipe) {
  return new Set([
    `slug:${recipe.slug}`,
    ...recipe.categories.map((c) => `cat:${c}`),
    ...recipe.scenes.map((t) => `tag:${t.toLowerCase()}`),
  ]);
}

/** Stable per day, so ties don't reshuffle on every refresh but do vary day to day. */
function tieBreaker(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function recommend(pool: Recipe[], profile: WeatherProfile, day: string, limit = 3) {
  const light = { phase: profile.phase, sky: profile.sky, harsh: profile.harshSun };
  return pool
    .map((recipe): Recommendation => {
      const keys = recipeKeys(recipe);
      const hits = profile.signals.filter((s) => keys.has(s.match));
      const fit = lightFit(recipe, light);
      const score = hits.reduce((sum, s) => sum + s.weight, 0) + fit.score;
      const fromTags = hits
        .filter((s) => s.weight > 0 && s.reason)
        .sort((a, b) => b.weight - a.weight)
        .map((s) => s.reason);
      // One reason for what the recipe is for, then one for what its settings do.
      const reasons = [fromTags[0], fit.reason, ...fromTags.slice(1)]
        .filter((r, i, all): r is string => !!r && all.indexOf(r) === i)
        .slice(0, 2);
      return { recipe, score, reasons };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        tieBreaker(`${day}:${a.recipe.slug}`) - tieBreaker(`${day}:${b.recipe.slug}`),
    )
    .slice(0, limit);
}

/** The picks for a profile; when the sky is uncertain, the last one is for the other possibility. */
export function recommendFor(pool: Recipe[], profile: WeatherProfile, day: string, limit = 3) {
  const { alternative } = profile;
  if (!alternative) return recommend(pool, profile, day, limit);
  const main = recommend(pool, profile, day, limit - 1);
  const rest = pool.filter((r) => !main.some((m) => m.recipe.slug === r.slug));
  const other = recommend(rest, alternative, day, 1).map((r) => ({
    ...r,
    ifSky: alternative.summary.sky,
  }));
  return [...main, ...other];
}
