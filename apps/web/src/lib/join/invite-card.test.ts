import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/lib/db/schema";
import type { getDb } from "@/lib/db/client";
import { createInvitation, revokeInvitations } from "@/lib/auth/invite";
import { lookupInviteCard } from "./invite-card";

vi.mock("server-only", () => ({}));

/** invite-card.ts takes the production db shape; the in-memory one is structurally cast. */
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

async function member(coupleId: string, personId: string, slug: string, slot: number) {
  await db.insert(schema.coupleMembers).values({ coupleId, personId, slug, slot });
}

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

describe("lookupInviteCard", () => {
  it("describes a live invitation: world, host and open capacity", async () => {
    const c = await couple("Amber & Jesse");
    const host = await person("Jesse Rivers");
    await member(c.id, host.id, "jesse", 1);
    const token = await createInvitation(db, c.id, host.id);
    const [row] = await db.select().from(schema.invitations).limit(1);
    expect(await lookupInviteCard(db, token)).toEqual({
      relationshipName: "Amber & Jesse",
      hostName: "Jesse Rivers",
      hostTheme: "us",
      full: false,
      expiresAt: row.expiresAt,
    });
  });

  it("marks a world that already has both of its people", async () => {
    const c = await couple("Us");
    const host = await person("host");
    const second = await person("second");
    await member(c.id, host.id, "host", 1);
    await member(c.id, second.id, "second", 2);
    const token = await createInvitation(db, c.id, host.id);
    const card = await lookupInviteCard(db, token);
    expect(card?.full).toBe(true);
  });

  it("returns null for a token that is not live", async () => {
    const c = await couple("Us");
    const host = await person("host");
    await member(c.id, host.id, "host", 1);
    const token = await createInvitation(db, c.id, host.id);
    await revokeInvitations(db, c.id);
    expect(await lookupInviteCard(db, token)).toBeNull();
    expect(await lookupInviteCard(db, "not-a-real-token")).toBeNull();
  });
});
