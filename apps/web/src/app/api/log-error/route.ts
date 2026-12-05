import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getCtx } from "@/lib/context";
import { track } from "@/lib/metrics/track";
import { clientIp } from "@/lib/actions/request-meta";
import { consumeRate } from "@/lib/security/rate-limit";

/**
 * POST /api/log-error — the client error beacon for React boundaries and
 * window-level failures. Identities come from the session (never the body),
 * payload fields are size-capped, and the rate brake is tight so one buggy
 * client can't flood the events table. Always answers ok: reporting must
 * never surface an error of its own.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { message?: unknown; stack?: unknown; url?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 500) : "";
  if (!message) return NextResponse.json({ ok: true });
  const stack = typeof body?.stack === "string" ? body.stack.slice(0, 4000) : "";
  const url = typeof body?.url === "string" ? body.url.slice(0, 300) : "";
  const ctx = await getCtx();
  const personId = ctx?.me.id ?? null;
  const brake = await consumeRate("client_error", personId ?? createHash("sha256").update(await clientIp()).digest("hex"), 20, 10 * 60_000);
  if (!brake.ok) return NextResponse.json({ ok: true });
  await track("client_error", personId, { message, ...(stack ? { stack } : {}), ...(url ? { url } : {}) });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
