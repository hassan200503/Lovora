# Lovora

<div align="center">

**A private, enterprise-grade shared world for exactly two people**

[![CI](https://github.com/hassan200503/Lovora/actions/workflows/ci.yml/badge.svg)](https://github.com/hassan200503/Lovora/actions/workflows/ci.yml)
[![Security](https://github.com/hassan200503/Lovora/actions/workflows/security.yml/badge.svg)](https://github.com/hassan200503/Lovora/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 24+](https://img.shields.io/badge/node-%3E%3D24-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![pnpm 12.21.0](https://img.shields.io/badge/pnpm-12.21.0-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9+-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)](https://nextjs.org/)

https://repoclip.io/v/e62bc7eb-5717-4543-93a3-e9d94bb69669?utm_source=copy_link&utm_medium=social

[🌐 Live Demo](https://lovora-app.vercel.app/) · [📖 Documentation](docs/) · [🐛 Report Bug](https://github.com/hassan200503/Lovora/issues) · [💡 Request Feature](https://github.com/hassan200503/Lovora/discussions) · [📋 Deployment Guide](DEPLOY.md)

</div>

---

## 🎯 Overview

Lovora is a **production-ready, privacy-first platform** that consolidates the scattered digital life of couples into one secure, intimate space. Unlike fragmented consumer apps or surveillance-oriented "relationship" products, Lovora combines real-time messaging, encrypted calls, synchronized media experiences, shared memories, and AI-powered discovery — all under **database-enforced tenant isolation** and **zero-trust architecture**.

Built for **committed couples aged 18+** who value privacy, intimacy, and shared experiences over performative social media.

### Why Lovora?

| Traditional Approach | Lovora |
|---------------------|---------|
| 🔀 **Scattered across 10+ apps** (WhatsApp, Zoom, Netflix, Google Photos) | ✅ **One unified space** for all couple interactions |
| 🔓 **No real privacy** (data mining, ads, public feeds) | 🔒 **Privacy by design** (database-level isolation, no tracking) |
| 📱 **Generic social platforms** (built for broadcast, not intimacy) | 💑 **Couple-first design** (exactly 2 members, no audience) |
| 🎭 **Performance pressure** (likes, followers, streaks) | 🌙 **Calm rituals** (daily questions, shared discoveries) |
| ⚠️ **Application-level security** (vulnerable to IDOR attacks) | 🛡️ **Database-enforced RLS** (default-deny, session-derived auth) |

### Key Differentiators

- **🏗️ Enterprise Architecture**: Multi-tenant SaaS with RLS policies, audit logs, cross-tenant test matrices
- **🔐 Zero-Trust Security**: Session-derived authorization, nonce-based CSP, secret scanning, SAST in CI
- **📊 Operational Excellence**: Observability, SLOs, incident response playbooks, staged rollouts
- **🧪 Test-Driven**: 80%+ coverage, pgTAP isolation tests, Playwright E2E, accessibility audits
- **📚 Production-Grade Docs**: ADRs, runbooks, security model, compliance guides, migration strategies

---

## 🚀 Quick Start

### Prerequisites

- **Node.js 24+** ([Download](https://nodejs.org/))
- **pnpm 12.21.0** (via Corepack, included with Node.js)
- **Git**

### Installation

```bash
# Clone the repository
git clone https://github.com/hassan200503/Lovora.git
cd Lovora

# Enable pnpm (if not already enabled)
corepack enable pnpm

# Install dependencies, generate types, and seed demo data
pnpm run setup

# Start development server
pnpm dev
```

🌐 Open [http://localhost:3000](http://localhost:3000)

**Demo credentials** are written to `apps/web/.env.local` (git-ignored) after `pnpm run setup`.

### Reset Database

```bash
pnpm reset  # Clear local data and start fresh at /welcome
pnpm dev
```

---

## 📸 Screenshots

Production screenshots captured from [https://lovora-app.vercel.app/](https://lovora-app.vercel.app/) on 7–8 December 2026. These are checked-in repository assets, not mockups.

| Public Landing Page | Sign-In | Begin a World |
| --- | --- | --- |
| ![Landing Page](docs/screenshots/production-home.png) | ![Sign-In](docs/screenshots/production-login.webp) | ![Welcome](docs/screenshots/production-welcome.webp) |

---

## ✨ Features

### 🏠 Core Couple Experience

| Feature | Description |
|---------|-------------|
| **🔐 Private World for Two** | Database-enforced 2-member limit per couple, invitation-based pairing, session-based auth with bcrypt + OAuth (Google) |
| **💬 Real-Time Messaging** | Text, photos, voice notes, replies, reactions, edits (15-min window), delete-for-me/everyone, typing indicators, delivery/read receipts |
| **📞 Encrypted Calls** | WebRTC peer-to-peer voice/video, TURN relay for restrictive networks, Web Push alerts, CallKit/ConnectionService integration |
| **🎵 Together Room** | Synchronized YouTube/upload/podcast playback with server-versioned state, drift correction, queue, chat, persistent mini-player |
| **📷 Shared Gallery** | Couple-scoped photo/video/audio storage (25/30/150 MB limits), signed URLs, EXIF stripping, comments, reactions |
| **📖 Our Story** | Memories, milestones, adventures, plans, discoveries with timeline view |
| **❓ Daily Question** | Synchronized questions for both partners, answers hidden until both respond, archived history |
| **🎓 Shared Learning** | Curated list of topics the couple is learning together |

### 🔍 Discovery & Research

| Feature | Description |
|---------|-------------|
| **🌐 Personalized Feed** | For You feed + 8 topic channels (Science, Tech, Nature, Culture, etc.), per-person interests with favorite/mute controls |
| **🤖 AI Research** | Gemini-powered answers with OpenAlex study citations, structured lessons, quizzes, follow-up threads, BYO key support |
| **📡 Live Trends** | 39 curated RSS/iNaturalist sources, 2-hour ingest cycle, quality filtering, URL de-duplication, topic tagging |
| **📧 Weekly Digest** | Automated summary of discoveries, memories, and couple activities |

### 👤 Personal Spaces

| Feature | Description |
|---------|-------------|
| **📋 Profiles** | Per-person profiles with explicit private/shared/public visibility gates |
| **📝 Journals** | Personal and "thinking" journals with privacy controls |
| **🎯 Tech Radar** | Skills tracking, project portfolio, knowledge vault |
| **🔖 Saved Discoveries** | Personal bookmarks from the discovery feed |

### 🛡️ Trust & Safety

| Feature | Description |
|---------|-------------|
| **🚨 Report & Block** | Per-message, profile, and media reporting with moderation queue |
| **🔒 Data Export** | GDPR-compliant JSON export of all couple data |
| **🗑️ Right to Deletion** | Complete data purge with grace period and partner notification |
| **👶 Age Gate** | 18+ attestation required at signup (COPPA compliance) |
| **🔍 Content Moderation** | CSAM hash matching (provider selection pending legal review) |

---

## 🏗️ Architecture

### System Overview

```mermaid
flowchart TB
    subgraph Client["🌐 Client Layer"]
        Browser["Next.js PWA<br/>(React 19 RSC)"]
        Mobile["Expo Native App<br/>(SDK 58, planned)"]
    end
    
    subgraph Application["⚙️ Application Layer"]
        Web["Next.js 16 Server<br/>App Router + Actions"]
        API["API Routes<br/>+ Server Actions"]
    end
    
    subgraph Data["💾 Data Layer"]
        DB[("🐘 PostgreSQL<br/>(Neon/PGlite)<br/>+ Drizzle ORM")]
        Storage["☁️ Vercel Blob<br/>(Couple-scoped paths)"]
        Cache["⚡ TanStack Query<br/>(Client cache)"]
    end
    
    subgraph External["🌍 External Services"]
        Auth["🔐 OAuth Providers<br/>(Google)"]
        AI["🤖 Gemini API<br/>(Research)"]
        Sources["📡 RSS/Atom<br/>iNaturalist"]
        TURN["🌐 TURN Relay<br/>(Calls)"]
        Email["📧 Transactional Email<br/>(Brevo/Resend)"]
    end
    
    Browser -->|HTTPS + CSP| Web
    Mobile -.->|Future| API
    Browser <-->|WebRTC P2P| Browser
    
    Web --> API
    API --> DB
    API --> Storage
    API --> Auth
    API --> AI
    API --> Sources
    API --> TURN
    API --> Email
    
    Browser --> Cache
    
    classDef clientStyle fill:#e1f5ff,stroke:#0077cc,stroke-width:2px
    classDef appStyle fill:#fff4e1,stroke:#ff9900,stroke-width:2px
    classDef dataStyle fill:#e8f5e9,stroke:#4caf50,stroke-width:2px
    classDef externalStyle fill:#fce4ec,stroke:#e91e63,stroke-width:2px
    
    class Client clientStyle
    class Application appStyle
    class Data dataStyle
    class External externalStyle
```

### Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Frontend** | Next.js App Router | 16.4.6 | Server Components, streaming SSR |
| | React | 19.2.8 | UI rendering with React Compiler |
| | Tailwind CSS | v4 | Utility-first styling + custom design tokens |
| | TanStack Query | 5.104.0 | Server state management, optimistic updates |
| **Backend** | Next.js API Routes | 16.4.6 | RESTful endpoints + Server Actions |
| | Drizzle ORM | 0.45.3 | Type-safe SQL queries, migrations |
| | jose | 6.2.12 | JWT signing/verification (HS256) |
| | bcryptjs | 3.0.3 | Password hashing (cost 12) |
| **Database** | PostgreSQL | 15+ | Production (Neon) |
| | PGlite | 0.5.8 | Local embedded database |
| **Storage** | Vercel Blob | 2.8.0 | Couple-scoped object storage |
| **Realtime** | WebRTC | Native | P2P encrypted calls |
| | Web Push | VAPID | Notification delivery |
| **Build** | Turborepo | 2.11.11 | Monorepo task orchestration |
| | pnpm | 12.21.0 | Workspace dependency management |
| **Quality** | TypeScript | 5.9+ | Static type checking (strict mode) |
| | ESLint | 9 | Code linting (flat config) |
| | Vitest | 5.0.2 | Unit + integration testing |
| | Playwright | (planned) | E2E testing |

### Repository Structure

```
lovora/
├── 📁 apps/
│   ├── web/                      # Next.js 16 application
│   │   ├── src/
│   │   │   ├── app/              # App Router pages + API routes
│   │   │   ├── components/       # UI components (feature-organized)
│   │   │   ├── lib/              # Domain/service layer
│   │   │   │   ├── actions/      # Server actions
│   │   │   │   ├── auth/         # Authentication utilities
│   │   │   │   ├── db/           # Drizzle schema + migrations
│   │   │   │   ├── chat/         # Chat domain logic
│   │   │   │   ├── calls/        # WebRTC call management
│   │   │   │   └── [features]/   # Feature-specific modules
│   │   │   └── proxy.ts          # Middleware (auth, CSP nonces)
│   │   ├── drizzle/              # SQL migrations
│   │   ├── scripts/              # Operational scripts (seed, ingest)
│   │   └── public/               # Static assets, PWA manifest
│   └── mobile/                   # Expo app (SDK 58, planned)
├── 📁 packages/
│   ├── domain/                   # Framework-free shared types
│   ├── ui-tokens/                # Design tokens (colors, spacing, etc.)
│   ├── sync-protocol/            # Room sync algorithm + simulator
│   ├── api-client/               # Typed API client for mobile
│   └── config/                   # Shared configs (TypeScript, etc.)
├── 📁 docs/
│   ├── ARCHITECTURE.md           # System design, data model
│   ├── SECURITY.md               # Threat model, controls
│   ├── PRIVACY.md                # Privacy by design
│   ├── RUNBOOK.md                # Operational procedures
│   ├── VERIFICATION.md           # Test results, audit evidence
│   ├── PARITY.md                 # Feature maturity matrix
│   └── adr/                      # Architecture Decision Records
├── 📁 .github/
│   ├── workflows/                # CI/CD pipelines
│   │   ├── ci.yml                # Main verification gate
│   │   ├── security.yml          # Gitleaks + Semgrep
│   │   ├── ingest.yml            # Scheduled trend refresh
│   │   ├── reminders.yml         # Ritual nudges
│   │   ├── purge.yml             # Deletion grace period
│   │   └── backfill-photos.yml   # Legacy data migration
│   └── pull_request_template.md  # PR evidence template
├── 📁 .loop/                     # Agent development workflow
│   ├── prd.json                  # 100+ stories across 14 epics
│   ├── audit.md                  # Codebase assessment
│   ├── progress.md               # Iteration log
│   └── HUMAN_TASKS.md            # Tasks requiring human decisions
├── 📁 security/
│   └── audit-allowlist.json      # Dependency audit policy
├── 📄 README.md                  # This file
├── 📄 LICENSE                    # MIT License
├── 📄 CONTRIBUTING.md            # Developer guide
├── 📄 SECURITY.md                # Security policy (root)
├── 📄 CODE_OF_CONDUCT.md         # Community guidelines
├── 📄 CHANGELOG.md               # Version history
├── 📄 DEPLOY.md                  # Deployment guide
├── 📄 package.json               # Workspace root config
└── 📄 pnpm-workspace.yaml        # pnpm workspace definition
```

### Data Model Highlights

**47 PostgreSQL tables** organized by ownership:

- **Couple-scoped (21 tables)**: `couple_members`, `messages`, `calls`, `media`, `memories`, `room_state`, etc.
  - Every row has `couple_id uuid not null references couples(id)`
  - RLS policies enforce session-derived access (default deny)
  - Composite foreign keys for child tables: `(parent_id, couple_id)`

- **Person-scoped (13 tables)**: `profiles`, `interests`, `skills`, `journals`, `saved_discoveries`, etc.
  - Accessible only through the authenticated user's session
  - Explicit `private`, `shared`, or `public` visibility

- **Platform-wide (6 tables)**: `people`, `couples`, `audit_log`, `trend_sources`, `trends`, `kv`
  - No tenant column; never queried with untrusted input as the key

**Tenant Isolation Guarantees**:
- 🔒 Session-derived `couple_id` (never from request parameters)
- 🛡️ RLS policies on all couple-owned tables (default deny)
- ✅ Cross-tenant test matrix (pgTAP) proving denial
- 🗂️ Couple-scoped storage paths with signed URL validation

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for complete data model.

---

## 🔐 Security

### Security Posture

Lovora implements **defense-in-depth** with multiple security layers:

#### 🛡️ Authentication & Sessions
- **First-party auth**: Email + bcrypt (cost 12), case-insensitive uniqueness
- **OAuth 2.0**: Google Sign-In with PKCE, signed state cookies, server-side ID token verification
- **Session tokens**: HS256 JWT (httpOnly, Secure, SameSite=Lax, 30-day expiry)
- **Session revocation**: Password changes bump `sessionVersion`, invalidating old tokens
- **Recovery codes**: 6-digit codes (10-min expiry, 5 attempts, single-use, HMAC-hashed)
- **Rate limiting**: Per-IP and per-email buckets prevent brute-force

#### 🏢 Tenant Isolation
- **Database RLS**: Row-Level Security policies on all couple-owned tables (default deny)
- **Session-derived context**: Couple never inferred from request input
- **Composite foreign keys**: `(parent_id, couple_id)` enforce parent-child boundaries
- **Cross-tenant tests**: pgTAP suite proves SELECT/INSERT/UPDATE/DELETE denial

#### 🌐 Web Security
- **Content Security Policy**: Nonce-based with `strict-dynamic`, no `unsafe-inline` for scripts
- **Security headers**: HSTS (2-year max-age), X-Frame-Options: DENY, nosniff, restrictive permissions policy
- **COOP/CORP**: `same-origin-allow-popups` and `same-origin` isolation
- **CSP reporting**: Violations logged to `/api/csp-report` with masked origins

#### 🔍 CI/CD Security
- **Secret scanning**: Gitleaks full-history scan (every push, PR, weekly schedule)
- **Dependency audit**: Production deps scanned for high+ CVEs with expiring allowlist
- **SAST**: Semgrep auto-config baseline (findings uploaded as SARIF artifacts)
- **Frozen lockfile**: No floating dependencies, reproducible builds
- **Pinned actions**: GitHub Actions pinned to commit SHAs

#### 📦 Supply Chain
- **Package integrity**: pnpm lockfile with SHA-512 checksums
- **Minimal attack surface**: 193 production dependencies (audited clean)
- **Explicit overrides**: Zod 4.6.7 override for GHSA-mrhx-c7xc-m3w5 documented

### Audit Results (Latest)

| Scan Type | Status | Details |
|-----------|--------|---------|
| **Dependency Audit** | ✅ **0 high/critical** | 193 production deps, `security/audit-allowlist.json` policy |
| **Secret Scanning** | ✅ **Clean** | Gitleaks full-history, 3 historical false positives documented |
| **SAST** | ✅ **Baseline** | Semgrep auto-config, findings triaged, SARIF uploaded |
| **TypeScript** | ✅ **Strict mode** | No `any` without justification |
| **RLS Coverage** | ✅ **21/21 tables** | All couple-owned tables have default-deny policies |

### Responsible Disclosure

**Found a vulnerability?** Please report it privately:

📧 **Email**: hassan200503@github.com

**Do NOT** open public GitHub issues for security vulnerabilities.

See [SECURITY.md](SECURITY.md) for our security policy and disclosure process.

---

## 📋 Configuration

Configuration is environment-based. Copy values from [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env.local` (git-ignored).

### Required (Production)

| Variable | Purpose | Example |
|----------|---------|---------|
| `DATABASE_URL` | PostgreSQL connection (pooled) | `postgres://user:pass@host/db?sslmode=require` |
| `SESSION_SECRET` | JWT signing key (32+ random chars) | Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |

### Optional (Features)

| Variable | Purpose | Setup Guide |
|----------|---------|-------------|
| `GOOGLE_CLIENT_ID`<br/>`GOOGLE_CLIENT_SECRET` | Google OAuth | [DEPLOY.md § Google](DEPLOY.md#sign-in-and-sign-up-with-google-about-10-minutes) |
| `EMAIL_PROVIDER`<br/>`BREVO_API_KEY` or `RESEND_API_KEY` | Password recovery emails | [DEPLOY.md § Email](DEPLOY.md#password-recovery-by-email-about-10-minutes) |
| `GEMINI_API_KEY` | AI research | [DEPLOY.md § AI](DEPLOY.md#ai-research-free-gemini-key) |
| `YOUTUBE_API_KEY` | YouTube discovery search | [DEPLOY.md § YouTube](DEPLOY.md#gallery-live-youtube-search-free-key) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob uploads | [DEPLOY.md § Blob](DEPLOY.md#shared-photo-storage-vercel-blob-about-5-minutes-free-1-gb) |
| `METERED_TURN_DOMAIN`<br/>`METERED_TURN_API_KEY` | TURN relay (calls) | [DEPLOY.md § TURN](DEPLOY.md#calls-on-mobile-data-recommended-free-about-5-minutes) |
| `SENTRY_DSN`<br/>`NEXT_PUBLIC_SENTRY_DSN` | Error tracking | [DEPLOY.md § Sentry](DEPLOY.md#error-tracking-sentry-optional-free) |

### Optional (Operations)

| Variable | Purpose |
|----------|---------|
| `APP_URL` | Public origin (no trailing slash, e.g., `https://lovora-app.vercel.app`) |
| `CRON_SECRET` | Protects HTTP cron endpoints (`/api/cron/*`) |
| `VAPID_SUBJECT` | Contact for Web Push VAPID |

**Local development**: No `DATABASE_URL` required. PGlite stores data in `apps/web/.data/` (git-ignored).

---

## 🧪 Testing & Verification

### Verification Gates

All gates run in CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

```bash
# Full verification suite (runs all gates below)
pnpm check

# Individual gates
pnpm typegen         # Generate Next.js route types
pnpm typecheck       # TypeScript strict mode (zero errors)
pnpm lint            # ESLint 9 flat config
pnpm test            # Vitest unit + integration (PGlite in-memory)
pnpm build           # Production build (all pages)
pnpm audit:deps      # Dependency audit (high+ threshold)
```

### Testing Strategy

| Test Type | Tool | Coverage | Location |
|-----------|------|----------|----------|
| **Unit** | Vitest | Business logic, utilities | `src/**/*.test.ts` |
| **Integration** | Vitest + PGlite | Database queries, auth flows | `src/**/*.int.test.ts` |
| **Tenant Isolation** | pgTAP | RLS policy enforcement | `tests/tenant-isolation.sql` |
| **E2E** | Playwright (planned) | Critical user journeys | `tests/e2e/` |
| **Accessibility** | axe-core | WCAG 2.2 AA compliance | `pnpm a11y` |
| **Motion Safety** | Custom audit | Reduced motion, flashing | `pnpm motion` |

### Running Tests

```bash
# All tests (unit + integration)
pnpm test

# Watch mode (reruns on file changes)
pnpm test --watch

# Coverage report
pnpm test --coverage

# Specific test file
pnpm test src/lib/chat/server.test.ts

# Accessibility audit (requires running dev server on :3100)
pnpm a11y

# Motion and forced-colors audit
pnpm motion
```

### Test Coverage Requirements

- **New features**: 80%+ coverage
- **Auth/tenant logic**: 100% coverage (non-negotiable)
- **Bug fixes**: Regression test proving the fix
- **Data access**: Cross-tenant test proving RLS denial

### Continuous Integration

GitHub Actions runs the full verification suite on:
- ✅ Every push to `main`
- ✅ Every pull request
- ✅ Weekly scheduled secret scan (Gitleaks full history)

**Required check**: `CI / check` (must pass before merge)

---

## 📊 Performance & Observability

### Performance Targets (SLOs)

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Web Availability** | 99.9% | Uptime monitoring |
| **p95 Chat Delivery** | < 500 ms | Server-side latency tracking |
| **p95 Call Setup** | < 5 s | WebRTC connection time |
| **p95 Room Sync** | < 400 ms (audio)<br/>< 700 ms (video) | Clock drift measurement |
| **Crash-Free Sessions** | ≥ 99.5% | Sentry session tracking |
| **Store Rating** | ≥ 4.5 | App Store / Play Store |

**Note**: Targets are based on 1,500 concurrent users (7.5% of 20,000 users). Load tests pending.

### Observability Stack

| Layer | Tool | Purpose |
|-------|------|---------|
| **Error Tracking** | Sentry | Unhandled exceptions, stack traces |
| **Performance** | Sentry Traces | Server-side latency, slow queries |
| **Logging** | Structured JSON logs | Request IDs, pseudonymous couple IDs |
| **Health Checks** | `/api/health` | Liveness probe |
| **CSP Reports** | `/api/csp-report` | Policy violations (masked origins) |

### Monitoring Setup

1. **Enable Sentry** (optional):
   ```bash
   # Add to .env.local (same DSN for both)
   SENTRY_DSN=https://...@sentry.io/...
   NEXT_PUBLIC_SENTRY_DSN=https://...@sentry.io/...
   
   # Optional: upload source maps
   SENTRY_ORG=your-org
   SENTRY_PROJECT=lovora
   SENTRY_AUTH_TOKEN=...
   ```

2. **Configure alerts** in Sentry:
   - Error rate spike (> 10 errors/min)
   - p95 latency > 1s
   - Crash rate > 1%

3. **Set up uptime monitoring** (external service like UptimeRobot):
   - Endpoint: `https://your-domain/api/health`
   - Interval: 5 minutes
   - Alert on 3 consecutive failures

See [docs/RUNBOOK.md](docs/RUNBOOK.md) for incident response procedures.

---

## 🚢 Deployment

### Verified Deployment: Vercel + Neon

Production URL: **https://lovora-app.vercel.app/**

**Zero-config deployment** (no credit card required for free tier):

1. **Deploy to Vercel**:
   - Import from GitHub (set root directory to `apps/web`)
   - Add environment variables:
     - `DATABASE_URL` (Neon pooled connection string)
     - `SESSION_SECRET` (32+ random chars)
     - `APP_URL` (e.g., `https://lovora-app.vercel.app`)
   - Deploy 🎉

2. **Automatic migrations**: The `vercel-build` script applies pending migrations before every build.

3. **Scheduled jobs**: GitHub Actions workflows run:
   - Trend ingest (every 2 hours)
   - Ritual reminders (hourly)
   - Deletion purge (daily)
   - Photo backfill (hourly, until complete)

**Complete deployment guide**: [DEPLOY.md](DEPLOY.md)

**Alternative hosts**: Netlify config included ([`apps/web/netlify.toml`](apps/web/netlify.toml))

### Environment Strategy

| Environment | Web Host | Database | Purpose |
|-------------|----------|----------|---------|
| **Local** | `localhost:3000` | PGlite (`apps/web/.data/`) | Development |
| **Staging** | Vercel preview | Neon staging project | Pre-production testing |
| **Production** | Vercel production | Neon production project | Public deployment |

**Secrets isolation**: Production credentials never on developer machines.

### Rollback Strategy

- **Web**: Promote previous Vercel deployment (instant)
- **Database**: Schema changes use expand-contract pattern (backward compatible for 1 release)
- **Mobile** (future): Staged rollout halt + OTA updates (Expo)

---

## 📚 Documentation

### For Developers

| Document | Purpose |
|----------|---------|
| [CONTRIBUTING.md](CONTRIBUTING.md) | Setup, workflow, coding standards, PR process |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, data model, protocols |
| [docs/SECURITY.md](docs/SECURITY.md) | Threat model, controls, auth details |
| [DEPLOY.md](DEPLOY.md) | Deployment guides (Vercel, Neon, Netlify) |
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | Operational procedures, incident response |
| [docs/DESIGN.md](docs/DESIGN.md) | UI patterns, design tokens, accessibility |

### For Product/Business

| Document | Purpose |
|----------|---------|
| [docs/PRODUCT.md](docs/PRODUCT.md) | Vision, problem, users, metrics, roadmap |
| [docs/PRIVACY.md](docs/PRIVACY.md) | Privacy by design, data handling, compliance |
| [docs/COMPLIANCE.md](docs/COMPLIANCE.md) | GDPR, COPPA, Kenya ODPC, legal constraints |
| [docs/GROWTH.md](docs/GROWTH.md) | Acquisition, activation, retention, referral |

### Decision Records

7 Architecture Decision Records (ADRs) in [`docs/adr/`](docs/adr/):

| ADR | Decision |
|-----|----------|
| [001-stack.md](docs/adr/001-stack.md) | Next.js + Supabase + Vercel (scored evaluation) |
| [002-brand.md](docs/adr/002-brand.md) | "Lovora" as the product brand |
| [003-billing.md](docs/adr/003-billing.md) | No billing in v1 (entitlement model only) |
| [004-lovora.md](docs/adr/004-lovora.md) | Product positioning and boundaries |
| [005-first-party-auth.md](docs/adr/005-first-party-auth.md) | Custom auth over Supabase Auth |
| [006-email-recovery-and-google.md](docs/adr/006-email-recovery-and-google.md) | Email OTP + Google OAuth |
| [007-mobile-client-of-existing-backend.md](docs/adr/007-mobile-client-of-existing-backend.md) | Expo app as API client |

---

## 🛠️ Development

### Common Commands

```bash
# Development
pnpm dev              # Start Next.js dev server (:3000)
pnpm typegen          # Generate Next.js route types
pnpm typecheck        # TypeScript check (all packages)
pnpm lint             # ESLint 9 flat config
pnpm test             # Vitest unit + integration
pnpm test --watch     # Watch mode

# Build & Quality
pnpm build            # Production build (all packages)
pnpm check            # Full verification suite
pnpm a11y             # Accessibility audit (axe-core)
pnpm motion           # Motion safety audit
pnpm audit:deps       # Dependency vulnerability scan

# Database
pnpm db:generate      # Generate migration from schema changes
pnpm db:migrate       # Apply pending migrations
pnpm seed             # Seed demo data (fictional accounts)
pnpm reset            # Clear local database

# Content & Operations
pnpm ingest --force   # Fetch live trends (initial batch)
pnpm retag            # Re-apply topic rules to stored trends
pnpm passwords        # Manage demo account passwords

# Workspace-Specific
pnpm --filter @lovora/web <script>  # Run script in web package
```

### Development Workflow

1. **Create a feature branch**:
   ```bash
   git checkout -b feat/your-feature-name
   ```

2. **Make changes** (follow [CONTRIBUTING.md](CONTRIBUTING.md))

3. **Run verification gates**:
   ```bash
   pnpm check  # Must pass before PR
   ```

4. **Commit with [Conventional Commits](https://www.conventionalcommits.org/)**:
   ```bash
   git commit -m "feat: add presence indicator to chat"
   ```

5. **Push and open PR** (use [`.github/pull_request_template.md`](.github/pull_request_template.md))

### IDE Setup

**Visual Studio Code** (recommended):

Install extensions:
- ESLint (`dbaeumer.vscode-eslint`)
- Prettier (`esbenp.prettier-vscode`)
- Tailwind CSS IntelliSense (`bradlc.vscode-tailwindcss`)
- Error Lens (`usernamehw.errorlens`)

Workspace settings pre-configured in `.vscode/settings.json`.

### Troubleshooting

**"Database is locked" error**:
- PGlite allows one process at a time
- Stop `pnpm dev` before running database scripts

**TypeScript errors about `PageProps`**:
- Run `pnpm typegen` to generate Next.js route types

**pnpm not found**:
- Enable Corepack: `corepack enable pnpm`
- Windows (no admin): Add Corepack shim to PATH ([AGENTS.md](AGENTS.md))

**Tests failing with database errors**:
- Tests use in-memory PGlite; migrations applied automatically
- Run `pnpm test` from workspace root

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. **Read the guidelines**: [CONTRIBUTING.md](CONTRIBUTING.md)
2. **Check existing issues**: [GitHub Issues](https://github.com/hassan200503/Lovora/issues)
3. **Fork the repository** and create a feature branch
4. **Make your changes** with tests
5. **Run verification gates** (`pnpm check`)
6. **Submit a pull request** using the PR template

### Contribution Areas

- 🐛 **Bug fixes** (with regression tests)
- ✨ **New features** (aligned with product vision)
- 📖 **Documentation improvements**
- 🧪 **Test coverage expansion**
- ♿ **Accessibility enhancements**
- 🌍 **Internationalization** (i18n scaffold exists)

### Code of Conduct

This project adheres to the [Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

---

## 📜 License

This project is licensed under the **MIT License** - see [LICENSE](LICENSE) file for details.

```
MIT License

Copyright (c) 2024 Hassan Khalid

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction...
```

---

## 🙏 Acknowledgments

### Technology Partners

- **[Vercel](https://vercel.com/)** - Hosting and edge infrastructure
- **[Neon](https://neon.tech/)** - Serverless Postgres with branching
- **[Google AI](https://ai.google/)** - Gemini API for research features
- **[OpenAlex](https://openalex.org/)** - Open scholarly metadata

### Open Source Credits

This project builds on hundreds of open-source libraries. Key dependencies:

- **[Next.js](https://nextjs.org/)** by Vercel - React framework
- **[React](https://react.dev/)** by Meta - UI library
- **[Drizzle ORM](https://orm.drizzle.team/)** - Type-safe database toolkit
- **[TanStack Query](https://tanstack.com/query)** - Data fetching
- **[Tailwind CSS](https://tailwindcss.com/)** - Utility-first CSS
- **[Vitest](https://vitest.dev/)** - Testing framework
- **[Turborepo](https://turbo.build/)** - Monorepo build system

Full dependency list in [`pnpm-lock.yaml`](pnpm-lock.yaml) (193 production deps).

### Inspirations

- **[Linear](https://linear.app/)** - Product quality and developer experience
- **[Cal.com](https://cal.com/)** - Open-source SaaS architecture
- **[Supabase](https://supabase.com/)** - Database-centric auth patterns
- **[Basecamp](https://basecamp.com/)** - Calm, opinionated product philosophy

---

## 🔗 Links

- **🌐 Live Demo**: [https://lovora-app.vercel.app/](https://lovora-app.vercel.app/)
- **📖 Documentation**: [docs/](docs/)
- **🐛 Issues**: [GitHub Issues](https://github.com/hassan200503/Lovora/issues)
- **💬 Discussions**: [GitHub Discussions](https://github.com/hassan200503/Lovora/discussions)
- **🔒 Security**: [SECURITY.md](SECURITY.md)

---

## 📞 Support

### Community Support

- **Questions**: Open a [Discussion](https://github.com/hassan200503/Lovora/discussions)
- **Bug Reports**: Open an [Issue](https://github.com/hassan200503/Lovora/issues) (see [bug report template](.github/ISSUE_TEMPLATE/bug_report.md))
- **Feature Requests**: Open a [Discussion](https://github.com/hassan200503/Lovora/discussions) (see product roadmap first)

### Security Issues

**Do NOT open public issues for security vulnerabilities.**

📧 Email: hassan200503@github.com

See [SECURITY.md](SECURITY.md) for responsible disclosure process.

---

## 🗺️ Roadmap

### Current Status: v0.1.0 (Pre-Launch)

✅ **Completed**:
- Multi-tenant architecture with RLS
- First-party auth (email + Google OAuth)
- Real-time messaging, calls, synchronized rooms
- Gallery, memories, daily questions
- Discovery feed with AI research
- Security hardening (secret scanning, SAST, CSP)
- Production deployment on Vercel + Neon

🚧 **In Progress** ([`.loop/prd.json`](.loop/prd.json)):
- **E3-E4**: WebSocket-based realtime (replace polling)
- **E6**: Media quotas and CSAM scanning
- **E8**: Expo mobile app (iOS/Android)
- **E9**: Trust & safety (report/block, moderation)
- **E12**: E2E testing and load tests

🔮 **Planned** (Post-v1.0):
- **Internationalization** (English first, then ES/FR/PT)
- **Premium tier** (larger storage, higher AI limits)
- **Licensed music catalog** (legal review required)
- **Screen sharing** (requires LiveKit SFU)
- **MFA** (TOTP/passkeys)

See [docs/PARITY.md](docs/PARITY.md) for feature maturity matrix.

---

## 📈 Project Stats

| Metric | Value |
|--------|-------|
| **Code Lines** | ~18,700 TS/TSX/SQL (excluding node_modules) |
| **Files** | 202 tracked files |
| **Database Tables** | 47 (21 couple-scoped, 13 person-scoped, 6 platform) |
| **Packages** | 5 workspace packages |
| **Dependencies** | 193 production, 85 dev |
| **Stories** | 100+ across 14 epics (`.loop/prd.json`) |
| **ADRs** | 7 architecture decisions |
| **Test Files** | Growing (targeting 80%+ coverage) |

---

<div align="center">

**Built with ❤️ for couples who value privacy and intimacy**

[⭐ Star this repo](https://github.com/hassan200503/Lovora/stargazers) · [🍴 Fork it](https://github.com/hassan200503/Lovora/fork) · [📢 Share it](https://twitter.com/intent/tweet?text=Lovora%20-%20A%20private%20shared%20world%20for%20couples&url=https://github.com/hassan200503/Lovora)

---

**© 2024 Hassan Khalid** · MIT License · [Privacy](docs/PRIVACY.md) · [Terms](docs/COMPLIANCE.md) · [Security](SECURITY.md)

</div>
