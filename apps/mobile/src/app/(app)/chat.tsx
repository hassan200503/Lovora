import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import {
  LovoraApiError,
  LovoraNetworkError,
  MAX_MESSAGE,
  newClientId,
  type ChatMessage,
  type ChatSync,
} from "@lovora/api-client";
import { client } from "../../core/client";
import { loadSession } from "../../core/secure-session";
import { enqueueSend, dropSend, queuedSends } from "../../core/outbox";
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
  type PendingAttachment,
  type RenderMessage,
} from "../../features/chat/model";
import { useVoiceRecorder } from "../../features/chat/recorder";
import { MiniAudio } from "../../features/media/mini-audio";
import { pickPhoto, uploadLocalFile, uploadPhoto, uploadVoiceNote } from "../../core/upload";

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
  | { type: "stage"; clientId: string; body: string; attachment?: PendingAttachment }
  | { type: "attach"; clientId: string; attachmentId: string }
  | { type: "failed"; clientId: string; error: string }
  | { type: "retry"; clientId: string };

function reducer(state: ChatState, action: Action): ChatState {
  switch (action.type) {
    case "sync":
      return foldSync(state, action.sync);
    case "stage":
      return stageSend(state, { clientId: action.clientId, body: action.body, replyToId: null, createdAt: new Date().toISOString(), attachment: action.attachment });
    case "attach":
      return {
        ...state,
        pending: state.pending.map((entry) =>
          entry.clientId === action.clientId && entry.attachment
            ? { ...entry, attachment: { ...entry.attachment, attachmentId: action.attachmentId } }
            : entry,
        ),
      };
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
  const recorder = useVoiceRecorder();

  const sinceRef = useRef<string | null>(null);
  const syncingRef = useRef(false);
  const flushingRef = useRef(false);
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

  /** A photo: pick and resize locally, stage from the local file, then upload. */
  async function sendPhoto() {
    if (recorder.state.recording) return;
    const picked = await pickPhoto();
    if (!picked) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const clientId = newClientId();
    const attachment: PendingAttachment = {
      kind: "image",
      localUri: picked.fullUri,
      thumbUri: picked.thumbUri,
      width: picked.width,
      height: picked.height,
      durationSec: null,
      peaks: [],
      attachmentId: null,
    };
    dispatch({ type: "stage", clientId, body: "", attachment });
    try {
      const uploaded = await uploadPhoto(picked);
      dispatch({ type: "attach", clientId, attachmentId: uploaded.id });
      const sent = await deliver(clientId, "", { attachmentId: uploaded.id, peaks: [] });
      if (sent) void flushOutbox();
    } catch (err) {
      if (err instanceof LovoraNetworkError) {
        // The upload died, so there is no attachmentId yet — the outbox can't
        // carry it; the staged bubble asks for one tap instead.
        dispatch({ type: "failed", clientId, error: "Offline — tap to retry." });
        return;
      }
      dispatch({
        type: "failed",
        clientId,
        error: err instanceof LovoraApiError ? err.serverMessage : "Upload failed — tap to retry.",
      });
    }
  }

  /** A voice note: the recording already exists; stage it, then upload. */
  async function finishVoice() {
    const recorded = await recorder.stop();
    if (!recorded) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const clientId = newClientId();
    const attachment: PendingAttachment = {
      kind: "voice",
      localUri: recorded.uri,
      thumbUri: null,
      width: null,
      height: null,
      durationSec: recorded.durationSec,
      peaks: recorded.peaks,
      attachmentId: null,
    };
    dispatch({ type: "stage", clientId, body: "", attachment });
    try {
      const uploaded = await uploadVoiceNote(recorded.uri, recorded.durationSec);
      dispatch({ type: "attach", clientId, attachmentId: uploaded.id });
      const sent = await deliver(clientId, "", { attachmentId: uploaded.id, peaks: attachment.peaks });
      if (sent) void flushOutbox();
    } catch (err) {
      if (err instanceof LovoraNetworkError) {
        dispatch({ type: "failed", clientId, error: "Offline — tap to retry." });
        return;
      }
      dispatch({
        type: "failed",
        clientId,
        error: err instanceof LovoraApiError ? err.serverMessage : "Upload failed — tap to retry.",
      });
    }
  }

  /**
   * One send. Returns true when the server acked (or had already folded the
   * clientId); false on a server refusal; throws on a network failure —
   * callers queue network failures in the durable outbox. Stable on purpose:
   * the flush loop and the focus effect hold it without re-firing.
   */
  const deliver = useCallback(async (clientId: string, body: string, attachment?: { attachmentId: string; peaks: number[] }): Promise<boolean> => {
    const result = await client.chat.apply({
      type: "send",
      clientId,
      body,
      attachmentId: attachment?.attachmentId,
      peaks: attachment && attachment.peaks.length > 0 ? attachment.peaks : undefined,
    });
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
      return true;
    }
    if (!result.ok) {
      dispatch({ type: "failed", clientId, error: result.error });
    }
    return false;
  }, []);

  /** A network death is not a refusal: the send waits in the durable outbox. */
  const onSendError = useCallback(async (err: unknown, clientId: string, body: string, attachment?: { attachmentId: string; peaks: number[] }) => {
    if (err instanceof LovoraNetworkError) {
      await enqueueSend({
        clientId,
        body,
        attachmentId: attachment?.attachmentId ?? null,
        peaks: attachment?.peaks ?? [],
        createdAt: new Date().toISOString(),
      });
      dispatch({ type: "failed", clientId, error: "Offline — saved, sends when you're back." });
      return;
    }
    dispatch({
      type: "failed",
      clientId,
      error: err instanceof LovoraApiError ? err.serverMessage : "Not sent — check your connection.",
    });
  }, []);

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
      const sent = await deliver(clientId, body);
      if (sent) void flushOutbox();
    } catch (err) {
      await onSendError(err, clientId, body);
    }
  }

  async function resend(clientId: string) {
    const pending = state.pending.find((entry) => entry.clientId === clientId);
    if (!pending || pending.status === "sending") return;
    dispatch({ type: "retry", clientId });
    try {
      let attachment: { attachmentId: string; peaks: number[] } | undefined;
      const staged = pending.attachment;
      if (staged) {
        let id = staged.attachmentId;
        if (!id) {
          // The first upload never landed; redo it from the local file.
          const uploaded = await uploadLocalFile({
            kind: staged.kind,
            localUri: staged.localUri,
            thumbUri: staged.thumbUri,
            width: staged.width,
            height: staged.height,
            durationSec: staged.durationSec,
          });
          dispatch({ type: "attach", clientId, attachmentId: uploaded.id });
          id = uploaded.id;
        }
        attachment = { attachmentId: id, peaks: staged.peaks };
      }
      const sent = await deliver(clientId, pending.body, attachment);
      if (sent) {
        void dropSend(clientId);
        void flushOutbox();
      }
    } catch (err) {
      await onSendError(err, clientId, pending.body, pending.attachment?.attachmentId
        ? { attachmentId: pending.attachment.attachmentId, peaks: pending.attachment.peaks }
        : undefined);
    }
  }

  /**
   * Drains the durable outbox, oldest first. A failure stops the drain (the
   * network is still down) and the next focus or successful send retries.
   * Server-side clientId idempotency makes every replay free.
   */
  const flushOutbox = useCallback(async () => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    try {
      const queued = await queuedSends();
      for (const entry of queued) {
        try {
          const sent = await deliver(
            entry.clientId,
            entry.body,
            entry.attachmentId ? { attachmentId: entry.attachmentId, peaks: entry.peaks } : undefined,
          );
          if (sent) await dropSend(entry.clientId);
          else break; // the server refused it; don't spin on the rest
        } catch {
          break; // still offline — the queue keeps the send safe
        }
      }
    } finally {
      flushingRef.current = false;
    }
  }, [deliver]);

  // Every return to the chat drains the queue first — the oldest sends go out
  // before anything new is typed.
  useFocusEffect(
    useCallback(() => {
      void flushOutbox();
    }, [flushOutbox]),
  );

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
          onPhoto={() => void sendPhoto()}
          recording={recorder.state.recording}
          seconds={recorder.state.seconds}
          peaks={recorder.state.peaks}
          onMic={() => void recorder.start()}
          onVoiceCancel={() => recorder.cancel()}
          onVoiceSend={() => void finishVoice()}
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
    const { entry } = item;
    return (
      <View style={[styles.bubbleRow, styles.rowMine]}>
        <View style={[styles.bubble, { backgroundColor: palette.accent }]}>
          {entry.attachment && entry.attachment.kind === "image" ? (
            <PendingImage uri={entry.attachment.localUri} failed={entry.status === "failed"} />
          ) : null}
          {entry.attachment && entry.attachment.kind === "voice" ? (
            <PendingVoice peaks={entry.attachment.peaks} durationSec={entry.attachment.durationSec} />
          ) : null}
          {entry.body ? (
            <Text variant="body" color="accentInk">
              {entry.body}
            </Text>
          ) : null}
          <Text variant="meta" color="accentInk" style={styles.stamp}>
            {entry.status === "sending" ? "sending…" : entry.error ?? "Not delivered"}
          </Text>
          {entry.status === "failed" ? (
            <Pressable onPress={() => onRetry(entry.clientId)} hitSlop={8}>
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

/** The optimistic photo renders from the local file until the ack replaces it. */
function PendingImage({ uri, failed }: { uri: string; failed: boolean }) {
  return (
    <View>
      <Image source={{ uri }} style={styles.image} contentFit="cover" recyclingKey={uri} transition={100} />
      {failed ? (
        <View style={[styles.pendingVeil, styles.image]} />
      ) : null}
    </View>
  );
}

function PendingVoice({ peaks, durationSec }: { peaks: number[]; durationSec: number | null }) {
  const { palette } = useTheme();
  return (
    <View style={styles.voice}>
      <View style={styles.wave}>
        {peaks.slice(0, 24).map((peak, index) => (
          <View
            key={index}
            style={[styles.waveBar, { height: Math.max(3, Math.round(peak * 22)), backgroundColor: palette.accentInk }]}
          />
        ))}
      </View>
      <Text variant="meta" color="accentInk">
        {durationSec !== null ? `${Math.round(durationSec)}s voice note` : "Voice note"}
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
  // Voice notes play in place once uploaded; a staged send keeps its waveform.
  if (!attachment.url) {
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
  return (
    <View style={styles.voice}>
      <MiniAudio url={attachment.url} peaks={attachment.peaks} durationSec={attachment.durationSec} variant="bubble" mine={mine} />
    </View>
  );
}

function Composer({
  value,
  onChange,
  onSend,
  sendDisabled,
  onPhoto,
  recording,
  seconds,
  peaks,
  onMic,
  onVoiceCancel,
  onVoiceSend,
}: {
  value: string;
  onChange: (next: string) => void;
  onSend: () => void;
  sendDisabled: boolean;
  onPhoto: () => void;
  recording: boolean;
  seconds: number;
  peaks: number[];
  onMic: () => void;
  onVoiceCancel: () => void;
  onVoiceSend: () => void;
}) {
  const { palette } = useTheme();

  if (recording) {
    return (
      <View style={[styles.composer, { borderTopColor: palette.line }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Discard recording"
          onPress={onVoiceCancel}
          style={({ pressed }) => [styles.send, { backgroundColor: palette.surface2, opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="trash-outline" size={20} color={palette.danger} />
        </Pressable>
        <View style={[styles.recording, { backgroundColor: palette.surface2, borderColor: palette.line }]}>
          <View style={styles.liveWave}>
            {peaks.slice(-28).map((peak, index) => (
              <View
                key={index}
                style={[styles.waveBar, { height: Math.max(3, Math.round(peak * 22)), backgroundColor: palette.accent }]}
              />
            ))}
          </View>
          <Text variant="meta" color="accent">
            {formatClock(seconds)}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send voice note"
          onPress={onVoiceSend}
          style={({ pressed }) => [styles.send, { backgroundColor: palette.accent, opacity: pressed ? 0.85 : 1 }]}
        >
          <Ionicons name="checkmark" size={24} color={palette.accentInk} />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.composer, { borderTopColor: palette.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send a photo"
        onPress={onPhoto}
        style={({ pressed }) => [styles.send, { backgroundColor: palette.surface2, opacity: pressed ? 0.7 : 1 }]}
      >
        <Ionicons name="image-outline" size={22} color={palette.muted} />
      </Pressable>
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
        accessibilityLabel="Record a voice note"
        onPress={onMic}
        style={({ pressed }) => [styles.send, { backgroundColor: palette.surface2, opacity: pressed ? 0.7 : 1 }]}
      >
        <Ionicons name="mic-outline" size={22} color={palette.muted} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send"
        disabled={sendDisabled}
        onPress={onSend}
        style={({ pressed }) => [
          styles.send,
          { backgroundColor: palette.accent, opacity: sendDisabled ? 0.4 : pressed ? 0.85 : 1 },
        ]}
      >
        <Ionicons name="arrow-up" size={22} color={palette.accentInk} />
      </Pressable>
    </View>
  );
}

function formatClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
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
  pendingVeil: { backgroundColor: "rgba(0,0,0,0.28)", position: "absolute", top: 0, left: 0 },
  voice: { gap: space[1] },
  wave: { flexDirection: "row", alignItems: "flex-end", gap: 2, height: 24 },
  waveBar: { width: 3, borderRadius: 2 },
  recording: {
    flex: 1,
    height: 44,
    borderRadius: radii.field,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    paddingHorizontal: space[4],
  },
  liveWave: { flex: 1, flexDirection: "row", alignItems: "flex-end", gap: 2, height: 22, overflow: "hidden" },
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
