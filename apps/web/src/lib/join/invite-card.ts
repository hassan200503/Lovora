import "server-only";
import { and, count, eq } from "drizzle-orm";
import { coerceTheme } from "@lovora/domain";
import { getDb } from "@/lib/db/client";
import { coupleMembers, couples, people } from "@/lib/db/schema";
import { findInvitation } from "@/lib/auth/invite";

type Db = Awaited<ReturnType<typeof getDb>>;

export type InviteCard = {
  relationshipName: string;
  hostName: string;
  hostTheme: string;
  full: boolean;
  expiresAt: Date;
};

/**
 * Everything the join page and its share-preview card need to know about an
 * invitation. One lookup for both, so the preview can never disagree with the
 * page it advertises.
 */
export async function lookupInviteCard(db: Db, token: string): Promise<InviteCard | null> {
  const invite = await findInvitation(db, token);
  if (!invite) return null;
  const [couple] = await db.select().from(couples).where(eq(couples.id, invite.coupleId)).limit(1);
  if (!couple) return null;
  const active = and(eq(coupleMembers.coupleId, couple.id), eq(coupleMembers.status, "active"));
  const [{ n }] = await db.select({ n: count() }).from(coupleMembers).where(active);
  const [host] = await db
    .select({ displayName: people.displayName, theme: people.theme })
    .from(coupleMembers)
    .innerJoin(people, eq(people.id, coupleMembers.personId))
    .where(active)
    .limit(1);
  if (!host) return null;
  return { relationshipName: couple.name, hostName: host.displayName, hostTheme: coerceTheme(host.theme), full: Number(n) >= 2, expiresAt: invite.expiresAt };
}
