"use client";

import { useEffect } from "react";

/** Fires a landing_signup_click beacon when any "begin your world" CTA is followed. */
export function TrackCta() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest?.('a[href="/welcome"]')) return;
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "landing_signup_click" }),
        keepalive: true,
      }).catch(() => undefined);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
