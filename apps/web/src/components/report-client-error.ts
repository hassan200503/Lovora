"use client";

/**
 * One-way client error beacon. Fire-and-forget: reporting must never cause
 * a second error or slow a page down. The endpoint size-caps, rate-limits
 * and stores into the events table server-side. When Sentry is enabled at
 * build time (NEXT_PUBLIC_SENTRY_DSN), the same error is mirrored there for
 * grouping and alerting — the beacon never blocks on that round-trip.
 */
const SENTRY_ENABLED = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);

export function reportClientError(error: unknown, extra: Record<string, unknown> = {}): void {
  try {
    const e = error instanceof Error ? error : new Error(String(error));
    if (SENTRY_ENABLED) {
      // instrumentation-client.ts owns init; without it every call no-ops.
      void import("@sentry/nextjs")
        .then((Sentry) => {
          if (Sentry.getClient()) Sentry.captureException(e, { extra });
        })
        .catch(() => undefined);
    }
    const body = JSON.stringify({
      message: e.message.slice(0, 500),
      stack: (e.stack ?? "").slice(0, 4000),
      url: typeof location !== "undefined" ? location.pathname.slice(0, 300) : "",
      ...extra,
    });
    void fetch("/api/log-error", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
  } catch {
    // Never let reporting throw.
  }
}
