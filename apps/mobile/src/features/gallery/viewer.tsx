import { useEffect, useRef, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { File, Paths } from "expo-file-system";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import YoutubeIframe from "react-native-youtube-iframe";
import * as Haptics from "expo-haptics";
import { VideoView, useVideoPlayer } from "expo-video";
import type { GalleryCard, GalleryComment } from "@lovora/api-client";
import { client } from "../../core/client";
import { fromNow } from "../../core/time";
import { useNow } from "../../core/use-now";
import { useTheme } from "../../theme/theme";
import { radii, space } from "../../theme/tokens";
import { Text } from "../../ui/text";
import { MiniAudio } from "../media/mini-audio";
import { cardLabel, photosOf, stageFor, type ViewerStage } from "./model";

/**
 * The gallery viewer. Photos page full-screen with save-to-device; YouTube
 * items play in the official embed; uploaded videos and songs play from
 * their signed URLs. Every card shows its caption, byline and the comments
 * the couple left — read-only here, composed on the web.
 */

export function GalleryViewer({ cards, startId, onClose }: { cards: GalleryCard[]; startId: string; onClose: () => void }) {
  const tapped = cards.find((card) => card.id === startId) ?? null;
  if (!tapped) return null;
  return tapped.kind === "photo" ? (
    <PhotoViewer key={tapped.id} photos={photosOf(cards)} startId={tapped.id} onClose={onClose} />
  ) : (
    <StageViewer key={tapped.id} card={tapped} onClose={onClose} />
  );
}

// ─── Photos ────────────────────────────────────────────────────────────────

function PhotoViewer({ photos, startId, onClose }: { photos: GalleryCard[]; startId: string; onClose: () => void }) {
  const { palette } = useTheme();
  const { width, height } = useWindowDimensions();
  const now = useNow(30_000);
  const [index, setIndex] = useState(() => Math.max(0, photos.findIndex((card) => card.id === startId)));
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const listRef = useRef<FlatList<GalleryCard> | null>(null);
  const current = photos[index] ?? null;

  function onScroll(event: { nativeEvent: { contentOffset: { x: number } } }) {
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    setIndex((prev) => (next < 0 || next >= photos.length || prev === next ? prev : next));
  }

  async function save(card: GalleryCard | null) {
    if (!card?.url || saving) return;
    setSaving(true);
    setNote(null);
    try {
      const permission = await requestPermissionsAsync();
      if (!permission.granted) {
        setNote("Photos permission is off — allow it in Settings to save.");
        return;
      }
      const file = await File.downloadFileAsync(card.url, new File(Paths.cache, `lovora-${card.id}.${extOf(card)}`));
      await Asset.create(file.uri);
      setNote("Saved to your photos.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      setNote("Couldn't save — try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent visible>
      <View style={[styles.modal, { backgroundColor: palette.bg, width, height }]}>
        <View style={[styles.viewerBar, { borderColor: palette.line }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Ionicons name="close" size={24} color={palette.ink} />
          </Pressable>
          <Text variant="label" color="ink" numberOfLines={1} style={styles.barTitle}>
            {current ? cardLabel(current) : ""}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save to my photos"
            onPress={() => void save(current)}
            hitSlop={8}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
          >
            <Ionicons name={saving ? "hourglass-outline" : "download-outline"} size={22} color={palette.ink} />
          </Pressable>
        </View>

        <FlatList
          ref={listRef}
          data={photos}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={index}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          keyExtractor={(card) => card.id}
          onScroll={onScroll}
          onScrollToIndexFailed={() => {}}
          renderItem={({ item }) => (
            <Image
              source={{ uri: item.url ?? item.thumbUrl ?? undefined }}
              style={{ width, height: height - 190 }}
              contentFit="contain"
              recyclingKey={item.id}
              transition={150}
            />
          )}
        />

        <View style={[styles.viewerFooter, { borderTopColor: palette.line }]}>
          {photos.length > 1 ? (
            <View style={styles.dots}>
              {photos.slice(0, 24).map((card, i) => (
                <View key={card.id} style={[styles.dot, { backgroundColor: i === index ? palette.accent : palette.line }]} />
              ))}
            </View>
          ) : null}
          {current?.caption ? (
            <Text variant="body" color="ink">
              {current.caption}
            </Text>
          ) : null}
          <Text variant="meta" color="muted">
            {`${current?.by.name ?? ""} · ${current ? fromNow(current.createdAt, now) : ""}`}
          </Text>
          {note ? (
            <Text variant="meta" color={note.startsWith("Saved") ? "success" : "danger"}>
              {note}
            </Text>
          ) : null}
          {current ? <Comments cardId={current.id} /> : null}
        </View>
      </View>
    </Modal>
  );
}

/** File extension for the downloaded copy: mime first, then the URL's own. */
function extOf(card: GalleryCard): string {
  const sub = card.mime?.split("/")[1]?.split(";")[0];
  if (sub && /^[a-z0-9]{2,5}$/i.test(sub)) return sub;
  return /\.([a-z0-9]{2,5})(?:\?|$)/i.exec(card.url ?? "")?.[1] ?? "jpg";
}

// ─── Video / song / YouTube ────────────────────────────────────────────────

function StageViewer({ card, onClose }: { card: GalleryCard; onClose: () => void }) {
  const { palette } = useTheme();
  const { width } = useWindowDimensions();
  const now = useNow(30_000);
  const stage: ViewerStage | null = stageFor(card);

  return (
    <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent visible>
      <View style={[styles.modal, styles.stageModal, { backgroundColor: palette.bg }]}>
        <View style={[styles.viewerBar, { borderColor: palette.line }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Ionicons name="close" size={24} color={palette.ink} />
          </Pressable>
          <Text variant="label" color="ink" numberOfLines={1} style={styles.barTitle}>
            {cardLabel(card)}
          </Text>
          <View style={styles.barSpacer} />
        </View>

        {stage === "youtube" && card.youtubeId ? <YouTubeStage videoId={card.youtubeId} width={width - space[6] * 2} /> : null}
        {stage === "video" && card.url ? <VideoStage url={card.url} /> : null}
        {stage === "song" && card.url ? <SongStage card={card} /> : null}
        {stage === null ? (
          <View style={[styles.stageFallback, { backgroundColor: palette.surface, borderColor: palette.line }]}>
            <Ionicons name="globe-outline" size={22} color={palette.muted} />
            <Text variant="small" color="muted" align="center">
              This one plays from the web for now.
            </Text>
          </View>
        ) : null}

        <View style={styles.stageMeta}>
          {card.artist ? (
            <Text variant="meta" color="muted">
              {card.artist}
            </Text>
          ) : null}
          {card.durationSec ? (
            <Text variant="meta" color="muted">
              {Math.round(card.durationSec)}s
            </Text>
          ) : null}
          <Text variant="meta" color="muted">
            {`${card.by.name} · ${fromNow(card.createdAt, now)}`}
          </Text>
          {card.caption ? (
            <Text variant="body" color="ink">
              {card.caption}
            </Text>
          ) : null}
          <Comments cardId={card.id} />
        </View>
      </View>
    </Modal>
  );
}

function YouTubeStage({ videoId, width }: { videoId: string; width: number }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.ytFrame, { backgroundColor: palette.surface2 }]}>
      <YoutubeIframe videoId={videoId} width={width} height={Math.round((width * 9) / 16)} controls preventFullScreen rel={false} />
    </View>
  );
}

function VideoStage({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.play();
  });
  return <VideoView player={player} contentFit="contain" style={styles.video} />;
}

function SongStage({ card }: { card: GalleryCard }) {
  const { palette } = useTheme();
  if (!card.url) return null;
  return (
    <View style={[styles.song, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <View style={styles.songArt}>
        <Ionicons name="musical-notes-outline" size={30} color={palette.accent} />
      </View>
      <Text variant="cardTitle" color="ink" align="center">
        {cardLabel(card)}
      </Text>
      <MiniAudio url={card.url} durationSec={card.durationSec} variant="stage" />
    </View>
  );
}

// ─── Comments (read-only; composing stays on the web) ──────────────────────

function Comments({ cardId }: { cardId: string }) {
  const { palette } = useTheme();
  const [comments, setComments] = useState<GalleryComment[] | null>(null);
  const [failed, setFailed] = useState(false);

  // The parent keys this component by card id, so a new card remounts it —
  // the effect only ever fetches for the id it mounted with.
  useEffect(() => {
    let alive = true;
    client
      .gallery.item(cardId)
      .then((detail) => {
        if (alive) setComments(detail.comments);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [cardId]);

  if (comments === null && !failed) {
    return (
      <Text variant="meta" color="muted">
        Comments…
      </Text>
    );
  }
  if (failed) {
    return (
      <Text variant="meta" color="muted">
        {"Comments couldn't load."}
      </Text>
    );
  }
  if (!comments || comments.length === 0) {
    return (
      <Text variant="meta" color="muted">
        Quiet in here.
      </Text>
    );
  }
  return (
    <View style={styles.comments}>
      <Text variant="eyebrow" color="muted">
        COMMENTS
      </Text>
      {comments.slice(0, 6).map((comment) => (
        <View key={comment.id} style={styles.comment}>
          <Text variant="label" color={comment.mine ? "accent" : "ink"}>
            {comment.name}
          </Text>
          <Text variant="small" color="muted">
            {comment.body}
          </Text>
        </View>
      ))}
      {comments.length > 6 ? (
        <Text variant="meta" color="muted">
          {`${comments.length - 6} more on the web`}
        </Text>
      ) : null}
      <View style={[styles.commentRule, { backgroundColor: palette.line }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  modal: {
    flex: 1,
    position: "relative",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  stageModal: { paddingTop: space[10] },
  viewerBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  barTitle: { flex: 1, textAlign: "center" },
  barSpacer: { width: 24 },
  viewerFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: space[4],
    gap: space[2],
    backgroundColor: "rgba(11,10,14,0.92)",
  },
  dots: { flexDirection: "row", gap: 5, justifyContent: "center" },
  dot: { width: 6, height: 6, borderRadius: 3 },
  comments: { gap: space[2], marginTop: space[1] },
  comment: { gap: 1 },
  commentRule: { height: StyleSheet.hairlineWidth, marginTop: space[2] },
  ytFrame: { borderRadius: radii.card, overflow: "hidden" },
  video: { width: "100%", aspectRatio: 16 / 9, borderRadius: radii.card },
  song: { borderRadius: radii.card, borderWidth: StyleSheet.hairlineWidth, padding: space[5], gap: space[4], alignItems: "center" },
  songArt: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(214,182,124,0.12)" },
  stageFallback: { borderRadius: radii.card, borderWidth: StyleSheet.hairlineWidth, padding: space[6], gap: space[3], alignItems: "center" },
  stageMeta: { padding: space[5], gap: space[2] },
});
