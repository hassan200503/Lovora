# Lovora mobile — plan and phase 0 record

The native app is a first-class client of the Lovora backend — same routes,
same session semantics, same sync protocol (ADR-007). This document records
the plan derived from the deep analysis of the repo, what phase 0 ships, and
what follows.

## Why native, and why now

Lovora is a private world for two. Its web PWA already carries the whole
product; native earns its place on three things the browser cannot do:

1. **Presence that feels like presence.** Push for messages and calls, a
   lock-screen that says "Alex is typing", CallKit ringing.
2. **A session that lives in hardware.** Keychain/Keystore, Face ID,
   one revocation story with the web (`sessionVersion`).
3. **A home screen worth returning to.** The daily question as a ritual,
   the journey clock, the verse — an app icon instead of a bookmark.

The engineering insight from the analysis: the backend was already
mobile-shaped. Chat's `clientId` idempotency, delta sync with overlap
windows, server-owned monotonic ids and signed call tokens are exactly the
protocol an unreliable mobile network needs. The correct move was not a
database migration but a thin, surgical seam (ADR-007).

## Architecture

```
apps/mobile (Expo 58, RN 0.88, expo-router, strict TS)
  ├─ src/app        routes: gate → sign-in → (app) tabs [Together, Chat]
  ├─ src/core       session (Keychain), api client, presence pulse, push, time
  ├─ src/features   framework-free state machines (chat fold/sync/retry)
  ├─ src/theme      @lovora/ui-tokens → RN bridge (rem/px/ms, palettes, type)
  └─ src/ui         the primitives: Text, Button, Field, Wordmark

packages/api-client
  ├─ wire/          request/response contracts shared with the server
  ├─ transport.ts   fetch + AbortController, explicit idempotency, retries
  └─ client.ts      typed concerns: auth, chat, calls, pulse, push, home
```

Design rules carried from the web:

- Every palette, radius, spacing and duration comes from `@lovora/ui-tokens`
  — the RN bridge only converts units, it never invents a value.
- One `Text`, one `Button`, one `Field`; press states dim, never scale;
  44pt touch minimum; gold reserved for the moment, accent for the action.
- The couple is derived from the verified session everywhere; no request
  ever supplies a couple id.
- No poll that writes on every tick: chat delta-syncs (read) every 4s while
  focused, home refreshes (read) every 30s, presence beats every 45s while
  foregrounded, typing/read-receipts are event-driven.
- Optimistic sends carry a `clientId`; a retried send is the same send.

## Phase 0 — shipped (this change)

Server seam (surgical, tested):

- `packages/api-client` — new shared client + wire contracts; web chat/call
  types moved here verbatim (web re-exports keep compiling).
- `POST /api/auth/native` — password sign-in (same `authenticate()`, same
  rate limits) and sliding-window refresh; bearer sessions in `readSession`.
- `GET/POST /api/home` — the one-round-trip home view + the answer write.
- `POST /api/push/device` — person-scoped Expo push registration/removal;
  `push_devices` table + migration; Expo fan-out beside web push (calls →
  time-sensitive, messages → default).

App (Expo, phase 0 scope):

- Auth gate: fresh session → in; stale → silent sliding refresh; dead →
  sign-in. Splash covers the check; fonts load before the first frame.
- Sign-in: the same credentials and error copy as the web; haptics on
  success/failure; account creation stays on the web (invitations are the
  only way into a couple).
- Together (home tab): journey card (chapter, day count, next visit),
  today's question with the full state machine (compose → waiting →
  both-answered reveal → verse), partner presence, unread row.
- Chat tab: inverted list, optimistic sends with retry-on-tap (same
  `clientId`), edit/deleted states, quote rendering, reactions, image
  attachments, voice-note waveform, read/delivered ticks, typing indicator,
  pagination.
- Shell: themed native tab bar, foreground presence pulse, best-effort push
  registration, notification tap → chat.
- Tests: chat model (fold/sync/retry/removed/pagination) and time helpers,
  12 tests; api-client transport + client, 27; web suite unchanged at 393.

## Phase 1 — native quality (shipped)

- Media producers: photo picker (`expo-image-picker` + `expo-image-manipulator`,
  the web's 2560px/480px JPEG geometry) and voice notes (`expo-audio` with
  metering → waveform peaks). Both upload through `POST /api/media/attachment`
  — one multipart round trip that runs the web's own `prepareUpload` /
  `saveUploaded` pipeline, so quotas, folder rules and limits are identical.
  Sends stage optimistically from the local file; a failed upload retries from
  that same file via tap-to-retry.
