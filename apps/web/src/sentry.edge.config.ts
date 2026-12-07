import * as Sentry from "@sentry/nextjs";

/**
 * Edge-runtime Sentry init. Imported lazily from instrumentation.ts when
 * SENTRY_DSN is present and an edge runtime actually loads it. Nothing does
 * today: Next 16 runs the proxy on the Node runtime and its errors are
 * captured through onRequestError, so this stays errors-only and exists so
 * a future edge-runtime route segment is already wired.
 */
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  ...(process.env.VERCEL_ENV ? { environment: process.env.VERCEL_ENV } : {}),
  ...(process.env.VERCEL_GIT_COMMIT_SHA ? { release: process.env.VERCEL_GIT_COMMIT_SHA } : {}),
});
