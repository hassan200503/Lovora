/**
 * The native home surface (`GET /api/home`), introduced with the mobile app.
 *
 * A small, read-mostly view composed from data the web renders through server
 * components: the couple, the journey, the daily question and presence. The
 * zod schemas here are the runtime contract the mobile client validates
 * against — this is a surface the mobile team owns end to end.
 */
import { z } from "zod";

export type VerseSegment = { t: string; em: boolean };

export const homeViewSchema = z.object({
  serverNow: z.string(),
  couple: z.object({
    name: z.string(),
    /** YYYY-MM-DD or null when the couple hasn't set a start date yet. */
    startedOn: z.string().nullable(),
    nextMeetOn: z.string().nullable(),
  }),
  /** Whole days since `startedOn`; null when unset or in the future. */
  daysTogether: z.number().int().nonnegative().nullable(),
  /** The chapter numeral the web journey uses, derived from days together. */
  chapter: z.string().nullable(),
  nextMeetInDays: z.number().int().nullable(),
  members: z
    .object({
      id: z.string(),
      slug: z.string(),
      displayName: z.string(),
      avatarUrl: z.string().nullable(),
      /** Only ever "me" or "partner" from the caller's point of view. */
      role: z.enum(["me", "partner"]),
    })
    .array(),
  question: z.object({
    day: z.string(),
    text: z.string(),
    myAnswered: z.boolean(),
    bothAnswered: z.boolean(),
    /** Present only once I answered; my own words. */
    mine: z.string().nullable(),
    /** Present only after both answered — neither answer is revealed early. */
    theirs: z.object({ slug: z.string(), answer: z.string() }).nullable(),
  }),
  verse: z.object({ segments: z.object({ t: z.string(), em: z.boolean() }).array() }),
  presence: z.object({ slug: z.string(), online: z.boolean(), lastSeenAt: z.string().nullable() }).array(),
  /** Unread chat count so the home tab badge stays honest between chat syncs. */
  unread: z.number().int().nonnegative(),
});
export type HomeView = z.infer<typeof homeViewSchema>;

/** 1500 mirrors the web form's maxLength and the action's slice. */
export const answerBodySchema = z.object({ action: z.literal("answer"), answer: z.string().trim().min(1).max(1500) });
export type AnswerBody = z.infer<typeof answerBodySchema>;
