// Decides what the light is actually like. Cloud percentage alone is a poor guide (thin high
// cloud still leaves hard sun), so a dry sky is judged by how much sunlight gets through.

import { clearSkyRadiation, localToUtcMs, phaseOf, solarElevation, type LightPhase } from "@/lib/sun";
import { skyFromCode, type HourlyPoint, type Sky, type Weather } from "@/lib/weather";

export type SkyState = { sky: Sky; harsh: boolean };

export type LightReading = SkyState & {
  source: "user" | "satellite" | "model";
  /** Share of cloudless-sky sunlight that is getting through (0–1+), when it can be measured. */
  clearness: number | null;
  /** Whether the weather models agree with this reading. */
  agreement: "high" | "low";
  /** The other likely sky, when the models disagree. */
  alternative?: SkyState;
  agreeing: number;
  total: number;
};

type Clouds = { cloudLow: number | null; cloudMid: number | null; cloudHigh: number | null };

export type LightInput = {
  weatherCode: number;
  /** Forecast hours only: chance of rain in percent. */
  rainProbability?: number | null;
  /** Sun elevation in the middle of the period the radiation was averaged over. */
  elevation: number;
  radiation: number | null;
  uvIndex: number;
  cloudCover: number;
  cloudLow: number | null;
  cloudMid: number | null;
  cloudHigh: number | null;
  models: (Clouds & { elevation: number; radiation: number | null; cloudCover: number | null })[];
  satellite?: { elevation: number; radiation: number };
};

/** A hook for adjusting a reading, e.g. from the user's past corrections. None are in use yet. */
export type LightAdjuster = (reading: LightReading, input: LightInput) => LightReading;

const RAIN_PROBABILITY_THRESHOLD = 50;
/** Below this sun elevation radiation is too weak to tell cloudy from clear. */
const MIN_MEASURABLE_ELEVATION = 5;
const CLEAR_SKY_INDEX = 0.7;
const OVERCAST_INDEX = 0.4;

function clearnessOf(elevation: number, radiation: number | null) {
  if (radiation === null || elevation <= MIN_MEASURABLE_ELEVATION) return null;
  return radiation / clearSkyRadiation(elevation);
}

/** Low and mid cloud block the sun; high cloud barely dims it. */
function effectiveCloud(input: Clouds & { cloudCover: number }) {
  if (input.cloudLow === null || input.cloudMid === null || input.cloudHigh === null) {
    return input.cloudCover;
  }
  const thick = Math.max(input.cloudLow, input.cloudMid);
  return thick + 0.3 * input.cloudHigh * (1 - thick / 100);
}

function skyFromLight(clearness: number | null, cloud: number): Sky {
  if (clearness !== null) {
    if (clearness >= CLEAR_SKY_INDEX) return "clear";
    return clearness >= OVERCAST_INDEX ? "partly" : "overcast";
  }
  if (cloud >= 75) return "overcast";
  return cloud >= 35 ? "partly" : "clear";
}

const isHarsh = (sky: Sky, elevation: number, uvIndex: number) =>
  sky === "clear" && elevation > 6 && (elevation > 45 || uvIndex >= 6);

