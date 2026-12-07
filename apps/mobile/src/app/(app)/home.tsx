import { useCallback, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LovoraApiError, LovoraNetworkError, LovoraUnauthorizedError, type HomeView } from "@lovora/api-client";
import { client } from "../../core/client";
import { clearSession } from "../../core/secure-session";
import { fromNow, prettyDay } from "../../core/time";
import { useTheme } from "../../theme/theme";
import { radii, space, type as typeSpec } from "../../theme/tokens";
import { Button, Chip } from "../../ui/button";
import { Text } from "../../ui/text";

const POLL_MS = 30_000;
const MAX_ANSWER = 1500; // the web form's limit — one rule everywhere

/**
 * Together — the home of the app. The journey, today's question and the
 * partner's presence, one honest breath of data every half minute while the
 * screen is up, plus pull-to-refresh.
 */
export default function Home() {
  const { palette } = useTheme();
  const router = useRouter();
  const [view, setView] = useState<HomeView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [answer, setAnswer] = useState("");
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const next = await client.home.get();
      setView(next);
      setError(null);
    } catch (err) {
      if (err instanceof LovoraUnauthorizedError) {
        // The session died mid-flight (signed out elsewhere): start clean.
        await clearSession();
        router.replace("/sign-in");
        return;
      }
      setError(err instanceof LovoraNetworkError ? "You appear to be offline." : "Something went wrong. Pull to refresh.");
    } finally {
      inFlight.current = false;
    }
  }, [router]);

  // Poll while focused, but never a timer that writes: the beat is a read.
  useFocusEffect(
    useCallback(() => {
      void load();
      const timer = setInterval(() => void load(), POLL_MS);
      return () => clearInterval(timer);
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  async function submitAnswer() {
    const clean = answer.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      // The server returns the refreshed view: mine locked, theirs revealed
      // only if they had already answered.
      const next = await client.home.answer({ action: "answer", answer: clean });
      setView(next);
      setAnswer("");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      if (err instanceof LovoraApiError) setError(err.serverMessage);
      else setError("Your answer didn't send. Try again.");
    } finally {
      setSending(false);
    }
  }

  if (error && !view) {
    return (
      <Centered bg={palette.bg}>
        <Text variant="sectionTitle" family="display" color="ink">
          Hold on
        </Text>
        <Text variant="body" color="muted" align="center">
          {error}
        </Text>
        <Button label="Try again" tone="accent" onPress={() => void load()} />
      </Centered>
    );
  }

  if (!view) {
    return (
      <Centered bg={palette.bg}>
        <Text variant="eyebrowLux" color="muted">
          OPENING YOUR SPACE
        </Text>
      </Centered>
    );
  }

  const me = view.members.find((member) => member.role === "me");
  const partner = view.members.find((member) => member.role === "partner");
  const partnerPresence = view.presence.find((entry) => entry.slug === partner?.slug) ?? null;
  const partnerName = partner?.displayName ?? "Your person";

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: palette.bg }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={palette.muted} />}
      >
        <Header view={view} partnerName={partnerName} online={partnerPresence?.online ?? false} lastSeen={partnerPresence?.lastSeenAt ?? null} />

        <JourneyCard view={view} />

        <Pressable onPress={() => router.push("/(app)/room")} accessibilityRole="button" accessibilityLabel="Open the room">
          <View style={[styles.roomRow, { borderColor: palette.line }]}>
            <View style={[styles.roomIcon, { backgroundColor: palette.accentSoft }]}>
              <Ionicons name="film-outline" size={20} color={palette.accent} />
            </View>
            <View style={styles.roomCopy}>
              <Text variant="cardTitle" color="ink">
                Watch together
              </Text>
              <Text variant="small" color="muted">
                A stage for two — in step, on one clock.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.muted} />
          </View>
        </Pressable>

        <Pressable onPress={() => router.push("/(app)/gallery")} accessibilityRole="button" accessibilityLabel="Open the shared gallery">
          <View style={[styles.roomRow, { borderColor: palette.line }]}>
            <View style={[styles.roomIcon, { backgroundColor: palette.goldSoft }]}>
              <Ionicons name="images-outline" size={20} color={palette.goldInk} />
            </View>
            <View style={styles.roomCopy}>
              <Text variant="cardTitle" color="ink">
                Our gallery
              </Text>
              <Text variant="small" color="muted">
                Every photo, video and song — saved for two.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.muted} />
          </View>
        </Pressable>

        <QuestionCard view={view} mySlug={me?.slug ?? ""} partnerName={partnerName} />

        {view.question.myAnswered && !view.question.bothAnswered ? (
          <AnswerComposer
            value={answer}
            onChange={setAnswer}
            busy={sending}
            hint={`Both answers reveal together — ${partnerName} writes too.`}
            onSubmit={() => void submitAnswer()}
          />
        ) : null}

        {view.unread > 0 ? (
          <Pressable onPress={() => router.push("/(app)/chat")}>
            <View style={[styles.unreadRow, { borderColor: palette.line }]}>
              <Text variant="label" color="accent">
                {view.unread} unread — open the chat
              </Text>
            </View>
          </Pressable>
        ) : null}

        <Text variant="meta" color="muted" align="center" style={styles.footer}>
          Made for two. Everything stays between you.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Header({ view, partnerName, online, lastSeen }: { view: HomeView; partnerName: string; online: boolean; lastSeen: string | null }) {
  const { palette } = useTheme();
  const now = Date.parse(view.serverNow);
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <Text variant="eyebrow" color="muted">
          TOGETHER
        </Text>
        <Text variant="pageTitle" family="display" color="ink">
          {view.couple.name}
        </Text>
      </View>
      <View style={styles.headerRight}>
        <View
          style={[
            styles.dot,
            { backgroundColor: online ? palette.success : palette.muted },
          ]}
        />
        <Text variant="meta" color="muted">
          {online ? `${partnerName} is here` : lastSeen ? `${partnerName} · ${fromNow(lastSeen, now)}` : partnerName}
        </Text>
      </View>
    </View>
  );
}

