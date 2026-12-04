import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { photos } from "@/lib/db/schema";
import { newPath, putObject, storageMode } from "@/lib/media/storage";

export const maxDuration = 60;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** How many rows one run moves: ~2 MB each keeps the function well inside its budget. */
const BATCH = 50;

/**
 * Runs hourly (GitHub Actions, `Authorization: Bearer $CRON_SECRET`).
 *
 * One-time migration: photos uploaded before object storage were kept as
 * base64 inside Postgres. This moves BATCH of the oldest per run to the same
 * storage layer as media, empties the row's bytes, and reports what's left.
 * With nothing pending it returns quickly, so the schedule can stay in place
 * or be removed once `remaining` is 0. Deployments without a store configured
 * have nothing to do.
 */
async function handle(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (storageMode() === "none") return NextResponse.json({ ranAt: new Date().toISOString(), skipped: "no store configured", remaining: null });

  const db = await getDb();
  const rows = await db
    .select({ id: photos.id, coupleId: photos.coupleId, mime: photos.mime, bytes: photos.bytes })
    .from(photos)
    .where(and(isNull(photos.path), ne(photos.bytes, "")))
    .orderBy(asc(photos.createdAt))
    .limit(BATCH);

  let moved = 0;
  let failed = 0;
  for (const row of rows) {
    try {
      const path = newPath(row.coupleId, "photo", row.mime);
      const buf = Buffer.from(row.bytes, "base64");
      await putObject(path, buf, row.mime);
      // A re-run racing this one may write a duplicate object at a different
      // path; the row points at whichever landed last and both hold identical
      // content, so nothing visible is ever wrong.
      await db.update(photos).set({ path, bytes: "", sizeBytes: buf.length }).where(eq(photos.id, row.id));
      moved += 1;
    } catch {
      failed += 1; // leave the row for the next run
    }
  }

  const [{ n: remaining }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(photos)
    .where(and(isNull(photos.path), ne(photos.bytes, "")));

  return NextResponse.json({ ranAt: new Date().toISOString(), moved, failed, remaining });
}

export const GET = handle;
export const POST = handle;
