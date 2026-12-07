/**
 * Presence heartbeat.
 *
 * The web keeps "online" fresh with a site-wide pulse; the app needs the same
 * or the partner always sees "last seen …". One beat every 45s while the app
 * is foregrounded (the server's online window is 70s), an immediate beat on
 * returning to the foreground, and nothing at all in the background — iOS and
 * Android suspend timers there anyway. The server's writes are monotonic
 * (`lastSeenAt`), so a lost beat costs nothing and a retried one lies about
 * nothing.
 *
 * `place` tells the server where I am ("room" while the Together room is
 * open) — it drives the room's "here now" pill for the partner.
 */
import { AppState } from "react-native";
import { client } from "./client";
import type { PulsePlace } from "@lovora/api-client";

const BEAT_MS = 45_000;

/** The place every beat reports until changed — the room sets it on entry. */
let currentPlace: PulsePlace | undefined;
/** Assigned while the pulse loop is alive; setPulsePlace nudges an immediate beat. */
let beatNow: (() => void) | null = null;

export function setPulsePlace(place: PulsePlace | undefined): void {
  currentPlace = place;
  // Announce the change immediately; the room's "here now" is a 12s window.
  beatNow?.();
}

export function startPulse(): () => void {
  let stopped = false;
  let busy = false;

  const beat = async () => {
    if (stopped || busy || AppState.currentState !== "active") return;
    busy = true;
    try {
      await client.pulse.beat({ place: currentPlace });
    } catch {
      // Offline for a moment; the next beat catches up.
    } finally {
      busy = false;
    }
  };

  beatNow = () => void beat();

  const subscription = AppState.addEventListener("change", (state) => {
    if (state === "active") void beat();
  });
  void beat();
  const timer = setInterval(() => void beat(), BEAT_MS);

  return () => {
    stopped = true;
    beatNow = null;
    clearInterval(timer);
    subscription.remove();
  };
}
