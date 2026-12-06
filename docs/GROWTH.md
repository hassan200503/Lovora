# Growth and retention plan

> How Lovora gets its first real couples and keeps them. Every number below is
> measurable today with `scripts/funnel.sql` (run it against production with
> `psql $DATABASE_URL` or the Neon SQL editor); every action is tagged
> **[H]** (needs a human decision or account) or **[A]** (agent-ready story).
> Re-run the queries weekly and snapshot the outputs somewhere durable — the
> events table is purged after 90 days by design, so the snapshots ARE the
> long-term record.

## The structural fact that shapes everything

A Lovora world holds exactly two people. That single constraint defines the
whole growth problem:

- The unit of growth is the **couple**, not the user. One activated person
  without their partner is worth almost nothing and retains poorly.
- The partner invitation is not a feature bolted onto the product — **it is
  the growth loop**. Every activated member delivers exactly one potential new
  member (K ≈ 1 by construction). The highest-leverage surface in the entire
  funnel is the invite moment, not the landing page.
- Acquisition and retention are the same metric here: a couple that keeps
  using Lovora keeps both members; a couple that lapses loses both at once.

**North star:** weekly active couples (query 6 trend; query 9 cohorts).
**Guardrails:** client errors (query 5) and invite acceptance (query 7).

## Stage gates

The first targets below are hypotheses for organic (non-paid) traffic. Re-base
them once ≥ 200 signups exist; until then they exist to make the weekly
reading of the funnel decisive, not to be hit exactly.

| Gate | Metric (query) | First target | Pre-committed response if missed |
| --- | --- | --- | --- |
| G1 Interest | `view_to_click_pct` (2) | ≥ 6% | Landing headline says what it is for **whom**; add OG share cards; check mobile load time |
| G2 Intent | `click_to_signup_pct` (2) | ≥ 60% | Cut signup-form fields; surface Google sign-in once H32 lands |
| G3 Invite sent | signups issuing an invite in session 1 (query 7 + rows) | ≥ 90% | The post-recovery-code invite moment exists — find where in session 1 it is abandoned; add the invite action to settings nav |
| G4 Invite accepted ≤ 72 h | `accepted_within_72h / invites_created` (7) | ≥ 50% | WhatsApp-first share text with a deep link; day-6 expiry notice; email the unaccepted invite once H4 completes |
| G5 Pair activation | `both_messaged`, `shared_media`, `kept_ritual` (8) | ≥ 40% both-messaged within 7 days | Second-joiner onboarding: the accept page starts with one concrete shared action and a seeded daily question |
| G6 Pair retention | `active_days_8_14 / couples_formed` (9) | ≥ 35% | Ship one retention-lever fix (below) — never more than one per fortnight |

Read the gates in order and fix the FIRST failing gate only. A later gate that
looks green while an earlier one is red is noise.

## Acquisition, ranked for a zero-budget start

1. **The product itself (K ≈ 1).** The invite acceptance page is a landing
   page for the second member — make it excellent. **[A]**
2. **Long-distance couple communities.** The together room, encrypted calls,
   the `next_meet_on` countdown and rituals are LDR-shaped. Honest founder
   participation in r/LongDistance, LDR Discords and WhatsApp groups; the
   founding five-to-ten couples come from here. **[H]**
3. **Search.** A PWA has no store listing; the web IS the store. One honest
   page answering "private app for couples" and "app for long-distance
   couples" beats a blog. **[A]**
4. **Launch spikes** (Product Hunt, Show HN, r/SideProject). Only after G1–G5
   are measured and green — a spike against an unmeasured funnel is wasted.
   **[H]**
5. **Not on the list:** paid ads before the funnel is measured, influencer
   spend, and anything that trades the privacy promise for reach (public
   feeds, shareable private content, streak-shaming notifications). Privacy
   is the brand; the acquisition story is "the two of you, and no one else".

## Retention levers already shipped

Map the failing G6 metric to a lever before building anything new:

- **Daily question and weekly digest** — the standing reason to open Lovora
  on a boring Tuesday. If WAC dips while D7 holds, check digest/reminder
  delivery (hourly cron) before touching features.
- **Rituals with weekly-ritual nudges** — the habit anchor; the nudge
  completes the cadence set.
- **Together room** — a scheduled shared moment (film night) is the strongest
  weekly re-activation a pair can have; it needs two people online, so it
  should nudge both members, not one.
- **Countdown (`next_meet_on`)** — for LDR couples the next-meeting date is
  the emotional deadline; surfacing it in reminders is honest urgency.

## Cadence and decision rules

- **Weekly, 15 minutes:** run `scripts/funnel.sql`, paste the outputs into a
  private log (a sheet or a local file — keep the numbers out of the public
  repo), and write down the one change made. The queries return aggregates
  only, never content.
- **After ≥ 200 signups:** recompute every gate target from observed data,
  then follow the table above.
- **Stability budget:** if client errors (query 5; Sentry covers the browser
  half once its DSN is set) exceed ~5% of sessions, feature work stops until
  the top error is fixed.
- **One variable per fortnight.** The funnel is small; simultaneous changes
  make it unreadable.

## Sequenced plan

**Now — before pushing for traffic:**

- [H] H4: choose the transactional email sender, publish SPF/DKIM/DMARC, add
  the env vars (unlocks invite-reminder and digest email).
- [H] H32: Google OAuth credentials (removes a G2 friction point).
- [H] H33: live production auth smoke, recorded in docs/VERIFICATION.md.
- [H] H5, ODPC registration and legal review (Kenya data-protection
  obligations) before any public promotion.
- [A] OG share cards and landing meta audit; a WhatsApp-shaped invite share
  text; accept-page first-run polish for the second joiner. **Done on
  `autonomous/trust-contract`** — per-token ISR share cards with honest expiry
  copy, WhatsApp-shaped share text, join-page polish, and a day-6 notice that
  is level-triggered and outage-proof.

**First 30 days:** recruit the founding 5–10 couples by hand from channel 2;
measure the G1–G5 baseline; make exactly one gate response.

**Day 30–90:** if the gates are green, run the first launch spike; if not,
keep iterating the first failing gate. Hold the PRD discipline — the fastest
way to lose a small product's clarity is feature sprawl under traffic pressure.

## What the instrumentation answers — and what it never will

Covered: anonymous views → clicks → signups (queries 1–2), install intent (3),
per-person first actions (4), stability (5), weekly active couples (6), invite
outcomes (7), pair activation (8), pair-retention cohorts (9).

Deliberately absent: per-user tracking, cross-site attribution, UTM beacons.
Lovora is private by product; its growth plan runs on aggregate first-party
counts and conversations with the founding couples, not surveillance. When a
channel question cannot be answered by the funnel, ask the couple.
