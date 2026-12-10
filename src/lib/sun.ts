// Where the sun is, which decides the light phase (night / blue / golden / day) and how much
// sunlight a cloudless sky would give. Pure math, no network.

export type LightPhase = "night" | "blue" | "golden" | "day";

/** Sun elevations (degrees) where one phase turns into the next. */
export const PHASE_EDGES = { blue: -6, golden: -4, day: 6 } as const;

const RAD = Math.PI / 180;

/** Sun elevation above the horizon in degrees (NOAA solar position equations). */
export function solarElevation(latitude: number, longitude: number, utcMs: number) {
  const julianCentury = (utcMs / 86_400_000 + 2440587.5 - 2451545) / 36525;
  const meanLong = (280.46646 + julianCentury * (36000.76983 + julianCentury * 0.0003032)) % 360;
  const anomaly = 357.52911 + julianCentury * (35999.05029 - 0.0001537 * julianCentury);
  const eccentricity = 0.016708634 - julianCentury * (0.000042037 + 0.0000001267 * julianCentury);
  const center =
    Math.sin(anomaly * RAD) * (1.914602 - julianCentury * (0.004817 + 0.000014 * julianCentury)) +
    Math.sin(2 * anomaly * RAD) * (0.019993 - 0.000101 * julianCentury) +
    Math.sin(3 * anomaly * RAD) * 0.000289;
  const omega = (125.04 - 1934.136 * julianCentury) * RAD;
  const apparentLong = meanLong + center - 0.00569 - 0.00478 * Math.sin(omega);
  const obliquity =
    23 +
    (26 + (21.448 - julianCentury * (46.815 + julianCentury * (0.00059 - julianCentury * 0.001813))) / 60) / 60 +
    0.00256 * Math.cos(omega);
  const declination = Math.asin(Math.sin(obliquity * RAD) * Math.sin(apparentLong * RAD));

  const y = Math.tan((obliquity / 2) * RAD) ** 2;
  const equationOfTime =
    (4 / RAD) *
    (y * Math.sin(2 * meanLong * RAD) -
      2 * eccentricity * Math.sin(anomaly * RAD) +
      4 * eccentricity * y * Math.sin(anomaly * RAD) * Math.cos(2 * meanLong * RAD) -
      0.5 * y * y * Math.sin(4 * meanLong * RAD) -
      1.25 * eccentricity ** 2 * Math.sin(2 * anomaly * RAD));

  const utcMinutes = (utcMs / 60_000) % 1440;
  const solarTime = (utcMinutes + equationOfTime + 4 * longitude + 1440) % 1440;
  const hourAngle = (solarTime / 4 - 180) * RAD;

  const sinElevation =
    Math.sin(latitude * RAD) * Math.sin(declination) +
    Math.cos(latitude * RAD) * Math.cos(declination) * Math.cos(hourAngle);
  return Math.asin(Math.min(1, Math.max(-1, sinElevation))) / RAD;
}

/** Sunlight on flat ground under a cloudless sky, in W/m² (Haurwitz model). */
export function clearSkyRadiation(elevation: number) {
  const cosZenith = Math.sin(elevation * RAD);
  return cosZenith > 0 ? 1098 * cosZenith * Math.exp(-0.059 / cosZenith) : 0;
}

export function phaseOf(elevation: number): LightPhase {
  if (elevation < PHASE_EDGES.blue) return "night";
  if (elevation < PHASE_EDGES.golden) return "blue";
  if (elevation <= PHASE_EDGES.day) return "golden";
  return "day";
}

/** Reads Open-Meteo's local wall-clock time ("2026-11-25T17:00") as an instant. */
export function localToUtcMs(isoLocal: string, utcOffsetSeconds: number) {
  const [date, time = "00:00"] = isoLocal.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return Date.UTC(y, m - 1, d, hh, mm) - utcOffsetSeconds * 1000;
}

export type Window = { from: number; to: number };

/**
 * Blue and golden hour of one local day, morning and evening, in minutes after
 * local midnight. A window is missing where the sun never reaches those angles.
 */
export function sunWindows(latitude: number, longitude: number, date: string, utcOffsetSeconds: number) {
  const midnight = localToUtcMs(`${date}T00:00`, utcOffsetSeconds);
  const found: Partial<Record<`${"morning" | "evening"}${"Blue" | "Golden"}`, Window>> = {};
  let previous = solarElevation(latitude, longitude, midnight);
  for (let minute = 1; minute < 1440; minute++) {
    const elevation = solarElevation(latitude, longitude, midnight + minute * 60_000);
    const phase = phaseOf(elevation);
    if (phase === "blue" || phase === "golden") {
      const half = elevation >= previous ? "morning" : "evening";
      const key = `${half}${phase === "blue" ? "Blue" : "Golden"}` as const;
      const window = found[key];
      if (window) window.to = minute + 1;
      else found[key] = { from: minute, to: minute + 1 };
    }
    previous = elevation;
  }
  return found;
}
