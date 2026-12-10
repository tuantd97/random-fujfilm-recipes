// Every manual sky correction is kept on this device, next to what the app had predicted.
// Nothing reads it yet: it is the history a future auto-correction would learn from.

import type { LightAdjuster, LightReading, SkyState } from "@/lib/light";
import type { LightPhase } from "@/lib/sun";
import type { Sky } from "@/lib/weather";

export type LightFeedback = {
  v: 1;
  at: string;
  latitude: number;
  longitude: number;
  phase: LightPhase;
  predicted: Pick<LightReading, "sky" | "harsh" | "source" | "clearness" | "agreement">;
  actual: SkyState & { sky: Sky };
};

const KEY = "light-feedback";
const MAX_ENTRIES = 300;

export function readFeedback(): LightFeedback[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed as LightFeedback[]) : [];
  } catch {
    return [];
  }
}

export function recordFeedback(entry: LightFeedback) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...readFeedback(), entry].slice(-MAX_ENTRIES)));
  } catch {
    // Storage can be blocked or full; the correction itself still applies.
  }
}

/**
 * Placeholder for learning from the history (e.g. "here, 'cloudy' is usually sunny, so lower
 * the thresholds"). Pass the result to `readNow` / `readHour` once it does something.
 */
export function feedbackAdjuster(history: LightFeedback[]): LightAdjuster {
  void history;
  return (reading) => reading;
}
