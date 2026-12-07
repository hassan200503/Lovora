"use client";

import { useEffect, useRef, useState } from "react";
import { QUOTE_SCENES } from "./scenes";
import { useSceneRotation } from "./use-scene-rotation";
import { VideoBackdrop } from "./video-backdrop";

const QUOTES = [
  {
    text: "Whatever our souls are made of, his and mine are the same.",
    author: "Emily Brontë",
    work: "Wuthering Heights",
  },
  {
    text: "You must allow me to tell you how ardently I admire and love you.",
    author: "Jane Austen",
    work: "Pride and Prejudice",
  },
  {
    text: "We loved with a love that was more than love.",
    author: "Edgar Allan Poe",
    work: "Annabel Lee",
  },
  {
    text: "Love alters not with his brief hours and weeks, but bears it out even to the edge of doom.",
    author: "William Shakespeare",
    work: "Sonnet 116",
  },
] as const;

const QUOTE_MS = 9_500;

export function QuoteStage() {
  const stageRef = useRef<HTMLElement>(null);
  const { index, playing } = useSceneRotation(QUOTE_SCENES.length, { interval: 16_000, stageRef });
  const [quote, setQuote] = useState(0);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reduce) return;
    const timer = window.setTimeout(() => setQuote((current) => (current + 1) % QUOTES.length), QUOTE_MS);
    return () => window.clearTimeout(timer);
  }, [quote, reduce]);

  const current = QUOTES[quote];
  const scene = QUOTE_SCENES[index];

  return (
    <section ref={stageRef} className="lp-quote" aria-labelledby="lp-quote-title">
      <VideoBackdrop
        scenes={QUOTE_SCENES}
        index={index}
        playing={playing}
        className="lp-quote-backdrop"
      />
      <div className="lp-quote-veil" aria-hidden />
      <div className="lp-quote-grain" aria-hidden />

      <div className="lp-container lp-quote-inner">
        <h2 id="lp-quote-title" className="lp-eyebrow lp-eyebrow-center">
          <span className="lp-eyebrow-rule" aria-hidden />
          The words we keep
          <span className="lp-eyebrow-rule" aria-hidden />
        </h2>

        <blockquote key={quote} className="lp-quote-body">
          <p>&ldquo;{current.text}&rdquo;</p>
          <footer>
            <span className="lp-quote-author">{current.author}</span>
            <span className="lp-quote-work">{current.work}</span>
          </footer>
        </blockquote>

        <div className="lp-quote-dots" role="group" aria-label="Choose a passage">
          {QUOTES.map((item, position) => (
            <button
              key={item.author}
              type="button"
              className={`lp-quote-dot ${position === quote ? "is-active" : ""}`}
              aria-pressed={position === quote}
              aria-label={`Passage ${position + 1}, ${item.author}`}
              onClick={() => setQuote(position)}
            >
              <span />
            </button>
          ))}
        </div>
      </div>

      <p className="lp-mono lp-quote-credit">
        Filmed for Lovora · {scene.title}, {scene.label.replace(/^0\d · /, "")}
      </p>
    </section>
  );
}
