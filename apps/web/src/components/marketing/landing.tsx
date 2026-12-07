import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@lovora/domain";
import {
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconBell,
  IconCheck,
  IconEyeOff,
  IconFilm,
  IconFlask,
  IconHeart,
  IconHeartFilled,
  IconHome,
  IconImage,
  IconLink,
  IconLock,
  IconMessage,
  IconMic,
  IconPhone,
  IconPhoneOff,
  IconPlay,
  IconPlus,
  IconUsers,
  IconVideo,
  Monogram,
} from "@/components/icons";
import { HeroStage } from "./hero-stage";
import { JourneyCounter } from "./journey-counter";
import { MarketingNav } from "./marketing-nav";
import { QuoteStage } from "./quote-stage";
import { ReelStage } from "./reel-stage";
import { RevealRoot } from "./reveal";

const STARTED_ON = "2019-06-14T18:30:00Z";
const STARTED_MS = Date.parse(STARTED_ON);
const DAY_MS = 86_400_000;

const PRIVACY = [
  {
    Icon: IconUsers,
    title: "Two seats, enforced.",
    copy: "No discovery, no matching, no groups. A world belongs to exactly two people.",
  },
  {
    Icon: IconEyeOff,
    title: "No feed. No followers. No ads.",
    copy: "There is no audience to perform for, and nothing to sell to one.",
  },
  {
    Icon: IconLink,
    title: "Signed media, scoped storage.",
    copy: "Every file lives under your world’s path and is served through short-lived links.",
  },
  {
    Icon: IconBell,
    title: "Previews that give nothing away.",
    copy: "Notifications can hide what was said until you choose to open them.",
  },
  {
    Icon: IconArrowDownLeft,
    title: "Yours to leave with.",
    copy: "Export or delete your data from inside the app. Leaving is a first-class flow, not a support ticket.",
  },
  {
    Icon: IconLock,
    title: "18+ only.",
    copy: "Nothing here is designed for minors, and nothing is shared with an audience.",
  },
] as const;

const STEPS = [
  {
    n: "01",
    title: "Create your world",
    copy: "Name it, choose your colours, and set the day it all began.",
  },
  {
    n: "02",
    title: "Invite the one",
    copy: "One private seat for your partner. No search, no suggestions, no strangers.",
  },
  {
    n: "03",
    title: "Step inside",
    copy: "Talk, call, watch, remember. The world fills up from there.",
  },
] as const;

const FAQS = [
  {
    q: "Is Lovora a social network?",
    a: "No. There is no public feed, no followers and no discovery. A world has exactly two seats, and nobody can request to join it.",
  },
  {
    q: "Can anyone else see our messages or photos?",
    a: "No. Access is scoped to your world and derived from your signed-in session. Media is served through signed links, and there is no public profile to stumble into.",
  },
  {
    q: "Do you show ads or sell data?",
    a: "No ads, no data sale, no cross-site tracking. If paid features arrive, they will be a choice — never advertising.",
  },
  {
    q: "What can we do together?",
    a: "Message and call, watch and listen in sync, keep a gallery and a story, answer a daily question, and research things you are curious about.",
  },
  {
    q: "What happens if we break up?",
    a: "Either partner can leave. You can export or delete your data from inside the app, and leaving is a first-class flow, not a support ticket.",
  },
  {
    q: "How much does it cost?",
    a: "Lovora is free to begin while billing is closed. No card is required, and nothing on this page charges you.",
  },
  {
    q: "Is it on my phone?",
    a: "Lovora is a web app today, built to work beautifully on your phone. Native iOS and Android apps are on the roadmap.",
  },
] as const;

const MANIFESTO = [
  "Two seats. One world.",
  "No feed",
  "No followers",
  "No ads",
  "No strangers",
  "Built for exactly two",
  "Private by architecture",
] as const;

const WAVE = [6, 12, 18, 9, 16, 22, 10, 14, 7, 19, 12, 5, 15, 9, 20, 8];

