/**
 * Session state, framework-free.
 *
 * The native session is the exact `NativeAuthResult` the API returns: the
 * same HS256 JWT the web sets as a cookie, plus the signed-in person. This
 * module owns the rules about that object (serialisation, freshness) so the
 * storage backend and the screens stay trivial. Nothing here imports React
 * Native — it is unit-testable as-is.
 */
import type { NativeAuthResult } from "@lovora/api-client";

export type StoredSession = NativeAuthResult;

/**
 * A session is fresh while it has runway left. `skewMs` guards against the
 * device clock running slightly ahead of the server: we treat a token with
 * less than a minute of life as expired and refresh it instead of risking a
 * guaranteed-401 request.
 */
export function isSessionFresh(session: StoredSession, now: number, skewMs = 60_000): boolean {
  const expiresAt = Date.parse(session.expiresAt);
  if (!Number.isFinite(expiresAt)) return false;
  return now < expiresAt - skewMs;
}

export function serializeSession(session: StoredSession): string {
  return JSON.stringify(session);
}

/** Defensive parse: corrupt or tampered storage must read as "signed out". */
export function parseSession(raw: string | null | undefined): StoredSession | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const candidate = value as Record<string, unknown>;
    if (candidate.ok !== true) return null;
    if (typeof candidate.token !== "string" || candidate.token.length === 0) return null;
    if (typeof candidate.expiresAt !== "string") return null;
    if (typeof candidate.me !== "object" || candidate.me === null) return null;
    return value as StoredSession;
  } catch {
    return null;
  }
}
