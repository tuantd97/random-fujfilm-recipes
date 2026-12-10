// Weather data from Open-Meteo (https://open-meteo.com), place names from
// BigDataCloud's free client-side reverse geocoder and Open-Meteo's geocoding
// search. All are keyless and CORS-enabled, so they run in the browser.

import { localToUtcMs } from "@/lib/sun";

export type Place = {
  latitude: number;
  longitude: number;
  /** Display name, e.g. "Hoàn Kiếm, Hà Nội". */
  name: string;
  country?: string;
  /** Language `name` and `country` are in. */
  locale?: string;
  /** "gps" = from the browser's location, "search" = picked by the user. */
  source: "gps" | "search";
};

export type HourlyPoint = {
  /** Local wall-clock hour, e.g. "2026-11-25T17:00". */
  time: string;
  temperature: number;
  weatherCode: number;
  cloudCover: number;
  precipitation: number;
  precipitationProbability: number | null;
  uvIndex: number;
  isDay: boolean;
  /** Mean sunlight (W/m²) from this hour to the next. */
  shortwave: number | null;
  cloudLow: number | null;
  cloudMid: number | null;
  cloudHigh: number | null;
};

/** One weather model's hourly view, aligned with `Weather.hourly`. */
export type ModelSeries = {
  shortwave: (number | null)[];
  cloudCover: (number | null)[];
  cloudLow: (number | null)[];
  cloudMid: (number | null)[];
  cloudHigh: (number | null)[];
};

/** The newest satellite measurement of sunlight, when there is a recent one. */
export type SatelliteReading = { time: string; shortwave: number };

export type SunTimes = { sunrise: string; sunset: string };

export type Weather = {
  /** Local time at the place, as returned by Open-Meteo (no offset). */
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  precipitation: number;
  weatherCode: number;
  cloudCover: number;
  windSpeed: number;
  isDay: boolean;
  uvIndex: number;
  latitude: number;
  longitude: number;
  utcOffsetSeconds: number;
  /** Mean sunlight (W/m²) over the 15 minutes before `time`. */
  shortwave: number | null;
  cloudLow: number | null;
  cloudMid: number | null;
  cloudHigh: number | null;
  /** Other models, to tell how certain the forecast is. */
  models: ModelSeries[];
  satellite: SatelliteReading | null;
  today: {
    weatherCode: number;
    temperatureMax: number;
    temperatureMin: number;
    precipitationSum: number;
    precipitationProbability: number | null;
    sunrise: string;
    sunset: string;
    uvIndexMax: number;
  };
  /** Today and tomorrow, so the 12-hour outlook can cross midnight. */
  days: SunTimes[];
  hourly: HourlyPoint[];
};

const CURRENT_FIELDS = [
  "temperature_2m",
  "apparent_temperature",
  "relative_humidity_2m",
  "precipitation",
  "weather_code",
  "cloud_cover",
  "wind_speed_10m",
  "is_day",
  "uv_index",
  "shortwave_radiation",
  "cloud_cover_low",
  "cloud_cover_mid",
  "cloud_cover_high",
];

const HOURLY_FIELDS = [
  "temperature_2m",
  "weather_code",
  "cloud_cover",
  "precipitation",
  "precipitation_probability",
  "uv_index",
  "is_day",
  "shortwave_radiation",
  "cloud_cover_low",
  "cloud_cover_mid",
  "cloud_cover_high",
];

const COMPARE_MODELS = ["ecmwf_ifs025", "gfs_seamless", "icon_seamless", "jma_seamless"];
/** Satellite data older than this says nothing about the sky right now. */
const SATELLITE_MAX_AGE_MS = 90 * 60_000;
/** The extra sources are a bonus: don't let them hold up the weather. */
const EXTRA_TIMEOUT_MS = 6000;

const DAILY_FIELDS = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_sum",
  "precipitation_probability_max",
  "sunrise",
  "sunset",
  "uv_index_max",
];

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

