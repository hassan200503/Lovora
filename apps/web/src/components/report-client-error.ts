"use client";

/**
 * One-way client error beacon. Fire-and-forget: reporting must never cause
 * a second error or slow a page down. The endpoint size-caps, rate-limits
 * and stores into the events table server-side.
 */
export function reportClientError(error: unknown, extra: Record<string, unknown> = {}): void {
  try {
    const e = error instanceof Error ? error : new Error(String(error));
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
