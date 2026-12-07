import { useEffect, useState } from "react";

/**
 * A slowly-ticking clock for anything that renders relative time ("2m ago").
 * Render stays pure: `Date.now()` is only ever called inside the interval
 * callback, and the screen re-renders on the tick.
 */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // Deferred a tick so the effect body itself never calls setState.
    const tick = () => setNow(Date.now());
    const initial = setTimeout(tick, 0);
    const timer = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [intervalMs]);
  // Before the first tick the clock isn't known; callers render a stable,
  // timestampless variant of the UI.
  return now ?? 0;
}
