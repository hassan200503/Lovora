"use server";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getCtx } from "@/lib/context";
import { getDb } from "@/lib/db/client";
import {
  auditLog,
  authIdentities,
  coupleMembers,
  couples,
  emailOtps,
  invitations,
  people,
  pushSubscriptions,
} from "@/lib/db/schema";
import { verifyPassword } from "@/lib/auth/accounts";
import { consumeRate } from "@/lib/security/rate-limit";
import { ActionState } from "./util";

/** How long a deleted account's shared content survives for the other partner. */
/** Must match GRACE_MS in app/api/cron/purge/route.ts. Not exported: "use server" modules export async functions only. */
const DELETION_GRACE_DAYS = 30;

/**
 * "Delete my account": re-authenticate, then tombstone.
 *
 * The person's personal details are scrubbed immediately (name, profile text,
 * email, avatar, identities, push tokens, sessions) and their membership is
 * marked `left`. Shared couple content is kept for the other partner — marked
 * as created by a removed member — and the rows stay reachable through the
 * existing foreign keys. When no active member remains, the purge cron
 * removes the whole world DELETION_GRACE_DAYS after the last deletion.
 */
export async function requestAccountDeletion(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await getCtx();
  if (!ctx) return { error: "Sign in first." };
  if (fd.get("confirm")?.toString().trim().toUpperCase() !== "DELETE") {
    return { error: "Type DELETE in the confirmation box to continue." };
  }
  const brake = await consumeRate("deletion", ctx.me.id, 3, 60 * 60_000);
  if (!brake.ok) return { error: "Too many attempts. Try again later." };

  const db = await getDb();
  const [me] = await db
    .select({ passwordHash: people.passwordHash, passwordSet: people.passwordSet, sessionVersion: people.sessionVersion })
    .from(people)
    .where(eq(people.id, ctx.me.id));
  if (!me) return { error: "Account not found." };
  if (me.passwordSet && !(await verifyPassword(fd.get("password")?.toString() ?? "", me.passwordHash))) {
    return { error: "That password does not match. Re-enter it to confirm the deletion." };
  }

  const coupleId = ctx.relationship.id;
  await db.transaction(async (tx) => {
    await tx
      .update(people)
      .set({
        displayName: "Removed member",
        nickname: null,
        headline: null,
        course: null,
        focus: null,
        intro: null,
        motto: null,
        avatarPath: null,
        publicProfile: false,
        publicHandle: null,
        email: null,
        passwordHash: randomUUID(),
        passwordSet: false,
        recoveryHash: null,
        sessionVersion: me.sessionVersion + 1,
        deletionRequestedAt: new Date(),
      })
      .where(eq(people.id, ctx.me.id));
    await tx
      .update(coupleMembers)
      .set({ status: "left" })
      .where(and(eq(coupleMembers.coupleId, coupleId), eq(coupleMembers.personId, ctx.me.id)));
    await tx.delete(authIdentities).where(eq(authIdentities.personId, ctx.me.id));
    await tx.delete(emailOtps).where(eq(emailOtps.personId, ctx.me.id));
    await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.personId, ctx.me.id));
    await tx.delete(invitations).where(eq(invitations.createdBy, ctx.me.id));
    await tx.insert(auditLog).values({
      actor: ctx.me.id,
      action: "deletion.requested",
      targetType: "person",
      targetId: ctx.me.id,
      detail: { coupleId, graceDays: DELETION_GRACE_DAYS },
    });
  });

  revalidatePath("/", "layout");
  return { ok: true, message: "Your account is deleted. Anything you shared stays with your partner unless they delete too." };
}

/** The other partner's view of a deletion, for the settings screen. */
export async function deletionStatus(): Promise<{ requested: boolean; graceEndsAt: string | null; coupleGone: boolean }> {
  const ctx = await getCtx();
  if (!ctx) return { requested: false, graceEndsAt: null, coupleGone: false };
  const db = await getDb();
  const [me] = await db
    .select({ deletionRequestedAt: people.deletionRequestedAt })
    .from(people)
    .where(eq(people.id, ctx.me.id));
  const members = await db
    .select({ status: coupleMembers.status, deletionRequestedAt: people.deletionRequestedAt })
    .from(coupleMembers)
    .innerJoin(people, eq(people.id, coupleMembers.personId))
    .where(eq(coupleMembers.coupleId, ctx.relationship.id));
  const [couple] = await db.select({ id: couples.id }).from(couples).where(eq(couples.id, ctx.relationship.id));
  const gone = members.every((m) => m.status === "left");
  const graceEndsAt =
    gone && couple
      ? new Date(
          Math.max(...members.map((m) => m.deletionRequestedAt?.getTime() ?? 0)) + DELETION_GRACE_DAYS * 24 * 60 * 60_000,
        ).toISOString()
      : null;
  return { requested: !!me?.deletionRequestedAt, graceEndsAt, coupleGone: gone };
}
