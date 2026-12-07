import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import {
  accentFor,
  darkPalette,
  lightPalette,
  type AccentKey,
  type Palette,
  type Tokens,
} from "./tokens";

/**
 * Theme provider: scheme + the couple's world accent, resolved once per
 * render. The world is persisted in settings; "us" is the brand default.
 */
const ThemeContext = createContext<Tokens | null>(null);

export type ThemeProviderProps = {
  children: ReactNode;
  /** The couple's chosen world accent; defaults to the Lovora red. */
  world?: AccentKey;
};

export function ThemeProvider({ children, world = "us" }: ThemeProviderProps) {
  const scheme = useColorScheme();
  const value = useMemo<Tokens>(() => {
    const resolved = scheme === "light" ? "light" : "dark";
    return {
      palette: resolved === "dark" ? darkPalette : lightPalette,
      accent: accentFor(resolved, world),
      world,
    };
  }, [scheme, world]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Tokens {
  const tokens = useContext(ThemeContext);
  if (!tokens) throw new Error("useTheme must be used inside <ThemeProvider>");
  return tokens;
}

export type { Palette };
