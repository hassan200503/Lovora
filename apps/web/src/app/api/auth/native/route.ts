import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authenticate } from "@/lib/auth/accounts";
import { issueToken, readSession } from "@/lib/auth/session";
import { getCtx } from "@/lib/context";
import { getDb } from "@/lib/db/client";
import { people } from "@/lib/db/schema";
import { viewUrl } from "@/lib/media/storage";

const noStore = { "Cache-Control": "no-store" };
const TOKEN_TTL_MS = 30 * 86_400_000; // mirrors the web cookie's 30 days

const body = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("password"), email: z.string().trim().min(3).max(200), password: z.string().min(1).max(128) }),
  z.object({ mode: z.literal("refresh") }),
]);

function clientIp(requestHeaders: Headers): string {
  return requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || requestHeaders.get("x-real-ip")?.trim() || "local";
}

/**
 * Native sign-in: the same `authenticate()` the web login form uses (bcrypt,
 * per-account and per-IP attempt buckets, generic errors), returning the
 * session token in a JSON body instead of a cookie.
 *
 * The token carries the person's `sessionVersion`, so a password change or
 * "sign out everywhere" on the web invalidates native sessions too — one
 * revocation story for every device. A `refresh` exchanges a still-valid
 * token for a fresh one and fails closed if the version has moved on.
 */
export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Enter your email and password." }, { status: 400, headers: noStore });

  if (parsed.data.mode === "refresh") {
    // getCtx verifies the token *and* that its sessionVersion still matches
    // the person; readSession hands back that validated version.
    const [ctx, session] = await Promise.all([getCtx(), readSession()]);
    if (!ctx || !session) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401, headers: noStore });
    const token = await issueToken({ personId: ctx.me.id, slug: ctx.me.slug, version: session.version });
    return NextResponse.json({ ok: true, token, expiresAt: new Date(Date.now() + TOKEN_TTL_MS).toISOString(), me: await meView(ctx.me.id, ctx.me.displayName, ctx.me.nickname, ctx.me.slug) }, { headers: noStore });
  }

  const db = await getDb();
  const result = await authenticate(db, { email: parsed.data.email, password: parsed.data.password, ip: clientIp(await headers()) });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 401, headers: noStore });

  const [person] = await db.select().from(people).where(eq(people.id, result.personId)).limit(1);
  if (!person) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401, headers: noStore });
  const token = await issueToken({ personId: person.id, slug: person.slug, version: person.sessionVersion });
  return NextResponse.json(
    { ok: true, token, expiresAt: new Date(Date.now() + TOKEN_TTL_MS).toISOString(), me: await meView(person.id, person.displayName, person.nickname, person.slug) },
    { headers: noStore },
  );
}

/** The signed-in person as the app may render them. Never secrets, never the account handle. */
async function meView(id: string, displayName: string, nickname: string | null, slug: string) {
  const db = await getDb();
  const [person] = await db.select({ avatarPath: people.avatarPath }).from(people).where(eq(people.id, id)).limit(1);
  const avatarUrl = person?.avatarPath ? await viewUrl(person.avatarPath).catch(() => null) : null;
  return { id, displayName, nickname, slug, avatarUrl };
}
