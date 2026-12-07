# ADR-007 — The mobile app is a first-class client of the existing backend

- Status: Accepted
- Date: 2026-12-06
- Supersedes in part: ADR-001 decision to couple the native app to a Supabase migration
- Related: ADR-005, E8-001, E8-002, E8-003, docs/MOBILE_PLAN.md

## Context

ADR-001 planned the native app on a Supabase backend (Auth + Realtime + Storage). ADR-005 already superseded the Supabase-Auth half: first-party auth on Neon won, and the session is an HS256 JWT carrying the person's `sessionVersion`. Meanwhile the web product outgrew its original shape: chat runs a delta-sync protocol with client-generated idempotency keys (`clientId`) and server-owned monotonic ids, calls use signed decline-tokens and `after`-cursor signalling, rooms share a sync protocol with measured p95s, and `@lovora/ui-tokens` already expresses the design system in vendor-neutral units.

Two roadmaps were on the table:

1. **Migrate web + mobile to Supabase together, then build mobile** — the original ADR-001 sequence. It would put a database migration in front of every native feature the product actually needs, while the real gaps for native (push, background execution, OS integration) are platform gaps, not database gaps.
2. **Make the native app a first-class client of the current backend**, adding the few seams mobile genuinely needs.

The wire protocol was already mobile-shaped: idempotent sends survive retries, delta syncs fold deterministically, `serverNow`/cursors are client-friendly, and every route is session-scoped with the couple derived from the verified session. What was missing for native was narrow: a token transport (the web's session is cookie-bound), a home surface composed in one round trip, and person-scoped push registration for Expo's push service.

## Decision

1. **One backend, many clients.** The native app talks to the same Next.js routes the web ships, through a new framework-free `packages/api-client` (typed methods per concern, explicit idempotency, per-request timeouts, retry only what is safe). Web and mobile share the wire contracts in `packages/api-client/src/wire` — the server compiles against the same types the client validates at runtime (zod on mobile-owned surfaces).
2. **Bearer-token sessions, same session semantics.** `POST /api/auth/native` returns the same JWT the web sets as a cookie, in a JSON body; `readSession` accepts cookie first, then `Authorization: Bearer`. The `ver` claim keeps one revocation story: password change, recovery and "sign out everywhere" kill web and native sessions alike. The token never touches a cookie jar on native; it lives in Keychain/Keystore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
3. **A native home surface owned end to end.** `GET/POST /api/home` composes the journey clock, the daily question with the both-answered reveal, a deterministic per-couple-day verse, presence and the unread count in one round trip, and validates against a zod schema the mobile team owns. The write mirrors the web's `answerToday` exactly (same upsert, same system event).
4. **Person-scoped push.** `push_devices` mirrors web-push subscriptions: registered by the signed-in person, upserted by Expo token, swept when Expo reports the token dead. Expo push fans out alongside web push; nothing changes for web.
5. **No Supabase migration is required for (or by) mobile.** The native program proceeds on Neon. If Supabase (or any managed platform) is later adopted, ADR-001's migration happens on the web's schedule with the mobile app insulated behind the api-client seam.

## Consequences

- Mobile ships against routes that already exist and are already tested; the server-side diff stays surgical (one new route per seam, no schema change beyond `push_devices`).
- The polling realtime story carries over to native as-is (4s chat delta syncs, 45s presence beats). The realtime migration (broadcast instead of polls) remains a separate story that will then upgrade both clients at once — the client seam makes that a wire change, not a rewrite.
- Voice/video on native still needs CallKit/ConnectionService and TURN (E4-002/E4-003); phase 0 ships the sync/apply/ice client methods but no call UI.
- `EXPO_PUBLIC_API_URL` and the EAS `projectId` are deployment inputs; store builds are blocked on the usual human tasks (certificates, review), tracked in `.loop/HUMAN_TASKS.md`.
- Chat media upload (camera, voice recording) is phase 2: the wire already carries attachments; the app reads them today and gains producers later.