function Manifesto() {
  return (
    <div className="lp-manifesto" aria-hidden="true">
      <div className="lp-manifesto-track">
        {[0, 1].map((group) => (
          <div key={group} className="lp-manifesto-group">
            {MANIFESTO.map((item) => (
              <span key={item} className="lp-manifesto-item">
                {item}
                <i />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionHead({
  id,
  n,
  eyebrow,
  title,
  copy,
}: {
  id: string;
  n: string;
  eyebrow: string;
  title: React.ReactNode;
  copy?: string;
}) {
  return (
    <div className="lp-section-head" data-reveal>
      <p className="lp-eyebrow">
        <span className="lp-section-n">{n}</span>
        {eyebrow}
      </p>
      <h2 id={id} className="lp-h2">
        {title}
      </h2>
      {copy && <p className="lp-lede">{copy}</p>}
    </div>
  );
}

function FeatureCard({
  n,
  Icon,
  title,
  copy,
  className,
  children,
}: {
  n: string;
  Icon: (props: { size?: number; className?: string }) => React.ReactNode;
  title: React.ReactNode;
  copy: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <article className={`lp-card ${className ?? ""}`} data-reveal>
      <div className="lp-card-top">
        <span className="lp-card-icon" aria-hidden>
          <Icon size={17} />
        </span>
        <span className="lp-card-num">{n}</span>
      </div>
      <h3 className="lp-h3">{title}</h3>
      <p className="lp-card-copy">{copy}</p>
      <div className="lp-card-visual">{children}</div>
    </article>
  );
}

function ChatMock() {
  return (
    <div className="lp-chat" aria-hidden="true">
      <div className="lp-bubble lp-bubble-theirs">
        <p>I found the place with the terrible espresso.</p>
        <span>Sam · 09:12</span>
      </div>
      <div className="lp-bubble lp-bubble-mine">
        <p>Terrible espresso is our love language.</p>
        <span>Alex · 09:13 · Read</span>
      </div>
      <div className="lp-voice-row">
        <span className="lp-voice-play">
          <IconPlay size={10} />
        </span>
        <span className="lp-wave">
          {WAVE.map((height, index) => (
            <i key={index} style={{ height }} />
          ))}
        </span>
        <span className="lp-mono">0:14</span>
        <span className="lp-voice-heart">
          <IconHeartFilled size={11} />
        </span>
      </div>
    </div>
  );
}

function CallMock() {
  return (
    <div className="lp-call" aria-hidden="true">
      <div className="lp-call-avatars">
        <span>A</span>
        <span>S</span>
      </div>
      <p className="lp-mono lp-call-status">In call · 00:42:16</p>
      <div className="lp-call-wave">
        {WAVE.slice(0, 12).map((height, index) => (
          <i key={index} style={{ height }} />
        ))}
      </div>
      <div className="lp-call-controls">
        <span>
          <IconMic size={13} />
        </span>
        <span>
          <IconVideo size={13} />
        </span>
        <span className="is-end">
          <IconPhoneOff size={13} />
        </span>
      </div>
    </div>
  );
}

function RoomMock() {
  return (
    <div className="lp-room" aria-hidden="true">
      <Image
        src="/media/loops/first-dance.jpg"
        alt=""
        fill
        sizes="(max-width: 1024px) 100vw, 40vw"
        className="lp-room-img"
      />
      <div className="lp-room-scrim" />
      <span className="lp-sync">
        <IconCheck size={11} /> In sync · 0.04s
      </span>
      <span className="lp-room-play">
        <IconPlay size={16} />
      </span>
      <div className="lp-room-bottom">
        <p className="lp-room-title">Pride &amp; Prejudice</p>
        <div className="lp-room-bar">
          <span />
        </div>
      </div>
    </div>
  );
}

function GalleryMock() {
  return (
    <div className="lp-gallery" aria-hidden="true">
      <div className="lp-gallery-lead">
        <Image
          src="/media/loops/rain-heart.jpg"
          alt=""
          fill
          sizes="(max-width: 1024px) 50vw, 18vw"
          className="lp-gallery-img"
        />
        <span className="lp-gallery-cap">A rainy Tuesday</span>
      </div>
      <div>
        <Image
          src="/media/loops/lavender-field.jpg"
          alt=""
          fill
          sizes="(max-width: 1024px) 25vw, 10vw"
          className="lp-gallery-img"
        />
      </div>
      <div>
        <Image
          src="/media/loops/hands.jpg"
          alt=""
          fill
          sizes="(max-width: 1024px) 25vw, 10vw"
          className="lp-gallery-img"
        />
      </div>
    </div>
  );
}

function QuestionMock() {
  return (
    <div className="lp-question" aria-hidden="true">
      <p className="lp-mono">Today’s question</p>
      <p className="lp-question-text">What is one ordinary thing about us you hope never changes?</p>
      <div className="lp-answer-pills">
        <span className="is-mine">The way you make tea</span>
        <span className="is-theirs">Sunday mornings, nowhere to be</span>
      </div>
      <p className="lp-mono lp-question-note">
        <IconLock size={10} /> Revealed to both of you
      </p>
    </div>
  );
}

function ResearchMock() {
  return (
    <div className="lp-research" aria-hidden="true">
      <div className="lp-research-top">
        <p className="lp-mono">Research · cited</p>
        <IconFlask size={14} className="lp-research-icon" />
      </div>
      <p className="lp-research-q">What does the research say about long-distance couples?</p>
      <div className="lp-source">
        <span>01</span>
        <p>Journal of Social and Personal Relationships</p>
      </div>
      <div className="lp-source">
        <span>02</span>
        <p>Communication Research</p>
      </div>
      <p className="lp-research-note">Read the source, keep the idea, learn it together.</p>
    </div>
  );
}

function StoryMock() {
  const rows = [
    ["12 Oct", "A memory from the coast", "The wind took the umbrella."],
    ["04 Aug", "Watched together", "Pride & Prejudice, 2005."],
    ["14 Jun", "Five years", "Dinner on the rooftop."],
  ] as const;
  return (
    <ol className="lp-story" aria-hidden="true">
      {rows.map(([date, title, copy]) => (
        <li key={title}>
          <span className="lp-story-dot" />
          <span className="lp-mono lp-story-date">{date}</span>
          <span className="lp-story-copy">
            <span className="lp-story-title">{title}</span>
            <span className="lp-story-detail">{copy}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Features() {
  return (
    <section id="world" className="lp-section scroll-mt-24" aria-labelledby="lp-world-title">
      <div className="lp-container">
        <SectionHead
          id="lp-world-title"
          n="01"
          eyebrow="The world"
          title={
            <>
              The whole of us, <em>in one place.</em>
            </>
          }
          copy="Most apps give you a chat. Lovora gives you a home: the conversation, the call, the film, the photo, the question, the memory — kept together and kept private."
        />

        <div className="lp-bento">
          <FeatureCard
            n="01 / Messages"
            Icon={IconMessage}
            title="Said, and kept."
            copy="Text, voice notes, photos, reactions and replies. Delivery and read state, with previews that never give the words away."
            className="lg:col-span-7"
          >
            <ChatMock />
          </FeatureCard>

          <FeatureCard
            n="02 / Calls"
            Icon={IconPhone}
            title="The same room, wherever you are."
            copy="Voice and video that ring on both phones, with presence you choose to share."
            className="lg:col-span-5"
          >
            <CallMock />
          </FeatureCard>

          <FeatureCard
            n="03 / Together"
            Icon={IconFilm}
            title="Press play at the same moment."
            copy="Watch YouTube, listen to a podcast or share something you made. Playback stays in sync to the second."
            className="lg:col-span-5"
          >
            <RoomMock />
          </FeatureCard>

          <FeatureCard
            n="04 / Gallery"
            Icon={IconImage}
            title="A home for the ordinary."
            copy="Photos, videos and songs in one private gallery, with albums and memories that surface again."
            className="lg:col-span-3"
          >
            <GalleryMock />
          </FeatureCard>

          <FeatureCard
            n="05 / Ritual"
            Icon={IconHeart}
            title="A small ritual that becomes a story."
            copy="One question a day, answered privately, revealed only when you are both ready."
            className="lg:col-span-4"
          >
            <QuestionMock />
          </FeatureCard>

          <FeatureCard
            n="06 / Curious"
            Icon={IconFlask}
            title="Grow together, not just side by side."
            copy="Real sources, shared discoveries, and research you can read, cite and learn from."
            className="lg:col-span-7"
          >
            <ResearchMock />
          </FeatureCard>

          <FeatureCard
            n="07 / Story"
            Icon={IconHeart}
            title="Every step, remembered."
            copy="Milestones, ordinary Tuesdays, plans and discoveries — a timeline only the two of you can read."
            className="lg:col-span-5"
          >
            <StoryMock />
          </FeatureCard>
        </div>
      </div>
    </section>
  );
}

function ProductWindow({ now }: { now: number }) {
  const elapsedDays = Math.max(0, Math.floor((now - STARTED_MS) / DAY_MS));
  const nextTogether = new Date(now + 12 * DAY_MS).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  const year = new Date(now).getUTCFullYear();
  const anniversary = Date.UTC(year, 5, 14) >= now ? Date.UTC(year, 5, 14) : Date.UTC(year + 1, 5, 14);
  const daysToAnniversary = Math.ceil((anniversary - now) / DAY_MS);
  const anniversaryYears = new Date(anniversary).getUTCFullYear() - new Date(STARTED_MS).getUTCFullYear();

  return (
    <div className="lp-window">
      <div className="lp-window-bar">
        <span className="lp-dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="lp-window-title">
          <IconLock size={10} /> our-world · private
        </span>
        <span className="lp-mono">20:41</span>
      </div>
      <div className="lp-window-body">
        <aside className="lp-rail" aria-hidden="true">
          <span className="is-active">
            <IconHome size={16} />
          </span>
          <span>
            <IconMessage size={16} />
          </span>
          <span>
            <IconPhone size={16} />
          </span>
          <span>
            <IconFilm size={16} />
          </span>
          <span>
            <IconImage size={16} />
          </span>
          <span>
            <IconHeart size={16} />
          </span>
        </aside>
        <div className="lp-window-main">
          <div className="lp-window-head">
            <p className="lp-eyebrow">Chapter V</p>
            <p className="lp-mono">Day {elapsedDays.toLocaleString("en")} of forever</p>
          </div>
          <p className="lp-window-verse">Whatever the weather, we walk this road as one.</p>
          <div className="lp-window-grid">
            <div className="lp-window-card">
              <p className="lp-mono">Together again</p>
              <p className="lp-window-num">
                12 <span>days</span>
              </p>
              <p className="lp-window-sub">{nextTogether}</p>
            </div>
            <div className="lp-window-card">
              <p className="lp-mono">Next anniversary</p>
              <p className="lp-window-num">
                {daysToAnniversary} <span>days</span>
              </p>
              <p className="lp-window-sub">14 June · {anniversaryYears} years</p>
            </div>
            <div className="lp-window-card lp-window-question">
              <p className="lp-mono">Today’s question</p>
              <p className="lp-window-q">What is one ordinary thing about us you hope never changes?</p>
              <div className="lp-window-pills">
                <span className="lp-answer-pill">Sam answered</span>
                <span className="lp-mono">Waiting for you</span>
              </div>
            </div>
          </div>
          <div className="lp-window-list">
            <p className="lp-mono">From our journey</p>
            {[
              { Icon: IconHeart, label: "A memory from the coast", date: "12 Oct" },
              { Icon: IconFilm, label: "Watched: Pride & Prejudice", date: "04 Aug" },
              { Icon: IconMessage, label: "A conversation worth keeping", date: "28 Jul" },
            ].map(({ Icon, label, date }) => (
              <div key={label} className="lp-window-row">
                <span className="lp-window-row-icon">
                  <Icon size={12} />
                </span>
                <span className="lp-window-row-label">{label}</span>
                <span className="lp-mono">{date}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Inside({ now }: { now: number }) {
  return (
    <section id="inside" className="lp-section scroll-mt-24" aria-labelledby="lp-inside-title">
      <div className="lp-container">
        <SectionHead
          id="lp-inside-title"
          n="02"
          eyebrow="Inside"
          title={
            <>
              A home, <em>not a feed.</em>
            </>
          }
          copy="No timeline to perform for. Open it and the first thing you see is the life you are actually living: the day you began, the next time you’ll be together, and the question waiting for both of you."
        />
        <div className="lp-window-wrap" data-reveal>
          <div className="lp-window-glow" aria-hidden />
          <ProductWindow now={now} />
        </div>
        <p className="lp-caption">An illustration of the Lovora home. Names and dates are fictional.</p>
      </div>
    </section>
  );
}

function Cinema() {
  return (
    <section id="cinema" className="lp-section lp-section-reel scroll-mt-24" aria-labelledby="lp-cinema-title">
      <div className="lp-container">
        <div className="lp-section-head lp-section-head-row" data-reveal>
          <div>
            <p className="lp-eyebrow">
              <span className="lp-section-n">03</span>
              The reel
            </p>
            <h2 id="lp-cinema-title" className="lp-h2">
              Love, <em>in motion.</em>
            </h2>
            <p className="lp-lede">
              A rotating reel of the feeling we build for: rain, trains, ballrooms and rooftops. No faces, no audience — just the moments that stay.
            </p>
          </div>
          <Link href="/welcome" className="lp-text-link">
            Bring the cinema home <IconArrowRight size={14} />
          </Link>
        </div>

        <div className="lp-reel-shell" data-reveal>
          <ReelStage />
        </div>
        <p className="lp-credit">Footage courtesy of Mixkit. Stills and scenes from the Lovora reel.</p>
      </div>
    </section>
  );
}

function Statement() {
  return (
    <section className="lp-statement-band" aria-label="No audience">
      <Image src="/media/loops/street-walk.jpg" alt="" fill sizes="100vw" className="lp-statement-img" />
      <div className="lp-statement-veil" aria-hidden />
      <div className="lp-container lp-statement-inner" data-reveal>
        <p className="lp-statement">
          <span className="lp-outline">No followers.</span> <span className="lp-outline">No likes.</span>{" "}
          <span className="lp-outline">No strangers.</span> <span className="lp-outline">No algorithm.</span>
        </p>
        <p className="lp-statement-end">
          Only <em>the two of you.</em>
        </p>
        <p className="lp-lede">
          Love is not a performance metric. Lovora has no public feed, no follower counts, and no streaks that punish you for living. Just a quiet place to be
          together.
        </p>
      </div>
    </section>
  );
}

function VaultPanel() {
  return (
    <div className="lp-vault">
      <div className="lp-vault-top">
        <p className="lp-mono">Access · our world</p>
        <span className="lp-card-icon" aria-hidden>
          <IconLock size={14} />
        </span>
      </div>
      <div className="lp-keys" aria-hidden="true">
        <span className="lp-key">
          <span>A</span> Alex
        </span>
        <span className="lp-key-line" />
        <span className="lp-key">
          <span>S</span> Sam
        </span>
      </div>
      <p className="lp-vault-num">Zero</p>
      <p className="lp-vault-caption">strangers with a key</p>
      <ul className="lp-vault-list">
        {["Every record scoped to your world", "Every file served by signed link", "No public profile, no discovery"].map((item) => (
          <li key={item}>
            <IconCheck size={12} className="lp-vault-check" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Privacy() {
  return (
    <section id="privacy" className="lp-section scroll-mt-24" aria-labelledby="lp-privacy-title">
      <div className="lp-container lp-privacy-grid">
        <div className="lp-privacy-intro">
          <SectionHead
            id="lp-privacy-title"
            n="04"
            eyebrow="Privacy"
            title={
              <>
                What you share here is not content. <em>It is your life.</em>
              </>
            }
            copy="Lovora is built for two seats, not two million followers. Access comes from your session, every record is scoped to your world, and media is served through signed links. There is no public profile to stumble into."
          />
          <p className="lp-privacy-quote">Privacy is an architecture decision, not a setting.</p>
        </div>

        <div>
          <ul className="lp-privacy-list">
            {PRIVACY.map(({ Icon, title, copy }) => (
              <li key={title} data-reveal>
                <span className="lp-card-icon" aria-hidden>
                  <Icon size={16} />
                </span>
                <span>
                  <span className="lp-privacy-title">{title}</span>
                  <span className="lp-privacy-copy">{copy}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="lp-vault-wrap" data-reveal>
            <VaultPanel />
          </div>
        </div>
      </div>
    </section>
  );
}

function Rituals({ now }: { now: number }) {
  return (
    <section id="rituals" className="lp-section scroll-mt-24" aria-labelledby="lp-rituals-title">
      <div className="lp-container">
        <SectionHead
          id="lp-rituals-title"
          n="05"
          eyebrow="The rituals"
          title={
            <>
              The small things <em>that become the story.</em>
            </>
          }
          copy="No streaks. No pressure. Just a rhythm that belongs to you."
        />

        <div className="lp-rituals">
          <article className="lp-card lp-ritual-card" data-reveal>
            <p className="lp-mono">The journey clock</p>
            <h3 className="lp-h3">Every second, kept.</h3>
            <div className="lp-card-visual">
              <JourneyCounter startedOn={STARTED_ON} now={now} names="Alex & Sam" />
            </div>
          </article>

          <article className="lp-card lp-ritual-card" data-reveal>
            <p className="lp-mono">The daily question</p>
            <h3 className="lp-h3">A question worth answering.</h3>
            <div className="lp-card-visual">
              <QuestionMock />
            </div>
          </article>

          <article className="lp-card lp-ritual-card" data-reveal>
            <p className="lp-mono">This week</p>
            <h3 className="lp-h3">A life, not a feed.</h3>
            <div className="lp-card-visual">
              <div className="lp-digest" aria-hidden="true">
                {[
                  ["Mon", "Sam added a photo from the coast"],
                  ["Wed", "You watched Pride & Prejudice together"],
                  ["Fri", "A new question, answered by both"],
                ].map(([day, text]) => (
                  <div key={day} className="lp-digest-row">
                    <span className="lp-mono lp-digest-day">{day}</span>
                    <span className="lp-digest-dot" />
                    <span className="lp-digest-text">{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function Begin() {
  return (
    <section id="begin" className="lp-section scroll-mt-24" aria-labelledby="lp-begin-title">
      <div className="lp-container">
        <SectionHead
          id="lp-begin-title"
          n="06"
          eyebrow="Begin"
          title={
            <>
              Two minutes. <em>One other person.</em>
            </>
          }
          copy="A private world is not something you join. It is something the two of you make."
        />
        <ol className="lp-steps">
          {STEPS.map(({ n, title, copy }) => (
            <li key={n} data-reveal>
              <span className="lp-step-num">{n}</span>
              <h3 className="lp-h3">{title}</h3>
              <p>{copy}</p>
            </li>
          ))}
        </ol>
        <div className="lp-actions" data-reveal>
          <Link href="/welcome" className="btn-gold">
            Create your world <IconArrowRight size={16} />
          </Link>
          <Link href="/login" className="btn-glass">
            I already have one
          </Link>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="questions" className="lp-section scroll-mt-24" aria-labelledby="lp-faq-title">
      <div className="lp-container lp-faq-grid">
        <div className="lp-faq-intro">
          <SectionHead
            id="lp-faq-title"
            n="07"
            eyebrow="Questions"
            title={
              <>
                Before you <em>begin.</em>
              </>
            }
            copy="The honest answers to the things people ask first."
          />
        </div>
        <div className="lp-faq" data-reveal>
          {FAQS.map(({ q, a }) => (
            <details key={q}>
              <summary>
                {q}
                <span className="lp-plus" aria-hidden>
                  <IconPlus size={18} />
                </span>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="lp-final" aria-labelledby="lp-final-title">
      <Image src="/media/loops/rain-heart.jpg" alt="" fill sizes="100vw" className="lp-final-img" />
      <div className="lp-final-veil" aria-hidden />
      <div className="lp-container lp-final-inner" data-reveal>
        <p className="lp-eyebrow lp-eyebrow-center">
          <span className="lp-eyebrow-rule" aria-hidden />
          Begin
          <span className="lp-eyebrow-rule" aria-hidden />
        </p>
        <h2 id="lp-final-title" className="lp-h2">
          Whatever the weather, <em>we walk this road as one.</em>
        </h2>
        <p className="lp-lede">Begin your private world today. It takes two minutes and one other person.</p>
        <div className="lp-final-actions">
          <Link href="/welcome" className="btn-gold">
            Create your world <IconArrowRight size={16} />
          </Link>
          <Link href="/login" className="btn-glass">
            Sign in
          </Link>
        </div>
        <p className="lp-mono lp-final-note">No card · No ads · No audience · 18+ only</p>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="lp-footer">
      <div className="lp-container">
        <div className="lp-footer-grid">
          <div>
            <div className="lp-footer-brand">
              <Monogram size={34} />
              <span className="lp-footer-lockup">
                <span className="lp-footer-word">LOVORA</span>
                <span className="lp-mono lp-footer-tagline">{BRAND.tagline}</span>
              </span>
            </div>
            <p className="lp-footer-copy">
              One private place for the conversation, the call, the film, the photo and the story. Built for two, and no one else.
            </p>
            <p className="lp-mono lp-footer-meta">No ads · No feed · No followers · 18+</p>
          </div>

          <nav aria-label="Explore">
            <p className="lp-footer-head">Explore</p>
            <ul className="lp-footer-links">
              {[
                ["The world", "#world"],
                ["Inside", "#inside"],
                ["The reel", "#cinema"],
                ["Privacy", "#privacy"],
                ["Rituals", "#rituals"],
                ["Questions", "#questions"],
              ].map(([label, href]) => (
                <li key={href}>
                  <a href={href}>{label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Begin">
            <p className="lp-footer-head">Begin</p>
            <ul className="lp-footer-links">
              <li>
                <Link href="/welcome">Create your world</Link>
              </li>
              <li>
                <Link href="/login">Sign in</Link>
              </li>
              <li>
                <Link href="/recover">Recover an account</Link>
              </li>
              <li>
                <Link href="/couples">For couples</Link>
              </li>
            </ul>
            <a href="#top" className="lp-text-link lp-footer-top">
              Back to the top <IconArrowUpRight size={13} />
            </a>
          </nav>
        </div>

        <p className="lp-footer-watermark" aria-hidden="true">
          Lovora
        </p>

        <div className="lp-footer-legal">
          <p>© 2026 {BRAND.name}. Made for two.</p>
          <p>
            Cinematic footage courtesy of Mixkit. Names and dates in illustrations are fictional. {BRAND.name} is a private space for adults and is not
            affiliated with any film shown.
          </p>
        </div>
      </div>
    </footer>
  );
}

export function LandingPage({ now }: { now: number }) {
  return (
    <RevealRoot>
      <a href="#main" className="lp-skip">
        Skip to content
      </a>
      <div id="top" />
      <MarketingNav />
      <main id="main">
        <HeroStage />
        <Manifesto />
        <Features />
        <Inside now={now} />
        <Cinema />
        <Statement />
        <Privacy />
        <Rituals now={now} />
        <QuoteStage />
        <Begin />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </RevealRoot>
  );
}
