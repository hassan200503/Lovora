import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import {
  LovoraApiError,
  MAX_MESSAGE,
  newClientId,
  type ChatMessage,
  type ChatSync,
} from "@lovora/api-client";
import { client } from "../../core/client";
import { loadSession } from "../../core/secure-session";
import { messageStamp } from "../../core/time";
import { useNow } from "../../core/use-now";
import { useTheme } from "../../theme/theme";
import { fonts, radii, space } from "../../theme/tokens";
import { Text } from "../../ui/text";
import {
  foldSync,
  initialChatState,
  markSendFailed,
  newestId,
  oldestId,
  renderMessages,
  retrySend,
  stageSend,
  type ChatState,
  type RenderMessage,
} from "../../features/chat/model";

const POLL_MS = 4_000;
/** The sync overlap window — the same margin the web loop uses. */
const OVERLAP_MS = 5_000;
const TYPING_REPEAT_MS = 3_000;
const TYPING_IDLE_MS = 6_000;

/** ChatPartner carries the slug, not the display name; make the slug humane. */
function prettify(slug: string): string {
  return slug.charAt(0).toUpperCase() + slug.slice(1).replace(/[-_]+/g, " ");
}

type Action =
  | { type: "sync"; sync: ChatSync }
  | { type: "stage"; clientId: string; body: string }
  | { type: "failed"; clientId: string; error: string }
  | { type: "retry"; clientId: string };

function reducer(state: ChatState, action: Action): ChatState {
  switch (action.type) {
    case "sync":
      return foldSync(state, action.sync);
    case "stage":
      return stageSend(state, { clientId: action.clientId, body: action.body, replyToId: null, createdAt: new Date().toISOString() });
    case "failed":
      return markSendFailed(state, action.clientId, action.error);
    case "retry":
      return retrySend(state, action.clientId);
  }
}

/**
 * Chat — one room, two people. The protocol is the web's delta sync with an
 * idempotent clientId per send; this screen only renders what the model folds.
 */