type Series = Record<string, (number | string | null)[]>;

/** Open-Meteo's radiation is the mean of the hour *before* its timestamp; shift it to the hour after. */
const nextHour = (values: (number | string | null)[] | undefined, i: number) =>
  (values?.[i + 1] as number | null | undefined) ?? null;

async function fetchModels(coords: Record<string, string>): Promise<ModelSeries[]> {
  const params = new URLSearchParams({
    ...coords,
    hourly: "cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,shortwave_radiation",
    models: COMPARE_MODELS.join(","),
    timezone: "auto",
    forecast_days: "2",
  });
  const { hourly } = await getJson<{ hourly: Series }>(
    `https://api.open-meteo.com/v1/forecast?${params}`,
    AbortSignal.timeout(EXTRA_TIMEOUT_MS),
  );
  return COMPARE_MODELS.map((model) => {
    const radiation = hourly[`shortwave_radiation_${model}`];
    const cloud = hourly[`cloud_cover_${model}`] ?? [];
    const series = (name: string) =>
      cloud.map((_, i) => (hourly[`${name}_${model}`]?.[i] as number | null | undefined) ?? null);
    return {
      shortwave: cloud.map((_, i) => nextHour(radiation, i)),
      cloudCover: series("cloud_cover"),
      cloudLow: series("cloud_cover_low"),
      cloudMid: series("cloud_cover_mid"),
      cloudHigh: series("cloud_cover_high"),
    };
  });
}

async function fetchSatellite(coords: Record<string, string>): Promise<SatelliteReading | null> {
  const params = new URLSearchParams({
    ...coords,
    hourly: "shortwave_radiation",
    models: "satellite_radiation_seamless",
    temporal_resolution: "native",
    past_hours: "3",
    forecast_hours: "1",
    timezone: "auto",
  });
  const data = await getJson<{ hourly: Series; utc_offset_seconds: number }>(
    `https://satellite-api.open-meteo.com/v1/archive?${params}`,
    AbortSignal.timeout(EXTRA_TIMEOUT_MS),
  );
  const { time = [], shortwave_radiation: values = [] } = data.hourly;
  for (let i = time.length - 1; i >= 0; i--) {
    const value = values[i];
    if (typeof value !== "number") continue;
    const age = Date.now() - localToUtcMs(time[i] as string, data.utc_offset_seconds);
    return age >= 0 && age <= SATELLITE_MAX_AGE_MS ? { time: time[i] as string, shortwave: value } : null;
  }
  return null;
}

