/**
 * The Together-room state machine, framework-free and unit-tested.
 *
 * The server holds {playing, position, updatedAt} and a monotonic `version`;
 * replies can arrive out of order on a mobile network, so this fold never
 * lets an older state undo a newer one, dedupes events by id, and advances
 * the event cursor. The shared clock (`@lovora/sync-protocol`, the same
 * measurements the web runs) turns each reply's `serverNow` stamp into a
 * clock estimate, and `expectedPosition` says where the playhead should be
 * right now.
 */
import {
  addSample,
  estimateClock,
  expectedPositionMs,
  NO_CLOCK,
  planCorrection,
  toSeconds,
  type ClockSample,
  type PlaybackSnapshot,
} from "@lovora/sync-protocol";
import type { RoomEvent, RoomPayload, RoomState } from "@lovora/api-client";

export type RoomModel = {
  /** The playback truth; undefined until the first state-carrying reply. */
  state: RoomState | undefined;
  /** Newest-first is the screen's order; the model keeps oldest-first. */
  events: RoomEvent[];
  /** Presence, as the last reply carried it. */
  partners: RoomPayload["partners"];
  /** The last event id folded — the cursor every request resumes from. */
  after: number;
  /** The highest version folded — the out-of-order guard. */
  version: number;
  samples: ClockSample[];
  estimate: ReturnType<typeof estimateClock>;
};

export function initialRoomModel(): RoomModel {
  return { state: undefined, events: [], partners: [], after: 0, version: -1, samples: [], estimate: NO_CLOCK };
}

/**
 * One reply folded in. `t0` is the local epoch ms the request left — null
 * for a reply that isn't a clock round trip. `nowMs` injects the arrival
 * clock (tests pin it; production lets it default). Pure: returns a new model.
 */
export function foldRoom(model: RoomModel, payload: RoomPayload, t0: number | null, nowMs: number = Date.now()): RoomModel {
  let samples = model.samples;
  let estimate = model.estimate;
  if (t0 !== null) {
    samples = addSample(samples, {
      sentClientMs: t0,
      receivedClientMs: nowMs,
      serverTimeMs: Date.parse(payload.serverNow),
    });
    estimate = estimateClock(samples);
  }

  // Out-of-order protection: a stale reply never rolls the room backwards.
  const state = payload.state && payload.version >= model.version ? payload.state : model.state;
  const version = payload.state && payload.version >= model.version ? payload.version : model.version;

  const known = new Set(model.events.map((e) => e.id));
  const fresh = payload.events.filter((e) => !known.has(e.id));
  const after = fresh.length ? Math.max(model.after, ...fresh.map((e) => e.id)) : model.after;
  const events = fresh.length ? [...model.events, ...fresh].slice(-80) : model.events;

  return { state, events, partners: payload.partners, after, version, samples, estimate };
}

/** Where the shared playhead should be right now, in seconds. */
export function expectedPosition(model: RoomModel, nowLocalMs: number): number {
  const s = model.state;
  if (!s) return 0;
  const snapshot: PlaybackSnapshot = {
    seq: 0,
    authorId: "",
    positionMs: s.position * 1000,
    serverTimeMs: Date.parse(s.updatedAt),
    playing: s.playing,
    rate: 1,
    sourceKey: null,
  };
  return toSeconds(expectedPositionMs(snapshot, nowLocalMs + model.estimate.offsetMs));
}

export type CorrectionPlan = ReturnType<typeof planCorrection>;

/**
 * How to close the gap between my player and the shared clock. YouTube's
 * seeks are heavy and its rate is settable, so the tolerances mirror the
 * web's: a smaller soft window for rate nudges, a bigger one before a jump.
 */
export function correctionPlan(driftSec: number): CorrectionPlan {
  return planCorrection(driftSec * 1000, { canRate: true, softMs: 150, hardMs: 1200, catchingUp: Math.abs(driftSec) > 1.2 });
}

/** What's on stage: a YouTube id when the stage is a video, else null. */
export function stageKeyOf(state: RoomState | undefined): { ytId: string | null; key: string | null; title: string | null } {
  if (!state) return { ytId: null, key: null, title: null };
  const ytId = state.current?.youtubeId ?? state.youtube?.id ?? null;
  const key = state.current?.id ?? state.youtube?.id ?? null;
  const title = state.current?.title ?? state.youtube?.title ?? (state.current ? "A song" : null);
  return { ytId, key, title };
}

/** The optimistic state a tap implies; the server's next version confirms it. */
export function optimisticPatch(state: RoomState, patch: Partial<Pick<RoomState, "playing" | "position">>, nowServerMs: number): RoomState {
  return { ...state, ...patch, updatedAt: new Date(nowServerMs).toISOString() };
}
