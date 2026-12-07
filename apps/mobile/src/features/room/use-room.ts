/**
 * The room's live loop, native.
 *
 * The server holds {playing, position, updatedAt}; this hook polls, folds
 * replies through the pure model, estimates the server's clock, and keeps
 * the player on the shared playhead the same way the web does: small gaps
 * close by playing a touch faster or slower, big ones by a throttled seek,
 * never while buffering. A track that finishes while I was away moves
 * everyone on — one `ended` per key.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { AppState } from "react-native";
import type { RoomAction, RoomState } from "@lovora/api-client";
import { client } from "../../core/client";
import { correctionPlan, expectedPosition, foldRoom, initialRoomModel, optimisticPatch, stageKeyOf, type RoomModel } from "./model";

/**
 * The player abstraction the correction loop drives. The YouTube embed has
 * no imperative play/pause — those flow through props the screen owns — so
 * `play`/`pause`/`setRate` command the props, and `isPlaying`/`isBuffering`/
 * `isUnstarted` report what the player is actually doing.
 */
export type PlayerHandle = {
  getCurrentTime: () => Promise<number>;
  getDuration: () => Promise<number>;
  isPlaying: () => boolean;
  isBuffering: () => boolean;
  /** True while the player is cued but refusing to start (autoplay blocked). */
  isUnstarted: () => boolean;
  seekTo: (seconds: number) => void;
  play: () => void;
  pause: () => void;
  setRate: (rate: number) => void;
};

export type RoomConnection = "live" | "reconnecting";

