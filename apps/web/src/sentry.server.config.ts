import * as Sentry from "@sentry/nextjs";

/**
 * Server (Node) Sentry init. Imported lazily from instrumentation.ts only
 * when SENTRY_DSN is present, so a missing DSN simply means a no-op SDK.
 */
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.SENTRY_ENVIRONMENT ?? process.env.VERCEL_ENV ?? "development",
  release: process.env.VERCEL_GIT_COMMIT_SHA,
  // Low-volume consumer app: keep performance traces cheap but useful.
  tracesSampleRate: 0.1,
});
