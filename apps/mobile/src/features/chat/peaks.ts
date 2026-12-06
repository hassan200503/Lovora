/**
 * Waveform peaks for voice notes, framework-free.
 *
 * The wire carries up to MAX_PEAKS numbers in 0…1 per voice message. The
 * recorder folds live metering (dBFS, −160…0) with `meteringToPeak` and
 * downsamples with `downsamplePeaks` when a recording ran longer than the
 * bar budget.
 */
import { MAX_PEAKS } from "@lovora/api-client";

/** dBFS (−160…0) → a 0…1 bar height with a small floor so silence still shows. */
export function meteringToPeak(db: number | null | undefined): number {
  if (typeof db !== "number" || !Number.isFinite(db)) return 0.08;
  return Math.min(1, Math.max(0.08, (db + 50) / 50));
}

/** Resamples any number of collected bars down to at most MAX_PEAKS. */
export function downsamplePeaks(collected: number[]): number[] {
  if (collected.length === 0) return [0.1];
  if (collected.length <= MAX_PEAKS) return [...collected, 0.1];
  const peaks: number[] = [];
  for (let i = 0; i < MAX_PEAKS; i++) peaks.push(collected[Math.floor((i * collected.length) / MAX_PEAKS)] ?? 0.1);
  return peaks;
}
