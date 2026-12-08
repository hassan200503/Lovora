"use client";

import { useActionState, useState } from "react";
import { answerToday } from "@/lib/actions/together";
import type { DailyQuestion } from "@/lib/together/daily";
import { Avatar } from "@/components/avatar";
import { IconLock, IconSparkle } from "@/components/icons";
import { useMe, useMembers, usePartner } from "@/components/me-context";

/** Today's question, written like a letter: each answer stays sealed until you've both written yours. */
export function QuestionCard({ q }: { q: DailyQuestion }) {
  const me = useMe();
  const members = useMembers();
  const [editing, setEditing] = useState(!q.mine);
  const [state, action, pending] = useActionState(async (s: unknown, fd: FormData) => {
    const r = await answerToday(s, fd);
    if (r.ok) setEditing(false);
    return r;
  }, null);
  const partner = usePartner();
  const partnerFirst = partner?.displayName.split(" ")[0] ?? "They";
  const status = editing
    ? q.mine
      ? "Editing your answer"
      : "Waiting for your words"
    : q.mine
      ? q.theirs.length
        ? "Both answered"
        : "Yours is sealed"
      : "Waiting for your words";
  return (
    <section className="home-question card-glow relative overflow-hidden p-6 sm:p-9">
      <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-[radial-gradient(circle,var(--gold-soft),transparent_68%)]" aria-hidden />
      <div className="relative flex items-start justify-between gap-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <p className="eyebrow-lux">Today&apos;s question</p>
            <span className="home-question-state">{status}</span>
          </div>
          <h2 className="font-lux mt-4 max-w-3xl text-[1.9rem] font-medium leading-[1.1] tracking-tight sm:text-[2.5rem]">{q.question}</h2>
        </div>
        <span className="home-seal" aria-hidden>
          <IconLock size={17} />
        </span>
      </div>

      {editing ? (
        <form action={action} className="relative mt-7">
          <div className="home-letter-field">
            <textarea
              name="answer"
              defaultValue={q.mine ?? ""}
              required
              maxLength={1500}
              className="field min-h-32 resize-none border-0 bg-transparent text-base focus:shadow-none"
              placeholder="Write your answer, knowing only they will read it…"
              aria-label="Your answer"
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button className="btn-gold" disabled={pending}>
              <IconLock size={15} />
              {pending ? "Sealing…" : q.mine ? "Reseal my answer" : "Seal my answer"}
            </button>
            <p className="max-w-sm text-xs leading-relaxed text-muted">
              {q.partnerAnswered ? `${partnerFirst} already answered — yours unlocks theirs.` : "Answers stay sealed until you've both written yours."}
            </p>
            {state?.error && (
              <p role="alert" className="text-sm text-danger">
                {state.error}
              </p>
            )}
          </div>
        </form>
      ) : (
        <div className="relative mt-7 grid gap-4 md:grid-cols-2">
          <figure className="home-letter">
            <blockquote className="font-lux text-[1.35rem] leading-[1.28]">“{q.mine}”</blockquote>
            <figcaption className="mt-4 flex items-center gap-2.5 text-xs text-muted">
              <Avatar name={me.displayName} url={me.avatarUrl} theme={me.theme} size={24} /> You
              <span className="ml-auto inline-flex items-center gap-1 text-[0.6rem] uppercase tracking-[0.18em]">
                <IconLock size={11} /> Sealed
              </span>
            </figcaption>
          </figure>
          {q.theirs.map((t) => {
            const m = members.find((x) => x.slug === t.slug);
            return (
              <figure key={t.slug} data-world={m?.theme} className="home-letter home-letter-theirs">
                <blockquote className="font-lux text-[1.35rem] leading-[1.28]">“{t.answer}”</blockquote>
                <figcaption className="mt-4 flex items-center gap-2.5 text-xs text-muted">
                  <Avatar name={m?.displayName ?? ""} url={m?.avatarUrl} theme={m?.theme ?? "us"} size={24} /> {m?.displayName.split(" ")[0]}
                  <span className="ml-auto inline-flex items-center gap-1 text-[0.6rem] uppercase tracking-[0.18em] text-accent">
                    <IconSparkle size={11} /> Opened
                  </span>
                </figcaption>
              </figure>
            );
          })}
          {!q.theirs.length && (
            <div className="home-letter-waiting">
              <IconLock size={18} className="text-gold-ink" aria-hidden />
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Waiting for {partnerFirst}… their answer appears here the moment it&apos;s written.
              </p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4 md:col-span-2">
            <button
              className="inline-flex min-h-10 items-center text-xs font-semibold text-gold-ink underline-offset-4 hover:underline"
              onClick={() => setEditing(true)}
            >
              Edit my answer
            </button>
            {!q.theirs.length && <p className="text-xs text-muted">Keep it honest. Keep it yours.</p>}
          </div>
        </div>
      )}
    </section>
  );
}
