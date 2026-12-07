import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCtx } from "@/lib/context";
import { removeDevice, saveDevice } from "@/lib/push/server";

const noStore = { "Cache-Control": "no-store" };

const body = z.object({
  expoToken: z.string().min(10).max(512),
  platform: z.enum(["ios", "android"]),
  appVersion: z.string().max(40).nullish(),
  deviceName: z.string().max(120).nullish(),
  remove: z.boolean().optional(),
});

/**
 * Registers (or removes) this native device for call and message alerts.
 * Person-scoped by the verified session: a device row can never outlive or
 * outpoint its person, and re-registering the same token re-points it, never
 * duplicates it.
 */
export async function POST(req: NextRequest) {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401, headers: noStore });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "That device registration isn't valid." }, { status: 400, headers: noStore });
  const { remove, expoToken, ...registration } = parsed.data;
  if (remove) await removeDevice(ctx, expoToken);
  else await saveDevice(ctx, { ...registration, expoToken });
  return NextResponse.json({ ok: true }, { headers: noStore });
}
