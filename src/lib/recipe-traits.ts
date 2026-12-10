// What a recipe's settings do to the light, so it can be matched to the sky even when its
// hand-written tags don't mention it.

import type { Recipe } from "@/lib/recipes";
import type { LightPhase } from "@/lib/sun";
import type { Sky } from "@/lib/weather";

type Traits = {
  dr: number;
  /** Highlight + Shadow: below zero flattens contrast, above zero adds it. */
  curve: number;
  color: number;
  clarity: number;
  mono: boolean;
  /** White-balance shift towards red (+) or blue (−). */
  warmth: number;
};

const cache = new WeakMap<Recipe, Traits>();

const toNumber = (value: string | undefined) => Number((value ?? "").replace("−", "-")) || 0;

export function traitsOf(recipe: Recipe): Traits {
  const known = cache.get(recipe);
  if (known) return known;
  const setting = (name: string) => recipe.settings.find((s) => s.name === name)?.value;
  const shift = (channel: string) =>
    toNumber(setting("WB Shift")?.match(new RegExp(`${channel}\\s*([+\\-−]?\\d+)`))?.[1]);
  const traits = {
    dr: toNumber(setting("Dynamic Range")?.replace("DR", "")),
    curve: toNumber(setting("Highlight")) + toNumber(setting("Shadow")),
    color: toNumber(setting("Color")),
    clarity: toNumber(setting("Clarity")),
    mono: /acros|monochrome|sepia/i.test(setting("Film Simulation") ?? ""),
    warmth: shift("Red") - shift("Blue"),
  };
  cache.set(recipe, traits);
  return traits;
}

/** Tags say what a recipe is *for*; settings only nudge, so their total is capped. */
const MAX_FIT = 3;

export function lightFit(recipe: Recipe, light: { phase: LightPhase; sky: Sky; harsh: boolean }) {
  const traits = traitsOf(recipe);
  const hits: { weight: number; reason: string }[] = [];
  const add = (applies: boolean, weight: number, reason = "") => {
    if (applies) hits.push({ weight, reason });
  };
  const { phase, sky, harsh } = light;

  if (harsh) {
    add(traits.dr >= 400, 2, "drHighlights");
    add(traits.curve <= -1, 1, "softCurve");
    add(traits.mono, 1, "bwHarsh");
    add(traits.curve >= 2, -1);
  } else if ((phase === "day" || phase === "golden") && sky !== "clear" && sky !== "partly") {
    add(traits.curve >= 1, 1, "punchGrey");
    add(traits.color >= 2, 1, "colorGrey");
    add(traits.clarity > 0, 1, "punchGrey");
    add(traits.mono, 1, "bwFlat");
  }
  if (phase === "golden" && (sky === "clear" || sky === "partly")) {
    add(traits.warmth >= 1 && traits.warmth <= 6, 1, "warmGolden");
  }
  if (phase === "blue") add(traits.warmth <= 0, 1, "coolBlue");

  const total = hits.reduce((sum, h) => sum + h.weight, 0);
  return {
    score: Math.max(-MAX_FIT, Math.min(MAX_FIT, total)),
    reason: hits.filter((h) => h.weight > 0 && h.reason).sort((a, b) => b.weight - a.weight)[0]?.reason,
  };
}
