"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { IconChevronRight, IconPause, IconPlay, IconSpeakerOff } from "@/components/icons";
import { AUTH_SCENES } from "@/components/marketing/scenes";

type Role = "front" | "next" | "prev";
type Slot = { scene: number; role: Role };
type Rotation = { slots: [Slot, Slot, Slot]; holdMs: number; version: number };

const OPENING_HOLD_MS = 11_000;
const nextHold = () => 10_000 + Math.floor(Math.random() * 4_000);
const pickScene = (avoid: readonly number[]) => {
  const pool: number[] = [];
  for (let i = 0; i < AUTH_SCENES.length; i += 1) {
    if (!avoid.includes(i)) pool.push(i);
  }
  return pool[Math.floor(Math.random() * pool.length)] ?? 0;
};

function openingRotation(index: number, next: number): Rotation {
  return {
    slots: [
      { scene: index, role: "front" },
      { scene: next, role: "next" },
      { scene: index, role: "prev" },
    ],
    holdMs: OPENING_HOLD_MS,
    version: 0,
  };
}

/**
 * The photographs and films behind sign-in and sign-up. Two frames stay alive
 * at once — the front scene and the one it replaced — so every change is a
 * cross-fade rather than a reload, while the third slot quietly buffers the
 * scene after. Only one video ever plays.
 *
 * Posters are server-rendered and prioritised for an instant first paint. The
 * films themselves are not requested until the browser has hydrated and has
 * said it is happy to autoplay: reduced-motion, reduced-data and Save-Data
 * visitors keep the still and never download a megabyte they did not ask for.
 */
export function AuthStage({
  initialIndex,
  initialNext,
  variant,
  children,
}: {
  initialIndex: number;
  initialNext: number;
  variant: "login" | "welcome";
  children: ReactNode;
}) {
  const [rotation, setRotation] = useState<Rotation>(() => openingRotation(initialIndex, initialNext));
  const rotationRef = useRef(rotation);
  const mediaRef = useRef<HTMLDivElement>(null);
  const recent = useRef<number[]>([initialIndex]);
  const [allowed, setAllowed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    rotationRef.current = rotation;
  }, [rotation]);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const data = window.matchMedia("(prefers-reduced-data: reduce)");
    const decide = () => {
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      setAllowed(!motion.matches && !data.matches && !connection?.saveData);
    };
    decide();
    motion.addEventListener("change", decide);
    data.addEventListener("change", decide);
    return () => {
      motion.removeEventListener("change", decide);
      data.removeEventListener("change", decide);
    };
  }, []);

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const advance = useCallback(() => {
    const current = rotationRef.current;
    const front = current.slots.find((slot) => slot.role === "front");
    const next = current.slots.find((slot) => slot.role === "next");
    const upcoming = pickScene([
      ...recent.current.slice(-3),
      front?.scene ?? -1,
      next?.scene ?? -1,
    ]);
    if (front) recent.current = [...recent.current.slice(-3), front.scene];

    const slots = current.slots.map((slot): Slot => {
      if (slot.role === "front") return { scene: slot.scene, role: "prev" };
      if (slot.role === "next") return { scene: slot.scene, role: "front" };
      return { scene: upcoming, role: "next" };
    }) as Rotation["slots"];

    rotationRef.current = { slots, holdMs: nextHold(), version: current.version + 1 };
    setRotation(rotationRef.current);
    setPaused(false);
  }, []);

  const playing = allowed && !paused && !hidden;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(advance, rotation.holdMs);
    return () => window.clearTimeout(timer);
  }, [advance, playing, rotation.holdMs, rotation.version]);

  useEffect(() => {
    const root = mediaRef.current;
    if (!root) return;
    let preload: number | undefined;
    root.querySelectorAll<HTMLVideoElement>("video").forEach((video) => {
      video.muted = true;
      if (!allowed) {
        video.pause();
        return;
      }
      if (video.dataset.role === "front") {
        video.preload = "auto";
        void video.play().catch(() => {});
      } else {
        video.pause();
        if (video.dataset.role === "next") {
          preload = window.setTimeout(() => {
            video.preload = "auto";
            video.load();
          }, 1800);
        }
      }
    });
    return () => {
      if (preload) window.clearTimeout(preload);
    };
  }, [allowed, rotation]);

  const frontScene = AUTH_SCENES[rotation.slots.find((slot) => slot.role === "front")?.scene ?? initialIndex];

  return (
    <div className={`auth auth--${variant}`}>
      <div className="auth-frame">
        <div className="auth-media" aria-hidden ref={mediaRef}>
          <Image
            src={AUTH_SCENES[initialIndex].poster}
            alt=""
            fill
            priority
            sizes="100vw"
            className="auth-media-still"
          />
          {rotation.slots.map((slot, position) => {
            const scene = AUTH_SCENES[slot.scene];
            return (
              <video
                key={position}
                className={`auth-media-layer is-${slot.role}`}
                data-role={slot.role}
                src={scene.src}
                poster={scene.poster}
                muted
                loop
                playsInline
                preload="none"
                tabIndex={-1}
                disablePictureInPicture
              />
            );
          })}
          <div className="auth-veil" />
          <div className="auth-vignette" />
          <div className="auth-grain" />
          <div className="auth-glow" />
        </div>

        <div className="auth-shell">{children}</div>

        {variant === "login" ? (
          <div className="auth-player">
            <div className="auth-progress" aria-hidden>
              <span
                key={`${rotation.version}-${playing ? "run" : "hold"}`}
                style={{ animationDuration: `${rotation.holdMs}ms`, animationPlayState: playing ? "running" : "paused" }}
              />
            </div>
            <div className="auth-player-now">
              <span className="auth-live" aria-hidden />
              <div key={rotation.version} className="auth-player-copy">
                <p className="auth-player-label">Now showing · {frontScene.label}</p>
                <p className="auth-player-title">
                  {frontScene.title}
                  <span className="auth-player-caption">{frontScene.caption}</span>
                </p>
              </div>
            </div>
            <div className="auth-player-side">
              <span className="auth-player-muted">
                <IconSpeakerOff size={13} aria-hidden /> Muted
              </span>
              {allowed ? (
                <div className="auth-transport">
                  <button
                    type="button"
                    onClick={() => setPaused((value) => !value)}
                    aria-label={paused ? "Play background film" : "Pause background film"}
                    aria-pressed={paused}
                  >
                    {paused ? <IconPlay size={15} /> : <IconPause size={15} />}
                  </button>
                  <button type="button" onClick={advance} aria-label="Next background film">
                    <IconChevronRight size={17} />
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div key={rotation.version} className="auth-ticker" aria-hidden>
            <span className="auth-live" />
            Now showing <em>{frontScene.title}</em>
          </div>
        )}
      </div>
    </div>
  );
}
