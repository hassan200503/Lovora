"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { Scene } from "./scenes";

type Props = {
  scenes: readonly Scene[];
  index: number;
  playing: boolean;
  className?: string;
  /** Renders the opening still as a priority image so the first paint is instant. */
  priority?: boolean;
};

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Three stacked video layers rotate around the ring: the front scene, the next
 * scene preloading underneath, and the previous scene still fading out. Keeping
 * the outgoing element alive means its last frame carries through the whole
 * crossfade instead of being re-tasked the moment the index changes. Posters sit
 * underneath so a slow connection still sees a photograph, not a black box.
 */
export function VideoBackdrop({ scenes, index, playing, className = "", priority = false }: Props) {
  const count = scenes.length;
  const front = (index % 3) as 0 | 1 | 2;
  const nextSlot = (index + 1) % 3;
  const sceneAt = (slot: number) => {
    if (slot === front) return scenes[index];
    if (slot === nextSlot) return scenes[(index + 1) % count];
    return scenes[(index - 1 + count) % count];
  };
  const layer0Ref = useRef<HTMLVideoElement>(null);
  const layer1Ref = useRef<HTMLVideoElement>(null);
  const layer2Ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    [layer0Ref, layer1Ref, layer2Ref].forEach((reference, slot) => {
      const video = reference.current;
      if (!video) return;
      video.muted = true;
      if (playing && slot === front && !prefersReducedMotion()) {
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  }, [playing, front]);

  return (
    <div className={`lp-backdrop ${className}`} aria-hidden="true">
      {priority ? (
        <Image
          src={scenes[0].poster}
          alt=""
          fill
          priority
          sizes="100vw"
          className="lp-backdrop-still"
        />
      ) : null}

      <video
        ref={layer0Ref}
        className={`lp-backdrop-layer ${front === 0 ? "is-front" : ""}`}
        src={sceneAt(0).src}
        poster={sceneAt(0).poster}
        muted
        loop
        playsInline
        preload="auto"
        tabIndex={-1}
        disablePictureInPicture
        aria-hidden="true"
      />
      <video
        ref={layer1Ref}
        className={`lp-backdrop-layer ${front === 1 ? "is-front" : ""}`}
        src={sceneAt(1).src}
        poster={sceneAt(1).poster}
        muted
        loop
        playsInline
        preload="auto"
        tabIndex={-1}
        disablePictureInPicture
        aria-hidden="true"
      />
      <video
        ref={layer2Ref}
        className={`lp-backdrop-layer ${front === 2 ? "is-front" : ""}`}
        src={sceneAt(2).src}
        poster={sceneAt(2).poster}
        muted
        loop
        playsInline
        preload="auto"
        tabIndex={-1}
        disablePictureInPicture
        aria-hidden="true"
      />
    </div>
  );
}
