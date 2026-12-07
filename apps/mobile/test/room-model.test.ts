import { describe, expect, it } from "vitest";
import type { RoomPayload } from "@lovora/api-client";
import {
  correctionPlan,
  expectedPosition,
  foldRoom,
  initialRoomModel,
  optimisticPatch,
  stageKeyOf,
} from "../src/features/room/model";

const state = (over: Partial<NonNullable<RoomPayload["state"]>> = {}) => ({
  playing: true,
  position: 10,
  updatedAt: "2025-01-01T00:00:00.000Z",
  updatedBy: "her",
  current: null,
  youtube: { id: "dQw4w9WgXcQ", title: "Never" },
  queue: [],
  queueItems: [],
  ...over,
});

const payload = (over: Partial<RoomPayload> = {}): RoomPayload => ({
  serverNow: "2025-01-01T00:00:00.000Z",
  version: 1,
  events: [],
  partners: [],
  ...over,
});

describe("the room fold", () => {
  it("keeps the newest version and never rolls back", () => {
    let model = foldRoom(initialRoomModel(), payload({ version: 7, state: state({ position: 30 }) }), null);
    // A reply that left before the one above (older version) must not undo it.
    model = foldRoom(model, payload({ version: 5, state: state({ position: 2, playing: false }) }), null);
    expect(model.version).toBe(7);
    expect(model.state?.position).toBe(30);
    expect(model.state?.playing).toBe(true);
  });

  it("advances the event cursor and never folds an event twice", () => {
    let model = foldRoom(initialRoomModel(), payload({ events: [{ id: 3, kind: "chat", body: "hi", slug: "her", createdAt: "t" }] }), null);
    expect(model.after).toBe(3);
    model = foldRoom(model, payload({ events: [{ id: 3, kind: "chat", body: "hi", slug: "her", createdAt: "t" }, { id: 4, kind: "react", body: "❤️", slug: "him", createdAt: "t" }] }), null);
    expect(model.events.map((e) => e.id)).toEqual([3, 4]);
    expect(model.after).toBe(4);
  });

  it("keeps the event history bounded", () => {
    let model = initialRoomModel();
    for (let round = 0; round < 20; round += 1) {
      const events = [0, 1, 2, 3, 4].map((i) => ({ id: round * 5 + i, kind: "chat", body: "x", slug: "her", createdAt: "t" }));
      model = foldRoom(model, payload({ events }), null);
    }
    expect(model.events.length).toBeLessThanOrEqual(80);
  });

  it("estimates the server clock from round trips", () => {
    // A perfect 100 ms round trip: the server stamped its reply exactly at the midpoint.
    const sent = 1_000_000;
    let model = initialRoomModel();
    model = foldRoom(model, payload({ serverNow: "1970-01-01T00:16:40.100Z" }), sent, sent + 100);
    expect(model.estimate.offsetMs).toBe(50);
    expect(model.estimate.rttMs).toBe(100);
  });
});

describe("the shared playhead", () => {
  it("advances with the server clock while playing", () => {
    const model = foldRoom(
      initialRoomModel(),
      payload({ version: 1, state: state({ playing: true, position: 10, updatedAt: "2025-01-01T00:00:00.000Z" }) }),
      null,
    );
    // Zero offset: one second after updatedAt, the playhead is at 11.
    const modelZero = { ...model, estimate: { offsetMs: 0, rttMs: 0, samples: 1 } };
    expect(expectedPosition(modelZero, Date.parse("2025-01-01T00:00:01.000Z"))).toBeCloseTo(11, 5);
  });

  it("holds still while paused", () => {
    const model = foldRoom(
      initialRoomModel(),
      payload({ version: 1, state: state({ playing: false, position: 10, updatedAt: "2025-01-01T00:00:00.000Z" }) }),
      null,
    );
    const modelZero = { ...model, estimate: { offsetMs: 0, rttMs: 0, samples: 1 } };
    expect(expectedPosition(modelZero, Date.parse("2025-01-01T00:01:00.000Z"))).toBe(10);
  });

  it("nudges small drift and seeks big drift", () => {
    expect(correctionPlan(0.05).kind).toBe("hold");
    expect(correctionPlan(0.4).kind).toBe("nudge");
    expect(correctionPlan(3).kind).toBe("seek");
  });
});

describe("the stage", () => {
  it("prefers the gallery's YouTube card over a raw YouTube load", () => {
    const onGallery = stageKeyOf(state({ current: { id: "m1", youtubeId: "abc12345678", title: "Song" } as never, youtube: null }));
    expect(onGallery).toEqual({ ytId: "abc12345678", key: "m1", title: "Song" });
    const onRaw = stageKeyOf(state({ current: null, youtube: { id: "raw12345678", title: "Raw" } }));
    expect(onRaw).toEqual({ ytId: "raw12345678", key: "raw12345678", title: "Raw" });
  });

  it("stamps an optimistic patch with the server clock I believe in", () => {
    const s = state({ position: 10 }) as NonNullable<RoomPayload["state"]>;
    const patched = optimisticPatch(s, { playing: false, position: 12.5 }, Date.parse("2025-01-01T00:00:09.000Z"));
    expect(patched.playing).toBe(false);
    expect(patched.position).toBe(12.5);
    expect(patched.updatedAt).toBe("2025-01-01T00:00:09.000Z");
  });
});
