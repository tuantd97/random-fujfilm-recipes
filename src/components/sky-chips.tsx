"use client";

import { Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import type { useSkyOverride } from "@/hooks/use-sky-override";
import { phaseNow, type LightReading, type SkyState } from "@/lib/light";
import { recordFeedback } from "@/lib/light-feedback";
import type { LightPhase } from "@/lib/sun";
import type { Weather } from "@/lib/weather";
import { cn } from "@/lib/utils";

type Chip = SkyState & { key: string };

const SUNNY: Chip = { key: "sunny", sky: "clear", harsh: false };
const SOFT: Chip = { key: "soft", sky: "partly", harsh: false };
const OVERCAST: Chip = { key: "overcast", sky: "overcast", harsh: false };
const FOG: Chip = { key: "fog", sky: "fog", harsh: false };
const RAIN: Chip = { key: "rain", sky: "rain", harsh: false };

function chipsFor(phase: LightPhase): Chip[] {
  if (phase === "day") {
    return [{ key: "harsh", sky: "clear", harsh: true }, SUNNY, SOFT, OVERCAST, FOG, RAIN];
  }
  if (phase === "golden") return [SUNNY, SOFT, OVERCAST, FOG, RAIN];
  return [{ ...SUNNY, key: "clearNight" }, { ...OVERCAST, key: "cloudy" }, FOG, RAIN];
}

function selectedKey(phase: LightPhase, { sky, harsh }: SkyState) {
  const dark = phase === "night" || phase === "blue";
  switch (sky) {
    case "clear":
      return dark ? "clearNight" : harsh && phase === "day" ? "harsh" : "sunny";
    case "partly":
      return dark ? "cloudy" : "soft";
    case "overcast":
      return dark ? "cloudy" : "overcast";
    case "fog":
      return "fog";
    case "rain":
    case "storm":
      return "rain";
    case "snow":
      return undefined;
  }
}

/** One-tap correction of the sky, with a line saying where the current reading comes from. */
export function SkyChips({
  weather,
  predicted,
  current,
  override,
}: {
  weather: Weather;
  /** What the data says, before any correction. */
  predicted: LightReading;
  /** What recipes are picked for. */
  current: LightReading;
  override: ReturnType<typeof useSkyOverride>;
}) {
  const t = useTranslations("Sky");
  const locale = useLocale();
  const phase = phaseNow(weather);
  const selected = selectedKey(phase, current);
  const clock = (at: number) =>
    new Date(at).toLocaleTimeString(locale === "vi" ? "vi-VN" : "en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });

  function choose(chip: Chip) {
    override.choose({ sky: chip.sky, harsh: chip.harsh });
    recordFeedback({
      v: 1,
      at: new Date().toISOString(),
      latitude: weather.latitude,
      longitude: weather.longitude,
      phase,
      predicted: {
        sky: predicted.sky,
        harsh: predicted.harsh,
        source: predicted.source,
        clearness: predicted.clearness,
        agreement: predicted.agreement,
      },
      actual: { sky: chip.sky, harsh: chip.harsh },
    });
  }

  let source: string;
  if (override.override) source = t("byYou", { time: clock(override.override.at) });
  else if (predicted.source === "satellite" && weather.satellite) {
    source = t("bySatellite", { time: weather.satellite.time.slice(11, 16) });
  } else if (predicted.agreement === "low") source = t("uncertain");
  else if (predicted.total > 0) {
    source = t("byModels", { agreeing: predicted.agreeing, total: predicted.total });
  } else source = t("byForecast");

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-muted-foreground" id="sky-chips-label">
        {t("question")}
      </p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="sky-chips-label">
        {chipsFor(phase).map((chip) => {
          const active = chip.key === selected;
          const manual = active && !!override.override;
          return (
            <button
              key={chip.key}
              type="button"
              aria-pressed={active}
              onClick={() => choose(chip)}
              className={cn(
                "flex min-h-8 cursor-pointer items-center gap-1 rounded-full border px-3 text-xs transition-colors outline-none hover:border-foreground/40 focus-visible:ring-3 focus-visible:ring-ring/50",
                active && "border-foreground/40 bg-muted font-medium",
                manual && "border-primary bg-primary text-primary-foreground",
              )}
            >
              {manual && <Check className="size-3" />}
              {t(`chips.${chip.key}`)}
            </button>
          );
        })}
      </div>
      <p
        className={cn(
          "text-xs text-muted-foreground",
          !override.override && predicted.agreement === "low" && "text-amber-600 dark:text-amber-400",
        )}
      >
        {source}
        {override.override && (
          <>
            {" · "}
            <button
              type="button"
              onClick={override.clear}
              className="cursor-pointer font-medium text-foreground underline underline-offset-2"
            >
              {t("undo")}
            </button>
          </>
        )}
      </p>
    </div>
  );
}
