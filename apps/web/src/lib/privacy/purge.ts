import { eq, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { coupleMembers, people } from "@/lib/db/schema";

export type DueCouple = { id: string; lastDeletion: string; memberCount: number };

/**
 * Couples whose every member has left and whose newest deletion request is
 * older than `cutoff`. Aggregates over ALL members on purpose: filtering to
 * deleted members before grouping makes the surviving partner invisible and
 * would hard-delete a world someone still lives in — the opposite of the
 * deletion promise ("anything you shared stays with your partner unless they
 * delete too").
 */
export async function findDueCouples(db: Db, cutoff: Date): Promise<DueCouple[]> {
  const rows = await db
    .select({
      id: coupleMembers.coupleId,
      lastDeletion: sql<string | null>`max(${people.deletionRequestedAt})`,
      memberCount: sql<number>`count(*)::int`,
      activeCount: sql<number>`count(*) filter (where ${coupleMembers.status} = 'active')::int`,
    })
    .from(coupleMembers)
    .innerJoin(people, eq(people.id, coupleMembers.personId))
    .groupBy(coupleMembers.coupleId);
  return rows.flatMap((c) =>
    c.activeCount === 0 && c.memberCount > 0 && c.lastDeletion !== null && new Date(c.lastDeletion) < cutoff
      ? [{ id: c.id, lastDeletion: c.lastDeletion, memberCount: c.memberCount }]
      : [],
  );
}
