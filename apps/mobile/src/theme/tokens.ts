/**
 * The Lovora design tokens, rendered for React Native.
 *
 * The single source of truth is `@lovora/ui-tokens` — the same values the web
 * compiles to CSS custom properties. Nothing here invents a colour, radius or
 * duration; this module only *converts* the token units (rem/px/ms strings)
 * into the numbers RN stylesheets need, and names the font files loaded by
 * the app. If a value isn't derived from a token, it doesn't belong here.
 */
import {
  baseDark,
  baseLight,
  motion as motionTokens,
  radii as radiiTokens,
  space as spaceTokens,
  worldDark,
  worldLight,
} from "@lovora/ui-tokens";

/** rem → px at the standard 16px root, matching the web's rendering. */
const rem = (value: string): number => Number.parseFloat(value) * 16;
/** "18px" → 18. */
const px = (value: string): number => Number.parseFloat(value);
/** "200ms" → 200. */
const ms = (value: string): number => Number.parseFloat(value);

/**
 * The palette every screen paints with: the colour keys the light and dark
 * palettes share (the light-only `night`, `pearl` and `glow` stay a web
 * concern). Values are strings so the tokens remain the source of truth.
 */
export type Palette = {
  readonly [K in keyof typeof baseLight as K extends keyof typeof baseDark ? K : never]: string;
};

export const lightPalette: Palette = baseLight;
export const darkPalette: Palette = baseDark;

/** World accents, per scheme. The couple picks a world in settings. */
export const worldAccents = {
  light: worldLight,
  dark: worldDark,
} as const;

export type AccentKey = keyof typeof worldLight;

/** The accent a world paints with, given the active scheme. */
export function accentFor(
  scheme: "light" | "dark",
  world: AccentKey,
): { accent: string; accentSoft: string; accent2: string; glow: string | undefined } {
  const set = scheme === "dark" ? worldDark : worldLight;
  const entry = set[world];
  return {
    accent: entry.accent,
    accentSoft: entry.accentSoft,
    accent2: entry.accent2,
    // Dark worlds don't define a glow; RN elevation doesn't need it.
    glow: "glow" in entry ? entry.glow : undefined,
  };
}

/** Spacing on the 4px base rhythm, as numbers. */
export const space = Object.fromEntries(
  Object.entries(spaceTokens)
    .filter(([key]) => /^\d+$/.test(key))
    .map(([key, value]) => [key, rem(value)]),
) as unknown as Record<"0" | "1" | "2" | "3" | "4" | "5" | "6" | "8" | "10" | "12" | "16", number>;

/** Named measures the web shell uses, in px. */
export const measure = {
  fieldY: rem(spaceTokens.fieldY),
  fieldX: rem(spaceTokens.fieldX),
  buttonY: rem(spaceTokens.buttonY),
  buttonX: rem(spaceTokens.buttonX),
  touch: px(spaceTokens.touch),
  header: px(spaceTokens.header),
} as const;

export const radii = {
  code: px(radiiTokens.code),
  control: px(radiiTokens.control),
  field: px(radiiTokens.field),
  panel: px(radiiTokens.panel),
  media: px(radiiTokens.media),
  toast: px(radiiTokens.toast),
  card: px(radiiTokens.card),
  tile: px(radiiTokens.tile),
  sheet: px(radiiTokens.sheet),
  pill: 999,
} as const;

export const motion = {
  press: ms(motionTokens.duration.press),
  fast: ms(motionTokens.duration.fast),
  base: ms(motionTokens.duration.base),
  enter: ms(motionTokens.duration.enter),
  lift: ms(motionTokens.duration.lift),
  reveal: ms(motionTokens.duration.reveal),
  slow: ms(motionTokens.duration.slow),
  typing: ms(motionTokens.duration.typing),
} as const;

/**
 * The RN font-family names for the web's four voices. These strings match the
 * fonts loaded in `app/_layout.tsx` via @expo-google-fonts — a name here with
 * no loaded file renders in the system fallback, so the two lists must move
 * together.
 */
export const fonts = {
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemi: "Inter_600SemiBold",
  bodyBold: "Inter_700Bold",
  display: "Fraunces_600SemiBold",
  displayItalic: "Fraunces_400Regular_Italic",
  lux: "CormorantGaramond_600SemiBold",
  luxMedium: "CormorantGaramond_500Medium",
} as const;

/**
 * The type ladder, fixed where the web clamps: native has no viewport, so the
 * mid-range of each clamp becomes the size. Sizes are in pt, line heights in
 * units of em.
 */
export const type = {
  eyebrow: { size: 11.5, lineHeight: 14, tracking: 2.4, family: fonts.bodyBold },
  eyebrowLux: { size: 11, lineHeight: 12, tracking: 5.2, family: fonts.luxMedium },
  display: { size: 34, lineHeight: 37, tracking: -0.7, family: fonts.display },
  pageTitle: { size: 28, lineHeight: 31, tracking: -0.6, family: fonts.display },
  sectionTitle: { size: 21, lineHeight: 27, tracking: -0.2, family: fonts.display },
  cardTitle: { size: 16, lineHeight: 22, tracking: 0, family: fonts.bodySemi },
  body: { size: 15, lineHeight: 24, tracking: 0, family: fonts.body },
  bodySerif: { size: 17, lineHeight: 26, tracking: 0, family: fonts.luxMedium },
  small: { size: 13, lineHeight: 19, tracking: 0, family: fonts.body },
  meta: { size: 11.5, lineHeight: 16, tracking: 0.2, family: fonts.body },
  label: { size: 13, lineHeight: 18, tracking: 0.2, family: fonts.bodySemi },
  button: { size: 14.5, lineHeight: 20, tracking: 0, family: fonts.bodySemi },
  field: { size: 15.5, lineHeight: 22, tracking: 0, family: fonts.body },
} as const;

/**
 * Shadows: the web token strings use CSS functions RN can't parse
 * (`color-mix`), so each RN shadow re-expresses the *intent* of the matching
 * token (quiet, close to the surface, never decorative) with RN primitives.
 */
export const elevation = {
  /** tokens.shadows.hairline */
  hairline: { shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  /** tokens.shadows.pop */
  pop: { shadowColor: "#000", shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  /** tokens.shadows.card */
  card: { shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 10 } },
  /** tokens.shadows.stage — the always-dark media surface. */
  stage: { shadowColor: "#120614", shadowOpacity: 0.5, shadowRadius: 40, shadowOffset: { width: 0, height: 24 } },
} as const;

export type Tokens = {
  palette: Palette;
  accent: { accent: string; accentSoft: string; accent2: string; glow: string | undefined };
  world: AccentKey;
};
