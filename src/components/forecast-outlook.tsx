"use client";

import { ChevronRight, CloudRain, Droplets, Sun, Sunset } from "lucide-react";
import { useTranslations } from "next-intl";

import { SkyIcon } from "@/components/weather-panel";
import {
  formatSlotTime,
  isNextDay,
  type ForecastHighlight,
  type ForecastSlot,
} from "@/lib/forecast-slots";
import { filmSimulationOf, sourceOf, type Recipe } from "@/lib/recipes";
import type { Recommendation } from "@/lib/recommend";
import { cn } from "@/lib/utils";

export const slotElementId = (index: number) => `forecast-slot-${index}`;

function temperatureRange(slot: ForecastSlot) {
  const [min, max] = [Math.round(slot.temperatureMin), Math.round(slot.temperatureMax)];
  return min === max ? `${min}°` : `${min}–${max}°`;
}

function RecipeRow({
  recipe,
  rank,
  reason,
  ifSky,
  selected,
  onSelect,
}: {
  recipe: Recipe;
  rank: number;
  reason?: string;
  ifSky?: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const tReasons = useTranslations("Reasons");
  const tSources = useTranslations("Sources");
  const sourceKey = `${sourceOf(recipe)}.name`;
  const tSky = useTranslations("Sky");
  const tLight = useTranslations("Light");
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg border bg-card px-3 py-2 text-left transition-all outline-none hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50",
        selected && "border-foreground/60 ring-1 ring-foreground/60",
      )}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold",
          selected && "bg-primary text-primary-foreground",
        )}
      >
        {rank}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {recipe.name}
          {tSources.has(sourceKey) && (
            <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
              {tSources(sourceKey)}
            </span>
          )}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {ifSky
            ? tSky("ifSky", { sky: tLight(ifSky) })
            : reason
              ? tReasons(reason)
              : filmSimulationOf(recipe)}
        </span>
      </span>
    </button>
  );
}

/** The forecast tab: every slot of the outlook with its own top picks. */
export function ForecastOutlook({
  slots,
  recommendations,
  selectedSlug,
  flashIndex,
  onSelect,
}: {
  slots: ForecastSlot[];
  recommendations: Recommendation[][];
  selectedSlug?: string;
  /** Slot to briefly highlight after jumping here from an alert. */
  flashIndex?: number;
  onSelect: (recipe: Recipe) => void;
}) {
  const t = useTranslations("Forecast");
  const tLight = useTranslations("Light");
  const reference = slots[0]?.start ?? 0;
  const slotRange = (slot: ForecastSlot) => {
    const range = `${formatSlotTime(slot.start)}–${formatSlotTime(slot.end)}`;
    return isNextDay(slot.start, reference) ? t("tomorrow", { range }) : range;
  };

  return (
    <ol className="relative flex flex-col gap-5 border-l pl-5">
      {slots.map((slot, i) => (
        <li
          key={slot.start}
          id={slotElementId(i)}
          className={cn(
            "relative scroll-mt-24 rounded-xl transition-colors duration-700",
            flashIndex === i && "bg-amber-500/10",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-background bg-muted-foreground",
              slot.isNow && "bg-primary",
              slot.phase === "golden" && "bg-amber-500",
              slot.phase === "blue" && "bg-sky-500",
            )}
          />
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            <SkyIcon
              sky={slot.sky}
              isDay={slot.phase !== "night" && slot.phase !== "blue"}
              className={cn("size-5", slot.phase === "golden" ? "text-amber-500" : "text-muted-foreground")}
            />
            <span className="font-mono text-sm font-medium">{slotRange(slot)}</span>
            {slot.isNow && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                {t("now")}
              </span>
            )}
            <span className="text-sm text-muted-foreground">
              {tLight(slot.profile.summary.phase)} · {tLight(slot.profile.summary.sky)}
            </span>
            <span className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
              <span>{temperatureRange(slot)}</span>
              {slot.rainChance !== null && slot.rainChance >= 20 && (
                <span className="flex items-center gap-1">
                  <Droplets className="size-3.5" />
                  {slot.rainChance}%
                </span>
              )}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {recommendations[i]?.map((rec, rank) => (
              <RecipeRow
                key={rec.recipe.slug}
                recipe={rec.recipe}
                rank={rank + 1}
                reason={rec.reasons[0]}
                ifSky={rec.ifSky}
                selected={selectedSlug === rec.recipe.slug}
                onSelect={() => onSelect(rec.recipe)}
              />
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

const HIGHLIGHT_ICON = { golden: Sunset, rain: CloudRain, clearing: Sun } as const;

function useHighlightText(reference: number) {
  const t = useTranslations("Forecast");

  const wait = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return t("minutes", { m });
    return m === 0 ? t("hours", { h }) : t("hoursMinutes", { h, m });
  };

  return (highlight: ForecastHighlight, slot: ForecastSlot) => {
    const clock = formatSlotTime(slot.start);
    const time = isNextDay(slot.start, reference) ? t("timeTomorrow", { time: clock }) : clock;
    switch (highlight.kind) {
      case "golden":
        return highlight.inMinutes === 0
          ? t("goldenNow", { time: formatSlotTime(slot.end) })
          : t("goldenSoon", { wait: wait(highlight.inMinutes), time });
      case "rain":
        return slot.rainChance
          ? t("rainChance", { time, chance: slot.rainChance })
          : t("rain", { time });
      case "clearing":
        return t("clearing", { time });
    }
  };
}

/** One-line heads-ups under the weather card; each jumps to its slot. */
export function ForecastHighlights({
  highlights,
  slots,
  recommendations,
  onOpen,
}: {
  highlights: ForecastHighlight[];
  slots: ForecastSlot[];
  recommendations: Recommendation[][];
  onOpen: (slotIndex: number) => void;
}) {
  const t = useTranslations("Forecast");
  const reference = slots[0]?.start ?? 0;
  const highlightText = useHighlightText(reference);
  if (highlights.length === 0) return null;

  return (
    <ul className="flex flex-col gap-2" aria-label={t("alerts")}>
      {highlights.map((h) => {
        const slot = slots[h.slotIndex];
        const top = recommendations[h.slotIndex]?.[0]?.recipe;
        const Icon = HIGHLIGHT_ICON[h.kind];
        return (
          <li key={`${h.kind}-${h.slotIndex}`}>
            <button
              type="button"
              onClick={() => onOpen(h.slotIndex)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50",
                h.kind === "golden" && "border-amber-500/40 bg-amber-500/5",
                h.kind === "rain" && "border-sky-500/40 bg-sky-500/5",
              )}
            >
              <Icon
                className={cn(
                  "size-5 shrink-0",
                  h.kind === "golden" ? "text-amber-500" : h.kind === "rain" ? "text-sky-500" : "text-muted-foreground",
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{highlightText(h, slot)}</span>
                {top && (
                  <span className="text-muted-foreground">
                    {" "}
                    {t.rich("use", {
                      recipe: top.name,
                      b: (chunks) => <span className="text-foreground">{chunks}</span>,
                    })}
                  </span>
                )}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
