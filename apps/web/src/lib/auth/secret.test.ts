import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { authSecret, derivedKey } from "./secret";

const DB_URL = "postgres://user:pw@db.example/lovora";

/** NODE_ENV is readonly in Next's types; defineProperty is the honest way to set it in a test. */
function setNodeEnv(value: string) {
  Object.defineProperty(process.env, "NODE_ENV", { value, configurable: true, writable: true, enumerable: true });
}

afterEach(() => {
  delete process.env.SESSION_SECRET;
  delete process.env.DATABASE_URL;
  setNodeEnv("test");
});

function withEnv(env: Record<string, string | undefined>, fn: () => void) {
  const before = { ...process.env };
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    fn();
  } finally {
    for (const k of Object.keys(env)) {
      if (before[k] === undefined) delete process.env[k];
      else process.env[k] = before[k];
    }
    setNodeEnv(before.NODE_ENV ?? "test");
  }
}

describe("the server secret", () => {
  it("prefers an explicit SESSION_SECRET", () => {
    withEnv({ NODE_ENV: "production", SESSION_SECRET: "x".repeat(32), DATABASE_URL: DB_URL }, () => {
      expect(new TextDecoder().decode(authSecret())).toBe("x".repeat(32));
    });
  });

  it("refuses to sign sessions with DATABASE_URL in production", () => {
    withEnv({ NODE_ENV: "production", DATABASE_URL: DB_URL }, () => {
      expect(authSecret).toThrow(/SESSION_SECRET/);
    });
  });

  it("refuses to start in production with no secret at all", () => {
    withEnv({ NODE_ENV: "production" }, () => {
      expect(authSecret).toThrow(/SESSION_SECRET/);
    });
  });

  it("derives a stable key from DATABASE_URL outside production", () => {
    withEnv({ NODE_ENV: "development", DATABASE_URL: DB_URL }, () => {
      const first = Buffer.from(authSecret()).toString("hex");
      withEnv({ NODE_ENV: "development", DATABASE_URL: DB_URL }, () => {
        expect(Buffer.from(authSecret()).toString("hex")).toBe(first);
      });
    });
  });

  it("separates derived keys by context", () => {
    withEnv({ SESSION_SECRET: "y".repeat(40) }, () => {
      expect(derivedKey("a").equals(derivedKey("b"))).toBe(false);
      expect(derivedKey("a").equals(derivedKey("a"))).toBe(true);
    });
  });
});