export function readLight(input: LightInput, adjusters: LightAdjuster[] = []): LightReading {
  const finish = (reading: LightReading) => adjusters.reduce((r, adjust) => adjust(r, input), reading);
  const base = { source: "model" as const, clearness: null, agreement: "high" as const, agreeing: 0, total: 0 };

  // Rain, storm, snow and fog: the models do well, and they matter more than the sunlight.
  const fromCode = skyFromCode(input.weatherCode);
  if (fromCode === "rain" || fromCode === "storm" || fromCode === "snow" || fromCode === "fog") {
    return finish({ ...base, sky: fromCode, harsh: false });
  }
  if ((input.rainProbability ?? 0) >= RAIN_PROBABILITY_THRESHOLD) {
    return finish({ ...base, sky: "rain", harsh: false });
  }

  const measured = input.satellite
    ? clearnessOf(input.satellite.elevation, input.satellite.radiation)
    : null;
  const clearness = measured ?? clearnessOf(input.elevation, input.radiation);
  const sky = skyFromLight(clearness, effectiveCloud(input));

  const votes = input.models
    .filter((m) => m.cloudCover !== null)
    // Same rule as the main reading, so a difference means the models really disagree.
    .map((m) =>
      skyFromLight(clearnessOf(m.elevation, m.radiation), effectiveCloud({ ...m, cloudCover: m.cloudCover! })),
    );
  const agreeing = votes.filter((v) => v === sky).length;
  // A measurement beats any number of forecasts.
  const uncertain = measured === null && votes.length >= 2 && agreeing * 2 <= votes.length;
  const count = (s: Sky) => votes.filter((v) => v === s).length;
  const other = uncertain
    ? votes.filter((v) => v !== sky).sort((a, b) => count(b) - count(a))[0]
    : undefined;

  return finish({
    sky,
    harsh: isHarsh(sky, input.elevation, input.uvIndex),
    source: measured === null ? "model" : "satellite",
    clearness,
    agreement: other ? "low" : "high",
    alternative: other ? { sky: other, harsh: isHarsh(other, input.elevation, input.uvIndex) } : undefined,
    agreeing,
    total: votes.length,
  });
}

const HOUR_MS = 3_600_000;

function elevationAt(weather: Weather, utcMs: number) {
  return solarElevation(weather.latitude, weather.longitude, utcMs);
}

function modelsForHour(weather: Weather, index: number) {
  const start = localToUtcMs(weather.hourly[index]?.time ?? weather.time, weather.utcOffsetSeconds);
  const elevation = elevationAt(weather, start + HOUR_MS / 2);
  return weather.models.map((m) => ({
    elevation,
    radiation: m.shortwave[index] ?? null,
    cloudCover: m.cloudCover[index] ?? null,
    cloudLow: m.cloudLow?.[index] ?? null,
    cloudMid: m.cloudMid?.[index] ?? null,
    cloudHigh: m.cloudHigh?.[index] ?? null,
  }));
}

export function phaseNow(weather: Weather): LightPhase {
  return phaseOf(elevationAt(weather, localToUtcMs(weather.time, weather.utcOffsetSeconds)));
}

/** The light right now. */
export function readNow(weather: Weather, adjusters?: LightAdjuster[]): LightReading {
  const now = localToUtcMs(weather.time, weather.utcOffsetSeconds);
  const hour = weather.time.slice(0, 13);
  const index = weather.hourly.findIndex((p) => p.time.startsWith(hour));
  const satellite = weather.satellite;
  return readLight(
    {
      weatherCode: weather.weatherCode,
      // The current value is a 15-minute mean (satellite: 10), so look at its middle.
      elevation: elevationAt(weather, now - 7.5 * 60_000),
      radiation: weather.shortwave,
      uvIndex: weather.uvIndex,
      cloudCover: weather.cloudCover,
      cloudLow: weather.cloudLow,
      cloudMid: weather.cloudMid,
      cloudHigh: weather.cloudHigh,
      models: index >= 0 ? modelsForHour(weather, index) : [],
      satellite: satellite
        ? {
            elevation: elevationAt(
              weather,
              localToUtcMs(satellite.time, weather.utcOffsetSeconds) - 5 * 60_000,
            ),
            radiation: satellite.shortwave,
          }
        : undefined,
    },
    adjusters,
  );
}

/** The light during one forecast hour. */
export function readHour(
  weather: Weather,
  point: HourlyPoint,
  index: number,
  adjusters?: LightAdjuster[],
): LightReading {
  const start = localToUtcMs(point.time, weather.utcOffsetSeconds);
  return readLight(
    {
      weatherCode: point.weatherCode,
      rainProbability: point.precipitationProbability,
      elevation: elevationAt(weather, start + HOUR_MS / 2),
      radiation: point.shortwave,
      uvIndex: point.uvIndex,
      cloudCover: point.cloudCover,
      cloudLow: point.cloudLow,
      cloudMid: point.cloudMid,
      cloudHigh: point.cloudHigh,
      models: modelsForHour(weather, index),
    },
    adjusters,
  );
}
