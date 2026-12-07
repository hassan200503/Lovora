import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/lib/db/schema";

vi.mock("server-only", () => ({}));

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/lib/db/client", () => ({
  getDb: async () => holder.db,
  withSchema: async <T,>(fn: () => Promise<T>) => fn(),
}));

import { consumeRate, peekCount } from "./rate-limit";

type Db = Awaited<ReturnType<typeof import("@/lib/db/client").getDb>>;

let client: PGlite;
let db: Db;

beforeAll(async () => {
  client = new PGlite();
  const instance = drizzle(client, { schema });
  await migrate(instance, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  holder.db = instance;
  db = instance as unknown as Db;
}, 60_000);

beforeEach(async () => {
  await client.exec('TRUNCATE TABLE "auth_attempts" RESTART IDENTITY CASCADE');
}, 30_000);

describe("durable rate limiting", () => {
  it("allows up to the limit and then refuses with a retry hint", async () => {
    for (let i = 0; i < 3; i += 1) {
      const verdict = await consumeRate("test", "person-a", 3, 60_000);
      expect(verdict.ok).toBe(true);
    }
    const blocked = await consumeRate("test", "person-a", 3, 60_000);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("buckets are isolated by subject and by name", async () => {
    expect((await consumeRate("test", "person-a", 1, 60_000)).ok).toBe(true);
    expect((await consumeRate("test", "person-a", 1, 60_000)).ok).toBe(false);
    expect((await consumeRate("test", "person-b", 1, 60_000)).ok).toBe(true);
    expect((await consumeRate("other", "person-a", 1, 60_000)).ok).toBe(true);
  });

  it("a lapsed window lets the subject back in and starts a fresh count", async () => {
    expect((await consumeRate("test", "person-a", 1, -1)).ok).toBe(true);
    // windowMs=-1 puts resetAt in the past, so the next call opens a new window.
    expect((await consumeRate("test", "person-a", 1, 60_000)).ok).toBe(true);
    expect(await peekCount("test", "person-a")).toBe(1);
  });

  it("stores hashed keys only, never a readable subject", async () => {
    await consumeRate("youtube", "couple-with-readable-id", 5, 60_000);
    const rows = await db.select().from(schema.authAttempts);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.key).toMatch(/^youtube:[0-9a-f]{32}$/);
    expect(rows[0]!.key).not.toContain("couple-with-readable-id");
  });

  it("fails open when storage is unavailable", async () => {
    (holder as { db: unknown }).db = undefined;
    const verdict = await consumeRate("test", "anyone", 1, 60_000);
    expect(verdict.ok).toBe(true);
  });
});
