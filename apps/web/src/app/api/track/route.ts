import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getCtx } from "@/lib/context";
import { track, type FunnelEvent } from "@/lib/metrics/track";
import { clientIp } from "@/lib/actions/request-meta";
import { consumeRate } from "@/lib/security/rate-limit";

const ALLOWED = new Set<FunnelEvent>(["landing_view", "landing_signup_click", "signup_started", "install_prompt_show", "install_click", "install_done"]);

/**
 * POST /api/track — one beacon per client event. Only names on the allowlist
 * are accepted, identities come from the session (never the body), and
 * anonymous beacons are keyed to a hashed IP so one browser can't flood the
 * table.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { name?: string } | null;
  const name = body?.name;
  if (!name || !ALLOWED.has(name as FunnelEvent)) {
    return NextResponse.json({ error: "Unknown event" }, { status: 400 });
  }
  const ctx = await getCtx();
  const personId = ctx?.me.id ?? null;
  const brake = await consumeRate("track", personId ?? createHash("sha256").update(await clientIp()).digest("hex"), 120, 10 * 60_000);
  if (!brake.ok) return NextResponse.json({ ok: true }); // silently drop, never error the page
  await track(name as FunnelEvent, personId);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
