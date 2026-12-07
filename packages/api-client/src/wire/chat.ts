/**
 * Chat shapes shared by the web API, the web UI and the native app.
 *
 * Moved from `apps/web/src/lib/chat/types.ts` (which re-exports from here) so
 * the native app compiles against exactly the contract the server implements.
 * Safe to import from any runtime.
 */
import type { CallView } from "./calls";

export type ChatQuote = { id: number; slug: string; kind: string; body: string; deleted: boolean };

/** A photo or voice note attached to one message, read through a signed URL. */
export type ChatAttachment = {
  id: string;
  kind: "image" | "voice";
  url: string | null;
  thumbUrl: string | null;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  /** Normalised recording peaks (0..1) for the voice-note waveform. */
  peaks: number[];
};

export type ChatMessage = {
  id: number;
  clientId: string | null;
  /** Sender. */
  slug: string;
  kind: "text" | "call" | "media";
  body: string;
  attachment: ChatAttachment | null;
  replyTo: ChatQuote | null;
  call: { callKind: "audio" | "video"; outcome: string; durationSec: number | null } | null;
  /** slug → emoji */
  reactions: Record<string, string>;
  deleted: boolean;
  edited: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ChatPartner = {
  slug: string;
  online: boolean;
  lastSeenAt: string | null;
  typing: boolean;
  /** Highest of my messages they've opened / received. */
  readUpTo: number;
  deliveredUpTo: number;
};

export type ChatSync = {
  serverNow: string;
  messages: ChatMessage[];
  /** Messages I deleted for myself since the last sync. */
  removed: number[];
  partner: ChatPartner | null;
  /** How far I had read when this sync started (for the unread divider). */
  myReadUpTo: number;
  hasMore?: boolean;
  /** A call ringing or connected right now, so an open chat rings without waiting for the site-wide pulse. */
  call?: CallView | null;
};

/** The action a client posts to `POST /api/chat`. The route's zod schema enforces it. */
export type ChatAction =
  | { type: "send"; clientId: string; body: string; replyTo?: number | null; attachmentId?: string | null; peaks?: number[] | null }
  | { type: "edit"; id: number; body: string }
  | { type: "delete"; id: number; scope: "me" | "everyone" }
  | { type: "react"; id: number; emoji: string | null }
  | { type: "typing"; on: boolean }
  | { type: "read"; upTo: number };

export type ChatActionResult = { ok: true; message?: ChatMessage } | { ok: false; error: string };

/** Edits are allowed for a short while after sending, like other messengers. */
export const EDIT_WINDOW_MS = 15 * 60_000;
export const MAX_MESSAGE = 4000;
/** A voice note is a message, not a podcast: five minutes is plenty. */
export const MAX_VOICE_MS = 5 * 60_000;
export const MAX_PEAKS = 48;
export const QUICK_REACTIONS = ["❤️", "😂", "😮", "🥹", "🙏", "👍"] as const;

/** Generates the idempotency key a client must attach to every send. 8–64 chars, URL-safe. */
export function newClientId(): string {
  const bytes = new Uint8Array(16);
  // Fall back to Math.random only where crypto is unavailable; every current
  // runtime (Hermes via expo-crypto polyfill, browsers, Node) provides crypto.
  const g = globalThis.crypto;
  if (g && typeof g.getRandomValues === "function") g.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}
