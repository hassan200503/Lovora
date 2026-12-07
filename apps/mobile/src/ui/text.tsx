import { memo } from "react";
import { I18nManager, Text as RNText, type StyleProp, type TextProps as RNTextProps, type TextStyle } from "react-native";
import { useTheme } from "../theme/theme";
import { fonts, type } from "../theme/tokens";

/**
 * The one Text every screen renders through.
 *
 * Variants are the type ladder from `@lovora/ui-tokens`; colour is a palette
 * key (never a raw hex) so dark mode and world accents stay coherent. Gold
 * small text uses `goldInk` — `gold` fails contrast below 12px on light
 * surfaces, exactly as the web design rules say.
 */
export type Variant = keyof typeof type;

export type TextProps = RNTextProps & {
  variant?: Variant;
  /** Palette key, or undefined for the variant's natural ink. */
  color?:
    | "ink"
    | "muted"
    | "accent"
    | "accentInk"
    | "gold"
    | "goldInk"
    | "onDark"
    | "onDarkMuted"
    | "danger"
    | "link"
    | "success";
  family?: keyof typeof fonts;
  align?: "left" | "center" | "right";
  italic?: boolean;
  style?: StyleProp<TextStyle>;
};

function TextImpl({ variant = "body", color, family, align, italic, style, ...rest }: TextProps) {
  const { palette } = useTheme();
  const spec = type[variant];

  const resolvedColor = (() => {
    switch (color) {
      case "ink":
        return palette.ink;
      case "muted":
        return palette.muted;
      case "accent":
        return palette.accent;
      case "accentInk":
        return palette.accentInk;
      case "gold":
        return palette.gold;
      case "goldInk":
        return palette.goldInk;
      case "onDark":
        return palette.onDark;
      case "onDarkMuted":
        return palette.onDarkMuted;
      case "danger":
        return palette.danger;
      case "link":
        return palette.link;
      case "success":
        return palette.success;
      default:
        return palette.ink;
    }
  })();

  return (
    <RNText
      {...rest}
      style={[
        {
          fontSize: spec.size,
          lineHeight: spec.lineHeight,
          letterSpacing: I18nManager.isRTL ? 0 : spec.tracking,
          color: resolvedColor,
          fontFamily: family ? fonts[family] : spec.family,
          fontStyle: italic ? "italic" : undefined,
          textAlign: align,
        },
        style,
      ]}
    />
  );
}

export const Text = memo(TextImpl);
