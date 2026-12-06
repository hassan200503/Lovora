/**
 * Together-room shapes shared by the web API and the native app.
 *
 * The server (`apps/web/src/lib/together/room.ts`) owns the zod enforcement;
 * these types document the exact JSON contract its route speaks so any client
 * can compile against it. Safe to import from any runtime.
 */

/** The gallery card the room's queue and stage carry (mirrors the web's `MediaCard`). */
export type RoomMediaCard = {
  id: string;
  kind: "photo" | "video" | "song";
  source: "upload" | "youtube";
  youtubeId: string | null;
  collection: string | null;
  title: string | null;
  artist: string | null;
  caption: string | null;
  takenOn: string | null;
  createdAt: string;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  mime: string | null;
  by: { slug: string; name: string; theme: string };
  thumbUrl: string | null;
  url: string | null;
  reactions: Record<string, string>;
  comments: number;
  isNew: boolean;
};

/** One waiting item, already resolved for the screen: a gallery card or a YouTube video. */
export type RoomQueueItem = {
  key: string;
  kind: "media" | "youtube";
  media: RoomMediaCard | null;
  youtube: { id: string; title: string | null } | null;
  title: string;
  thumbUrl: string | null;
};

/** The playback truth. Sent only when `version` changed; absent means "you're current". */
export type RoomState = {
  playing: boolean;
  /** Playhead position, in seconds, as of `updatedAt`. */
  position: number;
  updatedAt: string;
  updatedBy: string | null;
  /** The gallery item on stage, when it is one. */
  current: RoomMediaCard | null;
  /** The YouTube video on stage, when the stage is a raw YouTube load. */
  youtube: { id: string; title: string | null } | null;
  /** Gallery-only queue, kept for clients built before `queueItems` existed. */
  queue: RoomMediaCard[];
  /** The ordered queue, including YouTube videos that aren't in the gallery. */
  queueItems: RoomQueueItem[];
};

export type RoomEvent = { id: number; kind: string; body: string; slug: string; createdAt: string };
export type RoomPartner = { slug: string; here: boolean; online: boolean; lastSeenAt: string | null };

export type RoomPayload = {
  serverNow: string;
  version: number;
  state?: RoomState;
  events: RoomEvent[];
  partners: RoomPartner[];
};

/**
 * The action a client posts to `POST /api/room`. The route's zod schema is
 * the enforcer; this union documents the contract for non-web clients.
 * `at` is the moment (server clock, as the sender estimates it) the position
 * was read, so travel time doesn't put the other phone behind.
 */
export type RoomAction =
  | { type: "load"; mediaId?: string; youtubeId?: string; title?: string; play?: boolean }
  | { type: "play"; position: number; at?: number }
  | { type: "pause"; position: number; at?: number }
  | { type: "seek"; position: number; at?: number }
  | { type: "next" }
  | { type: "ended"; key: string; version?: number }
  | { type: "queue"; mediaId: string }
  | { type: "dequeue"; mediaId: string }
  | { type: "queueYouTube"; videoId: string; title?: string }
  | { type: "dequeueYouTube"; videoId: string }
  | { type: "chat"; body: string }
  | { type: "react"; emoji: "❤️" | "😂" | "😍" | "🔥" | "😮" | "👏" | "🥹" | "💃" };
