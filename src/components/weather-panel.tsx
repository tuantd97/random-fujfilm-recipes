"use client";

import { useMemo, useState } from "react";
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  MoonStar,
  RotateCw,
  Search,
  Snowflake,
  Sun,
  Sunrise,
  Sunset,
  Umbrella,
  Wind,
  X,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { CitySearch } from "@/components/city-search";
import { SkyChips } from "@/components/sky-chips";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { useSkyOverride } from "@/hooks/use-sky-override";
import type { useWeather } from "@/hooks/use-weather";
import type { LightReading } from "@/lib/light";
import { sunWindows, type Window } from "@/lib/sun";
import { cn } from "@/lib/utils";
import {
  formatClock,
  skyFromCode,
  weatherCodeKey,
  type Sky,
  type Weather,
} from "@/lib/weather";

type WeatherHook = ReturnType<typeof useWeather>;

export function SkyIcon({ sky, isDay, className }: { sky: Sky; isDay: boolean; className?: string }) {
  const props = { className, strokeWidth: 1.5 };
  switch (sky) {
    case "clear":
      return isDay ? <Sun {...props} /> : <Moon {...props} />;
    case "partly":
      return isDay ? <CloudSun {...props} /> : <CloudMoon {...props} />;
    case "overcast":
      return <Cloud {...props} />;
    case "fog":
      return <CloudFog {...props} />;
    case "rain":
      return <CloudRain {...props} />;
    case "storm":
      return <CloudLightning {...props} />;
    case "snow":
      return <Snowflake {...props} />;
  }
}

const round = (n: number) => Math.round(n);

const clockOf = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const range = (window: Window | undefined) =>
  window ? `${clockOf(window.from)}–${clockOf(window.to)}` : "—";

function Stat({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="flex gap-2.5 rounded-lg bg-muted/50 px-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-medium">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

function WeatherDetails({ weather, sky: readSky }: { weather: Weather; sky?: Sky }) {
  const t = useTranslations("Weather");
  const tCodes = useTranslations("WeatherCodes");
  // The icon follows the light reading (and the user's correction); the text stays the forecast's.
  const sky = readSky ?? skyFromCode(weather.weatherCode, weather.cloudCover);
  const { today } = weather;
  const date = weather.time.slice(0, 10);
  const { latitude, longitude, utcOffsetSeconds } = weather;
  const windows = useMemo(
    () => sunWindows(latitude, longitude, date, utcOffsetSeconds),
    [latitude, longitude, date, utcOffsetSeconds],
  );

  return (
    <>
      <div className="flex items-center gap-4">
        <SkyIcon
          sky={sky}
          isDay={weather.isDay}
          className="size-12 shrink-0 text-amber-500 sm:size-14"
        />
        <div>
          <p className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {round(weather.temperature)}°C
          </p>
          <p className="text-sm text-muted-foreground">
            {tCodes(weatherCodeKey(weather.weatherCode))} ·{" "}
            {t("feelsLike", { temp: round(weather.apparentTemperature) })}
          </p>
        </div>
        <div className="ml-auto text-right text-sm">
          <p className="text-muted-foreground">{t("today")}</p>
          <p className="font-medium">{tCodes(weatherCodeKey(today.weatherCode))}</p>
          <p className="text-muted-foreground">
            {round(today.temperatureMin)}° / {round(today.temperatureMax)}°
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <Stat
          icon={Umbrella}
          label={t("rainfall")}
          value={`${today.precipitationSum.toFixed(1)} mm`}
          sub={t("rainNow", { value: weather.precipitation.toFixed(1) })}
        />
        <Stat
          icon={CloudRain}
          label={t("rainChance")}
          value={today.precipitationProbability === null ? "—" : `${today.precipitationProbability}%`}
          sub={t("cloudCover", { value: weather.cloudCover })}
        />
        <Stat
          icon={Droplets}
          label={t("humidity")}
          value={`${weather.humidity}%`}
          sub={t("uv", { now: weather.uvIndex.toFixed(0), max: today.uvIndexMax.toFixed(0) })}
        />
        <Stat icon={Wind} label={t("wind")} value={`${round(weather.windSpeed)} km/h`} />
        <Stat icon={Sunrise} label={t("sunrise")} value={formatClock(today.sunrise)} />
        <Stat icon={Sunset} label={t("sunset")} value={formatClock(today.sunset)} />
        <Stat
          icon={Sun}
          label={t("goldenHour")}
          value={range(windows.eveningGolden)}
          sub={t("goldenMorning", { range: range(windows.morningGolden) })}
        />
        <Stat
          icon={MoonStar}
          label={t("blueHour")}
          value={range(windows.eveningBlue)}
          sub={t("goldenMorning", { range: range(windows.morningBlue) })}
        />
      </div>
    </>
  );
}

export function WeatherPanel({
  weather,
  light,
}: {
  weather: WeatherHook;
  light?: {
    predicted: LightReading;
    current: LightReading;
    override: ReturnType<typeof useSkyOverride>;
  };
}) {
  const t = useTranslations("Weather");
  const locale = useLocale();
  const [searchOpen, setSearchOpen] = useState(false);
  const loading = weather.status === "loading";
  const needsManualPlace =
    weather.error === "denied" || weather.error === "location-unavailable";
  const showSearch = searchOpen || (needsManualPlace && !weather.weather);

  return (
    <Card className="w-full">
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            {weather.place ? (
              <p className="truncate font-semibold">
                {weather.place.name}
                {weather.place.country && (
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · {weather.place.country}
                  </span>
                )}
              </p>
            ) : loading ? (
              <Skeleton className="h-5 w-40" />
            ) : (
              <p className="font-semibold">{t("noLocation")}</p>
            )}
            <p className="text-xs text-muted-foreground">
              {loading
                ? t("loading")
                : weather.updatedAt
                  ? t(weather.stale ? "offlineAt" : "updatedAt", {
                      time: weather.updatedAt.toLocaleTimeString(locale === "vi" ? "vi-VN" : "en-GB", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    })
                  : t("source")}
            </p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <Button variant="outline" size="sm" onClick={weather.refresh} disabled={loading}>
              <RotateCw className={cn(loading && "animate-spin")} />
              <span className="sr-only sm:not-sr-only">{t("refresh")}</span>
            </Button>
            <Button
              variant={showSearch ? "secondary" : "outline"}
              size="sm"
              onClick={() => setSearchOpen((o) => !o)}
              aria-expanded={showSearch}
            >
              {searchOpen ? <X /> : <Search />}
              <span className="sr-only sm:not-sr-only">{t("changeLocation")}</span>
            </Button>
          </div>
        </div>

        {showSearch && (
          <CitySearch
            onPick={(place) => {
              setSearchOpen(false);
              weather.choosePlace(place);
            }}
            onLocateMe={() => {
              setSearchOpen(false);
              weather.locateMe();
            }}
          />
        )}

        {weather.status === "error" && weather.error && (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {t(`errors.${weather.error}`)}
          </p>
        )}

        {weather.weather ? (
          <div className={cn("flex flex-col gap-4 transition-opacity", loading && "opacity-50")}>
            {light && <SkyChips weather={weather.weather} {...light} />}
            <WeatherDetails weather={weather.weather} sky={light?.current.sky} />
          </div>
        ) : (
          loading && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <Skeleton className="size-14 rounded-full" />
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-10 w-28" />
                  <Skeleton className="h-4 w-40" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-16" />
                ))}
              </div>
            </div>
          )
        )}
      </CardContent>
    </Card>
  );
}
