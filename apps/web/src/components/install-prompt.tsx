"use client";

import { useEffect, useState } from "react";

function beacon(name: "install_prompt_show" | "install_click" | "install_done") {
  fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }), keepalive: true }).catch(() => undefined);
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };

const DISMISS_KEY = "lovora-install-dismissed";
const iOS_RE = /iphone|ipad|ipod/i;

/**
 * One quiet, dismissible invitation to install the app. Shows only when the
 * browser offers a real install prompt (Android/desktop Chromium) or — on iOS,
 * which has none — as a one-time hint to use Share → Add to Home Screen.
 * Dismissal is remembered per device and never shown again.
 */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true) return;
    if (localStorage.getItem(DISMISS_KEY)) return;

    const onOffer = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
      setVisible(true);
      beacon("install_prompt_show");
    };
    window.addEventListener("beforeinstallprompt", onOffer);

    const timer = window.setTimeout(() => {
      if (!localStorage.getItem(DISMISS_KEY) && iOS_RE.test(window.navigator.userAgent)) {
        setIosHint(true);
        setVisible(true);
        beacon("install_prompt_show");
      }
    }, 20_000); // let the person settle in before suggesting anything

    const onInstalled = () => {
      localStorage.setItem(DISMISS_KEY, "1");
      setVisible(false);
      beacon("install_done");
    };
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onOffer);
      window.removeEventListener("appinstalled", onInstalled);
      window.clearTimeout(timer);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setVisible(false);
  };

  const install = async () => {
    if (event) {
      beacon("install_click");
      await event.prompt().catch(() => undefined);
      dismiss();
      return;
    }
    dismiss();
  };

  return (
    <div
      role="note"
      aria-label="Install Lovora"
      className="fixed bottom-20 left-1/2 z-40 flex w-[min(92vw,26rem)] -translate-x-1/2 items-center gap-3 rounded-2xl border border-line/80 bg-canvas/95 p-3 shadow-[var(--shadow-hairline)] backdrop-blur-xl md:bottom-4 md:left-auto md:right-4 md:translate-x-0"
    >
      <p className="min-w-0 flex-1 text-xs leading-relaxed text-muted">
        {iosHint
          ? "Put Lovora on your Home Screen: Share, then “Add to Home Screen”."
          : "Install Lovora — it opens faster, works like an app, and keeps you two close."}
      </p>
      {!iosHint && (
        <button type="button" onClick={install} className="btn-soft shrink-0 text-xs">
          Install
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install suggestion"
        className="shrink-0 rounded-full px-2 py-1 text-xs text-muted transition hover:bg-surface-2 hover:text-ink"
      >
        ✕
      </button>
    </div>
  );
}
