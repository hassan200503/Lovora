import "server-only";
import { and, eq, gt, isNull, lte } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { invitations, people } from "@/lib/db/schema";
import type { PushPayload } from "@/lib/push/server";

type Db = Awaited<ReturnType<typeof getDb>>;

/**
 * The day-6 expiry notice (the G4 pre-committed response): a live link that
 * nobody has used should not die quietly. The query is level-triggered —
 * "expiring within a day, not yet delivered" — and delivery is recorded in
 * invitations.notified_at, so a cron outage loses nothing and no host is
 * ever alerted twice about the same link.
 */
export const NOTICE_LEAD_HOURS = 24;

export type ExpiringInvitation = { id: string; coupleId: string; createdBy: string; expiresAt: Date };

/** Pending invitations inside their final day, whose host still has an account and whose notice is still undelivered. */
export async function expiringInvitations(db: Db, now: Date): Promise<ExpiringInvitation[]> {
  return db
    .select({
      id: invitations.id,
      coupleId: invitations.coupleId,
      createdBy: invitations.createdBy,
      expiresAt: invitations.expiresAt,
    })
    .from(invitations)
    .innerJoin(people, eq(people.id, invitations.createdBy))
    .where(
      and(
        isNull(invitations.acceptedAt),
        isNull(invitations.revokedAt),
        gt(invitations.expiresAt, now),
        lte(invitations.expiresAt, new Date(now.getTime() + NOTICE_LEAD_HOURS * 3_600_000)),
        isNull(invitations.notifiedAt),
        isNull(people.deletionRequestedAt),
      ),
    )
    .limit(200);
}

/** Records delivery. The where-clause keeps a concurrent run from overwriting the mark. */
export async function markNoticeDelivered(db: Db, invitationId: string, now: Date): Promise<void> {
  await db
    .update(invitations)
    .set({ notifiedAt: now })
    .where(and(eq(invitations.id, invitationId), isNull(invitations.notifiedAt)));
}

/** One alert per link for its whole life: the tag is pinned to the invitation. */
export function expiryNoticePayload(invitation: ExpiringInvitation, now: Date): PushPayload {
  const hoursLeft = Math.max(1, Math.ceil((invitation.expiresAt.getTime() - now.getTime()) / 3_600_000));
  const when = hoursLeft > 12 ? "tomorrow" : `in about ${hoursLeft} hour${hoursLeft === 1 ? "" : "s"}`;
  return {
    type: "reminder",
    title: `Your invitation expires ${when}`,
    body: "It works once, for 7 days. If your person hasn't joined yet, send them a fresh link.",
    url: "/welcome/invite",
    tag: `invite-${invitation.id}`,
  };
}
