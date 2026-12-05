import "server-only";
import { and, eq, gt, isNull, lte } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { invitations, people } from "@/lib/db/schema";
import type { PushPayload } from "@/lib/push/server";

type Db = Awaited<ReturnType<typeof getDb>>;

/**
 * The day-6 expiry notice (the G4 pre-committed response): a live link that
 * nobody has used should not die quietly. The two-hour span matches the
 * hourly cron, so one run — at most two — covers it, and the stable
 * notification tag makes any re-run replace silently instead of re-alerting.
 */
export const NOTICE_WINDOW_START_HOURS = 22;
export const NOTICE_WINDOW_END_HOURS = 24;

export type ExpiringInvitation = { id: string; coupleId: string; createdBy: string };

/** Pending invitations inside their final day, whose host still has an account. */
export async function expiringInvitations(db: Db, now: Date): Promise<ExpiringInvitation[]> {
  return db
    .select({ id: invitations.id, coupleId: invitations.coupleId, createdBy: invitations.createdBy })
    .from(invitations)
    .innerJoin(people, eq(people.id, invitations.createdBy))
    .where(
      and(
        isNull(invitations.acceptedAt),
        isNull(invitations.revokedAt),
        gt(invitations.expiresAt, new Date(now.getTime() + NOTICE_WINDOW_START_HOURS * 3_600_000)),
        lte(invitations.expiresAt, new Date(now.getTime() + NOTICE_WINDOW_END_HOURS * 3_600_000)),
        isNull(people.deletionRequestedAt),
      ),
    )
    .limit(200);
}

/** One alert per link for its whole life: the tag is pinned to the invitation. */
export function expiryNoticePayload(invitation: ExpiringInvitation): PushPayload {
  return {
    type: "reminder",
    title: "Your invitation expires tomorrow",
    body: "It works once, for 7 days. If your person hasn't joined yet, send them a fresh link.",
    url: "/welcome/invite",
    tag: `invite-${invitation.id}`,
  };
}
