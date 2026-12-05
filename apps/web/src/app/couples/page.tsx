import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@lovora/domain";
import { IconArrowRight, IconCheck } from "@/components/icons";

export const metadata: Metadata = {
  title: "A private app for couples",
  description: `${BRAND.name} is a private app for couples — messages, calls, synced film nights, daily questions and rituals in a space only the two of you can reach. Built for long-distance pairs. No feed, no followers, no ads.`,
  alternates: { canonical: "/couples" },
  robots: { index: true, follow: true },
};

const DISTANCE = [
  {
    title: "A film night that stays in sync",
    body: "Press play and it plays for both of you, second by second — pause on your train and it pauses on theirs. Talk while you watch, or start a call right from the room.",
  },
  {
    title: "A countdown to the next time you meet",
    body: "Set the date once. It waits in your world, counting down — the honest kind of urgency, visible every day.",
  },
  {
    title: "Rituals that cross time zones",
    body: "A good-morning message, a goodnight call, a Sunday walk. Ritual reminders arrive at your hours, not at the server's.",
  },
  {
    title: "One small question a day",
    body: "The daily question gives a boring Tuesday a reason to open the app — each of you answering in your own words, side by side.",
  },
];

const INSIDE = [
  {
    title: "Messages & calls",
    body: "Chat that lands instantly, voice and video that ring on every device you are signed into — even when the app is closed.",
  },
  {
    title: "The together room",
    body: "Watch and listen in perfect sync, with the chat right there. The closest thing to sharing a couch through a screen.",
  },
  {
    title: "Gallery & memories",
    body: "Photos and the story of the two of you, kept in order — with a look back at this day in past years.",
  },
  {
    title: "Discoveries",
    body: "Ideas and questions drawn from what you are curious about, shared with you two — never with the world.",
  },
];

const PROMISES = [
  "Your world holds exactly two accounts. There is no public page and nothing to discover — no one sees anything unless they are one of the two.",
  "We do not sell data and we do not run advertising trackers. Your messages, photos and journals are never used to train AI models.",
  "Photos are stored privately: opening one requires a signed-in session in your couple.",
  "Leaving is a first-class flow — export everything or delete it from inside the app, no support ticket required.",
];

/**
 * The one honest search page: it answers "private app for couples" and "app
 * for long-distance couples" in plain words and links onward. Marketing copy
 * stays inside what the product actually does today.
 */
export default function CouplesPage() {
  return (
    <div className="lp">
      <main id="main">
        <section className="lp-hero" aria-labelledby="couples-title">
          <div className="lp-hero-glow" aria-hidden />
          <div className="lp-container relative z-10 pb-16 pt-14 sm:pb-20 sm:pt-20">
            <p className="lp-eyebrow">For couples · and for the distance</p>
            <h1 id="couples-title" className="lp-h1 mt-6 max-w-3xl text-balance">
              A private app for couples, <span className="italic text-[var(--lp-gold)]">made for the miles between you.</span>
            </h1>
            <p className="lp-lede mt-7 max-w-2xl">
              {BRAND.name} gives the two of you one private space: messages and calls, film nights that stay in sync, a
              daily question, the rituals that hold a week together, and a countdown to the next time you meet.
            </p>
            <ul className="lp-hero-list mt-8">
              {[
                "Exactly two seats — the only other account in your world is your partner's",
                "No public feed, no followers, no ads — ever",
                "Reminders land at your hours, in your time zone",
                "Export or delete everything, any time",
              ].map((item) => (
                <li key={item}>
                  <span className="lp-check" aria-hidden>
                    <IconCheck size={11} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/welcome" className="btn-gold">
                Create your world <IconArrowRight size={16} />
              </Link>
              <Link href="/login" className="btn-glass">
                Sign in
              </Link>
            </div>
            <p className="mt-4 font-mono text-[0.58rem] uppercase tracking-[0.24em] text-[var(--lp-faint)]">
              No card · Two minutes to set up · 18+ only
            </p>
          </div>
        </section>

        <section className="lp-section" aria-labelledby="couples-distance-title">
          <div className="lp-container">
            <p className="lp-eyebrow">01 · Long distance</p>
            <h2 id="couples-distance-title" className="lp-h2 mt-4 max-w-2xl text-balance">
              Made for the days apart.
            </h2>
            <p className="lp-lede mt-5 max-w-2xl">
              Lovora started from a simple question: what should an app do for two people who cannot be in the same
              room tonight? Not a feed to scroll alone — a room you enter together.
            </p>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {DISTANCE.map((d) => (
                <div key={d.title} className="rounded-2xl border border-white/10 bg-white/[0.045] p-6">
                  <h3 className="text-base font-semibold text-[var(--lp-ink)]">{d.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--lp-muted)]">{d.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section" aria-labelledby="couples-inside-title">
          <div className="lp-container">
            <p className="lp-eyebrow">02 · Inside</p>
            <h2 id="couples-inside-title" className="lp-h2 mt-4 max-w-2xl text-balance">
              Everything in one private place.
            </h2>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {INSIDE.map((f) => (
                <div key={f.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <h3 className="text-sm font-semibold text-[var(--lp-ink)]">{f.title}</h3>
                  <p className="mt-2 text-[0.82rem] leading-relaxed text-[var(--lp-muted)]">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section" aria-labelledby="couples-privacy-title">
          <div className="lp-container">
            <p className="lp-eyebrow">03 · Privacy</p>
            <h2 id="couples-privacy-title" className="lp-h2 mt-4 max-w-2xl text-balance">
              Private by design, not by settings.
            </h2>
            <ul className="mt-8 max-w-3xl space-y-4">
              {PROMISES.map((p) => (
                <li key={p} className="flex gap-3 text-sm leading-relaxed text-[var(--lp-muted)]">
                  <span className="lp-check mt-0.5 shrink-0" aria-hidden>
                    <IconCheck size={11} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-[var(--lp-muted)]">
              The full detail, in plain words:{" "}
              <Link href="/privacy" className="lp-text-link">
                read the privacy policy
              </Link>
              .
            </p>
          </div>
        </section>

        <section className="lp-section" aria-labelledby="couples-begin-title">
          <div className="lp-container pb-24 text-center">
            <h2 id="couples-begin-title" className="lp-h2 mx-auto max-w-2xl text-balance">
              Two minutes. Two people. <span className="italic text-[var(--lp-gold)]">One world.</span>
            </h2>
            <p className="lp-lede mx-auto mt-5 max-w-xl text-center">
              One of you creates the world and sends a single link. The other steps in. That is the whole invitation.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/welcome" className="btn-gold">
                Create your world <IconArrowRight size={16} />
              </Link>
              <Link href="/login" className="btn-glass">
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-container flex flex-wrap items-center justify-between gap-4 py-10">
          <p className="font-mono text-[0.56rem] uppercase tracking-[0.24em] text-[var(--lp-faint)]">
            {BRAND.name} — {BRAND.tagline}
          </p>
          <nav aria-label="Site" className="flex flex-wrap items-center gap-5 text-sm text-[var(--lp-muted)]">
            <Link href="/">Home</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/welcome" className="text-[var(--lp-gold)]">
              Create your world
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
