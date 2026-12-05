import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/lib/db/schema";
import type { getDb } from "@/lib/db/client";
import { createInvitation, findInvitation, INVITE_TTL_MS, pendingInvitation, revokeInvitations } from "./invite";

vi.mock("server-only", () => ({}));

/** invite.ts takes the production db shape; the in-memory one is structurally cast. */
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

describe("pendingInvitation", () => {
  it("returns the live invitation with its expiry and its host", async () => {
    const c = await couple("Us");
    const a = await person("host");
    const token = await createInvitation(db, c.id, a.id);
    const pending = await pendingInvitation(db, c.id);
    expect(pending).not.toBeNull();
    expect(pending!.expiresAt.getTime()).toBeGreaterThan(Date.now() + INVITE_TTL_MS - 60_000);
    expect((await findInvitation(db, token))?.createdBy).toBe(a.id);
  });

  it("sees nothing once the link is revoked", async () => {
    const c = await couple("Us");
    const a = await person("host");
    await createInvitation(db, c.id, a.id);
    await revokeInvitations(db, c.id);
    expect(await pendingInvitation(db, c.id)).toBeNull();
  });

  it("sees nothing once the link expired", async () => {
    // The expiry check requires expiresAt > createdAt, so an expired invite is
    // one that was issued earlier and aged out — not one born expired. Age an
    // issued link backwards to simulate the week passing.
    const c = await couple("Us");
    const a = await person("host");
    await createInvitation(db, c.id, a.id);
    const [row] = await db.select({ id: schema.invitations.id }).from(schema.invitations);
    await db
      .update(schema.invitations)
      .set({ createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000), expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(schema.invitations.id, row.id));
    expect(await pendingInvitation(db, c.id)).toBeNull();
  });

  it("is couple-scoped", async () => {
    const c1 = await couple("One");
    const c2 = await couple("Two");
    const a = await person("host");
    await createInvitation(db, c1.id, a.id);
    expect(await pendingInvitation(db, c2.id)).toBeNull();
  });
});
