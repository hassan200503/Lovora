import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { dailyAnswers, messages, pushSubscriptions } from "@/lib/db/schema";

type Db = Awaited<ReturnType<typeof getDb>>;

export type JoinerFirstSteps = { hello: boolean; question: boolean; reminders: boolean };

/**
 * The second joiner's "first things worth doing". Every step is a personal
 * action — my message, my answer, my device opted in — so a keener partner
 * can never finish the list for you.
 */
export async function joinerFirstSteps(db: Db, coupleId: string, personId: string): Promise<JoinerFirstSteps> {
  const [sent, answered, subscribed] = await Promise.all([
    db
      .select({ id: messages.id })
      .from(messages)
      .where(and(eq(messages.coupleId, coupleId), eq(messages.senderId, personId), isNull(messages.deletedAt)))
      .limit(1),
    db
      .select({ day: dailyAnswers.day })
      .from(dailyAnswers)
      .where(and(eq(dailyAnswers.coupleId, coupleId), eq(dailyAnswers.personId, personId)))
      .limit(1),
    db.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.personId, personId)).limit(1),
  ]);
  return { hello: sent.length > 0, question: answered.length > 0, reminders: subscribed.length > 0 };
}
