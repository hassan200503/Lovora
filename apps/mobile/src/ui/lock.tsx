/**
 * The lock shield — a full-screen cover while the biometric gate is up.
 *
 * The shield mounts when the app lock is on: at cold start, whenever the
 * lock is switched on, and whenever the app returns from a true background.
 * The app stays mounted underneath (nothing loses state) but the shield
 * paints over it; the system prompt fires once automatically and a cancelled
 * prompt leaves the manual button.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { attemptUnlock } from "../core/lock";
import { usePrefs } from "../core/prefs";
import { useTheme } from "../theme/theme";
import { Button } from "./button";
import { Text } from "./text";
import { Wordmark } from "./wordmark";

export function LockShield({ children }: { children: ReactNode }) {
  const { prefs } = usePrefs();
  const [locked, setLocked] = useState(false);
  const unlockedRef = useRef(false);

  // The lock greets a cold start and re-arms the moment it's switched on.
  useEffect(() => {
    if (prefs.lock && !unlockedRef.current) setLocked(true);
  }, [prefs.lock]);

  // Every background re-arms the lock. `inactive` is ignored — notification
  // shades and control centers must not demand a fingerprint.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "background") return;
      unlockedRef.current = false;
      if (prefs.lock) setLocked(true);
    });
    return () => subscription.remove();
  }, [prefs.lock]);

  function onUnlocked() {
    unlockedRef.current = true;
    setLocked(false);
  }

  return (
    <>
      {children}
      {locked ? <LockView onUnlocked={onUnlocked} /> : null}
    </>
  );
}

function LockView({ onUnlocked }: { onUnlocked: () => void }) {
  const { palette } = useTheme();

  // One automatic prompt per appearance; afterwards the button carries it.
  useEffect(() => {
    void attemptUnlock().then((ok) => {
      if (ok) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onUnlocked();
      }
    });
    // The shield mounts once per lock; onUnlocked is a stable setState wrapper.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[styles.shield, { backgroundColor: palette.bg }]}>
      <Wordmark />
      <Text variant="body" color="muted" style={styles.note}>
        Locked for your eyes only.
      </Text>
      <Button label="Unlock" tone="accent" onPress={() => void attemptUnlock().then((ok) => ok && onUnlocked())} />
    </View>
  );
}

const styles = StyleSheet.create({
  shield: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
    zIndex: 100,
    elevation: 100,
  },
  note: { opacity: 0.8 },
});
