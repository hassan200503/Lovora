import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getCtx } from "@/lib/context";
import { getDb } from "@/lib/db/client";
import { readObject } from "@/lib/media/storage";
import {
  auditLog,
  calls,
  consents,
  couples,
  coupleMembers,
  dailyAnswers,
  interests,
  knowledgeEntries,
  learningRecords,
  media,
  mediaComments,
  mediaReactions,
  memories,
  messages,
  people,
  photos,
  preferences,
  profiles,
  projects,
  radarItems,
  radarLanes,
  researchMessages,
  researchThreads,
  rituals,
  ritualChecks,
  savedDiscoveries,
  sharedLearning,
  skills,
  usageLedger,
} from "@/lib/db/schema";
import { planUsage } from "@/lib/entitlements/server";
import { consumeRate } from "@/lib/security/rate-limit";

export const maxDuration = 60;

/**
 * GET /api/export — a machine-readable copy of everything the couple created.
 * Honours the monthly export entitlement (ledger metric `export`), logs the
 * request in the append-only audit log, and returns one JSON file. Photo bytes
 * are embedded as data URLs; local media files stay in object storage and are
 * referenced by their signed-in URLs.
 */
export async function GET() {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const brake = await consumeRate("export", ctx.me.id, 2, 10 * 60_000);
  if (!brake.ok)
    return NextResponse.json(
      { error: "An export was just produced. Give it a few minutes before asking for another." },
      { status: 429, headers: { "Retry-After": String(brake.retryAfterSeconds) } },
    );

  const coupleId = ctx.relationship.id;
  const summary = await planUsage(coupleId);
  if (summary.usage.exports >= summary.limits.exportsPerMonth) {
    return NextResponse.json(
      { error: `Your plan allows ${summary.limits.exportsPerMonth} exports per month. You can export again ${summary.resetsAt}.` },
      { status: 429, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const db = await getDb();
  const [couple] = await db.select().from(couples).where(eq(couples.id, coupleId));
  if (!couple) return NextResponse.json({ error: "World not found" }, { status: 404 });

  const memberRows = await db
    .select({
      id: people.id,
      displayName: people.displayName,
      nickname: people.nickname,
      headline: people.headline,
      intro: people.intro,
      motto: people.motto,
      theme: people.theme,
      birthday: people.birthday,
      email: people.email,
      slug: coupleMembers.slug,
      slot: coupleMembers.slot,
      status: coupleMembers.status,
      joinedAt: coupleMembers.joinedAt,
    })
    .from(coupleMembers)
    .innerJoin(people, eq(people.id, coupleMembers.personId))
    .where(eq(coupleMembers.coupleId, coupleId));
  const memberIds = memberRows.map((m) => m.id);

  const [consentRows, profileRows, interestRows, skillRows, preferenceRows] = await Promise.all([
    db.select().from(consents).where(inArray(consents.personId, memberIds)),
    db.select().from(profiles).where(inArray(profiles.personId, memberIds)),
    db.select().from(interests).where(inArray(interests.personId, memberIds)),
    db.select().from(skills).where(inArray(skills.personId, memberIds)),
    db.select().from(preferences).where(inArray(preferences.personId, memberIds)),
  ]);

  const [photoRows, memoryRows, answerRows, ritualRows, ritualCheckRows, messageRows] = await Promise.all([
    db
      .select({
        id: photos.id,
        mime: photos.mime,
        bytes: photos.bytes,
        sizeBytes: photos.sizeBytes,
        path: photos.path,
        width: photos.width,
        height: photos.height,
        caption: photos.caption,
        createdAt: photos.createdAt,
        uploadedBy: photos.uploadedBy,
      })
      .from(photos)
      .where(eq(photos.coupleId, coupleId)),
    db.select().from(memories).where(eq(memories.coupleId, coupleId)),
    db.select().from(dailyAnswers).where(eq(dailyAnswers.coupleId, coupleId)),
    db.select().from(rituals).where(eq(rituals.coupleId, coupleId)),
    db.select().from(ritualChecks).where(eq(ritualChecks.coupleId, coupleId)),
    db.select().from(messages).where(eq(messages.coupleId, coupleId)),
  ]);

  const [mediaRows, reactionRows, commentRows, discoveryRows, threadRows, researchRows] = await Promise.all([
    db.select().from(media).where(eq(media.coupleId, coupleId)),
    db.select().from(mediaReactions).where(eq(mediaReactions.coupleId, coupleId)),
    db.select().from(mediaComments).where(eq(mediaComments.coupleId, coupleId)),
    db.select().from(savedDiscoveries).where(inArray(savedDiscoveries.personId, memberIds)),
    db.select().from(researchThreads).where(eq(researchThreads.coupleId, coupleId)),
    db.select().from(researchMessages).where(eq(researchMessages.coupleId, coupleId)),
  ]);

  const [projectRows, knowledgeRows, learningRows, laneRows, radarItemRows, sharedRows, callRows] = await Promise.all([
    db.select().from(projects).where(inArray(projects.personId, memberIds)),
    db.select().from(knowledgeEntries).where(inArray(knowledgeEntries.personId, memberIds)),
    db.select().from(learningRecords).where(inArray(learningRecords.personId, memberIds)),
    db.select().from(radarLanes).where(inArray(radarLanes.personId, memberIds)),
    db.select().from(radarItems).where(inArray(radarItems.personId, memberIds)),
    db.select().from(sharedLearning).where(eq(sharedLearning.coupleId, coupleId)),
    db.select().from(calls).where(eq(calls.coupleId, coupleId)),
  ]);

  const exportedAt = new Date().toISOString();
  // Storage-backed photos are inlined (same dataUrl shape as legacy rows)
  // while the running total stays inside the budget, so the archive keeps
  // its photos after sign-out; anything past the budget falls back to its
  // member-only URL.
  const INLINE_BUDGET = 20 * 1024 * 1024;
  let inlined = 0;
  const photoExports = await Promise.all(
    photoRows.map(async (p) => {
      if (!p.path) return { ...p, path: undefined, dataUrl: `data:${p.mime};base64,${p.bytes}` };
      const size = p.sizeBytes ?? 0;
      if (size > 0 && inlined + size <= INLINE_BUDGET) {
        const buf = await readObject(p.path).catch(() => null);
        if (buf) {
          inlined += buf.length;
          return { ...p, path: undefined, bytes: undefined, dataUrl: `data:${p.mime};base64,${buf.toString("base64")}` };
        }
      }
      return { ...p, path: undefined, bytes: undefined, url: `/api/photos/${p.id}` };
    }),
  );
  const payload = {
    app: "lovora",
    schemaVersion: 1,
    exportedAt,
    couple,
    members: memberRows,
    consents: consentRows,
    profiles: profileRows,
    interests: interestRows,
    skills: skillRows,
    preferences: preferenceRows,
    memories: memoryRows,
    dailyAnswers: answerRows,
    rituals: ritualRows,
    ritualChecks: ritualCheckRows,
    messages: messageRows,
    // Storage-backed photos export as private serving URLs (the archive opens
    // while signed in); legacy rows keep their inline data URLs.
    photos: photoExports,
    media: mediaRows.map((m) => ({ ...m, note: "file contents stay in object storage; fetch their url while signed in" })),
    mediaReactions: reactionRows,
    mediaComments: commentRows,
    savedDiscoveries: discoveryRows,
    researchThreads: threadRows,
    researchMessages: researchRows,
    projects: projectRows,
    knowledgeEntries: knowledgeRows,
    learningRecords: learningRows,
    radarLanes: laneRows,
    radarItems: radarItemRows,
    sharedLearning: sharedRows,
    calls: callRows,
  };

  const period = exportedAt.slice(0, 7);
  await db.insert(usageLedger).values({ coupleId, metric: "export", period, quantity: 1, sourceId: randomUUID(), createdBy: ctx.me.id });
  await db.insert(auditLog).values({
    actor: ctx.me.id,
    action: "export.created",
    targetType: "couple",
    targetId: coupleId,
    detail: { format: "json", requestedBy: ctx.me.id },
  });

  return new NextResponse(JSON.stringify(payload), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="lovora-export-${exportedAt.slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
