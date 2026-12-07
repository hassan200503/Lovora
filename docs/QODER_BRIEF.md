# Lovora — handover brief for Qoder

> **How to use this file:** paste its whole contents as the first message to
> Qoder (or point Qoder at this path in the repo and tell it to follow it).
> It is written to be self-contained: an agent with no prior session memory
> can pick the project up from commit `c0ded60` and carry it to production
> without re-deriving anything. Every fact below was verified against the
> repo — re-verify anything that looks stale, never assume.

---

## 0. Mission

**Lovora** is a private world for two: a couples app with chat (text, photos,
voice notes, quotes, reactions), the daily question with a both-answered
reveal, the journey clock, a shared gallery (photos / videos / songs, uploads
+ YouTube), a Together room (shared-clock YouTube playback), and 1:1
audio/video calls.

- **Web app** (`apps/web`, Next.js 16) is feature-complete and gated at 393
  tests. It is the reference implementation for every behaviour.
- **Native app** (`apps/mobile`, Expo 58 / RN 0.88 / expo-router, strict TS,
  react-compiler on) is a first-class client of the same backend through
  `packages/api-client` (ADR-007). Phases 0–3 are shipped.
- **Your job:** continue the phased mobile build (phases 4–6), harden the
  whole system (phase 7), and prepare release (phase 8) — driving every
  agent-doable increment to green, committed and pushed, while leaving an
  exact, honest checklist for the human-only steps (§8).

Non-negotiable stance: **engineered, honest, production-grade.** No stubs
presented as features, no "should work", no weakened assertions, no invented
values. If something cannot be verified from here, say so in the code, the
docs and the handoff.

## 1. Ground truth — read these before writing anything

| What | Where |
| --- | --- |
| Repo | `https://github.com/hassan200503/Lovora` (origin) |
| Working branch | `autonomous/mobile-phase0` — **all work continues here**; never touch `main`, never force-push |
| Phase history | `abee99d` phase 0 (app shell, auth, chat) → `88ad5b8` phase 1 (media producers, durable outbox, biometric lock, settings) → `8f8da84` phase 2 (Together room on one clock) → `c0ded60` phase 3 (shared gallery, voice-note playback) |
| Live status | `.loop/STATUS` (PHASE, GATES, NOTES, NEXT) — keep it current |
| Mobile plan of record | `docs/MOBILE_PLAN.md` — architecture, design rules, phase records |
| Parity matrix | `docs/PARITY.md` — feature-by-feature web vs native, with honest "partial" notes at the top |
| Backlog of record | `.loop/prd.json` (story IDs E0…E15), phase order in `.loop/PLAN.md` |
| Human-only tasks | `.loop/HUMAN_TASKS.md` (H1–H33) — summarised in §8 |
| Sync protocol | ADR-007 + `packages/sync-protocol` (the shared-clock math the room uses) |
| Wire contracts | `packages/api-client/src/wire/*.ts` — **mirror the server's zod contracts exactly** |
| Server routes | `apps/web/src/app/api/**/route.ts` — the source of truth for every wire type |

Verified state at `c0ded60`: typecheck 6/6 · lint 3/3 · tests 4/4 (mobile 42,
api-client 30, web 393) · web build compiled. **Run the gates yourself before
the first edit** (§7) so you know your baseline.

## 2. Environment — the mechanics that will bite you

This is a **Windows host**. The bash tool available to you is **WSL with no
network**. All package-manager, gate and build commands run through Windows:

```
# Every pnpm/turbo gate, from the repo root:
CI=1 cmd.exe /c "corepack pnpm --config.verify-deps-before-run=false <script>"

# Adding RN dependencies — ALWAYS via expo install so SDK-58 versions resolve:
CI=1 cmd.exe /c "corepack pnpm --config.verify-deps-before-run=false --filter @lovora/mobile exec expo install <pkg>"
```

