import "server-only";
import { and, eq, gt, isNull, lte } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { invitations, people } from "@/lib/db/schema";
import type { PushPayload } from "@/lib/push/server";

type Db = Awaited<ReturnType<typeof getDb>>;

/**
 * The day-6 expiry notice (the G4 pre-committed response): a live link that
 * nobody has used should not die quietly. The query is level-triggered —
 * "expiring within a day, not yet claimed" — and a run claims an invitation
 * atomically before sending, so overlapping cron runs cannot double-send,
 * and a claim that reached no device is released for the next run. One
 * honest loss case remains: a host whose every device has the app open gets
 * the reminder dropped by the service worker, which the push transport
 * reports as success.
 */
export const NOTICE_LEAD_HOURS = 24;

export type ExpiringInvitation = { id: string; coupleId: string; createdBy: string; expiresAt: Date };

/** Pending invitations inside their final day, whose host still has an account and whose notice is unclaimed. Soonest-expiring first. */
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
    .orderBy(invitations.expiresAt)
    .limit(200);
}

/** Atomically claims the right to send this link's notice. False when another run already claimed it. */
export async function claimNotice(db: Db, invitationId: string, now: Date): Promise<boolean> {
  const rows = await db
    .update(invitations)
    .set({ notifiedAt: now })
    .where(and(eq(invitations.id, invitationId), isNull(invitations.notifiedAt)))
    .returning({ id: invitations.id });
  return rows.length === 1;
}

/** Gives a claim back: the push reached no device, so the next run should try again while the link is alive. */
export async function releaseNotice(db: Db, invitationId: string): Promise<void> {
  await db.update(invitations).set({ notifiedAt: null }).where(eq(invitations.id, invitationId));
}

/** One alert per link for its whole life: the tag is pinned to the invitation. */
export function expiryNoticePayload(invitation: ExpiringInvitation, now: Date): PushPayload {
  const hoursLeft = Math.max(1, Math.ceil((invitation.expiresAt.getTime() - now.getTime()) / 3_600_000));
  // "Tomorrow" only when the expiry really lands on another day — at nine in
  // the morning, a thirteen-hour window closes tonight.
  const crossesDay =
    invitation.expiresAt.getUTCDate() !== now.getUTCDate() ||
    invitation.expiresAt.getUTCMonth() !== now.getUTCMonth();
  const when = crossesDay ? "tomorrow" : `in about ${hoursLeft} hour${hoursLeft === 1 ? "" : "s"}`;
  return {
    type: "reminder",
    title: `Your invitation expires ${when}`,
    body: "It works once, for 7 days. If your person hasn't joined yet, send them a fresh link.",
    url: "/welcome/invite",
    tag: `invite-${invitation.id}`,
  };
}
