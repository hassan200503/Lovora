import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Switch, useColorScheme, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { clearSession } from "../../core/secure-session";
import { lockAvailable } from "../../core/lock";
import { usePrefs } from "../../core/prefs";
import { accentFor, type AccentKey } from "../../theme/tokens";
import { useTheme } from "../../theme/theme";
import { radii, space } from "../../theme/tokens";
import { Button, PressableCard } from "../../ui/button";
import { Text } from "../../ui/text";

/** The worlds a couple can choose, in the order the web's settings lists them. */
const WORLD_CHOICES: { key: AccentKey; name: string; note: string }[] = [
  { key: "us", name: "Lovora", note: "The brand red — us." },
  { key: "indigo", name: "Indigo", note: "A quiet evening blue." },
  { key: "sage", name: "Sage", note: "Green, like slow mornings." },
];

/**
 * Settings — the couple's world accent, the app lock, the way out. The
 * accent applies live: the picker writes through the prefs store, the root
 * layout feeds the theme, and every screen re-tints on the next frame.
 */
export default function Settings() {
  const { palette } = useTheme();
  const scheme = useColorScheme();
  const router = useRouter();
  const { prefs, update } = usePrefs();
  const [lockCapable, setLockCapable] = useState<boolean | null>(null);

  useEffect(() => {
    void lockAvailable().then(setLockCapable);
  }, []);

  const accentOf = (world: AccentKey): string => accentFor(scheme === "light" ? "light" : "dark", world).accent;

  async function signOut() {
    await clearSession();
    router.replace("/sign-in");
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: palette.bg }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.page}>
        <Text variant="eyebrow" color="muted">
          SETTINGS
        </Text>
        <Text variant="pageTitle" family="display" color="ink">
          Your space
        </Text>

        <Text variant="sectionTitle" family="display" color="ink" style={styles.section}>
          World
        </Text>
        <View style={styles.worlds}>
          {WORLD_CHOICES.map((choice) => {
            const selected = (prefs.world ?? "us") === choice.key;
            return (
              <PressableCard
                key={choice.key}
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => {});
                  update({ world: choice.key });
                }}
                accessibilityLabel={`Choose the ${choice.name} world`}
                style={[styles.worldCard, { borderColor: selected ? palette.accent : palette.line }]}
              >
                <View style={[styles.swatch, { backgroundColor: accentOf(choice.key) }]} />
                <View style={styles.worldCopy}>
                  <Text variant="cardTitle" color="ink">
                    {choice.name}
                  </Text>
                  <Text variant="small" color="muted">
                    {choice.note}
                  </Text>
                </View>
                <View style={[styles.check, selected && { backgroundColor: palette.accent, borderColor: palette.accent }]}>
                  {selected ? <Text variant="small" color="accentInk">✓</Text> : null}
                </View>
              </PressableCard>
            );
          })}
        </View>

        <Text variant="sectionTitle" family="display" color="ink" style={styles.section}>
          Privacy
        </Text>
        <PressableCard onPress={() => lockCapable && update({ lock: !prefs.lock })} style={styles.rowCard}>
          <View style={styles.worldCopy}>
            <Text variant="cardTitle" color="ink">
              Lock the app
            </Text>
            <Text variant="small" color="muted">
              {lockCapable === false
                ? "Unavailable — add Face ID, Touch ID or a passcode first."
                : "Ask for your face, finger or passcode when Lovora opens."}
            </Text>
          </View>
          <Switch
            value={prefs.lock && lockCapable !== false}
            disabled={lockCapable === false}
            onValueChange={(next) => {
              void Haptics.selectionAsync().catch(() => {});
              update({ lock: next });
            }}
            trackColor={{ true: palette.accent, false: palette.line }}
          />
        </PressableCard>

        <Text variant="sectionTitle" family="display" color="ink" style={styles.section}>
          Account
        </Text>
        <Button label="Sign out" tone="danger" block onPress={() => void signOut()} />
        <Text variant="meta" color="muted" style={styles.footer}>
          Lovora keeps your session in the device’s keychain and nothing on our servers beyond the couple’s own space.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: space[5], gap: space[3], paddingBottom: space[8] },
  section: { marginTop: space[5] },
  worlds: { gap: space[3] },
  worldCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    padding: space[4],
    borderRadius: radii.card,
    borderWidth: 1,
  },
  swatch: { width: 36, height: 36, borderRadius: 18 },
  worldCopy: { flex: 1, gap: 2 },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    padding: space[4],
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: "transparent",
  },
  footer: { marginTop: space[4], textAlign: "center" },
});
