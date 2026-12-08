import Link from "next/link";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getCtx, type PublicPerson } from "@/lib/context";
import { BRAND } from "@lovora/domain";
import { siteUrl } from "@/lib/site-url";
import { LandingPage } from "@/components/marketing/landing";
import { TrackView } from "@/components/track-view";
import { TrackCta } from "@/components/track-cta";
import { birthdayInfo, daysUntil, onThisDay, story, together } from "@/lib/data";
import { galleryPage, recentMedia } from "@/lib/media/queries";
import { todaysQuestion } from "@/lib/together/daily";
import { unreadSummary } from "@/lib/chat/server";
import { withSchema } from "@/lib/db/client";
import { pick, pickOne, parseVerse, roman, VERSE_COOKIE, VERSES, VOW_COOKIE, VOWS } from "@/lib/journey/verses";
import { TogetherNow } from "@/components/home/together-now";
import { QuestionCard } from "@/components/home/question-card";
import { HomeHero } from "@/components/home/home-hero";
import { RememberLines } from "@/components/home/remember";
import { Starfield } from "@/components/home/sky";
import { Avatar } from "@/components/avatar";
import {
  IconArrowRight,
  IconBook,
  IconCalendar,
  IconCompass,
  IconFlask,
  IconGlobe,
  IconHeart,
  IconImage,
  IconMapPin,
  IconSparkle,
  IconStar,
  Monogram,
} from "@/components/icons";
import { personTopics, todaysDiscovery, type TrendCard } from "@/lib/trends/query";
import { TOPICS, type TopicKey } from "@/lib/trends/topics";
import { TrendCardView } from "@/components/feed/trend-card";
import { storyKindMeta } from "@/lib/story/kinds";
import { day, nowMs } from "@/lib/ui/time";

const KIND: Record<string, string> = { memory: "A memory", milestone: "A milestone", adventure: "An adventure", plan: "A plan", discovery: "A discovery" };
const STORY_ICON = { memory: IconHeart, milestone: IconStar, adventure: IconCompass, plan: IconMapPin, discovery: IconSparkle } as const;
const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;
const firstOf = (p?: { displayName: string }) => p?.displayName.split(" ")[0] ?? "";
const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const fullDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const MILESTONE_ICON = { calendar: IconCalendar, place: IconMapPin, person: IconStar } as const;
type MilestoneIcon = keyof typeof MILESTONE_ICON;

function Milestone({
  label,
  value,
  unit,
  detail,
  progress,
  world,
  href,
  icon = "calendar",
}: {
  label: string;
  value: string;
  unit?: string;
  detail: string;
  progress?: number;
  world?: string;
  href?: string;
  icon?: MilestoneIcon;
}) {
  const Icon = MILESTONE_ICON[icon];
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow-lux pt-1">{label}</p>
        <span className="home-milestone-icon" aria-hidden>
          <Icon size={15} />
        </span>
      </div>
      <p className="mt-6 flex items-baseline gap-2.5">
        <span data-world={world} className={`num-lux text-[4.2rem] ${world ? "text-accent" : ""}`}>
          {value}
        </span>
        {unit && <span className="pb-1 text-sm text-muted">{unit}</span>}
      </p>
      <p className="mt-2 max-w-[27ch] text-sm leading-relaxed text-muted">{detail}</p>
      {progress !== undefined && (
        <div className="home-milestone-progress mt-auto pt-7" aria-hidden>
          <div className="relative h-px w-full bg-line">
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-gold/35 to-gold"
              style={{ width: `${Math.max(4, Math.min(100, progress * 100))}%` }}
            />
            <span className="absolute -top-[3px] size-[7px] rounded-full bg-gold ring-4 ring-gold-soft" style={{ left: `calc(${Math.max(4, Math.min(100, progress * 100))}% - 3px)` }} />
          </div>
        </div>
      )}
      {href && (
        <span className="mt-auto inline-flex items-center gap-1.5 pt-7 text-sm font-semibold text-gold-ink">
          Set this date <IconArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      )}
    </>
  );
  return href ? (
    <Link href={href} className="home-milestone tile lift group flex flex-col p-6 sm:p-7">
      {body}
    </Link>
  ) : (
    <div className="home-milestone tile flex flex-col p-6 sm:p-7">{body}</div>
  );
}

