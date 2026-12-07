import "server-only";
import { createECDH, createHmac } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Ctx } from "@/lib/context";
import { getDb } from "@/lib/db/client";
import { pushDevices, pushSubscriptions } from "@/lib/db/schema";

/**
 * Web Push: a call rings and a message arrives on the phone even when Lovora
 * isn't open. The VAPID key pair comes from VAPID_PUBLIC_KEY /
 * VAPID_PRIVATE_KEY when set; otherwise it's derived from the same secret as
 * the session key, so a deployment needs no extra settings.
 */
function b64url(buf: Buffer) {
  return buf.toString("base64url");
}

let keys: { publicKey: string; privateKey: string } | null = null;
export function vapidKeys() {
  if (keys) return keys;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    keys = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
    return keys;
  }
  const secret = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32 ? process.env.SESSION_SECRET : (process.env.DATABASE_URL ?? "dev-only-secret-not-for-production-use-000");
  for (let i = 0; ; i++) {
    const priv = createHmac("sha256", secret).update(`lovora/vapid-v1/${i}`).digest();
    try {
      const ecdh = createECDH("prime256v1");
      ecdh.setPrivateKey(priv);
      keys = { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(priv) };
      return keys;
    } catch {
      // A scalar outside the curve order (vanishingly rare): derive the next one.
    }
  }
}

export type PushPayload =
  | { type: "message"; title: string; body: string; url: string; tag: string; unread?: number }
  | { type: "call"; callId: string; kind: "audio" | "video"; title: string; body: string; url: string; token: string }
  | { type: "call-end"; callId: string; reason: "answered" | "missed" | "declined"; title: string; kind: "audio" | "video" }
  | { type: "reminder"; title: string; body: string; url: string; tag: string }
  | { type: "joined"; title: string; body: string; url: string; tag: string };

type Options = { ttl: number; urgency: "high" | "normal" };

// ─── Native devices (Expo push → APNs / FCM) ───────────────────────────────

/** Overridable so tests can point the fan-out at a stub. */
export function expoPushUrl(): string {
  return process.env.EXPO_PUSH_URL || "https://exp.host/--/api/v2/push/send";
}

export type ExpoDevice = { id: string; platform: "ios" | "android"; expoToken: string };

export type ExpoMessage = {
  to: string;
  title: string;
  /** Omitted for call-end notices, which carry only a title. */
  body?: string;
  /** Whatever the app needs to route the tap; never message content beyond the preview. */
  data: PushPayload;
  ttl: number;
  priority: "high" | "normal";
  /** Android notification channel; the app creates matching channels. */
  channelId?: "messages" | "calls";
  /** iOS: show even in focus modes reserved for calls; the app declares the category. */
  interruptionLevel?: "active" | "timeSensitive" | "critical";
  sound?: "default";
};

/**
 * Maps a Lovora payload onto Expo push messages for one device.
 *
 * Calls get a dedicated channel, high priority and time-sensitive delivery so
 * a phone in a pocket rings like a phone; messages stay quiet-previews the
 * app can further silence. Body text is always the sender-chosen preview —
 * never a hidden channel for content.
 */
export function expoMessageFor(device: ExpoDevice, payload: PushPayload, opts: Options): ExpoMessage {
  const call = payload.type === "call";
  return {
    to: device.expoToken,
    title: payload.title,
    ...(payload.type === "call-end" ? {} : { body: payload.body }),
    data: payload,
    ttl: opts.ttl,
    priority: opts.urgency,
    channelId: call ? "calls" : "messages",
    ...(device.platform === "ios" && call ? { interruptionLevel: "timeSensitive" as const, sound: "default" as const } : {}),
  };
}

/**
 * Sends one batch (Expo accepts up to 100 messages per request) and returns
 * the tokens the service no longer knows (app uninstalled, token rotated).
 */
