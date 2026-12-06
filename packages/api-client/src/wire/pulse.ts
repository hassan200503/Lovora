/**
 * The site-wide heartbeat. Moved from `apps/web/src/app/api/pulse/route.ts`
 * (which now imports it from here) so the native app's presence loop compiles
 * against the exact response contract. Safe to import from any runtime.
 */
import type { CallView } from "./calls";

export type PulsePlace = "site" | "room" | "gallery" | "chat" | "away";

export type PulseResponse = {
  serverNow: string;
  partners: { slug: string; online: boolean; lastSeenAt: string | null; place: string | null }[];
  unseenGallery: number;
  room: { playing: boolean; title: string | null; bySlug: string | null; updatedAt: string } | null;
  events: { id: number; kind: string; body: string; slug: string }[];
  lastEventId: number;
  chat: { unread: number; latest: { id: number; slug: string; body: string } | null };
  /** A call I'm part of that is ringing or connected. */
  call: CallView | null;
};

export type PulseBeat = {
  /** Where I am right now; the server records it for presence and call routing. */
  place?: PulsePlace;
  /** Processed on `leave`; otherwise the last event id I have seen. */
  after?: number | null;
  /** A tab/app going to the background: record me away and stop there. */
  leave?: boolean;
};
