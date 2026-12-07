/**
 * Native authentication (`POST /api/auth/native`).
 *
 * The endpoint returns the same HS256 JWT the web sets as a cookie, in a JSON
 * body. Sessions keep the web's semantics: a `ver` claim checked against the
 * person's `sessionVersion`, so password changes and "sign out everywhere"
 * kill every outstanding token, web and native alike.
 */
import { z } from "zod";

export const nativeAuthBodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("password"),
    email: z.string().trim().min(3).max(200),
    password: z.string().min(1).max(128),
  }),
  /** Slide the window: a valid token is exchanged for a fresh one. */
  z.object({ mode: z.literal("refresh") }),
]);
export type NativeAuthBody = z.infer<typeof nativeAuthBodySchema>;

/** The signed-in person, as the native app may render them. Never secrets. */
export const nativeMeSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  nickname: z.string().nullable(),
  /** The couple-scoped member slug — the identity inside this world. */
  slug: z.string(),
  /** Short-lived signed URL; may be null or absent. */
  avatarUrl: z.string().nullable().optional(),
});
export type NativeMe = z.infer<typeof nativeMeSchema>;

export const nativeAuthResultSchema = z.object({
  ok: z.literal(true),
  token: z.string(),
  expiresAt: z.string(),
  me: nativeMeSchema,
});
export type NativeAuthResult = z.infer<typeof nativeAuthResultSchema>;