function JourneyCard({ view }: { view: HomeView }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <View style={styles.journeyRow}>
        <View style={styles.flex}>
          <Text variant="eyebrow" color="goldInk">
            THE JOURNEY
          </Text>
          <Text variant="display" family="display" color="ink">
            {view.chapter ? `Chapter ${view.chapter}` : "Your story"}
          </Text>
          <Text variant="body" color="muted">
            {view.daysTogether === null ? "Set your start date on the web to begin counting." : `Day ${view.daysTogether} of being you two.`}
          </Text>
        </View>
        {view.nextMeetInDays !== null ? (
          <Chip label={view.nextMeetInDays === 0 ? "You meet today" : `Next visit in ${view.nextMeetInDays}d`} tone="gold" />
        ) : null}
      </View>
    </View>
  );
}

type QuestionCardProps = { view: HomeView; mySlug: string; partnerName: string };

function QuestionCard({ view, mySlug, partnerName }: QuestionCardProps) {
  const { palette } = useTheme();
  const { question } = view;
  const dateline = prettyDay(question.day, Date.parse(view.serverNow));
  const myName = view.members.find((m) => m.slug === mySlug)?.displayName ?? "You";

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <Text variant="eyebrow" color="goldInk">
        {"TODAY’S QUESTION · " + dateline.toUpperCase()}
      </Text>
      <Text variant="sectionTitle" family="display" color="ink" style={styles.prompt}>
        {question.text}
      </Text>

      {!question.myAnswered ? (
        <Text variant="small" color="muted">
          Both answers reveal together. Write yours below.
        </Text>
      ) : null}

      {question.mine ? <AnswerBubble label={myName} body={question.mine} tone="mine" /> : null}
      {question.theirs ? (
        <TheirsBubble theirs={question.theirs} members={view.members} fallbackName={partnerName} />
      ) : question.myAnswered ? (
        <View style={[styles.waiting, { backgroundColor: palette.surface2 }]}>
          <Text variant="small" color="muted">
            Waiting for {partnerName} — your answer unlocks theirs.
          </Text>
        </View>
      ) : null}

      {question.bothAnswered ? <Verse view={view} /> : null}
    </View>
  );
}

