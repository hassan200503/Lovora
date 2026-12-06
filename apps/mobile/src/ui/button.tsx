import { memo, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text as RNText, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../theme/theme";
import { radii, space } from "../theme/tokens";
import { Text } from "./text";

/**
 * The one button. `gold` is the moment (primary, rare); `accent` is the
 * action; `quiet` and `danger` are outline tones. Height never drops below
 * the 44pt touch minimum; the press state dims rather than scales.
 */
export type ButtonTone = "gold" | "accent" | "quiet" | "danger";

export type ButtonProps = {
  label: string;
  onPress: () => void;
  tone?: ButtonTone;
  /** Blocks interaction and shows a spinner; the label stays put so nothing shifts. */
  busy?: boolean;
  disabled?: boolean;
  /** Stretch to the container width (form columns). */
  block?: boolean;
  style?: StyleProp<ViewStyle>;
};

function ButtonImpl({ label, onPress, tone = "accent", busy = false, disabled = false, block = false, style }: ButtonProps) {
  const { palette } = useTheme();
  const off = disabled || busy;

  // Ink choices mirror the web: dark ink on gold, white ink on the accent,
  // palette ink for outline tones. No runtime contrast guessing.
  const skin = (() => {
    switch (tone) {
      case "gold":
        return { bg: palette.gold, ink: "#17130f", line: "transparent" as const };
      case "accent":
        return { bg: palette.accent, ink: palette.accentInk, line: "transparent" as const };
      case "quiet":
        return { bg: "transparent", ink: palette.ink, line: palette.line };
      case "danger":
        return { bg: "transparent", ink: palette.danger, line: palette.danger };
    }
  })();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        block && styles.block,
        {
          backgroundColor: skin.bg,
          borderColor: skin.line,
          opacity: off ? 0.5 : pressed ? 0.82 : 1,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={skin.ink} />
      ) : (
        <RNText style={[styles.label, { color: skin.ink }]}>{label}</RNText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 44,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  block: {
    alignSelf: "stretch",
  },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    lineHeight: 20,
  },
  card: {
    borderRadius: radii.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space[5],
  },
  stretch: { alignSelf: "stretch" },
  chip: {
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
});

export const Button = memo(ButtonImpl);

/**
 * A pressable card with the standard press language (dim, never scale).
 * Screens compose with this instead of raw Pressable so the whole app
 * presses the same way.
 */
export type PressableCardProps = {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

function PressableCardImpl({ children, onPress, onLongPress, style, accessibilityLabel }: PressableCardProps) {
  const { palette } = useTheme();
  const content = (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }, style]}>{children}</View>
  );
  if (!onPress && !onLongPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.stretch, pressed && { opacity: 0.9 }]}
    >
      {content}
    </Pressable>
  );
}

export const PressableCard = memo(PressableCardImpl);

/** The quiet pill: chips, receipts, counts. Never a badge-urgency device. */
export function Chip({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "gold" | "accent" }) {
  const { palette } = useTheme();
  const bg = tone === "gold" ? palette.goldSoft : tone === "accent" ? palette.accentSoft : palette.surface2;
  const ink = tone === "gold" ? palette.goldInk : tone === "accent" ? palette.accent : palette.muted;
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text variant="meta" style={{ color: ink }}>
        {label}
      </Text>
    </View>
  );
}
