import { describe, expect, it } from "vitest";
import { MAX_PEAKS } from "@lovora/api-client";
import { downsamplePeaks, meteringToPeak } from "../src/features/chat/peaks";

describe("voice note peaks", () => {
  it("maps dBFS to a visible bar", () => {
    expect(meteringToPeak(0)).toBe(1); // full-scale
    expect(meteringToPeak(-50)).toBe(0.08); // floor, still visible
    expect(meteringToPeak(-25)).toBe(0.5);
  });

  it("degrades to the floor when metering is missing", () => {
    expect(meteringToPeak(null)).toBe(0.08);
    expect(meteringToPeak(undefined)).toBe(0.08);
    expect(meteringToPeak(Number.NaN)).toBe(0.08);
  });

  it("downsamples long recordings into the wire's bar budget", () => {
    const collected = Array.from({ length: 400 }, (_, i) => meteringToPeak(-10 - (i % 30)));
    const peaks = downsamplePeaks(collected);
    expect(peaks.length).toBeLessThanOrEqual(MAX_PEAKS);
    expect(peaks.every((p) => p >= 0 && p <= 1)).toBe(true);
  });

  it("keeps short recordings as-is and always closes the bar", () => {
    const peaks = downsamplePeaks([0.4, 0.8, 0.2]);
    expect(peaks).toHaveLength(4);
    expect(peaks[peaks.length - 1]).toBe(0.1);
    expect(downsamplePeaks([])).toEqual([0.1]);
  });
});
