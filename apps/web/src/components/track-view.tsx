"use client";

import { useEffect } from "react";

/** Fires one first-party funnel beacon when it mounts (per page view). */
export function TrackView({ name }: { name: "landing_view" | "signup_started" }) {
  useEffect(() => {
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
      keepalive: true,
    }).catch(() => undefined);
  }, [name]);
  return null;
}
