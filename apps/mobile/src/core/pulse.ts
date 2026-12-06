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
 */
import { AppState } from "react-native";
import { client } from "./client";

const BEAT_MS = 45_000;

export function startPulse(): () => void {
  let stopped = false;
  let busy = false;

  const beat = async () => {
    if (stopped || busy || AppState.currentState !== "active") return;
    busy = true;
    try {
      await client.pulse.beat({});
    } catch {
      // Offline for a moment; the next beat catches up.
    } finally {
      busy = false;
    }
  };

  const subscription = AppState.addEventListener("change", (state) => {
    if (state === "active") void beat();
  });
  void beat();
  const timer = setInterval(() => void beat(), BEAT_MS);

  return () => {
    stopped = true;
    clearInterval(timer);
    subscription.remove();
  };
}