function AnswerBubble({ label, body, tone }: { label: string; body: string; tone: "mine" | "theirs" }) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.answerBubble,
        { backgroundColor: tone === "mine" ? palette.accentSoft : palette.surface2, borderColor: palette.line },
      ]}
    >
      <Text variant="eyebrow" color={tone === "mine" ? "accent" : "muted"}>
        {label.toUpperCase()}
      </Text>
      <Text variant="bodySerif" family="lux" color="ink">
        {body}
      </Text>
    </View>
  );
}

/** Theirs is extracted so the server's nullable shape is narrowed once, cleanly. */
function TheirsBubble({
  theirs,
  members,
  fallbackName,
}: {
  theirs: { slug: string; answer: string };
  members: HomeView["members"];
  fallbackName: string;
}) {
  return <AnswerBubble label={members.find((m) => m.slug === theirs.slug)?.displayName ?? fallbackName} body={theirs.answer} tone="theirs" />;
}

function Verse({ view }: { view: HomeView }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.verse, { borderColor: palette.goldSoft, backgroundColor: palette.goldSoft }]}>
      <Text variant="eyebrowLux" color="goldInk">
        THE DAILY VERSE
      </Text>
      <Text variant="bodySerif" family="lux" color="ink">
        {view.verse.segments.map((segment, index) =>
          segment.em ? (
            <Text key={index} variant="bodySerif" family="lux" color="ink" italic>
              {segment.t}
            </Text>
          ) : (
            <Text key={index} variant="bodySerif" family="lux" color="muted">
              {segment.t}
            </Text>
          ),
        )}
      </Text>
    </View>
  );
}

function AnswerComposer({
  value,
  onChange,
  onSubmit,
  busy,
  hint,
}: {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  busy: boolean;
  hint: string;
}) {
  const { palette } = useTheme();
  return (
    <View style={[styles.composer, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Write your answer…"
        placeholderTextColor={palette.muted}
        multiline
        maxLength={MAX_ANSWER}
        style={[styles.answerInput, { color: palette.ink }]}
      />
      <View style={styles.composerRow}>
        <Text variant="meta" color="muted">
          {hint}
        </Text>
        <Button label="Answer" tone="gold" busy={busy} disabled={value.trim().length === 0} onPress={onSubmit} />
      </View>
    </View>
  );
}

function Centered({ children, bg }: { children: React.ReactNode; bg: string }) {
  return (
    <SafeAreaView style={[styles.flex, styles.centered, { backgroundColor: bg }]} edges={["top"]}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { alignItems: "center", justifyContent: "center", gap: space[4], padding: space[6] },
  content: { padding: space[5], paddingBottom: space[10], gap: space[4] },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginTop: space[2] },
  headerLeft: { gap: space[1] },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: space[2] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  card: { borderRadius: radii.card, borderWidth: StyleSheet.hairlineWidth, padding: space[5], gap: space[3] },
  journeyRow: { flexDirection: "row", gap: space[3], alignItems: "flex-start" },
  prompt: { marginTop: space[1] },
  answerBubble: { borderRadius: radii.card, borderWidth: StyleSheet.hairlineWidth, padding: space[4], gap: space[2] },
  waiting: { borderRadius: radii.card, padding: space[4] },
  verse: { borderRadius: radii.card, borderWidth: StyleSheet.hairlineWidth, padding: space[4], gap: space[2] },
  composer: { borderRadius: radii.card, borderWidth: StyleSheet.hairlineWidth, padding: space[4], gap: space[3] },
  answerInput: {
    fontSize: typeSpec.field.size,
    lineHeight: typeSpec.field.lineHeight,
    fontFamily: typeSpec.field.family,
    minHeight: 88,
    textAlignVertical: "top",
  },
  composerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[3] },
  unreadRow: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radii.control, paddingVertical: space[3], alignItems: "center" },
  roomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.card,
    padding: space[4],
  },
  roomIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  roomCopy: { flex: 1, gap: 1 },
  footer: { marginTop: space[4] },
});
