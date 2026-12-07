import * as Sentry from "@sentry/nextjs";

/**
 * Server (Node) Sentry init. Imported lazily from instrumentation.ts only
 * when SENTRY_DSN is present, so a missing DSN simply means a no-op SDK.
 * release/environment are only set when their env vars exist — a literal
 * `undefined` would overwrite the SDK's own Vercel-derived defaults.
 */
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: process.env.SENTRY_TRACES_SAMPLE_RATE ? Number(process.env.SENTRY_TRACES_SAMPLE_RATE) : 0.1,
  ...(process.env.VERCEL_ENV ? { environment: process.env.VERCEL_ENV } : {}),
  ...(process.env.VERCEL_GIT_COMMIT_SHA ? { release: process.env.VERCEL_GIT_COMMIT_SHA } : {}),
});
