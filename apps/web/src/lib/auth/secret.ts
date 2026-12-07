import "server-only";
import { createHmac } from "node:crypto";

/**
 * The one server secret.
 *
 * `SESSION_SECRET` is required in production and is the only production source:
 * deriving the key from `DATABASE_URL` would let anyone holding the database
 * URL — a CI secret, a log line, a breached laptop — forge session JWTs for
 * every account, so the fallback exists for local development only.
 * Resetting `SESSION_SECRET` signs everyone out and invalidates in-flight
 * email codes, which is exactly what a suspected compromise needs.
 */
export function authSecret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return new TextEncoder().encode(s);
  const db = process.env.DATABASE_URL;
  if (db) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Set SESSION_SECRET (32+ random characters) in production. Signing sessions with DATABASE_URL would let anyone with the database URL forge sign-ins.");
    }
    return new Uint8Array(createHmac("sha256", db).update("lovora/session-v1").digest());
  }
  if (process.env.NODE_ENV === "production") throw new Error("Set SESSION_SECRET (or DATABASE_URL for local development) in production");
  return new TextEncoder().encode("dev-only-secret-not-for-production-use-000");
}

/** A context-separated key, so a token made for one purpose cannot verify as another. */
export function derivedKey(context: string): Buffer {
  return createHmac("sha256", authSecret()).update(context).digest();
}