export default function Chat() {
  const { palette } = useTheme();
  const now = useNow(30_000);
  const [state, dispatch] = useReducer(reducer, undefined, initialChatState);
  const [mySlug, setMySlug] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);

  const sinceRef = useRef<string | null>(null);
  const syncingRef = useRef(false);
  const readUpToSentRef = useRef(0);
  const typingSentAtRef = useRef(0);
  const typingOffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusedRef = useRef(false);
  // Mirrors the model's oldest id for pagination without stale closures.
  const oldestIdRef = useRef(0);

  useEffect(() => {
    void loadSession().then((session) => setMySlug(session?.me.slug ?? ""));
  }, []);

  const sync = useCallback(async (mode: "delta" | "page" | "initial") => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    try {
      const since =
        mode === "delta" && sinceRef.current
          ? new Date(Date.parse(sinceRef.current) - OVERLAP_MS).toISOString()
          : null;
      const before = mode === "page" ? oldestIdRef.current : null;
      const result = await client.chat.sync({ since, before });
      sinceRef.current = result.serverNow;
      dispatch({ type: "sync", sync: result });
    } catch {
      // The loop tries again in a few seconds; errors never surface here.
    } finally {
      syncingRef.current = false;
    }
  }, []);

  // `oldestIdRef` is kept current on every fold.
  useEffect(() => {
    oldestIdRef.current = oldestId(state);
  }, [state]);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      void sync("initial");
      const timer = setInterval(() => void sync("delta"), POLL_MS);
      return () => {
        focusedRef.current = false;
        clearInterval(timer);
        setTypingOff();
      };
    }, [sync]),
  );

  function setTypingOff() {
    if (typingOffTimerRef.current) {
      clearTimeout(typingOffTimerRef.current);
      typingOffTimerRef.current = null;
    }
  }

  // Read receipts: everything on screen counts as read while focused.
  useEffect(() => {
    const upTo = newestId(state);
    if (!focusedRef.current || upTo <= readUpToSentRef.current) return;
    readUpToSentRef.current = upTo;
    void client.chat.apply({ type: "read", upTo }).catch(() => {});
  }, [state]);

  function onDraftChange(text: string) {
    setDraft(text);
    const now = Date.now();
    if (text.trim() && now - typingSentAtRef.current > TYPING_REPEAT_MS) {
      typingSentAtRef.current = now;
      void client.chat.apply({ type: "typing", on: true }).catch(() => {});
    }
    setTypingOff();
    typingOffTimerRef.current = setTimeout(() => {
      typingSentAtRef.current = 0;
      void client.chat.apply({ type: "typing", on: false }).catch(() => {});
    }, TYPING_IDLE_MS);
  }

  async function send() {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    setTypingOff();
    void client.chat.apply({ type: "typing", on: false }).catch(() => {});
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const clientId = newClientId();
    dispatch({ type: "stage", clientId, body });
    try {
      await deliver(clientId, body);
    } catch (err) {
      dispatch({
        type: "failed",
        clientId,
        error: err instanceof LovoraApiError ? err.serverMessage : "Not sent — check your connection.",
      });
    }
  }

  /** One send, retried on demand with the same clientId (idempotent server-side). */
  async function deliver(clientId: string, body: string) {
    const result = await client.chat.apply({ type: "send", clientId, body });
    if (result.ok && result.message) {
      dispatch({
        type: "sync",
        // A one-message sync that only acks the send; partner/removed untouched.
        sync: {
          serverNow: sinceRef.current ?? new Date().toISOString(),
          messages: [result.message],
          removed: [],
          partner: null,
          myReadUpTo: 0,
        },
      });
    } else if (!result.ok) {
      dispatch({ type: "failed", clientId, error: result.error });
    }
  }

  async function resend(clientId: string) {
    const pending = state.pending.find((entry) => entry.clientId === clientId);
    if (!pending || pending.status === "sending") return;
    dispatch({ type: "retry", clientId });
    try {
      await deliver(clientId, pending.body);
    } catch (err) {
      dispatch({
        type: "failed",
        clientId,
        error: err instanceof LovoraApiError ? err.serverMessage : "Not sent — check your connection.",
      });
    }
  }

  const data = useMemo(() => renderMessages(state, mySlug).reverse(), [state, mySlug]);
  const partnerTyping = state.partner?.typing ?? false;
  const partnerName = prettify(state.partner?.slug ?? "Chat");

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: palette.bg }]} edges={["top"]}>
      <ChatHeader name={partnerName} typing={partnerTyping} online={state.partner?.online ?? false} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <FlatList
          data={data}
          inverted
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Bubble item={item} partner={state.partner} mySlug={mySlug} now={now} onRetry={(clientId) => void resend(clientId)} />
          )}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (state.hasMore && !loadingMore) {
              setLoadingMore(true);
              void sync("page").finally(() => setLoadingMore(false));
            }
          }}
        />
        <Composer
          value={draft}
          onChange={onDraftChange}
          onSend={() => void send()}
          sendDisabled={draft.trim().length === 0}
          accent={palette.accent}
          accentInk={palette.accentInk}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ChatHeader({ name, typing, online }: { name: string; typing: boolean; online: boolean }) {  const { palette } = useTheme();
  return (
    <View style={[styles.chatHeader, { borderBottomColor: palette.line }]}>
      <Text variant="cardTitle" family="display" color="ink">
        {name}
      </Text>
      <Text variant="meta" color={typing ? "accent" : "muted"}>
        {typing ? "typing…" : online ? "here now" : "away"}
      </Text>
    </View>
  );
}

