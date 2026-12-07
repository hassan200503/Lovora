import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme";
import { Text } from "./text";

/**
 * The wordmark and the branded splash. The wordmark is set in Fraunces —
 * the display voice — with the gold full stop the web shell uses. The splash
 * covers the auth check so the app never flashes an unstyled frame.
 */
export function Wordmark({ size = "display" }: { size?: "display" | "pageTitle" }) {
  return (
    <View style={styles.row}>
      <Text variant={size} family="display" color="ink">
        Lovora
      </Text>
      <Text variant={size === "display" ? "display" : "pageTitle"} family="display" color="gold" style={styles.dot}>
        .
      </Text>
    </View>
  );
}

export function SplashView() {
  const { palette } = useTheme();
  return (
    <View style={[styles.splash, { backgroundColor: palette.bg }]}>
      <Wordmark />
      <Text variant="eyebrowLux" color="muted" style={styles.tagline}>
        EVERY DAY, TOGETHER
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-end" },
  dot: { marginLeft: 2 },
  splash: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  tagline: { letterSpacing: 4 },
});
