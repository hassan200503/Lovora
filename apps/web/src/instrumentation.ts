/**
 * Sentry lifecycle hooks. Both hooks no-op unless SENTRY_DSN is set, so local
 * dev and telemetry-free deploys never import the SDK; when it is set, the
 * import stays lazy and the SDK only initialises in the runtime that loads it.
 */
type CaptureRequestError = typeof import("@sentry/nextjs").captureRequestError;

export async function register(): Promise<void> {
  if (!process.env.SENTRY_DSN) return;
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("./sentry.edge.config");
}

export async function onRequestError(...args: Parameters<CaptureRequestError>): Promise<void> {
  if (!process.env.SENTRY_DSN) return;
  const { captureRequestError } = await import("@sentry/nextjs");
  await captureRequestError(...args);
}
