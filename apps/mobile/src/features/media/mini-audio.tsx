import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import type { AudioPlayer } from "expo-audio";
import { useTheme } from "../../theme/theme";
import { space } from "../../theme/tokens";
import { Text } from "../../ui/text";

/**
 * One small audio player, two settings: the chat's voice-note bubbles and the
 * gallery's song stage. The waveform bars (chat) or the track (stage) fill
 * with playback progress; the stage seeks on tap, the bubble just plays.
 * Every instance owns its expo-audio player and releases it on unmount.
 */

const BARS = 24;

type Props = {
  url: string;
  /** Waveform peaks (0…1) from the recorder; a flat track renders without. */
  peaks?: number[] | null;
  /** Recorded duration, shown until the player has measured its own. */
  durationSec?: number | null;
  variant?: "bubble" | "stage";
  /** Bubble ink: mine sits on the accent bubble. */
  mine?: boolean;
};

function mmss(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function MiniAudio({ url, peaks, durationSec, variant = "bubble", mine = false }: Props) {
  const { palette } = useTheme();
  const player: AudioPlayer = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);

  // iOS plays through the silent switch for these — they are the point of the app.
  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  const duration = status.duration > 0 ? status.duration : (durationSec ?? 0);
  const ratio = duration > 0 ? Math.min(1, Math.max(0, status.currentTime / duration)) : 0;
  const playing = status.playing;

  const litColor = variant === "stage" ? palette.accent : mine ? palette.accentInk : palette.ink;
  const restColor = variant === "stage" ? palette.line : mine ? palette.accentInk : palette.muted;
  const bars = peaks && peaks.length > 0 ? peaks.slice(0, BARS) : null;

  function toggle() {
    if (playing) player.pause();
    else player.play();
  }

  function seek(event: { nativeEvent: { locationX: number } }) {
    if (duration <= 0) return;
    const width = variant === "stage" ? STAGE_TRACK_WIDTH : 0;
    if (width <= 0) return;
    const fraction = Math.min(1, Math.max(0, event.nativeEvent.locationX / width));
    void player.seekTo(fraction * duration).catch(() => {});
  }

  if (variant === "bubble") {
    return (
      <View style={styles.bubble}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? "Pause voice note" : "Play voice note"}
          onPress={toggle}
          hitSlop={6}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Ionicons name={playing ? "pause" : "play"} size={16} color={litColor} />
        </Pressable>
        <View style={styles.wave}>
          {Array.from({ length: BARS }, (_, index) => {
            const height = bars ? Math.max(3, Math.round((bars[index] ?? 0.3) * 22)) : 3;
            const lit = duration > 0 && index / BARS <= ratio;
            return <View key={index} style={[styles.waveBar, { height, backgroundColor: lit ? litColor : restColor, opacity: lit ? 1 : 0.35 }]} />;
          })}
        </View>
        <Text variant="meta" color={mine ? "accentInk" : "muted"}>
          {duration > 0 ? mmss(duration) : "voice note"}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.stage}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? "Pause" : "Play"}
        onPress={toggle}
        style={({ pressed }) => [styles.stageButton, { backgroundColor: palette.accent, opacity: pressed ? 0.85 : 1 }]}
      >
        <Ionicons name={playing ? "pause" : "play"} size={22} color={palette.accentInk} />
      </Pressable>
      <View style={styles.stageBody}>
        <Pressable accessibilityRole="slider" accessibilityLabel="Seek" onPress={seek} hitSlop={8} style={styles.track}>
          <View style={[styles.trackBg, { backgroundColor: palette.line }]} />
          <View style={[styles.trackFill, { backgroundColor: palette.accent, width: `${Math.round(ratio * 100)}%` }]} />
        </Pressable>
        <View style={styles.stageTimes}>
          <Text variant="meta" color="muted">
            {mmss(status.currentTime)}
          </Text>
          <Text variant="meta" color="muted">
            {mmss(duration)}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** The stage track is a fixed width so tap-to-seek can map x → seconds. */
const STAGE_TRACK_WIDTH = 200;

const styles = StyleSheet.create({
  bubble: { flexDirection: "row", alignItems: "center", gap: space[2], minWidth: 148 },
  wave: { flexDirection: "row", alignItems: "flex-end", gap: 2, height: 24 },
  waveBar: { width: 3, borderRadius: 2 },
  stage: { flexDirection: "row", alignItems: "center", gap: space[3] },
  stageButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  stageBody: { flex: 1, gap: space[1] },
  track: { width: "100%", height: 20, justifyContent: "center" },
  trackBg: { position: "absolute", left: 0, right: 0, height: 6, borderRadius: 3 },
  trackFill: { position: "absolute", left: 0, height: 6, borderRadius: 3 },
  stageTimes: { flexDirection: "row", justifyContent: "space-between" },
});