- Durable outbox (`expo-sqlite`, `lovora.db`): a send the network refused is
  queued on disk with its clientId and flushed oldest-first on chat focus and
  after every successful delivery; server-side clientId idempotency makes the
  replays free. Degrades to memory where SQLite is absent.
- Biometric unlock (`expo-local-authentication`): a full-screen shield greets
  cold start, re-arms on every return from background, and is toggleable in
  settings only where the device can actually prompt (hardware + enrolment).
- Settings tab: world accent picker (us/indigo/sage — applies live, persisted
  to the Keychain before the first frame paints), app-lock toggle, sign out.
- Tests: mobile 24 (chat model 7, peaks 4, outbox rows 4, prefs 4, time 5);
  api-client 30 (transport + client, incl. the multipart never-retried rule).

## Phase 1 — remaining

- Badges, notification categories, reply-from-notification.

## Phase 2 — the room (shipped) and calls (next)

- Together room on native: the shared playback state machine (`src/features/room/model.ts`)
  folds `/api/room` payloads with out-of-order protection (version monotonicity),
  event dedupe by id, and the shared clock from `@lovora/sync-protocol` — the
  same math the web runs (fastest-round-trip offset, nudge-then-seek
  corrections, ended-idempotency per key). The stage is the official YouTube
  embed (`react-native-youtube-iframe` over the bundled WebView); play/pause
  and rate flow through props, and autoplay refusal becomes the "Tap to join"
  veil. Queue (YouTube items tappable; gallery uploads say "on the web"),
  room chat dock and the eight floating reactions ship.
- `client.room.sync/apply` + wire types (`packages/api-client/src/wire/room.ts`)
  mirror the route's zod contract exactly.
- Presence: entering the room beats `place: "room"` (the 12-second "here now"
  window the partner's header and the room pill read).
- Room tests: 9 (fold monotonicity, cursor dedupe, history bound, clock
  estimate, playhead advance/hold, correction plan, stage selection,
  optimistic stamping).
- Calls (next): `client.calls.sync/apply/ice` exist and are typed, but real
  ringing needs `react-native-webrtc` plus CallKit/ConnectionService — native
  modules that require an EAS dev-client build and cannot be exercised from
  Expo Go. The engine + call screen land with that build; the protocol
  surface is already shared and ready for it.

## Phase 3 — the shared gallery (shipped)

- Wire + client: `packages/api-client/src/wire/gallery.ts` mirrors the
  server's `MediaCard`/page/stats shapes exactly; `client.gallery.page/stats/item`
  cover the three GET routes (keyset pagination, opaque cursors).
- Pure model (`src/features/gallery/model.ts`): `replacePage` / `appendPage`
  folds with id dedupe (a slow next-page reply racing a refresh can never
  duplicate a cell), explicit `end`, filter switches that reset the shelf but
  keep the stats strip, photo-pager selection and per-card stage selection.
- Screen (`src/app/(app)/gallery.tsx`): three-column grid, All / Photos /
  Videos / Songs chips, the shared-gallery summary strip, unseen badge,
  pull-to-refresh, cursor-walked infinite scroll, honest empty states, and
  `place: "gallery"` presence on focus. Entered from a home card.
- Viewer (`src/features/gallery/viewer.tsx`): photos page full-screen with
  dots and save-to-device (`expo-media-library` `Asset.create` over
  `expo-file-system` `File.downloadFileAsync`, with a graceful
  permission-denied path); YouTube items play in the official embed; uploaded
  videos play in `expo-video`; uploaded songs in the shared `MiniAudio`
  (`expo-audio`) stage with tap-to-seek. Every card shows caption, byline and
  its comments — read-only on native, composed on the web.
- Chat voice notes now play in place (the "media phase" promise): the same
  `MiniAudio` fills the bubble's waveform with progress; staged sends keep
  their static waveform.
- Build groundwork: `apps/mobile/eas.json` (development, simulator, preview,
  production profiles) is in place; the EAS dev-client build remains the
  human gate (H16) that unlocks the calls engine (`react-native-webrtc` +
  CallKit/ConnectionService) and room playback of uploaded files.
- Tests: mobile 42 (gallery model 9: page folds, dedupe, end, filter reset,
  stats persistence, photo pager, stage selection, label fallbacks).

## Deployment inputs

- `EXPO_PUBLIC_API_URL` — the web deployment the app is a client of.
- `EXPO_PUBLIC_PROJECT_ID` — the EAS project id (push tokens).
- Store assets: icon and splash are template placeholders until real Lovora
  art lands in `apps/mobile/assets/images/`.
- Human tasks (certificates, store review) stay in `.loop/HUMAN_TASKS.md`.
