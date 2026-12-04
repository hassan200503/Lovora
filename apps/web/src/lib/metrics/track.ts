import "server-only";
import { getDb } from "@/lib/db/client";
import { events } from "@/lib/db/schema";

export type FunnelEvent =
  | "landing_view"
  | "landing_signup_click"
  | "signup_started"
  | "install_prompt_show"
  | "install_click"
  | "install_done"
  | "client_error";

/**
 * First-party funnel events for the numbers tables can't answer: anonymous
 * landing views, intent clicks, install interest. Everything couples DO is
 * already derivable from real rows (people, couple_members, invitations,
 * messages), so this table stays deliberately tiny. Never throws: analytics
 * must not be able to break a page.
 */
export async function track(name: FunnelEvent, personId: string | null, meta: Record<string, unknown> = {}): Promise<void> {
  try {
    const db = await getDb();
    await db.insert(events).values({ name, personId, meta });
  } catch {
    // Swallowed on purpose: a failed analytics write must never fail a request.
  }
}
