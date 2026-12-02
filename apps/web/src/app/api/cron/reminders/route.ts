import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { coupleMembers, dailyAnswers, people, profiles, pushSubscriptions, ritualChecks, rituals } from "@/lib/db/schema";
import { nairobiDay } from "@/lib/together/questions";
import { pushTo } from "@/lib/push/server";

export const maxDuration = 60;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Local hour (0-23) in a member's IANA timezone; UTC when the zone is unknown. */
function localHour(timezone: string | null, now: Date): number {
  try {
    return Number(new Intl.DateTimeFormat("en-GB", { timeZone: timezone || "UTC", hour: "2-digit", hourCycle: "h23" }).format(now));
  } catch {
    return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour: "2-digit", hourCycle: "h23" }).format(now));
  }
}

/**
 * Runs hourly (GitHub Actions, `Authorization: Bearer $CRON_SECRET`).
 *
 * Two habit loops, each sent once per person per day at their own local hour:
 *  20:00 — tonight's daily question, if this person hasn't answered yet;
 *  12:00 — a nudge when the couple has a daily ritual nobody has checked off.
 * The canonical day is `nairobiDay` (the app's own day boundary), and the
 * notification tag pins one notification per couple per day, so re-runs
 * deduplicate instead of nagging.
 */
async function handle(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = await getDb();
  const now = new Date();
  const day = nairobiDay(now);

  const members = await db
    .select({
      coupleId: coupleMembers.coupleId,
      personId: people.id,
      displayName: people.displayName,
      timezone: profiles.timezone,
      hasPush: pushSubscriptions.personId,
    })
    .from(coupleMembers)
    .innerJoin(people, eq(people.id, coupleMembers.personId))
    .leftJoin(profiles, eq(profiles.personId, people.id))
    .leftJoin(pushSubscriptions, eq(pushSubscriptions.personId, people.id))
    .where(and(eq(coupleMembers.status, "active"), isNull(people.deletionRequestedAt)));

  const seen = new Set<string>();
  const cohort = members.filter((m) => {
    if (seen.has(m.personId)) return false; // dedupe across devices (leftJoin repeats)
    seen.add(m.personId);
    return true;
  });

  const answered = new Set(
    (await db.select({ personId: dailyAnswers.personId }).from(dailyAnswers).where(eq(dailyAnswers.day, day))).map(
      (r) => r.personId,
    ),
  );

  const coupleRituals = await db
    .select({ id: rituals.id, coupleId: rituals.coupleId, title: rituals.title })
    .from(rituals)
    .where(and(isNull(rituals.archivedAt), eq(rituals.cadence, "daily")));
  const checkedToday = new Set(
    (await db.select({ ritualId: ritualChecks.ritualId }).from(ritualChecks).where(eq(ritualChecks.day, day))).map(
      (r) => r.ritualId,
    ),
  );
  const pendingRituals = new Map<string, string>(); // coupleId -> first pending ritual title
  for (const r of coupleRituals) {
    if (checkedToday.has(r.id)) continue;
    if (!pendingRituals.has(r.coupleId)) pendingRituals.set(r.coupleId, r.title);
  }

  let questions = 0;
  let ritualNudges = 0;
  for (const m of cohort) {
    if (localHour(m.timezone, now) === 20 && !answered.has(m.personId)) {
      questions += await pushTo(
        [m.personId],
        {
          type: "reminder",
          title: "Tonight's question is waiting",
          body: "Two minutes with your person — answer tonight's question together.",
          url: "/together",
          tag: `daily-${m.coupleId}-${day}`,
        },
        { ttl: 6 * 3600, urgency: "normal" },
      );
    }
    const ritual = pendingRituals.get(m.coupleId);
    if (localHour(m.timezone, now) === 12 && ritual) {
      ritualNudges += await pushTo(
        [m.personId],
        {
          type: "reminder",
          title: `${ritual} is waiting for you two`,
          body: "Keep the rhythm: check it off together whenever it fits today.",
          url: "/together/rituals",
          tag: `ritual-${m.coupleId}-${day}`,
        },
        { ttl: 6 * 3600, urgency: "normal" },
      );
    }
  }

  return NextResponse.json({ ranAt: now.toISOString(), day, questions, ritualNudges });
}

export const GET = handle;
export const POST = handle;
