import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import YoutubeIframe, { PLAYER_STATES, type YoutubeIframeRef } from "react-native-youtube-iframe";
import * as Haptics from "expo-haptics";
import type { RoomAction, RoomEvent, RoomQueueItem } from "@lovora/api-client";
import { setPulsePlace } from "../../core/pulse";
import { messageStamp } from "../../core/time";
import { useNow } from "../../core/use-now";
import { useTheme } from "../../theme/theme";
import { radii, space } from "../../theme/tokens";
import { Text } from "../../ui/text";
import { useRoom, type PlayerHandle } from "../../features/room/use-room";

/** The room's reactions — the same eight the web's stage floats. */
const REACTIONS = ["❤️", "😂", "😍", "🔥", "😮", "👏", "🥹", "💃"] as const;
type Reaction = (typeof REACTIONS)[number];

/**
 * Together — the room. One stage, two phones, one clock: the server holds the
 * playhead and every screen closes the gap the way the web does (nudges, then
 * a throttled seek). The chat dock folds the room's own events; reactions
 * float over the stage. Gallery files (uploads) play from the web for now —
 * YouTube plays here through the official embed.
 */
export default function Room() {
  const { palette } = useTheme();
  const router = useRouter();
  const now = useNow(10_000);
  const room = useRoom();
  const [draft, setDraft] = useState("");

  // While this screen is up I'm "here": the partner's room pill says so.
  useFocusEffect(
    useCallback(() => {
      setPulsePlace("room");
      return () => setPulsePlace(undefined);
    }, []),
  );

  // Full-state read on return from the background: nothing missed while the radio slept.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") room.refresh();
    });
    return () => subscription.remove();
    // room.refresh is a stable closure over pull; the effect mounts once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { state } = room;
  const ytId = state?.current?.youtubeId ?? state?.youtube?.id ?? null;
  const isFile = !!state?.current && !state.current.youtubeId;

  function send(action: RoomAction) {
    void room.send(action);
  }

  function sendChat() {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    send({ type: "chat", body });
  }

  function react(emoji: Reaction) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    send({ type: "react", emoji });
  }

  function loadItem(item: RoomQueueItem) {
    if (item.kind === "youtube" && item.youtube) {
      send({ type: "load", youtubeId: item.youtube.id, play: true });
      return;
    }
    // A gallery upload: the stage is YouTube-only on native for now.
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: palette.bg }]} edges={["top"]}>
      <RoomHeader
        onBack={() => router.back()}
        title={state?.current?.title ?? state?.youtube?.title ?? "The room"}
        partnerHere={room.partners.some((p) => p.here)}
        connection={room.connection}
      />

      <View style={styles.stageWrap}>
        <View style={[styles.stage, { backgroundColor: "#0a0509" }]}>
          {ytId ? (
            <StagePlayer videoId={ytId} onAttach={room.attachPlayer} onEnded={(key) => key && send({ type: "ended", key })} />
          ) : (
            <View style={styles.empty}>
              <Ionicons name="film-outline" size={34} color={palette.muted} />
              <Text variant="body" color="muted">
                {isFile ? "This one plays from the web for now." : "Pick something from the queue below."}
              </Text>
            </View>
          )}
          {room.needTap ? (
            <Pressable style={styles.joinVeil} onPress={() => void room.join()} accessibilityRole="button" accessibilityLabel="Join playback">
              <View style={styles.joinPill}>
                <Ionicons name="play" size={18} color={palette.accentInk} />
                <Text variant="button" color="accentInk">
                  Tap to join
                </Text>
              </View>
            </Pressable>
          ) : null}
        </View>
        {!room.inSync ? (
          <Text variant="meta" color="muted" style={styles.syncNote}>
            catching up…
          </Text>
        ) : null}
      </View>

      <Controls playing={!!state?.playing} needTap={room.needTap} latency={room.latency} onToggle={() => void room.togglePlay()} onNext={() => send({ type: "next" })} />

      <View style={styles.reactRow}>
        {REACTIONS.map((emoji) => (
          <Pressable key={emoji} onPress={() => react(emoji)} hitSlop={6} style={({ pressed }) => [styles.react, pressed && { opacity: 0.7 }]}>
            <Text variant="body">{emoji}</Text>
          </Pressable>
        ))}
      </View>

      <QueueList
        items={state?.queueItems ?? []}
        currentKey={room.key}
        onLoad={(item) => loadItem(item)}
      />

      <ChatDock events={room.events} now={now} value={draft} onChange={setDraft} onSend={sendChat} />
    </SafeAreaView>
  );
}

