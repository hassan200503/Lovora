import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View, useWindowDimensions } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import type { GalleryCard } from "@lovora/api-client";
import { clearSession } from "../../core/secure-session";
import { setPulsePlace } from "../../core/pulse";
import { useTheme } from "../../theme/theme";
import { radii, space } from "../../theme/tokens";
import { Text } from "../../ui/text";
import { useGallery } from "../../features/gallery/use-gallery";
import { GalleryViewer } from "../../features/gallery/viewer";
import type { GalleryFilter } from "../../features/gallery/model";

/** The gallery's shelf filters — the web's kind tabs. */
const FILTERS: { key: GalleryFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "photo", label: "Photos" },
  { key: "video", label: "Videos" },
  { key: "song", label: "Songs" },
];

const EMPTY_COPY: Record<GalleryFilter, string> = {
  all: "Nothing shared yet — the first photo starts the shelf.",
  photo: "No photos here yet.",
  video: "No videos here yet.",
  song: "No songs here yet.",
};

/**
 * The shared gallery. One grid of everything the two of us saved — paged
 * newest first, filtered by kind, opened into a viewer that plays what the
 * phone can play. While this screen is up I am "in the gallery" to the
 * partner's presence, the way the web's header reads it.
 */
export default function Gallery() {
  const { palette } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [viewerId, setViewerId] = useState<string | null>(null);

  const onUnauthorized = useCallback(() => {
    void clearSession().then(() => router.replace("/sign-in"));
  }, [router]);
  const gallery = useGallery({ onUnauthorized });
  const { model } = gallery;

  // The shelf greets refreshed: the held grid stays up while the read runs.
  useFocusEffect(
    useCallback(() => {
      setPulsePlace("gallery");
      void gallery.open(model.filter, { refresh: true });
      return () => setPulsePlace(undefined);
      // One open per focus; the hook owns its single-flight.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const stats = model.stats;
  const cell = Math.floor((width - space[4] * 2 - space[1] * 2) / 3);

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: palette.bg }]} edges={["top"]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Together"
          onPress={() => router.back()}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Ionicons name="chevron-back" size={24} color={palette.ink} />
        </Pressable>
        <View style={styles.flex}>
          <Text variant="eyebrow" color="muted">
            SHARED GALLERY
          </Text>
          <Text variant="pageTitle" family="display" color="ink">
            Our gallery
          </Text>
        </View>
        {stats && stats.unseen > 0 ? (
          <View style={[styles.unseen, { backgroundColor: palette.accentSoft }]}>
            <Text variant="label" color="accent">
              {stats.unseen} new
            </Text>
          </View>
        ) : null}
      </View>

      {stats ? (
        <Text variant="meta" color="muted" style={styles.statsLine}>
          {statsStrip(stats)}
        </Text>
      ) : null}

      <View style={styles.chips}>
        {FILTERS.map((filter) => {
          const active = model.filter === filter.key;
          return (
            <Pressable
              key={filter.key}
              accessibilityRole="button"
              accessibilityLabel={`Show ${filter.label.toLowerCase()}`}
              accessibilityState={{ selected: active }}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                void gallery.open(filter.key);
              }}
              style={({ pressed }) => [
                styles.chip,
                { backgroundColor: active ? palette.accent : palette.surface2, borderColor: palette.line, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Text variant="label" color={active ? "accentInk" : "muted"}>
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {gallery.error && model.items.length === 0 && !gallery.loading ? (
        <View style={styles.center}>
          <Text variant="body" color="muted" align="center">
            {gallery.error.message}
          </Text>
        </View>
      ) : (
        <FlatList
          data={model.items}
          numColumns={3}
          columnWrapperStyle={styles.column}
          contentContainerStyle={styles.grid}
          keyExtractor={(card) => card.id}
          onEndReached={() => void gallery.more()}
          onEndReachedThreshold={0.6}
          refreshControl={
            <RefreshControl refreshing={gallery.refreshing} onRefresh={() => void gallery.open(model.filter, { refresh: true })} tintColor={palette.muted} />
          }
          ListEmptyComponent={
            gallery.loading ? (
              <View style={styles.center}>
                <ActivityIndicator color={palette.muted} />
              </View>
            ) : (
              <View style={styles.center}>
                <Ionicons name="images-outline" size={28} color={palette.muted} />
                <Text variant="small" color="muted" align="center">
                  {EMPTY_COPY[model.filter]}
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            gallery.loadingMore ? (
              <View style={styles.footer}>
                <ActivityIndicator color={palette.muted} />
              </View>
            ) : model.end && model.items.length > 0 ? (
              <Text variant="meta" color="muted" align="center" style={styles.footer}>
                {"That's the shelf."}
              </Text>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Cell
              card={item}
              size={cell}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setViewerId(item.id);
              }}
            />
          )}
        />
      )}

      {viewerId ? <GalleryViewer cards={model.items} startId={viewerId} onClose={() => setViewerId(null)} /> : null}
    </SafeAreaView>
  );
}

function Cell({ card, size, onPress }: { card: GalleryCard; size: number; onPress: () => void }) {
  const { palette } = useTheme();
  const icon = card.kind === "video" ? "play" : card.kind === "song" ? "musical-notes" : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={cellLabel(card)} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <View style={[styles.cell, { width: size, height: size, backgroundColor: palette.surface2, borderRadius: radii.media }]}>
        <Image source={{ uri: card.thumbUrl ?? card.url ?? undefined }} style={styles.cellImage} contentFit="cover" recyclingKey={card.id} transition={120} />
        {icon ? (
          <View style={styles.cellIcon}>
            <Ionicons name={icon} size={13} color="#ffffff" />
          </View>
        ) : null}
        {card.isNew ? <View style={[styles.cellNew, { backgroundColor: palette.accent }]} /> : null}
      </View>
    </Pressable>
  );
}

function cellLabel(card: GalleryCard): string {
  const by = card.by.name ? ` by ${card.by.name}` : "";
  return `${card.kind}${by}`;
}

function statsStrip(stats: { photos: number; videos: number; songs: number; unseen: number }): string {
  const parts = [
    `${stats.photos} ${stats.photos === 1 ? "photo" : "photos"}`,
    `${stats.videos} ${stats.videos === 1 ? "video" : "videos"}`,
    `${stats.songs} ${stats.songs === 1 ? "song" : "songs"}`,
  ];
  return parts.join(" · ");
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: space[3], paddingHorizontal: space[4], paddingTop: space[2] },
  unseen: { borderRadius: 999, paddingHorizontal: space[3], paddingVertical: space[1] },
  statsLine: { paddingHorizontal: space[4], marginTop: space[2] },
  chips: { flexDirection: "row", gap: space[2], paddingHorizontal: space[4], marginTop: space[3], marginBottom: space[2] },
  chip: { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space[4], paddingVertical: space[2] },
  grid: { paddingHorizontal: space[4], paddingBottom: space[8], gap: space[1] },
  column: { gap: space[1] },
  cell: { overflow: "hidden" },
  cellImage: { width: "100%", height: "100%" },
  cellIcon: {
    position: "absolute",
    left: 6,
    bottom: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(11,10,14,0.55)",
  },
  cellNew: { position: "absolute", right: 6, top: 6, width: 7, height: 7, borderRadius: 4 },
  center: { alignItems: "center", justifyContent: "center", gap: space[3], paddingVertical: space[10], paddingHorizontal: space[6] },
  footer: { paddingVertical: space[5] },
});
