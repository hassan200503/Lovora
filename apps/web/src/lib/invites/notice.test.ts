import { PGlite } from "@electric-sql/pglite";
import { and, eq, isNull } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/lib/db/schema";
import type { getDb } from "@/lib/db/client";
import { consumeInvitation, createInvitation, revokeInvitations } from "@/lib/auth/invite";
import { claimNotice, expiringInvitations, expiryNoticePayload, releaseNotice } from "./notice";

vi.mock("server-only", () => ({}));

type Db = Awaited<ReturnType<typeof getDb>>;
let client: PGlite;
let rawDb: PgliteDatabase<typeof schema>;
let db: Db;

async function person(name: string) {
  const [row] = await db
    .insert(schema.people)
    .values({ slug: name, displayName: name, theme: "us", passwordHash: "not-used-in-schema-tests" })
    .returning();
  return row;
}

async function couple(name: string) {
  const [row] = await db.insert(schema.couples).values({ name }).returning();
  return row;
}

const HOUR = 3_600_000;

beforeAll(async () => {
  client = new PGlite();
  rawDb = drizzle(client, { schema });
  db = rawDb as unknown as Db;
  await migrate(rawDb, { migrationsFolder: path.join(process.cwd(), "drizzle") });
}, 60_000);

beforeEach(async () => {
  await client.exec('TRUNCATE TABLE "consents", "invitations", "profiles", "couple_members", "couples", "people" RESTART IDENTITY CASCADE');
}, 30_000);

afterAll(async () => {
  await client.close();
});

describe("expiringInvitations", () => {
  it("sees a live invitation inside its final day", async () => {
    const c = await couple("Us");
    const a = await person("host");
    await createInvitation(db, c.id, a.id, 23 * HOUR);
    const rows = await expiringInvitations(db, new Date());
    expect(rows.map((r) => r.createdBy)).toEqual([a.id]);
  });

  it("skips invitations that still have days left", async () => {
    const c = await couple("Us");
    const a = await person("host");
    await createInvitation(db, c.id, a.id);
    expect(await expiringInvitations(db, new Date())).toEqual([]);
  });

  it("keeps watching until the link is truly expired", async () => {
    const c = await couple("Us");
    const a = await person("host");
    await createInvitation(db, c.id, a.id, 1 * HOUR);
    expect((await expiringInvitations(db, new Date())).map((r) => r.createdBy)).toEqual([a.id]);
    await db
      .update(schema.invitations)
      // The table forbids expires_at <= created_at, so backdate both.
      .set({ createdAt: new Date(Date.now() - 8 * 24 * HOUR), expiresAt: new Date(Date.now() - HOUR) })
      .where(eq(schema.invitations.coupleId, c.id));
    expect(await expiringInvitations(db, new Date())).toEqual([]);
  });

  it("claims exactly once, even when two runs overlap or one was missed", async () => {
    const c = await couple("Us");
    const a = await person("host");
    await createInvitation(db, c.id, a.id, 23 * HOUR);
    const [row] = await expiringInvitations(db, new Date());
    expect(await claimNotice(db, row.id, new Date())).toBe(true);
    expect(await claimNotice(db, row.id, new Date())).toBe(false);
    expect(await expiringInvitations(db, new Date())).toEqual([]);
  });

  it("gives a claim back when the push reached no device", async () => {
    const c = await couple("Us");
    const a = await person("host");
    await createInvitation(db, c.id, a.id, 23 * HOUR);
    const [row] = await expiringInvitations(db, new Date());
    await claimNotice(db, row.id, new Date());
    await releaseNotice(db, row.id);
    expect((await expiringInvitations(db, new Date())).map((r) => r.createdBy)).toEqual([a.id]);
  });

  it("skips a revoked link", async () => {
    const c = await couple("Us");
    const a = await person("host");
    await createInvitation(db, c.id, a.id, 23 * HOUR);
    await revokeInvitations(db, c.id);
    expect(await expiringInvitations(db, new Date())).toEqual([]);
  });

  it("skips an already-accepted link", async () => {
    const c = await couple("Us");
    const a = await person("host");
    const joiner = await person("joiner");
    await createInvitation(db, c.id, a.id, 23 * HOUR);
    const [live] = await db
      .select({ id: schema.invitations.id })
      .from(schema.invitations)
      .where(and(eq(schema.invitations.coupleId, c.id), isNull(schema.invitations.acceptedAt)));
    await db.transaction((tx) => consumeInvitation(tx, live.id, joiner.id));
    expect(await expiringInvitations(db, new Date())).toEqual([]);
  });

  it("skips a host who has asked to leave", async () => {
    const c = await couple("Us");
    const a = await person("host");
    await createInvitation(db, c.id, a.id, 23 * HOUR);
    await db.update(schema.people).set({ deletionRequestedAt: new Date() }).where(eq(schema.people.id, a.id));
    expect(await expiringInvitations(db, new Date())).toEqual([]);
  });
});

describe("expiryNoticePayload", () => {
  it("says tomorrow only when the expiry really lands on another day", () => {
    const morning = new Date("2026-12-06T08:00:00Z");
    const tonight = expiryNoticePayload(
      { id: "inv-1", coupleId: "c-1", createdBy: "p-1", expiresAt: new Date(morning.getTime() + 13 * HOUR) },
      morning,
    );
    expect(tonight.title).toContain("in about 13 hours");

    const noon = new Date("2026-12-06T12:00:00Z");
    const tomorrow = expiryNoticePayload(
      { id: "inv-2", coupleId: "c-1", createdBy: "p-1", expiresAt: new Date(noon.getTime() + 13 * HOUR) },
      noon,
    );
    expect(tomorrow.title).toContain("expires tomorrow");
  });

  it("stays honest late in the final day, pinned to the invitation", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    const late = expiryNoticePayload(
      { id: "inv-3", coupleId: "c-1", createdBy: "p-1", expiresAt: new Date(now.getTime() + 3 * HOUR) },
      now,
    );
    expect(late).toMatchObject({ type: "reminder", url: "/welcome/invite", tag: "invite-inv-3" });
    expect(late.title).toContain("in about 3 hours");
  });
});
