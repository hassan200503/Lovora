import { describe, expect, it, beforeAll, beforeEach, afterAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import path from "node:path";
import * as schema from "../db/schema";
import type { Db as ClientDb } from "../db/client";
import { findDueCouples } from "./purge";

type Db = ReturnType<typeof drizzle<typeof schema>>;

let client: PGlite;
let db: Db;
const DAY = 24 * 60 * 60_000;
const cutoff = new Date(Date.now() - 30 * DAY);

async function person(name: string, deletedDaysAgo?: number) {
  const [row] = await db
    .insert(schema.people)
    .values({
      slug: name,
      displayName: name,
      theme: "us",
      passwordHash: "not-used",
      ...(deletedDaysAgo === undefined ? {} : { deletionRequestedAt: new Date(Date.now() - deletedDaysAgo * DAY) }),
    })
    .returning();
  return row;
}

async function member(coupleId: string, personId: string, slug: string, slot: number, status: "active" | "left" = "active") {
  await db.insert(schema.coupleMembers).values({ coupleId, personId, slug, slot, status });
}

async function couple(name: string) {
  const [row] = await db.insert(schema.couples).values({ name }).returning();
  return row;
}

beforeAll(async () => {
  client = new PGlite();
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
}, 60_000);

beforeEach(async () => {
  await client.exec('TRUNCATE TABLE "consents", "invitations", "profiles", "couple_members", "couples", "people" RESTART IDENTITY CASCADE');
}, 30_000);

afterAll(async () => {
  await client.close();
});

describe("findDueCouples", () => {
  it("never marks a couple due while a partner is still active, even past the grace", async () => {
    const c = await couple("survivor");
    const gone = await person("gone-early", 40);
    const stays = await person("stays");
    await member(c.id, gone.id, "gone-early", 1, "left");
    await member(c.id, stays.id, "stays", 2, "active");
    expect(await findDueCouples(db as unknown as ClientDb, cutoff)).toEqual([]);
  });

  it("marks a couple due only when every member left and the newest deletion is past the grace", async () => {
    const c = await couple("both-gone");
    const a = await person("a-gone", 40);
    const b = await person("b-gone", 31);
    await member(c.id, a.id, "a-gone", 1, "left");
    await member(c.id, b.id, "b-gone", 2, "left");
    const due = await findDueCouples(db as unknown as ClientDb, cutoff);
    expect(due).toHaveLength(1);
    expect(due[0]?.id).toBe(c.id);
    expect(due[0]?.memberCount).toBe(2);
  });

  it("keeps a couple whose newest deletion is still inside the grace", async () => {
    const c = await couple("in-grace");
    const a = await person("a-recent", 10);
    const b = await person("b-recent", 40);
    await member(c.id, a.id, "a-recent", 1, "left");
    await member(c.id, b.id, "b-recent", 2, "left");
    expect(await findDueCouples(db as unknown as ClientDb, cutoff)).toEqual([]);
  });

  it("ignores members who left without a deletion request", async () => {
    const c = await couple("left-no-request");
    const a = await person("quiet-left");
    await member(c.id, a.id, "quiet-left", 1, "left");
    expect(await findDueCouples(db as unknown as ClientDb, cutoff)).toEqual([]);
  });

  it("still purges a two-member world whose members deleted on different days, newest past the grace", async () => {
    const c = await couple("staggered");
    const early = await person("early", 90);
    const late = await person("late", 35);
    await member(c.id, early.id, "early", 1, "left");
    await member(c.id, late.id, "late", 2, "left");
    const due = await findDueCouples(db as unknown as ClientDb, cutoff);
    expect(due).toHaveLength(1);
  });

  it("leaves rows untouched afterwards (read-only helper)", async () => {
    const c = await couple("readonly");
    const a = await person("ro-a", 40);
    const b = await person("ro-b", 40);
    await member(c.id, a.id, "ro-a", 1, "left");
    await member(c.id, b.id, "ro-b", 2, "left");
    await findDueCouples(db as unknown as ClientDb, cutoff);
    const members = await db.select().from(schema.coupleMembers).where(eq(schema.coupleMembers.coupleId, c.id));
    expect(members).toHaveLength(2);
  });
});