function RoomHeader({ onBack, title, partnerHere, connection }: { onBack: () => void; title: string | null; partnerHere: boolean; connection: string }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.header, { borderBottomColor: palette.line }]}>
      <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back to Together">
        <Ionicons name="chevron-back" size={24} color={palette.ink} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text variant="cardTitle" family="display" color="ink" numberOfLines={1}>
          {title ?? "The room"}
        </Text>
        <Text variant="meta" color={partnerHere ? "accent" : "muted"}>
          {connection === "reconnecting" ? "reconnecting…" : partnerHere ? "together now" : "waiting for them"}
        </Text>
      </View>
    </View>
  );
}

/**
 * The official YouTube embed, wired to the room's player handle. Play/pause
 * and rate are props the handle commands; what the player is actually doing
 * comes back through onChangeState.
 */
function StagePlayer({
  videoId,
  onAttach,
  onEnded,
}: {
  videoId: string;
  onAttach: (handle: PlayerHandle | null) => void;
  onEnded: (key: string) => void;
}) {
  const ref = useRef<YoutubeIframeRef>(null);
  const [desiredPlaying, setDesiredPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const playerState = useRef<PLAYER_STATES>(PLAYER_STATES.UNSTARTED);
  const endedRef = useRef(onEnded);

  useEffect(() => {
    endedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    const handle: PlayerHandle = {
      getCurrentTime: async () => (await ref.current?.getCurrentTime()) ?? 0,
      getDuration: async () => (await ref.current?.getDuration()) ?? 0,
      isPlaying: () => playerState.current === PLAYER_STATES.PLAYING,
      isBuffering: () => playerState.current === PLAYER_STATES.BUFFERING,
      isUnstarted: () => playerState.current === PLAYER_STATES.UNSTARTED || playerState.current === PLAYER_STATES.VIDEO_CUED,
      seekTo: (seconds) => ref.current?.seekTo(seconds, true),
      play: () => setDesiredPlaying(true),
      pause: () => setDesiredPlaying(false),
      setRate: setRate,
    };
    onAttach(handle);
    return () => onAttach(null);
  }, [onAttach]);

  return (
    <YoutubeIframe
      ref={ref}
      videoId={videoId}
      playing={desiredPlaying}
      playbackRate={rate}
      height="100%"
      width="100%"
      webViewStyle={{ backgroundColor: "#0a0509" }}
      initialPlayerParams={{ controls: false, preventFullScreen: true, rel: false }}
      onChangeState={(state: PLAYER_STATES) => {
        playerState.current = state;
        if (state === PLAYER_STATES.ENDED) endedRef.current(videoId);
      }}
      onError={() => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})}
    />
  );
}

function Controls({
  playing,
  needTap,
  latency,
  onToggle,
  onNext,
}: {
  playing: boolean;
  needTap: boolean;
  latency: number | null;
  onToggle: () => void;
  onNext: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View style={styles.controls}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={playing ? "Pause for both" : "Play for both"}
        style={({ pressed }) => [styles.playPause, { backgroundColor: palette.accent, opacity: pressed ? 0.85 : 1 }]}
      >
        <Ionicons name={playing && !needTap ? "pause" : "play"} size={24} color={palette.accentInk} />
      </Pressable>
      <Pressable onPress={onNext} accessibilityRole="button" accessibilityLabel="Next in the queue" style={styles.next}>
        <Ionicons name="play-skip-forward-outline" size={20} color={palette.muted} />
      </Pressable>
      <Text variant="meta" color="muted" style={styles.latency}>
        {latency !== null ? `${latency} ms` : ""}
      </Text>
    </View>
  );
}

