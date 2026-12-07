"use client";

import Link from "next/link";
import { useRef, type CSSProperties } from "react";
import {
  IconArrowDown,
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconPause,
  IconPlay,
  IconSpeakerOff,
} from "@/components/icons";
import { HERO_SCENES } from "./scenes";
import { useSceneRotation } from "./use-scene-rotation";
import { VideoBackdrop } from "./video-backdrop";

const HOLD_MS = 12_000;

export function HeroStage() {
  const stageRef = useRef<HTMLElement>(null);
  const { index, playing, paused, reduce, next, prev, goTo, toggle } = useSceneRotation(HERO_SCENES.length, {
    interval: HOLD_MS,
    stageRef,
  });
  const scene = HERO_SCENES[index];

  return (
    <section ref={stageRef} className="lp-hero" aria-labelledby="lp-hero-title">
      <VideoBackdrop
        scenes={HERO_SCENES}
        index={index}
        playing={playing}
        priority
        className="lp-hero-backdrop"
      />
      <div className="lp-hero-veil" aria-hidden />
      <div className="lp-hero-vignette" aria-hidden />

      <div className="lp-container lp-hero-inner">
        <div className="lp-hero-copy">
          <p className="lp-eyebrow lp-rise" style={{ "--lp-delay": "80ms" } as CSSProperties}>
            <span className="lp-eyebrow-rule" aria-hidden />
            A private world for two
          </p>

          <h1 id="lp-hero-title" className="lp-hero-title lp-rise" style={{ "--lp-delay": "160ms" } as CSSProperties}>
            Everything you share,
            <span className="lp-hero-title-line">
              kept <em>between you.</em>
            </span>
          </h1>

          <p className="lp-hero-lede lp-rise" style={{ "--lp-delay": "260ms" } as CSSProperties}>
            Messages, calls, film nights and a gallery only the two of you can open.
            No feed. No followers. No audience.
          </p>

          <div className="lp-hero-actions lp-rise" style={{ "--lp-delay": "360ms" } as CSSProperties}>
            <Link href="/welcome" className="btn-gold lp-btn-lg">
              Begin your world
              <IconArrowRight size={17} />
            </Link>
            <Link href="/login" className="btn-glass lp-btn-lg">
              Step inside
            </Link>
          </div>

          <p className="lp-hero-meta lp-rise" style={{ "--lp-delay": "460ms" } as CSSProperties}>
            No card · No ads · No strangers · 18+
          </p>
        </div>

        <div className="lp-hero-rail">
          <div className="lp-now">
            <span className="lp-live" aria-hidden />
            <div key={index} className="lp-now-copy">
              <p className="lp-mono lp-now-label">
                Now showing · {scene.label}
              </p>
              <p className="lp-now-title">{scene.title}</p>
              <p className="lp-now-caption">{scene.caption}</p>
            </div>
            <span className="lp-mono lp-now-muted">
              <IconSpeakerOff size={13} />
              Muted
            </span>
          </div>

          <div className="lp-hero-controls">
            <div className="lp-seek" role="group" aria-label="Choose a scene">
              {HERO_SCENES.map((item, position) => (
                <button
                  key={item.id}
                  type="button"
                  className={`lp-seek-btn ${position === index ? "is-active" : ""}`}
                  aria-pressed={position === index}
                  aria-label={`Show scene ${position + 1}: ${item.title}`}
                  onClick={() => goTo(position)}
                >
                  <span className="lp-seek-track">
                    {position === index ? (
                      <span
                        className="lp-seek-fill"
                        style={{
                          animationDuration: `${HOLD_MS}ms`,
                          animationPlayState: playing ? "running" : "paused",
                        }}
                      />
                    ) : null}
                  </span>
                </button>
              ))}
            </div>

            <div className="lp-transport" role="group" aria-label="Scene controls">
              <button type="button" className="lp-transport-btn" onClick={prev} aria-label="Previous scene">
                <IconChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="lp-transport-btn"
                onClick={toggle}
                aria-label={paused ? "Resume scene rotation" : "Pause scene rotation"}
                aria-pressed={paused}
                disabled={reduce}
                title={reduce ? "Reduced motion is enabled" : undefined}
              >
                {paused ? <IconPlay size={16} /> : <IconPause size={16} />}
              </button>
              <button type="button" className="lp-transport-btn" onClick={next} aria-label="Next scene">
                <IconChevronRight size={18} />
              </button>
              <span className="lp-mono lp-transport-count">
                {String(index + 1).padStart(2, "0")}
                <span> / {String(HERO_SCENES.length).padStart(2, "0")}</span>
              </span>
            </div>
          </div>
        </div>

        <a href="#world" className="lp-scroll-cue" aria-label="Scroll to explore Lovora">
          <span className="lp-mono">Scroll</span>
          <span className="lp-scroll-line" aria-hidden />
          <IconArrowDown size={14} />
        </a>
      </div>
    </section>
  );
}