function WorldCard({ person, topics, index }: { person: PublicPerson; topics: TopicKey[]; index: number }) {
  const first = firstOf(person);
  const line = topics.map((t) => TOPICS[t].label);
  return (
    <Link
      href={`/world/${person.slug}`}
      data-world={person.theme}
      className={`world-door tile lift group relative block overflow-hidden p-7 sm:p-10 bg-${person.theme}`}
      aria-label={`Step into ${first}'s world`}
    >
      <div className="world-door-orbit" aria-hidden />
      <span className="world-door-mark" aria-hidden>
        {String(index + 1).padStart(2, "0")}
      </span>
      <div className="relative flex min-h-[20rem] flex-col">
        <div className="flex items-center gap-3">
          <Avatar name={person.displayName} url={person.avatarUrl} theme={person.theme} size={44} />
          <div>
            <p className="eyebrow-lux">{first}&apos;s world</p>
            <p className="mt-1 text-[0.68rem] uppercase tracking-[0.2em] text-muted">A world of their own</p>
          </div>
        </div>
        <div className="mt-auto pt-14">
          <h3 className="font-lux text-[2.4rem] font-medium leading-[1.02] tracking-tight sm:text-[3rem]">{person.focus ?? person.headline ?? first}</h3>
          <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 text-sm text-muted">
            {line.map((t, i) => (
              <span key={t} className="flex items-center gap-3">
                {i > 0 && <span className="size-1 rounded-full bg-accent/50" aria-hidden />}
                {t}
              </span>
            ))}
          </p>
          <p className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-accent">
            Step into {first}&apos;s world <IconArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
          </p>
        </div>
      </div>
    </Link>
  );
}

function Today({ title, item, world }: { title: string; item: TrendCard | null; world: string }) {
  return (
    <div data-world={world} className="today-column flex min-w-0 flex-col">
      <p className="today-column-head">
        <span className="size-1.5 rounded-full bg-accent" aria-hidden />
        {title}
      </p>
      {item ? <TrendCardView item={item} /> : <p className="tile flex-1 p-6 text-sm text-muted">Nothing fresh enough yet today — sources are checked through the day.</p>}
    </div>
  );
}

function SectionHead({ eyebrow, title, action, lede }: { eyebrow: string; title: React.ReactNode; action?: React.ReactNode; lede?: React.ReactNode }) {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-gold" aria-hidden />
            <p className="eyebrow-lux">{eyebrow}</p>
          </div>
          <h2 className="font-lux mt-3 text-[2.2rem] font-medium leading-[1.05] tracking-tight sm:text-[3rem]">{title}</h2>
        </div>
        {action}
      </div>
      {lede && <p className="mt-4 max-w-2xl text-[0.95rem] leading-relaxed text-muted">{lede}</p>}
    </div>
  );
}

const LANDING_TITLE = "A private world for two";
const LANDING_DESCRIPTION =
  "Messages, calls, synced film nights, a shared gallery, memories and daily rituals — in one private place built for exactly two people. No feed, no followers, no ads.";