function QueueList({
  items,
  currentKey,
  onLoad,
}: {
  items: RoomQueueItem[];
  currentKey: string | null;
  onLoad: (item: RoomQueueItem) => void;
}) {
  const { palette } = useTheme();
  if (items.length === 0) return null;
  return (
    <View>
      <Text variant="eyebrow" color="muted" style={styles.queueLabel}>
        UP NEXT
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.queueRow}>
        {items.map((item) => {
          const playable = item.kind === "youtube" && !!item.youtube;
          const current = item.key === currentKey;
          return (
            <Pressable
              key={item.key}
              onPress={() => playable && onLoad(item)}
              accessibilityRole="button"
              accessibilityLabel={`Play ${item.title}`}
              style={({ pressed }) => [
                styles.queueCard,
                { borderColor: current ? palette.accent : palette.line, opacity: pressed ? 0.8 : playable ? 1 : 0.55 },
              ]}
            >
              {item.thumbUrl ? (
                <Image source={{ uri: item.thumbUrl }} style={styles.queueThumb} contentFit="cover" recyclingKey={item.key} transition={120} />
              ) : (
                <View style={[styles.queueThumb, { backgroundColor: palette.surface2 }]}>
                  <Ionicons name="musical-notes-outline" size={18} color={palette.muted} />
                </View>
              )}
              <Text variant="small" color="ink" numberOfLines={2} style={styles.queueTitle}>
                {item.title}
              </Text>
              {!playable ? (
                <Text variant="meta" color="muted">
                  on the web
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function ChatDock({
  events,
  now,
  value,
  onChange,
  onSend,
}: {
  events: RoomEvent[];
  now: number;
  value: string;
  onChange: (next: string) => void;
  onSend: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View style={[styles.dock, { borderTopColor: palette.line }]}>
      <FlatList
        data={events.slice(-12)}
        keyExtractor={(e) => String(e.id)}
        inverted
        style={styles.dockList}
        renderItem={({ item }) => (
          <Text variant="small" color="muted" style={styles.dockLine}>
            <Text variant="small" color="ink">
              {item.slug}
            </Text>
            {"  "}
            {item.kind === "react" ? `${item.body}` : item.body}
            {now > 0 ? `  ·  ${messageStamp(item.createdAt, now)}` : ""}
          </Text>
        )}
      />
      <View style={styles.dockInputRow}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="Say something…"
          placeholderTextColor={palette.muted}
          maxLength={500}
          onSubmitEditing={onSend}
          style={[styles.dockInput, { backgroundColor: palette.surface2, borderColor: palette.line, color: palette.ink }]}
        />
        <Pressable
          onPress={onSend}
          accessibilityRole="button"
          accessibilityLabel="Send to the room"
          disabled={!value.trim()}
          style={({ pressed }) => [styles.dockSend, { backgroundColor: palette.accent, opacity: !value.trim() ? 0.4 : pressed ? 0.85 : 1 }]}
        >
          <Ionicons name="arrow-up" size={18} color={palette.accentInk} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCopy: { flex: 1, gap: 1 },
  stageWrap: { paddingHorizontal: space[4], paddingTop: space[4] },
  stage: { width: "100%", aspectRatio: 16 / 9, borderRadius: radii.panel, overflow: "hidden", justifyContent: "center", alignItems: "center" },
  empty: { gap: space[2], alignItems: "center", padding: space[5] },
  joinVeil: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  joinPill: { flexDirection: "row", alignItems: "center", gap: space[2], paddingHorizontal: space[5], paddingVertical: space[3], borderRadius: radii.pill, backgroundColor: "#ffffff" },
  syncNote: { textAlign: "center", marginTop: space[1] },
  controls: { flexDirection: "row", alignItems: "center", gap: space[4], paddingHorizontal: space[4], paddingTop: space[3] },
  playPause: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  next: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  latency: { marginLeft: "auto" },
  reactRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: space[5], paddingVertical: space[2] },
  react: { padding: space[1] },
  queueLabel: { paddingHorizontal: space[5], marginTop: space[2] },
  queueRow: { gap: space[3], paddingHorizontal: space[5], paddingVertical: space[2] },
  queueCard: { width: 128, borderWidth: 1, borderRadius: radii.card, padding: space[2], gap: space[1] },
  queueThumb: { width: "100%", aspectRatio: 16 / 10, borderRadius: radii.control, alignItems: "center", justifyContent: "center" },
  queueTitle: { minHeight: 32 },
  dock: { flex: 1, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space[4], paddingTop: space[2] },
  dockList: { flex: 1 },
  dockLine: { paddingVertical: 2 },
  dockInputRow: { flexDirection: "row", gap: space[2], paddingVertical: space[2], alignItems: "center" },
  dockInput: { flex: 1, minHeight: 40, maxHeight: 80, borderRadius: radii.field, borderWidth: 1, paddingHorizontal: space[3], paddingVertical: space[2], fontSize: 14 },
  dockSend: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
