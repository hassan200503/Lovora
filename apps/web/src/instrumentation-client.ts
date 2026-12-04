/**
 * Client Sentry bootstrap, loaded by Next before the app bundle runs.
 * Everything is lazy: with NEXT_PUBLIC_SENTRY_DSN unset nothing beyond this
 * file ships or runs, and when it is set the SDK chunk is fetched once at
 * boot and every later dynamic import reuses that module. Envelopes travel
 * through the same-origin tunnel at /api/sentry-tunnel (the proxy never
 * redirects /api paths) so ad-blockers cannot drop them.
 *
 * release/environment are only set when their env vars exist: the SDK
 * computes its own defaults first and a literal `undefined` would overwrite
 * the release injected by withSentryConfig builds.
 */
const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
const SENTRY_ENABLED = Boolean(SENTRY_DSN);

if (SENTRY_ENABLED) {
  void import("@sentry/nextjs")
    .then((Sentry) => {
      Sentry.init({
        dsn: SENTRY_DSN,
        tracesSampleRate: process.env.SENTRY_TRACES_SAMPLE_RATE ? Number(process.env.SENTRY_TRACES_SAMPLE_RATE) : 0.1,
        tunnel: "/api/sentry-tunnel",
        ...(process.env.NEXT_PUBLIC_VERCEL_ENV ? { environment: process.env.NEXT_PUBLIC_VERCEL_ENV } : {}),
        ...(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA
          ? { release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA }
          : {}),
      });
    })
    .catch(() => undefined);
}

export function onRouterTransitionStart(url: string, navigationType: string): void {
  if (!SENTRY_ENABLED) return;
  void import("@sentry/nextjs")
    .then((Sentry) => Sentry.captureRouterTransitionStart(url, navigationType))
    .catch(() => undefined);
}
