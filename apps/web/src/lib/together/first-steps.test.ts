import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/lib/db/schema";
import type { getDb } from "@/lib/db/client";
import { joinerFirstSteps } from "./first-steps";

vi.mock("server-only", () => ({}));

/** first-steps.ts takes the production db shape; the in-memory one is structurally cast. */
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

async function message(coupleId: string, senderId: string, deleted = false) {
  await db.insert(schema.messages).values({ coupleId, senderId, deletedAt: deleted ? new Date() : null });
}

beforeAll(async () => {
  client = new PGlite();
  rawDb = drizzle(client, { schema });
  db = rawDb as unknown as Db;
  await migrate(rawDb, { migrationsFolder: path.join(process.cwd(), "drizzle") });
}, 60_000);

beforeEach(async () => {
  await client.exec(
    'TRUNCATE TABLE "consents", "invitations", "profiles", "couple_members", "couples", "people", "messages", "daily_answers", "push_subscriptions" RESTART IDENTITY CASCADE',
  );
}, 30_000);

afterAll(async () => {
  await client.close();
});

describe("joinerFirstSteps", () => {
  it("starts with every step open for a brand-new joiner", async () => {
    const c = await couple("Us");
    const me = await person("me");
    const steps = await joinerFirstSteps(db, c.id, me.id);
    expect(steps).toEqual({ hello: false, question: false, reminders: false });
  });

  it("ticks hello only for my own message, never my partner's", async () => {
    const c = await couple("Us");
    const me = await person("me");
    const partner = await person("partner");
    await message(c.id, partner.id);
    expect((await joinerFirstSteps(db, c.id, me.id)).hello).toBe(false);
    await message(c.id, me.id);
    expect((await joinerFirstSteps(db, c.id, me.id)).hello).toBe(true);
  });

  it("stops counting a hello I deleted", async () => {
    const c = await couple("Us");
    const me = await person("me");
    await message(c.id, me.id, true);
    expect((await joinerFirstSteps(db, c.id, me.id)).hello).toBe(false);
  });

  it("ticks question for my answer and is couple-scoped", async () => {
    const c1 = await couple("One");
    const c2 = await couple("Two");
    const me = await person("me");
    await db.insert(schema.dailyAnswers).values({ coupleId: c1.id, day: "2026-01-01", personId: me.id, answer: "sunset" });
    expect((await joinerFirstSteps(db, c1.id, me.id)).question).toBe(true);
    expect((await joinerFirstSteps(db, c2.id, me.id)).question).toBe(false);
  });

  it("ticks reminders once a device of mine is opted in", async () => {
    const c = await couple("Us");
    const me = await person("me");
    const partner = await person("partner");
    await db.insert(schema.pushSubscriptions).values({ personId: partner.id, endpoint: "https://push.example/partner", p256dh: "k", auth: "a" });
    expect((await joinerFirstSteps(db, c.id, me.id)).reminders).toBe(false);
    await db.insert(schema.pushSubscriptions).values({ personId: me.id, endpoint: "https://push.example/me", p256dh: "k", auth: "a" });
    expect((await joinerFirstSteps(db, c.id, me.id)).reminders).toBe(true);
  });

  it("ticks every step once all three personal actions exist", async () => {
    const c = await couple("Us");
    const me = await person("me");
    await message(c.id, me.id);
    await db.insert(schema.dailyAnswers).values({ coupleId: c.id, day: "2026-01-01", personId: me.id, answer: "sunset" });
    await db.insert(schema.pushSubscriptions).values({ personId: me.id, endpoint: "https://push.example/me", p256dh: "k", auth: "a" });
    expect(await joinerFirstSteps(db, c.id, me.id)).toEqual({ hello: true, question: true, reminders: true });
  });
});