export async function sendExpoBatch(messages: ExpoMessage[], fetchImpl: typeof fetch = fetch): Promise<{ delivered: number; deadTokens: string[] }> {
  if (!messages.length) return { delivered: 0, deadTokens: [] };
  try {
    const response = await fetchImpl(expoPushUrl(), {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(messages),
    });
    if (!response.ok) return { delivered: 0, deadTokens: [] };
    const data = (await response.json()) as { data?: { status?: string; id?: string; message?: string; details?: { error?: string } }[] };
    const tickets = Array.isArray(data.data) ? data.data : [];
    const deadTokens = tickets
      .map((t, i) => (t?.status === "error" && (t.details?.error === "DeviceNotRegistered" || t.message === "failed to fetch the push token") ? messages[i]?.to : undefined))
      .filter((t): t is string => typeof t === "string");
    return { delivered: tickets.filter((t) => t?.status === "ok").length, deadTokens };
  } catch {
    // The push service is best-effort by design: a failed fan-out must never
    // fail the action that triggered it.
    return { delivered: 0, deadTokens: [] };
  }
}

/** Upserts one native device for the signed-in person. */
export async function saveDevice(ctx: Ctx, input: { platform: "ios" | "android"; expoToken: string; appVersion?: string | null; deviceName?: string | null }) {
  const db = await getDb();
  await db
    .insert(pushDevices)
    .values({
      personId: ctx.me.id,
      platform: input.platform,
      expoToken: input.expoToken,
      appVersion: input.appVersion ?? null,
      deviceName: input.deviceName ?? null,
    })
    .onConflictDoUpdate({
      target: pushDevices.expoToken,
      set: {
        personId: ctx.me.id,
        platform: input.platform,
        appVersion: input.appVersion ?? null,
        deviceName: input.deviceName ?? null,
        updatedAt: new Date(),
      },
    });
}

export async function removeDevice(ctx: Ctx, expoToken: string) {
  const db = await getDb();
  await db.delete(pushDevices).where(and(eq(pushDevices.expoToken, expoToken), eq(pushDevices.personId, ctx.me.id)));
}

/**
 * Sends to every web subscription and native device the people have turned
 * alerts on for. Dead registrations are removed. Returns how many targets
 * accepted the notification.
 */
export async function pushTo(personIds: string[], payload: PushPayload, opts: Options = { ttl: 3600, urgency: "normal" }): Promise<number> {
  if (!personIds.length) return 0;
  const db = await getDb();
  const [subs, devices] = await Promise.all([
    db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.personId, personIds)),
    db.select().from(pushDevices).where(inArray(pushDevices.personId, personIds)),
  ]);
  if (!subs.length && !devices.length) return 0;

  // Web Push fan-out.
  const body = JSON.stringify(payload);
  const dead: string[] = [];
  const ok: string[] = [];
  if (subs.length) {
    const webpush = (await import("web-push")).default;
    const { publicKey, privateKey } = vapidKeys();
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
            vapidDetails: { subject: process.env.VAPID_SUBJECT || "mailto:webpush@example.com", publicKey, privateKey },
            TTL: opts.ttl,
            urgency: opts.urgency,
            timeout: 5000,
          });
          ok.push(s.id);
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410 || status === 403) dead.push(s.id);
        }
      }),
    );
    if (dead.length) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, dead));
    if (ok.length) await db.update(pushSubscriptions).set({ lastSuccessAt: sql`now()` }).where(inArray(pushSubscriptions.id, ok));
  }

  // Native fan-out, chunked to Expo's 100-per-request limit.
  let delivered = ok.length;
  for (let i = 0; i < devices.length; i += 100) {
    const chunk = devices.slice(i, i + 100);
    const result = await sendExpoBatch(chunk.map((d) => expoMessageFor({ id: d.id, platform: d.platform, expoToken: d.expoToken }, payload, opts)));
    delivered += result.delivered;
    if (result.deadTokens.length) {
      await db.delete(pushDevices).where(inArray(pushDevices.expoToken, result.deadTokens));
    } else if (result.delivered) {
      await db.update(pushDevices).set({ lastSuccessAt: sql`now()` }).where(inArray(pushDevices.id, chunk.map((d) => d.id)));
    }
  }
  return delivered;
}

export async function saveSubscription(ctx: Ctx, sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent: string | null) {
  const db = await getDb();
  await db
    .insert(pushSubscriptions)
    .values({ personId: ctx.me.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { personId: ctx.me.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent } });
}

export async function removeSubscription(ctx: Ctx, endpoint: string) {
  const db = await getDb();
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.personId, ctx.me.id)));
}

export async function hasSubscription(personId: string): Promise<boolean> {
  const db = await getDb();
  const [row] = await db.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.personId, personId)).limit(1);
  return !!row;
}