export function useRoom() {
  const [model, dispatch] = useReducer(reduce, undefined, initialRoomModel);
  const [connection, setConnection] = useState<RoomConnection>("live");
  const [needTap, setNeedTap] = useState(false);
  const [inSync, setInSync] = useState(true);

  const modelRef = useRef(model);
  useEffect(() => {
    modelRef.current = model;
  }, [model]);

  const failures = useRef(0);
  const fullSync = useRef(false);
  const inFlight = useRef(false);
  const endedSent = useRef<string | null>(null);
  const blocked = useRef(false);
  const lastSeek = useRef(0);
  const seekGap = useRef(2_500);
  const overCount = useRef(0);
  const settledSince = useRef(0);
  const unstartedSince = useRef(0);
  const correcting = useRef(false);
  const [stageKey, setStageKey] = useState<string | null>(null);

  const absorb = useCallback((payload: Parameters<typeof foldRoom>[1], t0: number | null) => {
    dispatch({ type: "fold", payload, t0 });
    failures.current = 0;
    setConnection("live");
  }, []);

  const pull = useCallback(
    async (full = false) => {
      if (inFlight.current) return;
      inFlight.current = true;
      if (full) fullSync.current = false;
      const t0 = Date.now();
      try {
        const payload = await client.room.sync({ v: full ? -1 : modelRef.current.version, after: modelRef.current.after });
        absorb(payload, t0);
      } catch {
        failures.current += 1;
        if (failures.current >= 2) {
          fullSync.current = true;
          setConnection("reconnecting");
        }
      } finally {
        inFlight.current = false;
      }
    },
    [absorb],
  );

  const send = useCallback(
    async (action: RoomAction) => {
      if (action.type === "load") {
        endedSent.current = null;
        blocked.current = false;
        setNeedTap(false);
      }
      if (action.type === "play" || action.type === "next") {
        blocked.current = false;
        setNeedTap(false);
      }
      const t0 = Date.now();
      try {
        const payload = await client.room.apply(action, { after: modelRef.current.after });
        absorb(payload, t0);
      } catch {
        // The next poll brings the truth.
        fullSync.current = true;
      }
    },
    [absorb],
  );

  // ── The poll loop: quick when the partner is here, slower alone, and one
  // full-state read whenever the app comes back from the background.
  const partnerHere = model.partners.some((p) => p.here);
  const playing = !!model.state?.playing;

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stopped) return;
      await pull(fullSync.current);
      if (!stopped) timer = setTimeout(tick, partnerHere ? 1_000 : 2_500);
    };
    timer = setTimeout(tick, 250);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pull, partnerHere, playing]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        fullSync.current = true;
        void pull(true);
      }
    });
    return () => subscription.remove();
  }, [pull]);

  // ── The correction loop: a player handle arrives once the screen mounts one.
  // The budget (seek gap, over-count, settle timer, blocked flag) resets in
  // here whenever the stage changes tracks — an effect would race the loop.
  const playerRef = useRef<PlayerHandle | null>(null);
  const keyRef = useRef<string | null>(null);
  const expected = useCallback((): number => expectedPosition(modelRef.current, Date.now()), []);

  useEffect(() => {
    const id = setInterval(async () => {
      if (correcting.current) return;
      const p = playerRef.current;
      const s = modelRef.current.state;
      if (!p || !s) return;
      correcting.current = true;
      try {
        const [time, duration] = await Promise.all([p.getCurrentTime(), p.getDuration()]);
        const current = stageKeyOf(s).key;
        if (current !== keyRef.current) {
          keyRef.current = current;
          setStageKey(current);
          seekGap.current = 2_500;
          overCount.current = 0;
          settledSince.current = 0;
          unstartedSince.current = 0;
          blocked.current = false;
          endedSent.current = null;
          setNeedTap(false);
        }
        const want = expected();

        // The shared clock says this track is over: move everyone on.
        if (s.playing && duration > 0 && want >= duration - 0.25) {
          if (p.isPlaying()) p.pause();
          if (endedSent.current !== current) {
            endedSent.current = current;
            void send({ type: "ended", key: current ?? "", version: modelRef.current.version });
          }
          return;
        }

        if (!s.playing) {
          if (p.isPlaying()) p.pause();
          if (Math.abs(time - want) > 0.35 && Date.now() - lastSeek.current > 1_500) {
            p.seekTo(Math.max(0, want));
            lastSeek.current = Date.now();
          }
          settledSince.current = 0;
          setInSync(true);
          return;
        }

        if (!p.isPlaying()) {
          if (blocked.current) return;
          // Start from where the other phone is, not where this one stopped.
          if (Math.abs(time - want) > 0.25 && (!duration || want < duration - 0.5)) {
            p.seekTo(Math.max(0, want));
            lastSeek.current = Date.now();
          }
          if (p.isUnstarted()) {
            // Cued but refusing to start: the engine wants a user gesture.
            unstartedSince.current ||= Date.now();
            if (Date.now() - unstartedSince.current > 2_000) {
              blocked.current = true;
              setNeedTap(true);
              unstartedSince.current = 0;
            }
            return;
          }
          unstartedSince.current = 0;
          p.play();
          settledSince.current = 0;
          return;
        }

        // Buffering: the player's clock is frozen; jumping now restarts the wait.
        if (p.isBuffering()) {
          settledSince.current = 0;
          return;
        }
        settledSince.current ||= Date.now();
        if (Date.now() - settledSince.current < 1_200) return;

        const drift = time - want;
        const plan = correctionPlan(drift);
        overCount.current = plan.kind === "seek" ? overCount.current + 1 : 0;
        if (overCount.current >= 2 && (!duration || want < duration - 1) && Date.now() - lastSeek.current > seekGap.current) {
          lastSeek.current = Date.now();
          // Needing to jump again soon means a slow line: wait longer next time.
          seekGap.current = Math.min(seekGap.current * 2, 20_000);
          overCount.current = 0;
          settledSince.current = 0;
          p.setRate?.(1);
          // Land a little ahead so the stream resumes in step.
          p.seekTo(Math.max(0, want + 0.05));
        } else {
          p.setRate?.(plan.kind === "nudge" ? plan.rate : 1);
        }
        if (Math.abs(drift) < 0.3 && Date.now() - lastSeek.current > 30_000) seekGap.current = 2_500;
        setInSync(Math.abs(drift) <= 1.25);
      } finally {
        correcting.current = false;
      }
    }, 500);
    return () => clearInterval(id);
  }, [expected, send]);

  const attachPlayer = useCallback((handle: PlayerHandle | null) => {
    playerRef.current = handle;
  }, []);

  const togglePlay = useCallback(async () => {
    const p = playerRef.current;
    const s = modelRef.current.state;
    if (!s) return;
    const pos = p ? await p.getCurrentTime() : expected();
    const at = Date.now() + modelRef.current.estimate.offsetMs;
    if (s.playing) {
      p?.pause();
      dispatch({ type: "optimistic", patch: { playing: false, position: pos }, nowMs: at });
      await send({ type: "pause", position: pos, at });
    } else {
      blocked.current = false;
      setNeedTap(false);
      unstartedSince.current = 0;
      settledSince.current = 0;
      p?.play();
      dispatch({ type: "optimistic", patch: { playing: true, position: pos }, nowMs: at });
      await send({ type: "play", position: pos, at });
    }
  }, [expected, send]);

  const seekTo = useCallback(
    async (t: number) => {
      playerRef.current?.seekTo(t);
      lastSeek.current = Date.now();
      settledSince.current = 0;
      dispatch({ type: "optimistic", patch: { position: t }, nowMs: Date.now() + modelRef.current.estimate.offsetMs });
      await send({ type: "seek", position: t, at: Date.now() + modelRef.current.estimate.offsetMs });
    },
    [send],
  );

  const join = useCallback(async () => {
    blocked.current = false;
    unstartedSince.current = 0;
    playerRef.current?.play();
    playerRef.current?.seekTo(expected());
    settledSince.current = 0;
  }, [expected]);

  const latest = useMemo(() => [...model.events].reverse(), [model.events]);
  return {
    state: model.state,
    events: latest,
    partners: model.partners,
    latency: Number.isFinite(model.estimate.rttMs) ? Math.round(model.estimate.rttMs) : null,
    connection,
    inSync,
    needTap: needTap && stageKey !== null,
    key: stageKey,
    attachPlayer,
    send,
    togglePlay,
    seekTo,
    join,
    refresh: () => pull(true),
  };
}

// ── The reducer: every fold is pure; optimistic patches stamp the server clock.

type Action =
  | { type: "fold"; payload: Parameters<typeof foldRoom>[1]; t0: number | null }
  | { type: "optimistic"; patch: Partial<Pick<RoomState, "playing" | "position">>; nowMs: number };

function reduce(model: RoomModel, action: Action): RoomModel {
  switch (action.type) {
    case "fold":
      return foldRoom(model, action.payload, action.t0);
    case "optimistic":
      return model.state ? { ...model, state: optimisticPatch(model.state, action.patch, action.nowMs) } : model;
  }
}
