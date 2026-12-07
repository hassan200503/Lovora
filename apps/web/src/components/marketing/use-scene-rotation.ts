"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

type Options<T extends HTMLElement> = {
  /** How long each scene stays on screen, in milliseconds. */
  interval?: number;
  /** Start the reel automatically once the browser allows it. */
  autoStart?: boolean;
  /** The section that must be visible for rotation to keep running. */
  stageRef?: RefObject<T | null>;
};

/**
 * Drives the cinematic backdrops. Rotation only happens while the section is
 * visible, the tab is awake, and the visitor has not asked for less motion, so
 * the page never burns battery animating something nobody can see.
 */
export function useSceneRotation<T extends HTMLElement = HTMLElement>(
  count: number,
  { interval = 11_000, autoStart = true, stageRef }: Options<T> = {},
) {
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [reduce, setReduce] = useState(false);
  const [inView, setInView] = useState(true);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    const element = stageRef?.current;
    if (!element || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.04,
      rootMargin: "10% 0px",
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [stageRef]);

  const playing = autoStart && !userPaused && !reduce && inView && !hidden;

  useEffect(() => {
    if (!playing || count < 2) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % count), interval);
    return () => window.clearTimeout(timer);
  }, [playing, index, count, interval]);

  const next = useCallback(() => {
    setUserPaused(false);
    setIndex((current) => (current + 1) % count);
  }, [count]);

  const prev = useCallback(() => {
    setUserPaused(false);
    setIndex((current) => (current - 1 + count) % count);
  }, [count]);

  const goTo = useCallback(
    (target: number) => {
      setUserPaused(false);
      setIndex(((target % count) + count) % count);
    },
    [count],
  );

  const toggle = useCallback(() => setUserPaused((current) => !current), []);

  return {
    index,
    playing,
    paused: userPaused,
    reduce,
    next,
    prev,
    goTo,
    toggle,
  };
}
