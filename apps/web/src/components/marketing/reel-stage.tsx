"use client";

import Image from "next/image";
import { useRef } from "react";
import { IconChevronLeft, IconChevronRight, IconPause, IconPlay } from "@/components/icons";
import { MARQUEE_SCENES, REEL_SCENES } from "./scenes";
import { useSceneRotation } from "./use-scene-rotation";
import { VideoBackdrop } from "./video-backdrop";

const HOLD_MS = 13_000;

export function ReelStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const { index, playing, paused, reduce, next, prev, goTo, toggle } = useSceneRotation(REEL_SCENES.length, {
    interval: HOLD_MS,
    stageRef,
  });
  const scene = REEL_SCENES[index];

  return (
    <div ref={stageRef} className="lp-reel-wrap">
      <div className="lp-reel">
        <VideoBackdrop
          scenes={REEL_SCENES}
          index={index}
          playing={playing}
          className="lp-reel-backdrop"
        />
        <div className="lp-reel-veil" aria-hidden />

        <div className="lp-reel-top">
          <span className="lp-chip">
            <span className="lp-live" aria-hidden />
            On screen
          </span>
          <span className="lp-mono lp-reel-format">Looped · Silent</span>
        </div>

        <div key={index} className="lp-reel-meta">
          <p className="lp-mono lp-reel-kicker">{scene.label}</p>
          <p className="lp-reel-title">{scene.title}</p>
          <p className="lp-reel-caption">{scene.caption}</p>
        </div>

        <div className="lp-reel-controls">
          <div className="lp-transport" role="group" aria-label="Reel controls">
            <button type="button" className="lp-transport-btn" onClick={prev} aria-label="Previous scene">
              <IconChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="lp-transport-btn"
              onClick={toggle}
              aria-label={paused ? "Resume the reel" : "Pause the reel"}
              aria-pressed={paused}
              disabled={reduce}
              title={reduce ? "Reduced motion is enabled" : undefined}
            >
              {paused ? <IconPlay size={16} /> : <IconPause size={16} />}
            </button>
            <button type="button" className="lp-transport-btn" onClick={next} aria-label="Next scene">
              <IconChevronRight size={18} />
            </button>
          </div>

          <div className="lp-seek" role="group" aria-label="Choose a reel scene">
            {REEL_SCENES.map((item, position) => (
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
        </div>
      </div>

      <div className="lp-reel-thumbs" role="group" aria-label="A selection of shared moments">
        {REEL_SCENES.map((item, position) => (
          <button
            key={item.id}
            type="button"
            className={`lp-reel-thumb ${position === index ? "is-active" : ""}`}
            aria-pressed={position === index}
            onClick={() => goTo(position)}
          >
            <span className="lp-reel-thumb-media">
              <Image
                src={item.poster}
                alt=""
                fill
                sizes="(max-width: 720px) 46vw, 190px"
                className="lp-reel-thumb-img"
              />
            </span>
            <span className="lp-reel-thumb-copy">
              <span className="lp-mono">{String(position + 1).padStart(2, "0")}</span>
              <span className="lp-reel-thumb-title">{item.title}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="lp-marquee" aria-hidden="true">
        <div className="lp-marquee-track">
          {[0, 1].map((copy) => (
            <div className="lp-marquee-group" key={copy}>
              {MARQUEE_SCENES.map((item, position) => (
                <figure className="lp-marquee-card" key={`${copy}-${item.id}-${position}`}>
                  <Image
                    src={item.poster}
                    alt=""
                    fill
                    sizes="(max-width: 720px) 230px, 300px"
                    className="lp-marquee-img"
                  />
                  <figcaption>
                    <span className="lp-mono">{item.title}</span>
                    <span className="lp-mono">{item.label}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          ))}
        </div>
      </div>

      <p className="lp-reel-note lp-mono">
        Every scene is a room you could be in. These are just the postcards.
      </p>
    </div>
  );
}
