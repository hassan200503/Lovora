"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BRAND } from "@lovora/domain";
import { JourneyClock } from "./journey-clock";
import { HOME_SCENES, homeSceneFor } from "./scenes";
import { IconArrowRight, IconHeart, IconMessage, IconPause, IconPlay } from "@/components/icons";

type VersePart = { t: string; em: boolean };

type Props = {
  chapter: string | null;
  day: string | null;
  verse: VersePart[];
  names: string;
  since: string | null;
  partnerFirst: string | null;
  unread: number;
  startedOn: string | null;
  serverNow: number;
  seed: number;
};

/** The verse, word by word: each word drifts into focus a moment after the last. */
function Verse({ parts }: { parts: VersePart[] }) {
  let i = 0;
  return (
    <h1 className="verse font-lux text-balance text-[2.55rem] font-normal leading-[1.04] tracking-[-0.012em] text-[#f7efe1] sm:text-[3.6rem] lg:text-[4.35rem]">
      {parts.map((part, p) =>
        part.t.split(/(\s+)/).map((w, k) =>
          /^\s+$/.test(w) ? (
            <span key={`${p}-${k}`}> </span>
          ) : w ? (
            <span key={`${p}-${k}`} className={`w ${part.em ? "gold-shimmer italic" : ""}`} style={{ "--i": i++ } as CSSProperties}>
              {w}
            </span>
          ) : null,
        ),
      )}
    </h1>
  );
}

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduce;
}

function useLiteConnection() {
  const [lite, setLite] = useState(false);
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (!connection) return;
    const update = () => setLite(Boolean(connection.saveData) || connection.effectiveType === "slow-2g" || connection.effectiveType === "2g");
    update();
    return;
  }, []);
  return lite;
}

/**
 * The signed-in stage. An eagerly preloaded poster paints immediately; the muted loop is
 * only mounted once the browser is idle, the tab is awake, the section is on
 * screen and the connection can afford it. One video exists at a time, and the
 * couple can hold a still or change the mood without a network round-trip.
 */
