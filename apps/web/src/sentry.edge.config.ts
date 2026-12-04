import * as Sentry from "@sentry/nextjs";

/**
 * Edge (proxy) Sentry init. Imported lazily from instrumentation.ts only when
 * SENTRY_DSN is present and Next runs the proxy on the edge runtime.
 */
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.SENTRY_ENVIRONMENT ?? process.env.VERCEL_ENV ?? "development",
  release: process.env.VERCEL_GIT_COMMIT_SHA,
});
