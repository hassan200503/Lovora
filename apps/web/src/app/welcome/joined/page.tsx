import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/context";
import { getDb } from "@/lib/db/client";
import { joinerFirstSteps } from "@/lib/together/first-steps";
import { Starfield } from "@/components/home/sky";

export const metadata: Metadata = { title: "You're both in" };

/**
 * The moment after the invite is accepted and the recovery code saved: both
 * people are in the world. Three small steps turn it from a place you joined
 * into a place that is yours — each checked only by the visitor's own actions,
 * so the page is honest for the joiner and just as true for the host.
 */
export default async function WelcomeJoinedPage() {
  const ctx = await getCtx();
  if (!ctx) redirect("/login");
  if (!ctx.partner) redirect("/welcome/invite");

  const db = await getDb();
  const done = await joinerFirstSteps(db, ctx.relationship.id, ctx.me.id);
  const first = ctx.partner.displayName.split(" ")[0];

  const steps = [
    { key: "hello", label: `Say hello to ${first} in chat`, href: "/together/chat", done: done.hello },
    { key: "question", label: "Answer today's question", href: "/together", done: done.question },
    { key: "reminders", label: "Turn on reminders", href: "/settings#alerts", done: done.reminders },
  ];

  return (
    <main className="min-h-dvh bg-[#07060a] sm:p-3 lg:p-4">
      <div className="stage relative flex min-h-dvh items-center overflow-hidden sm:min-h-[calc(100dvh-1.5rem)] sm:rounded-[32px] lg:min-h-[calc(100dvh-2rem)] lg:rounded-[36px]">
        <div className="aurora" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <Starfield count={160} />
        <div className="relative z-[3] mx-auto w-full max-w-xl px-5 py-14 sm:px-8">
          <p className="eyebrow-lux text-[#e7c98d]">Your world is complete</p>
          <h1 className="font-lux mt-3 text-balance text-4xl leading-[1.05] tracking-tight text-[#f7efe1] sm:text-[3rem]">
            You&apos;re both in
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/65">
            Two people, one private world — {ctx.relationship.name} is complete. A few small things make it feel like
            yours, and each one counts only when you do it yourself.
          </p>

          <div className="mt-8 rounded-[28px] border border-white/10 bg-white/[0.03] p-5 sm:p-6">
            <h2 className="type-section-title">First things worth doing</h2>
            <ul className="mt-3 space-y-2.5">
              {steps.map((s) => (
                <li key={s.key} className="flex items-center gap-3 text-sm">
                  <span aria-hidden className={s.done ? "text-[#9ad5a2]" : "text-white/35"}>
                    {s.done ? "✓" : "○"}
                  </span>
                  {s.href && !s.done ? (
                    <Link href={s.href} className="text-white/85 underline-offset-4 hover:underline">
                      {s.label}
                    </Link>
                  ) : (
                    <span className={s.done ? "text-white/45 line-through" : "text-white/85"}>{s.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 flex flex-col items-center gap-3">
            <Link href="/together/chat" className="btn-gold">
              Say hello now
            </Link>
            <Link href="/" className="text-sm text-white/50 underline-offset-4 hover:underline">
              Skip for now — explore the world
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
