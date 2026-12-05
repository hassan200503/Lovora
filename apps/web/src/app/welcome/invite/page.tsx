import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/context";
import { getDb } from "@/lib/db/client";
import { and, eq } from "drizzle-orm";
import { dailyAnswers, messages } from "@/lib/db/schema";
import { InvitePartner } from "@/components/invite-partner";
import { WelcomeChecklist } from "@/components/welcome-checklist";
import { pendingInvitation } from "@/lib/auth/invite";
import { Starfield } from "@/components/home/sky";

export const metadata: Metadata = { title: "Invite your person" };

/**
 * The invite moment: the first thing a new account sees after saving the
 * recovery code. One job — get the partner's invitation link copied before
 * enthusiasm cools — plus a small, honest checklist of what a world needs.
 */
export default async function WelcomeInvitePage() {
  const ctx = await getCtx();
  if (!ctx) redirect("/login");
  if (ctx.members.length >= 2) redirect("/welcome/joined");

  const db = await getDb();
  const coupleId = ctx.relationship.id;
  const [answers, sent, pending] = await Promise.all([
    db.select({ personId: dailyAnswers.personId }).from(dailyAnswers).where(and(eq(dailyAnswers.coupleId, coupleId), eq(dailyAnswers.personId, ctx.me.id))).limit(1),
    db.select({ id: messages.id }).from(messages).where(eq(messages.coupleId, coupleId)).limit(1),
    pendingInvitation(db, coupleId),
  ]);
  const done = {
    question: answers.length > 0,
    hello: sent.length > 0,
  };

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
          <p className="eyebrow-lux text-[#e7c98d]">Your world exists</p>
          <h1 className="font-lux mt-3 text-balance text-4xl leading-[1.05] tracking-tight text-[#f7efe1] sm:text-[3rem]">
            Now bring in your person
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/65">
            Lovora is a space for exactly two. The link below is the only door into your world — it works once, so send
            it to your partner now while they&apos;re on your mind.
          </p>

          <div className="mt-8 rounded-[28px] border border-white/10 bg-white/[0.045] p-5 shadow-[0_40px_100px_-40px_rgb(0_0_0/0.8)] backdrop-blur-2xl sm:p-6">
            <h2 className="type-section-title">Their invitation</h2>
            <InvitePartner worldName={ctx.relationship.name} pendingExpiresAt={pending?.expiresAt.toISOString() ?? null} />
          </div>

          <div className="mt-6 rounded-[28px] border border-white/10 bg-white/[0.03] p-5 sm:p-6">
            <h2 className="type-section-title">First things worth doing</h2>
            <WelcomeChecklist helloDone={done.hello} questionDone={done.question} invitedInitially={pending !== null} />
          </div>

          <div className="mt-8 flex justify-center">
            <Link href="/" className="text-sm text-white/50 underline-offset-4 hover:underline">
              Skip for now — explore on your own
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
