import "server-only";
import { createHash } from "node:crypto";
import { eq, lt } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { authAttempts } from "@/lib/db/schema";

export type RateVerdict = { ok: true } | { ok: false; retryAfterSeconds: number };

const keyFor = (bucket: string, subject: string) =>
  `${bucket}:${createHash("sha256").update(subject).digest("hex").slice(0, 32)}`;

/**
 * Durable rate limiting for cost-bearing endpoints (upstream-API spend,
 * upstream fetches). The buckets live in the `auth_attempts` table, which is
 * shared by every serverless instance: an in-memory Map bounds one warm
 * function and resets on cold start, so it cannot bound a user.
 *
 * Fails open on storage errors: an outage must degrade abuse protection, not
 * take the feature down — the features themselves need the database anyway.
 */
export async function consumeRate(bucket: string, subject: string, limit: number, windowMs: number): Promise<RateVerdict> {
  try {
    const db = await getDb();
    const key = keyFor(bucket, subject);
    const now = new Date();
    const resetAt = new Date(now.getTime() + windowMs);
    const verdict = await db.transaction(async (tx) => {
      const [row] = await tx.select().from(authAttempts).where(eq(authAttempts.key, key)).for("update");
      if (!row || row.resetAt <= now) {
        await tx
          .insert(authAttempts)
          .values({ key, count: 1, resetAt, updatedAt: now })
          .onConflictDoUpdate({ target: authAttempts.key, set: { count: 1, resetAt, updatedAt: now } });
        return { ok: true } as RateVerdict;
      }
      if (row.count >= limit) {
        return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((row.resetAt.getTime() - now.getTime()) / 1000)) } as RateVerdict;
      }
      await tx.update(authAttempts).set({ count: row.count + 1, updatedAt: now }).where(eq(authAttempts.key, key));
      return { ok: true } as RateVerdict;
    });
    // Expired buckets are dead weight; sweep them occasionally instead of a cron.
    if (Math.random() < 0.02) await db.delete(authAttempts).where(lt(authAttempts.resetAt, new Date())).catch(() => {});
    return verdict;
  } catch {
    return { ok: true };
  }
}

/** Fixed-window limiter for tests: same semantics, observable state. */
export async function peekCount(bucket: string, subject: string): Promise<number | null> {
  const db = await getDb();
  const [row] = await db.select().from(authAttempts).where(eq(authAttempts.key, keyFor(bucket, subject)));
  return row ? row.count : null;
}
