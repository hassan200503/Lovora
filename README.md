# Lovora

**A private shared world for couples.** Messaging, WebRTC calls, synchronized watch-and-listen rooms, a shared gallery, memories, daily questions, and AI research grounded in citations.

[![CI](https://github.com/hassan200503/Lovora/actions/workflows/ci.yml/badge.svg)](https://github.com/hassan200503/Lovora/actions/workflows/ci.yml)
[![Security](https://github.com/hassan200503/Lovora/actions/workflows/security.yml/badge.svg)](https://github.com/hassan200503/Lovora/actions/workflows/security.yml)
[![Status: Production](https://img.shields.io/badge/status-production-brightgreen)](https://lovora-app.vercel.app/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 24+](https://img.shields.io/badge/node-%3E%3D24-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![pnpm 12.21.0](https://img.shields.io/badge/pnpm-12.21.0-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9+-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)](https://nextjs.org/)

[Live app](https://lovora-app.vercel.app/) · [Documentation](docs/) · [Deployment guide](DEPLOY.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

Lovora is live in production at https://lovora-app.vercel.app/.

---

## Overview

Lovora is a multi-tenant web application built for exactly two people. Each couple gets a private world with two seats, and every record belongs to a couple whose identity is derived from the authenticated session, never from request input. The product deliberately omits public feeds, followers, discovery, and advertising.

It replaces a scattered set of tools: chat, voice and video calls, watch parties, photo sharing, shared journals, and a daily question. All of it lives in one application under one privacy model.

### Design principles

- **Couple-scoped by default.** Every couple-owned table carries `couple_id` with row-level security enforcing default-deny access.
- **Session-derived identity.** The couple is read from the verified session; client-supplied relationship identifiers are never trusted.
- **Private by architecture.** Public profiles are opt-in and expose only allow-listed fields. Media is stored under couple-scoped paths and served through signed URLs.
- **Calm product surface.** No streaks, follower counts, or engagement mechanics.
- **Durable writes before broadcasts.** Durable state is written first, then broadcast, with a polling fallback during migration.
- **Adults only.** An 18+ attestation is required at signup.

---

## Screenshots

Captured from the production deployment on 7–8 December 2026.

| Landing page | Sign in | Create a world |
| --- | --- | --- |
| ![Landing page](docs/screenshots/production-home.png) | ![Sign in](docs/screenshots/production-login.webp) | ![Create a world](docs/screenshots/production-welcome.webp) |

---

## Features

### Couple experience

- **Private world for two** — invitation-based pairing, a database-enforced two-seat limit, session authentication (bcrypt password hashing and Google OAuth)
- **Messaging** — text, photos, voice notes, replies, reactions, a 15-minute edit window, delete for one or both, typing indicators, and delivery/read receipts
- **Calls** — WebRTC voice and video, TURN relay for restrictive networks, and Web Push alerts
- **Together room** — synchronized YouTube, upload, and podcast playback with server-versioned state, drift correction, queue, and in-room chat
- **Gallery** — couple-scoped photo, video, and audio storage with signed URLs and server-side MIME and size validation
- **Our story** — memories, milestones, plans, and discoveries in a shared timeline
- **Daily question** — one question per day; answers stay hidden until both partners respond
- **Shared learning** — topics the couple is studying together

### Discovery and research

- **Personalized feed** — a For You feed and topic channels, with per-person interests and mute/favorite controls
- **AI research** — Gemini-generated answers grounded in OpenAlex citations, structured lessons, quizzes, and follow-up threads
- **Live trends** — curated RSS and iNaturalist sources on a two-hour ingest cycle with de-duplication and topic tagging
- **Weekly digest** — a summary of discoveries, memories, and activity

### Personal spaces

- **Profiles** — per-person profiles with explicit private, shared, and public visibility
- **Journals** — personal journals with privacy controls
- **Tech radar** — skills tracking and a knowledge vault
- **Saved discoveries** — personal bookmarks from the feed

### Trust and safety

- **Data export** — JSON export of a couple's data
- **Deletion** — data purge with a grace period
- **Age gate** — 18+ attestation at signup

---

## Architecture

Lovora is a pnpm/Turborepo monorepo with a Next.js 16 App Router application, an Expo mobile client, and shared TypeScript packages.

```mermaid
flowchart TB
    subgraph Client["Client"]
        Browser["Next.js PWA (React 19)"]
        Mobile["Expo app"]
    end

    subgraph Application["Application"]
        Web["Next.js server: App Router, Server Actions"]
        API["Route handlers"]
    end

    subgraph Data["Data"]
        DB[("PostgreSQL (Neon) or PGlite\nDrizzle ORM")]
        Storage["Vercel Blob\ncouple-scoped paths"]
        Cache["TanStack Query"]
    end

    subgraph External["External services"]
        Auth["Google OAuth"]
        AI["Gemini API"]
        Sources["RSS / Atom, iNaturalist"]
        TURN["TURN relay"]
        Email["Transactional email"]
    end

    Browser --> Web
    Mobile --> API
    Browser <-->|WebRTC| Browser
    Web --> API
    API --> DB
    API --> Storage
    API --> Auth
    API --> AI
    API --> Sources
    API --> TURN
    API --> Email
    Browser --> Cache
```

### Technology stack

| Area | Technology |
| --- | --- |
| Web | Next.js 16.4.6 (App Router, Server Components), React 19.2.8, Tailwind CSS v4 |
| Client state | TanStack Query |
| API | Next.js route handlers and Server Actions |
| Database | PostgreSQL (Neon in production), PGlite locally, Drizzle ORM |
| Auth | First-party JWT sessions (`jose`, HS256), bcryptjs, Google OAuth |
| Storage | Vercel Blob |
| Realtime | WebRTC, Web Push (VAPID) |
| Mobile | Expo SDK 58, expo-router (in `apps/mobile`) |
| Build | Turborepo, pnpm workspaces |
| Quality | TypeScript (strict), ESLint 9, Vitest |

### Repository layout

```
lovora/
├── apps/
│   ├── web/                 # Next.js application
│   │   ├── src/app/         # Pages and API route handlers
│   │   ├── src/components/  # UI, organized by feature
│   │   ├── src/lib/         # Domain layer: db, actions, auth, chat, calls, media, research, ...
│   │   ├── drizzle/         # SQL migrations
│   │   └── public/          # PWA manifest and service worker
│   └── mobile/              # Expo app
├── packages/
│   ├── api-client/          # Typed client and wire contracts
│   ├── config/              # Shared TypeScript configuration
│   ├── domain/              # Framework-free product constants
│   ├── sync-protocol/       # Room synchronization and simulator
│   └── ui-tokens/           # Semantic design tokens
├── docs/                    # Product, architecture, security, and operations docs
├── .github/workflows/       # CI, security scans, scheduled jobs
├── security/                # Dependency audit policy
└── .loop/                   # Agent workflow bookkeeping
```

### Data model

The schema in `apps/web/src/lib/db/schema.ts` defines 48 tables, grouped by ownership:

- **Couple-scoped tables** carry `couple_id`, are protected by row-level security with default-deny policies, and use composite foreign keys such as `(parent_id, couple_id)` for child records.
- **Person-scoped tables** are reachable only through the authenticated user and carry an explicit `private`, `shared`, or `public` visibility.
- **Platform tables** (couples, people, trend sources, cache) have no tenant column and are never keyed by untrusted input.

Cross-couple denial is covered by the tenancy matrix tests in `apps/web/src/lib/db/`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full model.

---

## Security

### Controls

- **Authentication**: bcrypt password hashing (cost 12), Google OAuth 2.0 with PKCE and signed state cookies, HS256 session JWTs in httpOnly/Secure/SameSite=Lax cookies, and session revocation by version bump on password change.
- **Recovery**: single-use 6-digit codes with a 10-minute expiry, HMAC hashing, and per-IP/per-email rate limits.
- **Tenant isolation**: row-level security on every couple-owned table, session-derived couple context, composite foreign keys, and denial tests.
- **Web hardening**: nonce-based Content Security Policy with `strict-dynamic`, HSTS, `X-Frame-Options: DENY`, `nosniff`, COOP/CORP, and a CSP report endpoint.
- **Supply chain**: frozen lockfile, SHA-pinned GitHub Actions, Gitleaks full-history secret scanning, Semgrep SAST, and a dependency audit with an expiring allowlist (`security/audit-allowlist.json`).

### Automated checks

Security workflows run on every push, pull request, and on a weekly schedule. Findings from Gitleaks and Semgrep are uploaded to the repository's security tooling. Two high-severity transitive advisories in `node-forge` from the Expo tooling chain are time-limited waivers in `security/audit-allowlist.json`; they do not affect the production web runtime.

### Reporting a vulnerability

Report vulnerabilities privately to the maintainer rather than opening a public issue. See [SECURITY.md](SECURITY.md) for the disclosure process.

---

## Configuration

Copy [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env.local` (git-ignored).

### Required

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled PostgreSQL connection string (production only; local dev uses PGlite) |
| `SESSION_SECRET` | JWT signing key, 32+ random characters |

### Optional

| Variable | Purpose | Setup |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth | [DEPLOY.md](DEPLOY.md#sign-in-and-sign-up-with-google-about-10-minutes) |
| `EMAIL_PROVIDER`, `BREVO_API_KEY` or `RESEND_API_KEY` | Password recovery email | [DEPLOY.md](DEPLOY.md#password-recovery-by-email-about-10-minutes) |
| `GEMINI_API_KEY` | AI research | [DEPLOY.md](DEPLOY.md#ai-research-free-gemini-key) |
| `YOUTUBE_API_KEY` | YouTube discovery search | [DEPLOY.md](DEPLOY.md#gallery-live-youtube-search-free-key) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob uploads | [DEPLOY.md](DEPLOY.md#shared-photo-storage-vercel-blob-about-5-minutes-free-1-gb) |
| `METERED_TURN_DOMAIN`, `METERED_TURN_API_KEY` | TURN relay for calls | [DEPLOY.md](DEPLOY.md#calls-on-mobile-data-recommended-free-about-5-minutes) |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | Error tracking | [DEPLOY.md](DEPLOY.md#error-tracking-sentry-optional-free) |
| `APP_URL` | Public origin, no trailing slash | — |
| `CRON_SECRET` | Protects `/api/cron/*` endpoints | — |
| `VAPID_SUBJECT` | Contact for Web Push VAPID | — |

Local development needs no `DATABASE_URL`; PGlite stores data in `apps/web/.data/` (git-ignored).

---

## Getting started

Requires Node.js 24+ and pnpm 12.21.0.

```bash
git clone https://github.com/hassan200503/Lovora.git
cd Lovora
corepack enable pnpm
pnpm run setup
pnpm dev
```

`pnpm run setup` installs dependencies, generates Next.js route types, and seeds fictional demo accounts (Alex and Sam). Demo credentials are written to the git-ignored `apps/web/.env.local`. Open <http://localhost:3000>.

```bash
pnpm reset    # clear local data and return to /welcome
```

---

## Development

### Commands

```bash
# Quality
pnpm typegen        # generate Next.js route types
pnpm typecheck      # tsc --noEmit across workspace packages
pnpm lint           # ESLint
pnpm test           # Vitest unit and integration tests
pnpm build          # production build
pnpm check          # typecheck, lint, test, build

# Database and operations
pnpm db:generate    # generate a migration from schema changes
pnpm db:migrate     # apply pending migrations
pnpm seed           # seed fictional demo data
pnpm audit:deps     # dependency audit policy
pnpm ingest --force # fetch live trends
pnpm retag          # re-apply topic rules to stored trends

# Audits (require a seeded app on :3100)
pnpm a11y
pnpm motion
```

### Verification gates

A change is complete when typegen, typecheck, lint, test, build, and the dependency audit pass. CI runs these in [`.github/workflows/ci.yml`](.github/workflows/ci.yml), and `CI / check` is the required check for merge.

### Tests

Tests use Vitest with an in-memory PGlite database. Unit tests sit alongside the code (`src/**/*.test.ts`), and integration tests cover database, auth, and tenancy behavior. Add a regression test with each bug fix and a cross-couple denial test with each new couple-owned table.

### Workflow

1. Create a feature branch.
2. Make the change with tests and documentation updates.
3. Run `pnpm check` and `pnpm audit:deps`.
4. Commit using [Conventional Commits](https://www.conventionalcommits.org/).
5. Open a pull request using [`.github/pull_request_template.md`](.github/pull_request_template.md).

### Troubleshooting

- **Database locked** — PGlite allows one process at a time. Stop `pnpm dev` before running database scripts.
- **`PageProps` type errors** — run `pnpm typegen`.
- **`pnpm` not found** — run `corepack enable pnpm`; on Windows without admin rights, install the Corepack shim into a user directory and add it to `PATH`.
- **Test database errors** — run `pnpm test` from the workspace root; migrations are applied automatically.

See [CONTRIBUTING.md](CONTRIBUTING.md) for coding standards, security rules, and review requirements.

---

## Deployment

Production runs on Vercel with Neon PostgreSQL: <https://lovora-app.vercel.app/>.

1. Import the repository in Vercel and set the root directory to `apps/web`.
2. Set `DATABASE_URL`, `SESSION_SECRET`, and `APP_URL`. Add the optional variables for the features you enable.
3. Deploy. The `vercel-build` script applies pending migrations before each build.

Scheduled GitHub Actions handle trend ingestion, ritual reminders, deletion purges, and the legacy photo backfill.

| Environment | Host | Database |
| --- | --- | --- |
| Local | `localhost:3000` | PGlite in `apps/web/.data/` |
| Preview | Vercel preview | Neon branch |
| Production | Vercel production | Neon production project |

Rollback is a promotion of the previous Vercel deployment. Schema changes follow an expand-contract pattern so the previous release remains compatible for one release.

See [DEPLOY.md](DEPLOY.md) for step-by-step guides, and [docs/RUNBOOK.md](docs/RUNBOOK.md) for incident procedures.

---

## Documentation

| Document | Purpose |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, data model, protocols |
| [docs/SECURITY.md](docs/SECURITY.md) | Threat model and controls |
| [docs/PRIVACY.md](docs/PRIVACY.md) | Privacy model and data handling |
| [docs/PRODUCT.md](docs/PRODUCT.md) | Vision, users, metrics, roadmap |
| [docs/DESIGN.md](docs/DESIGN.md) | UI patterns, tokens, accessibility |
| [docs/COMPLIANCE.md](docs/COMPLIANCE.md) | GDPR, COPPA, and jurisdictional constraints |
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | Operational procedures |
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | Verification evidence |
| [docs/PARITY.md](docs/PARITY.md) | Feature maturity matrix |
| [docs/MOBILE_PLAN.md](docs/MOBILE_PLAN.md) | Mobile client plan |
| [docs/adr/](docs/adr/) | Architecture Decision Records (7) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Development guide |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [SECURITY.md](SECURITY.md) | Security policy |
| [DEPLOY.md](DEPLOY.md) | Deployment guide |

---

## Roadmap

Current state: v0.1.0, live in production.

**In progress**

- Durable realtime transport to replace polling in chat, rooms, and calls
- Media quotas and a content-scanning provider
- Expo mobile client: phase 0 shipped; native calling and store release in progress
- Trust and safety: reporting, blocking, and moderation workflows
- End-to-end and load testing

**Planned**

- Internationalization
- Optional premium tier (storage and AI limits)
- Licensed music catalogue
- Screen sharing
- Multi-factor authentication

See [docs/PARITY.md](docs/PARITY.md) for feature maturity and [docs/MOBILE_PLAN.md](docs/MOBILE_PLAN.md) for the mobile plan.

---

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first, then open an issue or discussion before starting significant work.

Please do not open public issues for security vulnerabilities; follow [SECURITY.md](SECURITY.md).

---

## License

Released under the [MIT License](LICENSE). Copyright (c) 2024 Hassan Khalid.

## Acknowledgments

Built on open-source software including Next.js, React, Drizzle ORM, TanStack Query, Tailwind CSS, Vitest, Turborepo, and Expo. Thanks to Vercel, Neon, Google AI, OpenAlex, and iNaturalist for the services the project depends on.
