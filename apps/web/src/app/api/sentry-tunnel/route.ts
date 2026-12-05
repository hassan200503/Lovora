import { POST as forwardEnvelope } from "@sentry/nextjs/tunnel";
import { clientIp } from "@/lib/actions/request-meta";
import { consumeRate } from "@/lib/security/rate-limit";

/**
 * Same-origin Sentry envelope tunnel. Browsers send envelopes here (see the
 * `tunnel` option in instrumentation-client.ts) so ad-blockers that drop
 * sentry.io cannot blind client error capture. The SDK handler validates the
 * envelope's DSN against the server SDK's DSN and forwards the payload
 * without cookies or other request headers. The brake and size cap keep the
 * forward endpoint from becoming a free relay.
 */
const MAX_ENVELOPE_BYTES = 1_000_000;
const RATE_LIMIT = 120;
const RATE_WINDOW_MS = 60_000;

export async function POST(req: Request): Promise<Response> {
  // The SDK answers 500 "Tunnel not configured" when the server SDK has no
  // client; disabled telemetry is a service state, not a server error, so
  // intercept it before any work happens. The browser SDK drops the envelope
  // and retries later, which is exactly right for a telemetry outage.
  if (!process.env.SENTRY_DSN) return new Response(null, { status: 503 });
  const length = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > MAX_ENVELOPE_BYTES) return new Response(null, { status: 413 });
  const brake = await consumeRate("sentry_tunnel", await clientIp(), RATE_LIMIT, RATE_WINDOW_MS);
  if (!brake.ok) {
    return new Response(null, { status: 429, headers: { "Retry-After": String(Math.ceil(brake.retryAfterSeconds)) } });
  }
  return forwardEnvelope(req);
}
