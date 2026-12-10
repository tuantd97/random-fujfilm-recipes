"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import type { LightReading, SkyState } from "@/lib/light";
import type { Weather } from "@/lib/weather";

const KEY = "sky-override";
const EVENT = "sky-override-change";
/** The sky changes: a correction stops applying after this long. */
const LIFETIME_MS = 90 * 60_000;
/** Roughly 5 km: further than that, the correction was about somewhere else. */
const MAX_DISTANCE_DEG = 0.045;

export type SkyOverride = SkyState & { at: number; latitude: number; longitude: number };

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/** The stored correction as raw JSON, or null when there is none that applies here and now. */
function snapshot(latitude?: number, longitude?: number) {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw || latitude === undefined || longitude === undefined) return null;
    const saved = JSON.parse(raw) as SkyOverride;
    const near =
      Math.abs(saved.latitude - latitude) < MAX_DISTANCE_DEG &&
      Math.abs(saved.longitude - longitude) < MAX_DISTANCE_DEG;
    return near && Date.now() - saved.at < LIFETIME_MS ? raw : null;
  } catch {
    return null;
  }
}

function write(value: SkyOverride | null) {
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value));
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the correction can't be kept.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The user's "what the sky really looks like", for the place the weather is shown for. */
export function useSkyOverride(weather: Weather | undefined) {
  const latitude = weather?.latitude;
  const longitude = weather?.longitude;
  const raw = useSyncExternalStore(
    subscribe,
    () => snapshot(latitude, longitude),
    () => null,
  );
  const override = useMemo(() => (raw ? (JSON.parse(raw) as SkyOverride) : undefined), [raw]);

  // Re-render when the correction runs out while the page stays open.
  useEffect(() => {
    if (!override) return;
    const timer = setTimeout(
      () => window.dispatchEvent(new Event(EVENT)),
      override.at + LIFETIME_MS - Date.now() + 1000,
    );
    return () => clearTimeout(timer);
  }, [override]);

  const choose = useCallback(
    (state: SkyState) => {
      if (latitude === undefined || longitude === undefined) return;
      write({ ...state, at: Date.now(), latitude, longitude });
    },
    [latitude, longitude],
  );
  const clear = useCallback(() => write(null), []);

  return { override, choose, clear };
}

export function applyOverride(reading: LightReading, override: SkyOverride | undefined): LightReading {
  if (!override) return reading;
  return {
    ...reading,
    sky: override.sky,
    harsh: override.harsh,
    source: "user",
    agreement: "high",
    alternative: undefined,
  };
}
