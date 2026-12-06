/**
 * The preferences' schema, framework-free and unit-tested.
 *
 * The store (src/core/prefs.tsx) needs react-native; the shape and the
 * parse don't. The parser refuses anything the accent keys don't know so a
 * hand-edited or future-format store can never tint the app wrong.
 */
import type { AccentKey } from "../theme/tokens";

export type Prefs = {
  world: AccentKey | null;
  lock: boolean;
};

export const DEFAULT_PREFS: Prefs = { world: null, lock: false };

/** Pure: stored JSON → prefs, refusing anything the accent keys don't know. */
export function parsePrefs(raw: string | null): Prefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const data = JSON.parse(raw) as Partial<Prefs>;
    const world = data.world === "indigo" || data.world === "sage" || data.world === "us" ? data.world : null;
    return { world, lock: data.lock === true };
  } catch {
    return DEFAULT_PREFS;
  }
}
