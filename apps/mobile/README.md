# Lovora mobile

The native Lovora app: Expo (SDK 58), React Native 0.88, expo-router, strict
TypeScript. A first-class client of the same backend the web ships — same
routes, same session semantics, same sync protocol — through
`@lovora/api-client`.

## Layout

```
src/
  app/          expo-router routes (gate → sign-in → (app) tabs: Together, Chat)
  core/         session (Keychain), API client, presence pulse, push, time
  features/     framework-free state machines (chat fold/sync/retry)
  theme/        @lovora/ui-tokens rendered for RN + ThemeProvider
  ui/           the primitives: Text, Button, Field, Wordmark
test/           vitest, node env, pure logic only
```

## Run

```bash
corepack pnpm --filter @lovora/mobile start        # Expo dev server
corepack pnpm --filter @lovora/mobile typecheck    # tsc --noEmit
corepack pnpm --filter @lovora/mobile lint         # expo lint
corepack pnpm --filter @lovora/mobile test         # vitest
```

Point it at a backend with `EXPO_PUBLIC_API_URL` (defaults to
`http://localhost:3000`). Release builds need `EXPO_PUBLIC_PROJECT_ID` (the
EAS project id) for push tokens.

## Engineering notes

- **Sessions** live in the Keychain/Keystore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`)
  and carry the web's `sessionVersion`: password changes and "sign out
  everywhere" revoke native devices with the web ones.
- **Chat** uses the web protocol: every send carries a `clientId`
  idempotency key, syncs fold through a pure state machine
  (`src/features/chat/model.ts`), and failed sends retry with the same key.
- **Presence** is one pulse beat every 45s while foregrounded; nothing runs
  in the background.
- **Push** is best-effort and person-scoped, exactly like a web-push
  subscription.

Icon and splash art are still the template placeholders — drop real Lovora
assets into `assets/images/` (same filenames) before a store build.
