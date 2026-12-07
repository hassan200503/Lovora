import { inArray } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { unreadSummary } from "@/lib/chat/server";
import { getCtx } from "@/lib/context";
import { getDb, withSchema } from "@/lib/db/client";
import { dailyAnswers, presence, roomEvents } from "@/lib/db/schema";
import { daysUntil, together } from "@/lib/data";
import { VERSES, parseVerse, roman } from "@/lib/journey/verses";
import { todaysQuestion } from "@/lib/together/daily";
import { nairobiDay } from "@/lib/together/questions";
import type { HomeView } from "@lovora/api-client/wire";

const noStore = { "Cache-Control": "no-store" };
const answerBody = z.object({ action: z.literal("answer"), answer: z.string().trim().min(1).max(1500) });

const ONLINE_MS = 70_000;

type Ctx = NonNullable<Awaited<ReturnType<typeof getCtx>>>;

/**
 * A deterministic verse for the couple's day: the same line all day on every
 * device, with no cookie memory needed. The web picks per visit; native wants
 * a stable daily line to design around.
 */
function verseFor(coupleId: string, day: string): HomeView["verse"] {
  let h = 2166136261;
  for (const ch of `lovora-verse:${coupleId}:${day}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const text = VERSES[(h >>> 0) % VERSES.length];
  return { segments: parseVerse(text) };
}

/**
 * The couple's home in one round trip: journey clock, today's question with
 * the both-answered reveal, presence and the unread badge. Everything
 * derives from the verified session's couple.
 */
export async function GET() {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "Sign in first" }, { status: 401, headers: noStore });
  return NextResponse.json(await homeView(ctx), { headers: noStore });
}

/** Answer (or edit my answer to) today's question — the same write the web form makes. */
export async function POST(req: NextRequest) {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "Sign in first" }, { status: 401, headers: noStore });
  const parsed = answerBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write something first" }, { status: 400, headers: noStore });
  const day = nairobiDay(new Date());
  const answer = parsed.data.answer;
  await withSchema(async () => {
    const db = await getDb();
    await db
      .insert(dailyAnswers)
      .values({ coupleId: ctx.relationship.id, day, personId: ctx.me.id, answer })
      .onConflictDoUpdate({ target: [dailyAnswers.coupleId, dailyAnswers.day, dailyAnswers.personId], set: { answer, createdAt: new Date() } });
    await db.insert(roomEvents).values({ coupleId: ctx.relationship.id, personId: ctx.me.id, kind: "system", body: "answered today's question — your turn 💌" });
  });
  return NextResponse.json(await homeView(ctx), { headers: noStore });
}

async function homeView(ctx: Ctx): Promise<HomeView> {
  const now = new Date();
  const db = await getDb();
  const partnerIds = ctx.partners.map((p) => p.id);
  const [question, chat, partnerPresence] = await Promise.all([
    todaysQuestion(ctx, now),
    unreadSummary(ctx),
    partnerIds.length ? db.select().from(presence).where(inArray(presence.personId, partnerIds)) : Promise.resolve([] as (typeof presence.$inferSelect)[]),
  ]);

  const t = together(ctx.relationship.startedOn, now);
  const meetIn = daysUntil(ctx.relationship.nextMeetOn, now);
  const partner = ctx.partner;
  const bothAnswered = !!question.mine && question.partnerAnswered;
  const theirAnswer = bothAnswered && partner ? (question.theirs.find((a) => a.slug === partner.slug) ?? null) : null;

  return {
    serverNow: now.toISOString(),
    couple: {
      name: ctx.relationship.name,
      startedOn: ctx.relationship.startedOn,
      nextMeetOn: ctx.relationship.nextMeetOn,
    },
    daysTogether: t ? t.days : null,
    chapter: t ? roman(t.years + 1) : null,
    nextMeetInDays: meetIn,
    members: [
      { id: ctx.me.id, slug: ctx.me.slug, displayName: ctx.me.displayName, avatarUrl: ctx.me.avatarUrl, role: "me" as const },
      ...ctx.partners.map((p) => ({ id: p.id, slug: p.slug, displayName: p.displayName, avatarUrl: p.avatarUrl, role: "partner" as const })),
    ],
    question: {
      day: question.day,
      text: question.question,
      myAnswered: !!question.mine,
      bothAnswered,
      mine: question.mine,
      theirs: theirAnswer ? { slug: theirAnswer.slug, answer: theirAnswer.answer } : null,
    },
    verse: verseFor(ctx.relationship.id, question.day),
    presence: ctx.partners.map((p) => {
      const row = partnerPresence.find((r) => r.personId === p.id);
      const online = !!row && row.place !== "away" && now.getTime() - row.lastSeenAt.getTime() < ONLINE_MS;
      return { slug: p.slug, online, lastSeenAt: row?.lastSeenAt.toISOString() ?? null };
    }),
    unread: chat.unread,
  };
}