function Bubble({
  item,
  partner,
  mySlug,
  now,
  onRetry,
}: {
  item: RenderMessage;
  partner: ChatState["partner"];
  mySlug: string;
  now: number;
  onRetry: (clientId: string) => void;
}) {
  const { palette } = useTheme();

  if (item.kind === "pending") {
    return (
      <View style={[styles.bubbleRow, styles.rowMine]}>
        <View style={[styles.bubble, { backgroundColor: palette.accent }]}>
          <Text variant="body" color="accentInk">
            {item.entry.body}
          </Text>
          <Text variant="meta" color="accentInk" style={styles.stamp}>
            {item.entry.status === "sending" ? "sending…" : item.entry.error ?? "Not delivered"}
          </Text>
          {item.entry.status === "failed" ? (
            <Pressable onPress={() => onRetry(item.entry.clientId)} hitSlop={8}>
              <Text variant="meta" color="accentInk">
                Tap to retry
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  const message = item.message;
  const mine = message.slug === mySlug;
  const deleted = message.deleted;
  const read = mine && partner ? message.id <= partner.readUpTo : false;
  const delivered = mine && partner ? message.id <= partner.deliveredUpTo : false;

  return (
    <View style={[styles.bubbleRow, mine && styles.rowMine]}>
      <View style={[styles.bubble, { backgroundColor: mine ? palette.accent : palette.surface2 }]}>
        <Quote message={message} />
        {deleted ? (
          <Text variant="body" color={mine ? "accentInk" : "muted"} italic>
            Message removed
          </Text>
        ) : message.kind === "media" && message.attachment ? (
          <Attachment attachment={message.attachment} mine={mine} />
        ) : (
          <Text variant="body" color={mine ? "accentInk" : "ink"}>
            {message.body}
          </Text>
        )}
        {Object.keys(message.reactions).length > 0 ? (
          <View style={styles.reactions}>
            {Object.entries(message.reactions).map(([slug, emoji]) => (
              <Text key={slug} variant="small">
                {emoji}
              </Text>
            ))}
          </View>
        ) : null}
        <View style={styles.stampRow}>
          <Text variant="meta" color={mine ? "accentInk" : "muted"} style={styles.stamp}>
            {stamp(message.createdAt, now)}
            {message.edited ? " · edited" : ""}
          </Text>
          {mine && !deleted ? (
            <Text variant="meta" color="accentInk" style={styles.stamp}>
              {read ? "✓✓" : delivered ? "✓" : "✓"}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** The stamp knows the clock; render stays pure. */
function stamp(iso: string, now: number): string {
  return now > 0 ? messageStamp(iso, now) : "";
}

function Quote({ message }: { message: ChatMessage }) {
  const { palette } = useTheme();
  if (!message.replyTo) return null;
  return (
    <View style={[styles.quote, { borderLeftColor: palette.accent }]}>
      <Text variant="meta" color="muted" numberOfLines={1}>
        {message.replyTo.body}
      </Text>
    </View>
  );
}

function Attachment({ attachment, mine }: { attachment: NonNullable<ChatMessage["attachment"]>; mine: boolean }) {
  const { palette } = useTheme();
  if (attachment.kind === "image" && attachment.url) {
    return (
      <Image
        source={{ uri: attachment.url }}
        style={styles.image}
        contentFit="cover"
        recyclingKey={attachment.id}
        transition={150}
      />
    );
  }
  // Voice notes render as their waveform; playback arrives with the media phase.
  return (
    <View style={styles.voice}>
      <View style={styles.wave}>
        {attachment.peaks.slice(0, 24).map((peak, index) => (
          <View
            key={index}
            style={[styles.waveBar, { height: Math.max(3, Math.round(peak * 22)), backgroundColor: mine ? palette.accentInk : palette.muted }]}
          />
        ))}
      </View>
      <Text variant="meta" color={mine ? "accentInk" : "muted"}>
        {attachment.durationSec !== null ? `${Math.round(attachment.durationSec)}s voice note` : "Voice note"}
      </Text>
    </View>
  );
}

function Composer({
  value,
  onChange,
  onSend,
  sendDisabled,
  accent,
  accentInk,
}: {
  value: string;
  onChange: (next: string) => void;
  onSend: () => void;
  sendDisabled: boolean;
  accent: string;
  accentInk: string;
}) {
  const { palette } = useTheme();
  return (
    <View style={[styles.composer, { borderTopColor: palette.line }]}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Write something true…"
        placeholderTextColor={palette.muted}
        multiline
        maxLength={MAX_MESSAGE}
        style={[styles.input, { backgroundColor: palette.surface2, borderColor: palette.line, color: palette.ink }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send"
        disabled={sendDisabled}
        onPress={onSend}
        style={({ pressed }) => [
          styles.send,
          { backgroundColor: accent, opacity: sendDisabled ? 0.4 : pressed ? 0.85 : 1 },
        ]}
      >
        <Ionicons name="arrow-up" size={22} color={accentInk} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({  flex: { flex: 1 },
  chatHeader: {
    paddingHorizontal: space[5],
    paddingVertical: space[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  list: { padding: space[4], paddingBottom: space[2] },
  bubbleRow: { flexDirection: "row", marginBottom: space[3] },
  rowMine: { justifyContent: "flex-end" },
  bubble: { maxWidth: 320, borderRadius: radii.card, paddingHorizontal: space[4], paddingVertical: space[3], gap: space[1] },
  stampRow: { flexDirection: "row", gap: space[2], alignItems: "center" },
  stamp: { opacity: 0.75 },
  reactions: { flexDirection: "row", gap: space[2] },
  quote: { borderLeftWidth: 2, paddingLeft: space[2] },
  image: { width: 220, height: 220, borderRadius: radii.media },
  voice: { gap: space[1] },
  wave: { flexDirection: "row", alignItems: "flex-end", gap: 2, height: 24 },
  waveBar: { width: 3, borderRadius: 2 },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space[2],
    padding: space[3],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    borderRadius: radii.field,
    borderWidth: 1,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    fontSize: 15.5,
    lineHeight: 22,
    fontFamily: fonts.body,
  },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