export function HomeHero({ chapter, day, verse, names, since, partnerFirst, unread, startedOn, serverNow, seed }: Props) {
  const [initial] = useState(() => homeSceneFor(seed));
  const [index, setIndex] = useState(initial);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [allowVideo, setAllowVideo] = useState(false);
  const [inView, setInView] = useState(true);
  const [hidden, setHidden] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const lite = useLiteConnection();
  const scene = HOME_SCENES[index];

  useEffect(() => {
    const element = stageRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05, rootMargin: "12% 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    let timeout = 0;
    let idle = 0;
    const wake = () => setAllowVideo(true);
    type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const win = window as IdleWindow;
    if (typeof win.requestIdleCallback === "function") idle = win.requestIdleCallback(wake, { timeout: 900 });
    else timeout = window.setTimeout(wake, 500);
    return () => {
      if (idle && typeof win.cancelIdleCallback === "function") win.cancelIdleCallback(idle);
      if (timeout) window.clearTimeout(timeout);
    };
  }, []);

  // Keep the element mounted while paused so resuming continues where it stopped;
  // only release it when the tab sleeps, the stage scrolls away, or reduced data.
  const showVideo = allowVideo && !reduce && !lite && !failed && inView && !hidden;
  const live = showVideo && !paused;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    if (live) void video.play().catch(() => {});
    else video.pause();
  }, [live, index, showVideo]);

  const choose = (next: number) => {
    setIndex(next);
    setPaused(false);
    setFailed(false);
  };
  const step = () => choose((index + 1) % HOME_SCENES.length);

  return (
    <section className="home-hero px-2.5 pt-2.5 sm:px-4 sm:pt-4" aria-labelledby="home-verse">
      <div ref={stageRef} className="stage hero-stage mx-auto max-w-[1400px] rounded-[28px] sm:rounded-[36px]">
        <div className="hero-reel" aria-hidden="true">
          <Image
            key={`${scene.id}-poster`}
            src={scene.poster}
            alt=""
            fill
            preload={index === initial}
            sizes="(min-width: 1400px) 1400px, 100vw"
            className="hero-reel-poster"
          />
          {showVideo && (
            <video
              key={`${scene.id}-video`}
              ref={videoRef}
              src={scene.src}
              poster={scene.poster}
              className="hero-reel-video"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              tabIndex={-1}
              disablePictureInPicture
              onError={() => setFailed(true)}
            />
          )}
          <div className="hero-reel-scrim" />
          <div className="hero-reel-vignette" />
        </div>

        <div className="relative z-[3] mx-auto max-w-6xl px-5 sm:px-10">
          <div className="flex items-start justify-between gap-4 pt-5 sm:pt-7">
            <p className="eyebrow-lux fade-late whitespace-nowrap" style={{ "--d": "0ms" } as CSSProperties}>
              <span className="max-sm:hidden">{BRAND.name}</span>
              {chapter ? <span className="max-sm:hidden"> Â· {chapter}</span> : null}
              <span className="sm:hidden">{chapter ?? BRAND.name}</span>
            </p>
            {day && (
              <p className="fade-late whitespace-nowrap text-[0.64rem] uppercase tracking-[0.22em] text-white/55 sm:text-[0.7rem] sm:tracking-[0.28em]" style={{ "--d": "100ms" } as CSSProperties}>
                {day}
              </p>
            )}
          </div>

          <div className="mx-auto flex max-w-3xl flex-col items-center pb-8 pt-10 text-center sm:pb-12 sm:pt-14 lg:pt-16">
            <div id="home-verse">
              <Verse parts={verse} />
            </div>
            <div className="fade-late mt-6 flex items-center justify-center gap-4" style={{ "--d": "1100ms" } as CSSProperties}>
              <span className="rule-gold w-14" aria-hidden />
              <p className="text-[0.72rem] uppercase tracking-[0.3em] text-white/60">
                {names}
                {since && <span className="hidden sm:inline"> Â· since {since}</span>}
              </p>
            </div>
            <div className="fade-late mt-7 flex flex-wrap items-center justify-center gap-3" style={{ "--d": "1300ms" } as CSSProperties}>
              <Link href="/story#add" className="btn-gold">
                <IconHeart size={17} /> Write today&apos;s page
              </Link>
              {partnerFirst ? (
                <Link href="/together/chat" className="btn-glass">
                  <IconMessage size={17} /> Message {partnerFirst}
                  {unread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-emerald-500 px-1.5 text-[0.65rem] font-bold leading-5 text-white">{unread}</span>}
                </Link>
              ) : (
                <Link href="/settings#invite" className="btn-glass">
                  <IconHeart size={17} /> Invite your partner
                </Link>
              )}
              <Link href="/story" className="group inline-flex items-center gap-1.5 px-2 py-2 text-sm text-white/70 transition hover:text-white">
                Our story <IconArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="border-t border-white/10 py-6 sm:py-8">
            {startedOn ? (
              <div className="fade-late" style={{ "--d": "1500ms" } as CSSProperties}>
                <p className="mb-6 text-center text-[0.66rem] uppercase tracking-[0.34em] text-white/45">Walking this road together for</p>
                <div className="mx-auto max-w-2xl">
                  <JourneyClock startedOn={startedOn} serverNow={serverNow} />
                </div>
              </div>
            ) : (
              <Link href="/settings#us" className="group flex items-center justify-center gap-2 text-sm text-white/70 hover:text-white">
                Tell us the day your journey began, and we&apos;ll count every moment since <IconArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            )}

            <div className="hero-scene-dock fade-late" style={{ "--d": "1750ms" } as CSSProperties}>
              <span className="hero-scene-dot-mark" aria-hidden />
              <p className="hero-scene-meta">
                <span className="hero-scene-kicker">{reduce || lite || failed ? "Still" : scene.label}</span>
                <span className="hero-scene-title">{scene.title}</span>
              </p>
              <div className="hero-scene-dots" role="group" aria-label="Backdrop mood">
                {HOME_SCENES.map((item, position) => (
                  <button
                    key={item.id}
                    type="button"
                    className="hero-scene-dot"
                    aria-label={`Show ${item.title}`}
                    aria-pressed={position === index}
                    onClick={() => choose(position)}
                  >
                    <span aria-hidden />
                  </button>
                ))}
              </div>
              {!reduce && !lite && !failed && (
                <div className="hero-scene-transport">
                  <button type="button" onClick={() => setPaused((current) => !current)} aria-label={paused ? "Play the moving backdrop" : "Pause the moving backdrop"} aria-pressed={paused}>
                    {paused ? <IconPlay size={13} /> : <IconPause size={13} />}
                  </button>
                  <button type="button" onClick={step} aria-label="Next backdrop">
                    <IconArrowRight size={13} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
