/**
 * App preferences — the couple's world accent and the app-lock choice.
 *
 * The world must be known before the first frame paints (the accent is on
 * every screen), so the provider loads it while the splash is up and the
 * root layout holds the splash until it lands. Persistence rides the same
 * hardware-backed store as the session; on web it degrades to localStorage
 * and everywhere last to memory — a lost preference is re-chosen, never a
 * crash.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { parsePrefs, DEFAULT_PREFS, type Prefs } from "./prefs-schema";

export type { Prefs } from "./prefs-schema";
export { DEFAULT_PREFS, parsePrefs } from "./prefs-schema";

const KEY = "lovora.prefs.v1";

async function readStore(): Promise<string | null> {
  try {
    if (Platform.OS === "web") {
      return typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
    }
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

async function writeStore(raw: string): Promise<void> {
  try {
    if (Platform.OS === "web") {
      window.localStorage.setItem(KEY, raw);
      return;
    }
    await SecureStore.setItemAsync(KEY, raw, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    // A preference that fails to persist is a preference that resets — fine.
  }
}

export type PrefsState = {
  prefs: Prefs;
  loaded: boolean;
  update: (next: Partial<Prefs>) => void;
};

/** Loads once on mount; `update` writes through optimistically. */
export function usePrefsState(): PrefsState {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    void readStore().then((raw) => {
      if (!alive) return;
      setPrefs(parsePrefs(raw));
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  return useMemo<PrefsState>(
    () => ({
      prefs,
      loaded,
      update: (next) => {
        setPrefs((current) => {
          const merged = { ...current, ...next };
          void writeStore(JSON.stringify(merged));
          return merged;
        });
      },
    }),
    [prefs, loaded],
  );
}

const PrefsContext = createContext<PrefsState | null>(null);

export function PrefsProvider({ value, children }: { value: PrefsState; children: ReactNode }) {
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): PrefsState {
  const value = useContext(PrefsContext);
  if (!value) throw new Error("usePrefs must be used inside <PrefsProvider>");
  return value;
}
