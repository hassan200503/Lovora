import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { and, eq, gte, isNull, lte } from "drizzle-orm";
import { getDb, withSchema } from "@/lib/db/client";
import { coupleMembers, dailyAnswers, people, profiles, pushSubscriptions, ritualChecks, rituals } from "@/lib/db/schema";
import { nairobiDay } from "@/lib/together/questions";
import { weekStart } from "@/lib/rituals/queries";
import { pushTo } from "@/lib/push/server";
import { claimNotice, expiringInvitations, expiryNoticePayload, releaseNotice } from "@/lib/invites/notice";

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
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Local weekday (0=Sunday..6) in a member's IANA timezone; UTC when the zone is unknown. */
function localWeekday(timezone: string | null, now: Date): number {
  try {
    return Math.max(0, WEEKDAYS.indexOf(new Intl.DateTimeFormat("en-GB", { timeZone: timezone || "UTC", weekday: "short" }).format(now)));
  } catch {
    return 0;
  }
}

/**
 * Runs hourly (GitHub Actions, `Authorization: Bearer $CRON_SECRET`).
 *
 * Three habit loops, each sent once per person per day at their own local hour:
 *  20:00 — tonight's daily question, if this person hasn't answered yet;
 *  12:00 — a nudge when the couple has a daily ritual nobody has checked off;
 *  12:00 on Thursdays — a weekly ritual still unkept this week ("half the
 *  week left"), once per couple per week;
 *  any hour — a day-6 notice for a live invitation in its final 24 hours,
 *  once per invitation (the stable tag re-alerts nobody).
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

  // Weekly rituals are due once per week (Sunday-based, like the board).
  const week = weekStart(day);
  const coupleWeekly = await db
    .select({ id: rituals.id, coupleId: rituals.coupleId, title: rituals.title })
    .from(rituals)
    .where(and(isNull(rituals.archivedAt), eq(rituals.cadence, "weekly")));
  const checkedThisWeek = new Set(
    (
      await db
        .select({ ritualId: ritualChecks.ritualId })
        .from(ritualChecks)
        .where(and(gte(ritualChecks.day, week), lte(ritualChecks.day, day)))
    ).map((r) => r.ritualId),
  );
  const pendingWeekly = new Map<string, string>(); // coupleId -> first unkept weekly ritual title
  for (const r of coupleWeekly) {
    if (checkedThisWeek.has(r.id)) continue;
    if (!pendingWeekly.has(r.coupleId)) pendingWeekly.set(r.coupleId, r.title);
  }

  let questions = 0;
  let ritualNudges = 0;
  let weeklyNudges = 0;
  for (const m of cohort) {
    if (localHour(m.timezone, now) >= 20 && localHour(m.timezone, now) <= 21 && !answered.has(m.personId)) {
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
    if (localHour(m.timezone, now) >= 12 && localHour(m.timezone, now) <= 13 && ritual) {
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
    const weekly = pendingWeekly.get(m.coupleId);
    if (localHour(m.timezone, now) >= 12 && localHour(m.timezone, now) <= 13 && localWeekday(m.timezone, now) === 4 && weekly) {
      weeklyNudges += await pushTo(
        [m.personId],
        {
          type: "reminder",
          title: `${weekly} still fits this week`,
          body: "Half the week left — put it on the calendar together.",
          url: "/together/rituals",
          tag: `ritualw-${m.coupleId}-${week}`,
        },
        { ttl: 4 * 24 * 3600, urgency: "normal" },
      );
    }
  }

  // Day-6 expiry notice: a live link in its final day should not die quietly.
  const expiring = await withSchema(() => expiringInvitations(db, now));
  let inviteNotices = 0;
  for (const invitation of expiring) {
    // One claim wins even if two runs overlap; a claim that reached no device
    // is released so the next hourly run retries while the link is alive.
    let claimed = false;
    try {
      claimed = await claimNotice(db, invitation.id, now);
      if (!claimed) continue;
      const sent = await pushTo([invitation.createdBy], expiryNoticePayload(invitation, now), {
        ttl: 24 * 3600,
        urgency: "normal",
      });
      if (sent === 0) {
        await releaseNotice(db, invitation.id);
        claimed = false;
      }
      inviteNotices += sent;
    } catch {
      if (claimed) await releaseNotice(db, invitation.id);
      // One failed notice must not eat the rest; the next hourly run retries it.
    }
  }

  return NextResponse.json({ ranAt: now.toISOString(), day, week, questions, ritualNudges, weeklyNudges, inviteNotices });
}

export const GET = handle;
export const POST = handle;