- WSL sees the repo at `/mnt/c/Users/kkc36/Projects/Lovora`; Windows sees
  `C:\Users\kkc36\Projects\Lovora`. Git/file tools work from WSL; package
  commands go through `cmd.exe`.
- Shell variable expansion is unreliable through the harness (`$var` can be
  eaten). For anything multi-step, **write a bash script file** to
  `C:\Users\kkc36\AppData\Local\Temp\`, then
  `sed -i 's/\r$//' <script> && bash <script>` (write tools emit CRLF).
- **EOL discipline:** the working tree is CRLF, the index is LF. There are
  thousands of EOL-only diffs at any moment. **Never `git add -A` / `add .`** —
  stage an explicit file list, each first normalised with
  `sed -i 's/\r$//' <file>`, then
  `git -c core.autocrlf=false add <files…>`.
- Never commit: `apps/mobile/.claude/`, `.vscode/`, `assets/expo.icon/`.
- Long commands (builds) may need `timeout_seconds` up to 300; the full web
  test suite alone runs ~100 s.

## 3. API/SDK facts — learned the hard way, take them as given

**React Native 0.88**
- `StyleSheet.absoluteFillObject` does not exist. Write
  `position: "absolute", top/left/right/bottom` explicitly.

**expo-haptics**
- No `lightAsync`. Use `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)`.

**react-native-youtube-iframe** (the room stage)
- **No imperative play/pause/rate methods.** Playback is prop-driven
  (`playing`, `playbackRate` state on the screen). `YoutubeIframeRef` only
  offers `getCurrentTime`, `getDuration`, `seekTo(s, allowSeekAhead)`,
  `getPlaybackRate`. Autoplay refusal → surface the "Tap to join" veil.

**expo-audio (SDK 58)**
- `player.play()` / `player.pause()` are **sync void** (no promise, no
  `.catch`). `player.seekTo(s)` returns `Promise<void>`.
- Recording: `useAudioRecorder` + metering → waveform peaks (see
  `apps/mobile/src/features/chat/recorder.ts` and `peaks.ts`).
- Playback through the iOS silent switch:
  `setAudioModeAsync({ playsInSilentMode: true })`.

**expo-video (SDK 58)**
- `VideoView` has **no `allowsFullscreen` prop**. Create players with
  `useVideoPlayer(url, (p) => { p.play(); })`.

**expo-file-system (SDK 58) — the NEW API**
- `File`, `Directory`, `Paths` (`Paths.cache`). Download with
  `File.downloadFileAsync(url, destinationFile)`. The old `downloadAsync`
  survives only as a legacy shim — do not use it.

**expo-media-library (SDK 58) — the NEW API**
- `Asset.create(localFileUri)` saves to the library;
  `requestPermissionsAsync()` asks. The legacy `saveToLibraryAsync` still
  exists but lint's `import/namespace` rule rejects it — use `Asset.create`.

**react-compiler lint (experiments.reactCompiler: true — these rules fail
CI, design for them up front)**
- **No ref writes during render.** Sync props into refs inside `useEffect`.
- **No synchronous `setState` inside effect bodies.** Do resets inside
  interval callbacks, in event handlers, or remount the component via `key`.
- **No impure calls in render** (`Date.now()`, `Math.random()`). Use
  `useNow(intervalMs)` from `apps/mobile/src/core/use-now.ts`.
- Async fetches in effects are fine with an `alive` cleanup flag.

**Expo Go limits (hard)**
- `react-native-webrtc`, CallKit/ConnectionService, background audio do **not
  work in Expo Go**. They require an EAS dev-client build
  (`apps/mobile/eas.json` profiles are ready; the human gate is §8/H16).

## 4. Architecture rules (violating any of these is a regression)

1. **The couple is derived from the verified session on every request.** No
   request ever supplies a couple id. Slugs are resolved against the couple's
   members server-side.
2. **Wire types mirror server zod contracts exactly.** Read the route handler
   (and its zod schema) before writing or changing anything in
   `packages/api-client/src/wire/`. The web re-exports from here.
3. **Idempotency is load-bearing.** Sends carry a `clientId` (a retried send
   is the same send). Side-effecting actions are posted with
   `idempotent: false` so the transport never auto-retries them. Reads are
   freely retryable.
4. **Poll budgets** (a poll must never write on every tick): chat delta-sync
   4 s while focused · home 30 s · presence pulse 45 s foregrounded · room
   1 s when a partner is here, 2.5 s solo, full re-sync on AppState active.
   Presence "places" (`PulsePlace`): `site | room | gallery | chat | away` —
   set via `setPulsePlace` on focus, cleared on blur.
5. **Design tokens are law.** Every colour, radius, spacing and duration
   comes from `@lovora/ui-tokens` through the RN bridge
   (`apps/mobile/src/theme/`). Never invent a value. One `Text`, one
   `Button`, one `Field` primitive; press states dim, never scale; 44 pt
   touch minimum; gold reserved for the moment, accent for the action.
6. **Pure model first.** Each feature's state machine lives framework-free in
   `apps/mobile/src/features/<feature>/model.ts` with vitest coverage; hooks
   (`use-<feature>.ts`) are thin shells; screens in `src/app/(app)/` compose.
   Follow the chat, room and gallery examples — they are the house style.
7. **Server seam for native surfaces.** When the web does something via
   server actions (`"use server"`), native needs a route handler following
   the `/api/home` + `/api/auth/native` + `/api/push/device` +
   `/api/media/attachment` pattern: session-derived context, zod-validated,
   rate-limited, and the wire types land in `packages/api-client`.

## 5. What is already built — do not rebuild it

**Server seam (phases 0–1):** `POST /api/auth/native` (password sign-in +
sliding refresh, bearer sessions), `GET/POST /api/home`,
`POST /api/push/device` (+ `push_devices` table, Expo fan-out beside web
push; calls → time-sensitive, messages → default).

**Mobile app (phases 0–3):**
- Auth gate → sign-in → `(app)` tabs (Together, Chat, Settings) with hidden
  routes `room` and `gallery`.
- Chat: inverted list, optimistic `clientId` sends, tap-to-retry, edits,
  deleted states, quotes, reactions, image attachments, voice-note recording
  + **playback** (waveform fills with progress), read/delivered ticks,
  typing, pagination, durable SQLite outbox (`lovora.db`) flushed on focus.
- Media producers: photo picker (2560 px / 480 px JPEG geometry via
  `expo-image-picker` + `expo-image-manipulator`), voice notes with metering
  peaks — both through `POST /api/media/attachment` (the web's
  prepare → store → record pipeline, same quota).
- Biometric shield (cold start + on background), settings (world accent
  picker persisted to the Keychain, app-lock toggle, sign out).
- Together room: shared-clock YouTube stage — the server owns the playhead;
  the client folds `/api/room` payloads with version-monotonic guard, event
  dedupe, after-cursor, 80-event history, clock estimation
  (`@lovora/sync-protocol`), nudge-then-seek corrections with doubling
  seek-gap, "Tap to join" autoplay veil, queue dock, room chat, eight
  floating reactions, `place: "room"`.
- Shared gallery: keyset-paged 3-column grid, All/Photos/Videos/Songs chips,
  summary stats strip, unseen badge, pull-to-refresh, infinite scroll,
  `place: "gallery"`; viewer = photo pager with dots and **save-to-device**
  (`Asset.create` over `File.downloadFileAsync`), YouTube embeds,
  `expo-video` for uploaded videos, shared `MiniAudio` stage for songs with
  tap-to-seek; comments read-only (composing stays on the web).
- `eas.json` with development / development-simulator / preview / production
  profiles.

**Pure-model test suites (keep them green, extend them):** chat model, room
model, gallery model, peaks, outbox rows, prefs, time, recorder — 42 mobile
tests; api-client transport + client 30; web 393.

## 6. Remaining work — phases 4–8, in order

### Phase 4 — gallery device upload + YouTube discovery (Expo Go compatible)

1. **Gallery uploads from the device.** The web path is server actions
   (`prepareUpload`/`saveUploaded` in `apps/web/src/lib/actions/media.ts` +
   browser processing in `lib/media/client-upload.ts` — 2560 px full /
   480 px thumb). Native chat already has the equivalent route:
   `POST /api/media/attachment` (origin=chat). **Extend that seam for
   `origin: "gallery"`** (server change: accept origin/caption/takenOn,
   same prepare→save→record pipeline, same quota + folder rules, add tests)
   or add `POST /api/media/gallery` on the same pattern (§4.7). Client:
   `expo-image-picker` (photos + videos), `expo-image-manipulator` for the
   photo geometry, multipart upload, optimistic cell, tap-to-retry from the
   local file, quota errors surfaced verbatim.
2. **YouTube discovery.** Routes already exist:
   `GET /api/youtube/search?q=…&pageToken=…` (search) and
   `?category=<movies|music|shorts|animation|news>` (live shelves), with
   duration/views filled by `GET /api/youtube/details`. Add wire types
   (`packages/api-client/src/wire/` — mirror the routes) +
   `client.youtube.search/details`, then native search + five shelves with
   one-tap **Add to gallery** and **Watch together / Add to queue** into the
   room (reuse the room actions).
3. **Room playback of uploaded files.** The room stage is YouTube-only today.
   Reuse the gallery viewer's `expo-video` / `MiniAudio` stages for
   `state.current` file items (no shared clock for files yet — say so in the
   UI copy, as the web does).
4. Model + tests for every pure part (upload state machine, discovery shelf
   folds). Update `docs/MOBILE_PLAN.md` + `docs/PARITY.md`.

### Phase 5 — the calls engine (blocked on the human dev-client build)

- **Prerequisite (human):** §8 H14/H15/H16 — Apple/Google accounts + EAS
  project, then `eas build --profile development` and install the dev
  client. Nothing in this phase is testable before that exists; do the
  code-only parts and mark the rest blocked, do not fake it.
- Code-only parts: install `react-native-webrtc` (+ `react-native-callkeep`
  for CallKit/ConnectionService), mic/camera permission plugins in
  `app.json`, the pure call state machine (fold `client.calls.sync` —
  `CallView`, signals `offer/answer/ice/restart` — with unit tests), the
  call screen UI, ringing UX, minimized call bar, and the room's
  movie-ducking slider (10–100%).
- Device-verified parts (after the build): RTCPeerConnection wiring,
  `client.calls.ice` (TURN creds — human task H17), CallKit ringing,
  background audio.

### Phase 6 — notifications, polish, performance

- Badges (unread chat / unseen gallery on the app icon),
  notification categories + reply-from-notification, tap deep-links into
  chat/room/gallery (registration already exists in `core/push`).
- Real app icon + splash art (current ones are placeholders — flag to the
  human, H20), store screenshots.
- Performance pass: profile the gallery grid (move to FlashList only if
  measured), image cache audit, cold-start budget < 2.5 s on a mid-range
  device.

### Phase 7 — production hardening (web + backend)

- **Sentry** (E0-005): web + mobile, release + route context, **no message or
  media content in telemetry** (PII scrubbing on).
- Structured server logs with request ids; verify `/api/health` covers DB +
  storage reads with safe output.
- **Cross-tenant isolation suite**: every couple-owned table/bucket/channel
  gets a cross-couple regression test in CI (P1 exit criteria — this is the
  gate that makes real users safe).
- Load-test numbers committed against MASTER_SPEC §2 targets.
- Compliance drafts: privacy policy, terms, community guidelines, DPIA
  (counsel sign-off is human, §8).

### Phase 8 — release readiness

- Production EAS build + store listings (copy, screenshots, review notes),
  Play closed-testing plan (H19), submission checklists.
- `docs/VERIFICATION.md` — honest per-requirement verification record.
- Hand the remaining human frontier (§8) back as an exact checklist.

## 7. Working protocol — every increment, no exceptions

1. **Read before write:** `docs/MOBILE_PLAN.md`, the server route, the
   existing feature of the same shape (chat/room/gallery), and the AGENTS/CLAUDE
   instructions at the repo root.
2. **Keep a task list** for the phase; small, coherent changes; one concern
   per commit.
3. **Pure model + tests first** where the feature has state.
4. **Gates before every commit**, from the repo root:
   ```
   CI=1 cmd.exe /c "corepack pnpm --config.verify-deps-before-run=false typecheck"
   CI=1 cmd.exe /c "corepack pnpm --config.verify-deps-before-run=false lint"
   CI=1 cmd.exe /c "corepack pnpm --config.verify-deps-before-run=false test"
   CI=1 cmd.exe /c "corepack pnpm --config.verify-deps-before-run=false build"
   ```
   Expected at `c0ded60`: 6/6, 3/3, 4/4 (mobile 42 · api-client 30 · web
   393), build compiled. A gate failure is investigated, never silenced.
5. **Stage explicitly** (§2 EOL discipline), commit with a conventional
   title + a body that lists what shipped and the `Gates:` line, then push:
   `CI=1 cmd.exe /c "git push"` (authorized on
   `autonomous/mobile-phase0` only).
6. **Update the record** every phase: `.loop/STATUS` (PHASE/STATUS/COMMIT/
   GATES/NOTES/NEXT), `docs/MOBILE_PLAN.md` (phase section),
   `docs/PARITY.md` (rows + top notes).
7. **Honesty rules:** never claim "verified/tested/working" without a
   corresponding execution you actually ran and read; anything that needs a
   device or a native build is stated as blocked with the exact human step
   that unblocks it; deferred work gets a written rationale in the plan doc,
   never a silent gap.

## 8. Human frontier — agents cannot do these; surface them, never fake them

| Gate | What | Unblocks |
| --- | --- | --- |
| H2 | Staging + production Neon projects + credentials | migrations, isolation tests, any real data |
| H3 | Budget approval (paid plans) | commercial hosting |
| H4 | Transactional email + sender domain | sign-up, password reset |
| H5 | Product identity, domain, legal entity | policies, store listings |
| H7–H9, H12 | ODPC/legal review, privacy+terms drafts, CSAM provider, age/consent | lawful processing, store submission |
| H14 | Apple Developer enrolment + APNs key | iOS builds, push on iOS |
| H15 | Google Play account | Android builds; 12 testers × 14 days (H19) |
| **H16** | **Expo/EAS project + `eas login` → `eas build --profile development`** | **the entire calls engine (phase 5) + dev-client testing** |
| H17 | TURN provider + cost cap | calls beyond the same LAN |
| H18 | Sentry / push credentials | observability, APNs/FCM fan-out |
| H20–H21 | Store listing sign-off; real-device verification | release |

## 9. "Production ready" means all of this

Every story in `.loop/prd.json` for the mobile epic done or explicitly
blocked-with-owner · gates green on a clean checkout · cross-tenant isolation
proven per table/bucket/channel · load numbers vs targets committed ·
compliance docs drafted · device-matrix results recorded ·
`docs/VERIFICATION.md` honest per requirement · `.loop/HUMAN_TASKS.md` holds
everything left for people. Until then, say exactly what tier is true:
**code-complete**, **device-verified**, or **store-ready** — never just "done".

## 10. Your first task

1. Run the §7 gates; confirm the `c0ded60` baseline (or diagnose drift).
2. Read §6 Phase 4 and the three files it names
   (`apps/web/src/lib/actions/media.ts`, `apps/web/src/app/api/media/attachment/route.ts`,
   `apps/web/src/lib/media/youtube-discovery.ts`).
3. Plan phase 4 as a task list, then start with the server seam
   (`origin: "gallery"`), wire types, and the upload model + tests.
4. Work in the §7 rhythm until phase 4 is committed, pushed and recorded.
