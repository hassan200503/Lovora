import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNotNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { auditLog, coupleMembers, couples, events, media, people, photos } from "@/lib/db/schema";
import { remove } from "@/lib/media/storage";

export const maxDuration = 60;

/** Must match DELETION_GRACE_DAYS in lib/actions/privacy.ts. */
const GRACE_MS = 30 * 24 * 60 * 60_000;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Runs daily (GitHub Actions / cron-job.org, `Authorization: Bearer $CRON_SECRET`).
 *
 * Hard-deletes worlds whose every member deleted their account more than 30
 * days ago, then removes the tombstoned person rows. Deletion order matters:
 * the couple first (its cascade removes all shared content and the membership
 * rows), then the people rows, which by then nothing references. Blob storage
 * objects for local media and avatars are removed best-effort first.
 */
async function handle(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = await getDb();
  const cutoff = new Date(Date.now() - GRACE_MS);

  const deadCouples = await db
    .select({
      id: coupleMembers.coupleId,
      lastDeletion: sql<string>`max(${people.deletionRequestedAt})`,
      memberCount: sql<number>`count(*)::int`,
      activeCount: sql<number>`count(*) filter (where ${coupleMembers.status} = 'active')::int`,
    })
    .from(coupleMembers)
    .innerJoin(people, eq(people.id, coupleMembers.personId))
    .where(isNotNull(people.deletionRequestedAt))
    .groupBy(coupleMembers.coupleId);

  const due = deadCouples.filter((c) => c.activeCount === 0 && c.memberCount > 0 && new Date(c.lastDeletion) < cutoff);
  let purgedCouples = 0;
  let purgedPeople = 0;

  for (const couple of due) {
    const files = await db
      .select({ path: media.path, thumbPath: media.thumbPath })
      .from(media)
      .where(eq(media.coupleId, couple.id));
    const avatars = await db
      .select({ avatarPath: people.avatarPath })
      .from(people)
      .innerJoin(coupleMembers, eq(coupleMembers.personId, people.id))
      .where(eq(coupleMembers.coupleId, couple.id));
    const photoFiles = await db.select({ path: photos.path }).from(photos).where(eq(photos.coupleId, couple.id));
    const paths = [...files.flatMap((f) => [f.path, f.thumbPath]), ...avatars.map((a) => a.avatarPath), ...photoFiles.map((f) => f.path)].filter(
      (p): p is string => !!p,
    );
    await remove(paths).catch(() => undefined); // best effort; objects may already be gone

    await db.transaction(async (tx) => {
      await tx.delete(couples).where(eq(couples.id, couple.id));
      // People rows whose world is gone and whose membership rows cascaded away.
      const gone = await tx
        .delete(people)
        .where(
          and(
            isNotNull(people.deletionRequestedAt),
            lt(people.deletionRequestedAt, cutoff),
            sql`not exists (select 1 from ${coupleMembers} where ${coupleMembers.personId} = ${people.id})`,
          ),
        )
        .returning({ id: people.id });
      purgedPeople += gone.length;
      await tx.insert(auditLog).values({
        actor: "system",
        action: "deletion.purged",
        targetType: "couple",
        targetId: couple.id,
        detail: { people: gone.length, lastDeletion: couple.lastDeletion },
      });
    });
    purgedCouples += 1;
  }

  // Retention for the funnel events table: analytics logs, not user records.
  // Ninety days answers any funnel question we ask; the table stays small.
  // (room_events is user content and is never trimmed here.)
  const oldEvents = await db
    .delete(events)
    .where(lt(events.createdAt, new Date(Date.now() - 90 * 24 * 60 * 60_000)))
    .returning({ id: events.id });

  return NextResponse.json({
    ranAt: new Date().toISOString(),
    due: due.length,
    purgedCouples,
    purgedPeople,
    purgedEvents: oldEvents.length,
  });
}

export const GET = handle;
export const POST = handle;