export async function fetchWeather(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<Weather> {
  const coords = { latitude: latitude.toFixed(4), longitude: longitude.toFixed(4) };
  const params = new URLSearchParams({
    ...coords,
    current: CURRENT_FIELDS.join(","),
    hourly: HOURLY_FIELDS.join(","),
    daily: DAILY_FIELDS.join(","),
    timezone: "auto",
    forecast_days: "2",
  });
  const models = fetchModels(coords).catch(() => []);
  const satellite = fetchSatellite(coords).catch(() => null);
  type Response = {
    utc_offset_seconds: number;
    current: Record<string, number> & { time: string };
    hourly: Record<string, (number | string | null)[]>;
    daily: Record<string, (number | string | null)[]>;
  };
  const { current: c, hourly: h, daily: d, utc_offset_seconds } = await getJson<Response>(
    `https://api.open-meteo.com/v1/forecast?${params}`,
    signal,
  );
  const day = (key: string) => d[key]?.[0];
  return {
    time: c.time,
    temperature: c.temperature_2m,
    apparentTemperature: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    precipitation: c.precipitation,
    weatherCode: c.weather_code,
    cloudCover: c.cloud_cover,
    windSpeed: c.wind_speed_10m,
    isDay: c.is_day === 1,
    uvIndex: c.uv_index,
    latitude,
    longitude,
    utcOffsetSeconds: utc_offset_seconds,
    shortwave: c.shortwave_radiation ?? null,
    cloudLow: c.cloud_cover_low ?? null,
    cloudMid: c.cloud_cover_mid ?? null,
    cloudHigh: c.cloud_cover_high ?? null,
    models: await models,
    satellite: await satellite,
    today: {
      weatherCode: day("weather_code") as number,
      temperatureMax: day("temperature_2m_max") as number,
      temperatureMin: day("temperature_2m_min") as number,
      precipitationSum: day("precipitation_sum") as number,
      precipitationProbability: (day("precipitation_probability_max") as number | null) ?? null,
      sunrise: day("sunrise") as string,
      sunset: day("sunset") as string,
      uvIndexMax: day("uv_index_max") as number,
    },
    days: (d.sunrise ?? []).map((sunrise, i) => ({
      sunrise: sunrise as string,
      sunset: d.sunset[i] as string,
    })),
    hourly: (h.time ?? []).map((time, i) => ({
      time: time as string,
      temperature: h.temperature_2m[i] as number,
      weatherCode: h.weather_code[i] as number,
      cloudCover: h.cloud_cover[i] as number,
      precipitation: h.precipitation[i] as number,
      precipitationProbability: (h.precipitation_probability[i] as number | null) ?? null,
      uvIndex: (h.uv_index[i] as number | null) ?? 0,
      isDay: h.is_day[i] === 1,
      shortwave: nextHour(h.shortwave_radiation, i),
      cloudLow: (h.cloud_cover_low[i] as number | null) ?? null,
      cloudMid: (h.cloud_cover_mid[i] as number | null) ?? null,
      cloudHigh: (h.cloud_cover_high[i] as number | null) ?? null,
    })),
  };
}

/** Open-Meteo only knows coordinates, so the place name comes from a reverse geocoder. */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
  locale: string,
  signal?: AbortSignal,
): Promise<Pick<Place, "name" | "country">> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    localityLanguage: locale,
  });
  const data = await getJson<{
    city?: string;
    locality?: string;
    principalSubdivision?: string;
    countryName?: string;
  }>(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`, signal);

  const parts = [data.locality, data.city || data.principalSubdivision].filter(
    (p, i, all): p is string => !!p && all.indexOf(p) === i,
  );
  return {
    name: parts.join(", ") || formatCoords(latitude, longitude),
    country: data.countryName,
  };
}

export type PlaceResult = Omit<Place, "source"> & { id: number; region?: string };

export async function searchPlaces(
  query: string,
  locale: string,
  signal?: AbortSignal,
): Promise<PlaceResult[]> {
  const params = new URLSearchParams({ name: query, count: "6", language: locale, format: "json" });
  const data = await getJson<{
    results?: {
      id: number;
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }[];
  }>(`https://geocoding-api.open-meteo.com/v1/search?${params}`, signal);
  return (data.results ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    region: r.admin1,
    country: r.country,
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

export function getBrowserPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("unsupported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10_000,
      maximumAge: 10 * 60_000,
    });
  });
}

export function formatCoords(latitude: number, longitude: number) {
  return `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`;
}

// WMO weather interpretation codes with a `WeatherCodes` message, see https://open-meteo.com/en/docs
const KNOWN_CODES = new Set([
  0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86,
  95, 96, 99,
]);

export function weatherCodeKey(code: number) {
  return KNOWN_CODES.has(code) ? String(code) : "unknown";
}

export type Sky = "clear" | "partly" | "overcast" | "fog" | "rain" | "storm" | "snow";

export function skyFromCode(code: number, cloudCover?: number): Sky {
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code === 45 || code === 48) return "fog";
  if (code === 3 || (cloudCover !== undefined && cloudCover >= 75)) return "overcast";
  if (code === 2 || (cloudCover !== undefined && cloudCover >= 35)) return "partly";
  return "clear";
}

export function formatClock(isoLocal: string) {
  return isoLocal.split("T")[1]?.slice(0, 5) ?? "";
}