export async function generateMetadata(): Promise<Metadata> {
  if (await getCtx()) return {};

  return {
    metadataBase: new URL(siteUrl()),
    title: LANDING_TITLE,
    description: LANDING_DESCRIPTION,
    robots: { index: true, follow: true },
    alternates: { canonical: "/" },
    openGraph: {
      title: `${LANDING_TITLE} · ${BRAND.name}`,
      description: LANDING_DESCRIPTION,
      type: "website",
      url: "/",
      siteName: BRAND.name,
      images: [{ url: "/media/og-lovora.jpg", width: 1200, height: 630, alt: `${BRAND.name} — a private world for two` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${LANDING_TITLE} · ${BRAND.name}`,
      description: LANDING_DESCRIPTION,
      images: ["/media/og-lovora.jpg"],
    },
  };
}

export default async function Home() {
  const ctx = await getCtx();
  const serverNow = nowMs();
  if (!ctx) return (<>
      <TrackView name="landing_view" />
      <TrackCta />
      <LandingPage now={serverNow} />
    </>);

  const jar = await cookies();
  const verse = pick(VERSES, jar.get(VERSE_COOKIE)?.value);
  const vow = pick(VOWS, jar.get(VOW_COOKIE)?.value);
  const now = new Date(serverNow);
  const members = ctx.members;
  const partner = ctx.partner;
  const topicsBy = new Map(await Promise.all(members.map(async (m) => [m.id, await personTopics(m.id)] as const)));
  const mainTopic = (id: string) => topicsBy.get(id)?.find((t) => t !== "nature");
  const [memories, media, photos, memoriesToday, mine, theirs, shared, question, unread] = await Promise.all([
    story(ctx),
    recentMedia(ctx, 7).then((m) => m.filter((x) => x.thumbUrl)),
    galleryPage(ctx, { kind: "photo", limit: 18 }).then((p) => p.items.filter((x) => x.url || x.thumbUrl)),
    onThisDay(ctx, now),
    todaysDiscovery(members, { topics: mainTopic(ctx.me.id) ? [mainTopic(ctx.me.id)!] : [], seed: ctx.me.slug }),
    partner ? todaysDiscovery(members, { topics: mainTopic(partner.id) ? [mainTopic(partner.id)!] : [], seed: partner.slug }) : Promise.resolve(null),
    todaysDiscovery(members, { topics: [], seed: "together", bridge: true }),
    todaysQuestion(ctx, now),
    withSchema(() => unreadSummary(ctx)).catch(() => ({ unread: 0, latest: null })),
  ]);

  const t = together(ctx.relationship.startedOn, now);
  const meetIn = daysUntil(ctx.relationship.nextMeetOn, now);
  const birthdays = members
    .map((m) => ({ m, b: birthdayInfo(m.birthday, now) }))
    .filter((x): x is { m: PublicPerson; b: NonNullable<ReturnType<typeof birthdayInfo>> } => !!x.b)
    .sort((x, y) => x.b.days - y.b.days);
  const birthdayToday = birthdays.find((x) => x.b.days === 0);
  const names = partner ? `${firstOf(ctx.me)} & ${firstOf(partner)}` : firstOf(ctx.me);

  // A moment from the journey, different on every visit (today's anniversary of a memory comes first).
  const lived = memories.filter((r) => r.m.kind !== "plan");
  const todayMemory = memoriesToday[0] ? lived.find((r) => r.m.id === memoriesToday[0].id) : undefined;
  const moment = todayMemory
    ? ({ type: "memory", row: todayMemory, onThisDay: true } as const)
    : pickOne<{ type: "memory"; row: (typeof lived)[number]; onThisDay: false } | { type: "photo"; item: (typeof photos)[number] }>([
        ...lived.map((row) => ({ type: "memory" as const, row, onThisDay: false as const })),
        ...photos.map((item) => ({ type: "photo" as const, item })),
      ]);
  const momentPhoto = moment?.type === "photo" ? (moment.item.url ?? moment.item.thumbUrl) : moment?.row.m.photoUrl;
  const yearsAgo = todayMemory ? now.getUTCFullYear() - new Date(todayMemory.m.occurredOn).getUTCFullYear() : 0;
  const recent = memories.slice(0, 4);

  const chapter = t ? t.years + 1 : 1;
  const sinceLast = t ? 365 - t.daysToAnniversary : 0;

  return (
    <div className="home-page pb-6">
      <RememberLines cookies={{ [VERSE_COOKIE]: verse.remember, [VOW_COOKIE]: vow.remember }} />

      {/* ── THE STAGE ─────────────────────────────────────────────── */}
      <HomeHero
        chapter={t ? `Chapter ${roman(chapter)}` : null}
        day={t ? `Day ${(t.days + 1).toLocaleString("en")} of forever` : null}
        verse={parseVerse(verse.text)}
        names={names}
        since={ctx.relationship.startedOn ? fullDate(ctx.relationship.startedOn) : null}
        partnerFirst={partner ? firstOf(partner) : null}
        unread={unread.unread}
        startedOn={ctx.relationship.startedOn}
        serverNow={serverNow}
        seed={t ? t.days : now.getUTCDate()}
      />

      {/* ── THE ROAD AHEAD ────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:pt-20">
        <SectionHead
          eyebrow="The road ahead"
          title="What we're walking toward"
          lede="The dates that pull us forward, counted honestly — one sunrise at a time."
        />
        <div className="home-milestone-grid mt-8 grid gap-4">
          {meetIn !== null ? (
            <Milestone
              label="Together again"
              value={meetIn === 0 ? "Today" : String(meetIn)}
              unit={meetIn === 0 ? undefined : meetIn === 1 ? "day" : "days"}
              detail={meetIn === 0 ? "The waiting is over — you're together today." : longDate(ctx.relationship.nextMeetOn!)}
              world="us"
              icon="place"
            />
          ) : (
            <Milestone label="Together again" value="—" detail="Set the next time you'll see each other, and every day until then counts down here." href="/settings#us" icon="place" />
          )}
          {t ? (
            <Milestone
              label={`${ordinal(t.nextYears)} anniversary`}
              value={t.daysToAnniversary === 0 ? "Today" : String(t.daysToAnniversary)}
              unit={t.daysToAnniversary === 0 ? undefined : t.daysToAnniversary === 1 ? "day" : "days"}
              detail={t.daysToAnniversary === 0 ? `${t.nextYears} years of choosing each other.` : longDate(t.nextAnniversary)}
              progress={sinceLast / 365}
            />
          ) : (
            <Milestone label="Our anniversary" value="—" detail="Set the day it all began to count down to every anniversary." href="/settings#us" />
          )}
          {birthdays.map(({ m, b: bd }) => (
            <Milestone
              key={m.id}
              label={`${firstOf(m)}'s birthday`}
              value={bd.days === 0 ? "Today" : String(bd.days)}
              unit={bd.days === 0 ? undefined : bd.days === 1 ? "day" : "days"}
              detail={bd.days === 0 ? (m.id === ctx.me.id ? "Today is all about you." : "Make today unforgettable.") : longDate(bd.date)}
              progress={(365 - bd.days) / 365}
              world={m.theme}
              icon="person"
            />
          ))}
        </div>
      </section>

      {/* ── RIGHT NOW ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl space-y-5 px-4 pt-10">
        {birthdayToday && (
          <div data-world={birthdayToday.m.theme} className="stage rise relative overflow-hidden rounded-[28px] px-6 py-10 text-center">
            <Starfield count={60} />
            <Avatar name={birthdayToday.m.displayName} url={birthdayToday.m.avatarUrl} theme={birthdayToday.m.theme} size={88} ring className="relative rounded-full" />
            <p className="font-lux relative mt-5 text-4xl font-medium text-[#f7efe1] sm:text-5xl">
              Happy birthday, <span className="gold-shimmer italic">{firstOf(birthdayToday.m)}</span>
            </p>
            <p className="relative mt-3 text-white/70">
              {birthdayToday.m.id === ctx.me.id ? "Another year on the road, and you're not walking it alone." : "Another year of the person you chose to walk beside. Make it one to remember."}
            </p>
          </div>
        )}
        <TogetherNow />
        <QuestionCard q={question} />
      </section>

      {/* ── A MOMENT FROM THE JOURNEY ─────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:pt-20">
        <SectionHead
          eyebrow={todayMemory ? "On this day" : "From our journey"}
          title={todayMemory ? `${yearsAgo} year${yearsAgo === 1 ? "" : "s"} ago today` : "Every step, remembered"}
          lede={todayMemory ? "A page we wrote on this day, surfaced again." : "One moment picked from the pages we've written so far, and the latest ones beside it."}
          action={
            <Link href="/story" className="group -my-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-gold-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60">
              The whole story <IconArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          }
        />
        {!moment && recent.length === 0 && media.length === 0 ? (
          <Link href="/story#add" className="stage lift mt-9 block rounded-[28px] px-8 py-16 text-center">
            <Starfield count={50} />
            <p className="font-lux relative text-4xl text-[#f7efe1]">Our first page is waiting.</p>
            <p className="relative mx-auto mt-3 max-w-md text-white/65">The day you met, a favourite date, a photo, somewhere you both want to go. Every journey is remembered one step at a time.</p>
            <span className="btn-gold relative mt-8">
              <IconHeart size={17} /> Write the first page
            </span>
          </Link>
        ) : (
          <div className="mt-9 grid gap-4 lg:grid-cols-[1.22fr_1fr]">
            {moment && (
              <Link
                href={moment.type === "photo" ? "/gallery/all" : "/story"}
                className={`moment-card group relative flex min-h-[28rem] flex-col justify-end overflow-hidden rounded-[30px] sm:min-h-[31rem] ${momentPhoto ? "bg-night" : "stage"}`}
              >
                {momentPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed private photo
                  <img src={momentPhoto} alt="" className="absolute inset-0 size-full object-cover transition duration-[1.8s] ease-out group-hover:scale-[1.035]" />
                ) : (
                  <>
                    <div className="aurora" aria-hidden>
                      <span />
                      <span />
                      <span />
                    </div>
                    <Starfield count={70} />
                  </>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/10" aria-hidden />
                {todayMemory && <span className="moment-year" aria-hidden>{yearsAgo}</span>}
                <div className="absolute left-6 top-6 z-[2] inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3.5 py-1.5 text-[0.6rem] font-medium uppercase tracking-[0.22em] text-white/80 backdrop-blur-md sm:left-8 sm:top-8">
                  {moment.type === "memory" ? <IconStar size={12} className="text-gold-2" /> : <IconImage size={12} className="text-gold-2" />}
                  {moment.type === "memory" ? (KIND[moment.row.m.kind] ?? "A memory") : "A moment"}
                  <span className="text-white/40">·</span>
                  {day(moment.type === "memory" ? moment.row.m.occurredOn : (moment.item.takenOn ?? moment.item.createdAt))}
                </div>
                <div className="relative p-7 text-[#f7efe1] sm:p-10">
                  {moment.type === "memory" ? (
                    <>
                      <p className="font-lux max-w-[18ch] text-[2.4rem] font-medium leading-[1.02] sm:text-[3.15rem]">{moment.row.m.title}</p>
                      {(moment.row.m.body ?? moment.row.m.why) && <p className="mt-4 line-clamp-3 max-w-lg text-[0.95rem] leading-relaxed text-white/75">{moment.row.m.body ?? moment.row.m.why}</p>}
                      <p className="mt-6 flex items-center gap-2 text-[0.66rem] uppercase tracking-[0.24em] text-white/55">
                        {moment.row.m.place ? `${moment.row.m.place} · ` : ""}Kept by {firstOf({ displayName: moment.row.by })}
                        <IconArrowRight size={13} className="opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                      </p>
                    </>
                  ) : (
                    <>
                      {moment.item.caption && <p className="font-lux max-w-[20ch] text-[2.1rem] font-medium leading-[1.06] sm:text-[2.7rem]">{moment.item.caption}</p>}
                      <p className="mt-5 flex items-center gap-2 text-[0.66rem] uppercase tracking-[0.24em] text-white/55">
                        Shared by {firstOf({ displayName: moment.item.by.name })}
                        <IconArrowRight size={13} className="opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                      </p>
                    </>
                  )}
                </div>
              </Link>
            )}
            <div className={`flex min-w-0 flex-col gap-4 ${moment ? "" : "lg:col-span-2"}`}>
              {media.length > 0 && (
                <Link href="/gallery/all" className="gallery-mosaic relative grid auto-rows-[7rem] grid-cols-3 gap-1.5 overflow-hidden rounded-[26px] ring-1 ring-line" aria-label="Open our gallery">
                  {media.slice(0, 5).map((p, i, shots) => (
                    <span
                      key={p.id}
                      className={`relative block overflow-hidden bg-surface-2 ${i === 0 ? "col-span-2 row-span-2" : i === 4 && shots.length === 5 ? "col-span-2" : ""}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- signed private thumbnail */}
                      <img src={p.thumbUrl!} alt={p.caption ?? "From our gallery"} loading="lazy" decoding="async" className="size-full object-cover transition duration-700 hover:scale-105" />
                      {p.kind !== "photo" && <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">{p.kind === "song" ? "♪" : "▶"}</span>}
                      {p.isNew && <span className="absolute right-2 top-2 rounded-full bg-gold-2 px-2 py-0.5 text-[0.58rem] font-bold tracking-wider text-[#1a1206]">NEW</span>}
                    </span>
                  ))}
                  <span className="gallery-mosaic-label pointer-events-none absolute inset-x-0 bottom-0 z-[2] flex items-center justify-between bg-gradient-to-t from-black/75 via-black/25 to-transparent px-4 pb-3 pt-12 text-[0.62rem] uppercase tracking-[0.24em] text-white/85">
                    Our gallery <IconArrowRight size={13} />
                  </span>
                </Link>
              )}
              <div className="tile overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
                  <p className="eyebrow-lux">Latest pages</p>
                  <Link href="/story" className="inline-flex items-center gap-1 text-xs font-semibold text-muted transition hover:text-ink">
                    All <IconArrowRight size={13} />
                  </Link>
                </div>
                <ol className="divide-y divide-line">
                  {recent.map(({ m, by, byTheme }) => {
                    const meta = storyKindMeta(m.kind);
                    const KindIcon = STORY_ICON[meta.kind];
                    return (
                      <li key={m.id}>
                        <Link href="/story" className="group flex items-center gap-4 px-5 py-4 transition hover:bg-surface-2/60">
                          {m.photoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={m.photoUrl} alt="" className="size-12 shrink-0 rounded-xl object-cover" loading="lazy" />
                          ) : (
                            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gold-soft text-gold-ink" aria-hidden>
                              <KindIcon size={19} />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-lux truncate text-xl font-medium leading-tight">{m.title}</p>
                            <p className="mt-0.5 text-xs text-muted">
                              {meta.label} · {day(m.occurredOn)} · <span data-world={byTheme} className="text-accent">{by.split(" ")[0]}</span>
                            </p>
                          </div>
                          <IconArrowRight size={14} className="shrink-0 text-muted/50 transition group-hover:text-muted" />
                        </Link>
                      </li>
                    );
                  })}
                  {recent.length === 0 && (
                    <li className="px-5 py-6 text-sm text-muted">
                      <Link href="/story#add" className="text-accent underline-offset-4 hover:underline">
                        Add the first memory to our story →
                      </Link>
                    </li>
                  )}
                </ol>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ── TWO WORLDS ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:pt-20">
        <SectionHead eyebrow="Two worlds, one orbit" title="Where each of us grows" lede="Different skies, the same orbit. Step into each other's world and see what's catching their eye." />
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {members.map((m, i) => (
            <WorldCard key={m.id} person={m} topics={topicsBy.get(m.id) ?? []} index={i} />
          ))}
        </div>
      </section>

      {/* ── DISCOVERED TODAY ──────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:pt-20">
        <SectionHead
          eyebrow="Our shared world"
          title="Discovered today"
          lede="Chosen each morning from what real sources published in the last few days. The same all day; something new tomorrow."
        />
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          <Today title={`${firstOf(ctx.me)} · ${mainTopic(ctx.me.id) ? TOPICS[mainTopic(ctx.me.id)!].label : "Discovery"}`} item={mine} world={ctx.me.theme} />
          {partner && <Today title={`${firstOf(partner)} · ${mainTopic(partner.id) ? TOPICS[mainTopic(partner.id)!].label : "Discovery"}`} item={theirs} world={partner.theme} />}
          <Today title="For both of you" item={shared} world="us" />
        </div>
        <div className="mt-12">
          <div className="mb-3 flex items-center gap-3">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-gold" aria-hidden />
            <p className="eyebrow-lux">Keep exploring</p>
          </div>
          <nav aria-label="Shared areas" className="tile grid overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
            {[
              { href: "/discover/nature", Icon: IconCompass, title: "Nature, together", text: "Wildlife, forests and fresh sightings in Kenya" },
              { href: "/discover/together", Icon: IconSparkle, title: "Something we both might like", text: "Where technology meets life" },
              { href: "/learning", Icon: IconBook, title: "Things we are learning", text: "Facts, books, documentaries, ideas" },
              { href: "/digest", Icon: IconGlobe, title: "This week in our world", text: "What happened, what we found" },
            ].map(({ Icon, ...l }, i) => (
              <Link
                key={l.href}
                href={l.href}
                className={`group flex gap-4 p-6 transition hover:bg-surface-2/60 ${i > 0 ? "border-t border-line sm:border-t-0 sm:border-l" : ""} ${i === 2 ? "sm:border-l-0 sm:border-t lg:border-l lg:border-t-0" : ""} ${i === 3 ? "sm:border-t lg:border-t-0" : ""}`}
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-gold/25 bg-gold-soft text-gold-ink transition group-hover:border-gold/50">
                  <Icon size={18} />
                </span>
                <span>
                  <span className="flex items-center gap-1.5 font-semibold">
                    {l.title}
                    <IconArrowRight size={14} className="opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">{l.text}</span>
                </span>
              </Link>
            ))}
          </nav>
        </div>
      </section>

      {/* ── CURIOUS TOGETHER ───────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:pt-20">
        <div className="research-cta tile relative overflow-hidden p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-gold-soft blur-3xl" aria-hidden />
          <div className="research-cta-mark" aria-hidden>
            <IconFlask size={130} />
          </div>
          <div className="relative grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-end">
            <div>
              <p className="eyebrow-lux">Curious together</p>
              <h2 className="font-lux mt-3 text-[2.2rem] font-medium leading-[1.05] tracking-tight sm:text-[3rem]">Research anything</h2>
              <p className="mt-3 max-w-md text-muted">Real studies read and cited, lessons that check you understood, and the simple version when that&apos;s all you need.</p>
            </div>
            <div>
              <form action="/research" className="research-box flex items-end gap-2 rounded-[1.4rem] border border-line bg-surface p-2 pl-4">
                <label htmlFor="home-research" className="sr-only">
                  Ask a research question
                </label>
                <input id="home-research" name="q" required minLength={2} maxLength={2000} placeholder="What does the research say about…" className="min-w-0 flex-1 bg-transparent py-2.5 text-[0.98rem] outline-none placeholder:text-muted/80" />
                <button className="btn shrink-0" aria-label="Research">
                  <IconFlask size={16} />
                  <span className="max-sm:hidden">Research</span>
                </button>
              </form>
              <div className="mt-3 flex flex-wrap gap-2">
                {["Why do we dream?", "The science of long distance", "How habits actually form"].map((prompt) => (
                  <Link
                    key={prompt}
                    href={`/research?q=${encodeURIComponent(prompt)}`}
                    className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface/70 px-3 text-xs text-muted transition hover:border-gold/50 hover:text-ink"
                  >
                    {prompt}
                  </Link>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">Every answer cites the studies it was read from.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── CLOSE ─────────────────────────────────────────────────── */}
      <footer className="mx-auto max-w-6xl px-4 pb-10 pt-16 text-center">
        <div className="mx-auto mb-8 h-px w-28 bg-gradient-to-r from-transparent via-gold to-transparent" aria-hidden />
        <Monogram size={44} className="mx-auto" />
        <p className="font-lux mx-auto mt-6 max-w-xl text-[2rem] italic leading-tight sm:text-[2.4rem]">
          <span className="gold-deep">{vow.text}</span>
        </p>
        <p className="mt-5 text-[0.7rem] uppercase tracking-[0.32em] text-muted">
          {names}
          {ctx.relationship.startedOn ? ` · since ${new Date(`${ctx.relationship.startedOn}T12:00:00Z`).getUTCFullYear()}` : ""}
        </p>
        <p className="mt-2 text-[0.62rem] uppercase tracking-[0.26em] text-muted">A private world for two</p>
      </footer>
    </div>
  );
}
