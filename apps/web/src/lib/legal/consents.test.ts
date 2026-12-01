import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";

vi.mock("server-only", () => ({}));

import { recordSignupConsents } from "./consents";

type Db = Awaited<ReturnType<typeof import("@/lib/db/client").getDb>>;

let client: PGlite;
let db: Db;

beforeAll(async () => {
  client = new PGlite();
  const instance = drizzle(client, { schema });
  await migrate(instance, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  db = instance as unknown as Db;
}, 60_000);

beforeEach(async () => {
  await client.exec('TRUNCATE TABLE "consents", "people" RESTART IDENTITY CASCADE');
});

async function makePerson(slug: string): Promise<string> {
  const [row] = await db
    .insert(schema.people)
    .values({ slug, displayName: slug, theme: "us", passwordHash: "x" })
    .returning({ id: schema.people.id });
  return row.id;
}

describe("signup consent records", () => {
  it("records age, terms and privacy once per person", async () => {
    const personId = await makePerson("alex");
    await recordSignupConsents(db, personId);
    const rows = await db.select().from(schema.consents).where(eq(schema.consents.personId, personId));
    expect(rows.map((r) => r.kind).sort()).toEqual(["age", "privacy", "terms"]);
    expect(rows.every((r) => r.acceptedAt instanceof Date)).toBe(true);
  });

  it("is idempotent: re-recording does not duplicate", async () => {
    const personId = await makePerson("sam");
    await recordSignupConsents(db, personId);
    await recordSignupConsents(db, personId);
    const rows = await db.select().from(schema.consents).where(eq(schema.consents.personId, personId));
    expect(rows).toHaveLength(3);
  });

  it("keeps consent histories separate per person", async () => {
    const a = await makePerson("a");
    const b = await makePerson("b");
    await recordSignupConsents(db, a);
    await recordSignupConsents(db, b);
    const all = await db.select().from(schema.consents);
    expect(all).toHaveLength(6);
  });
});
