# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Comprehensive enterprise-grade documentation suite
- MIT License for open source distribution
- Code of Conduct based on Contributor Covenant 2.1
- Security policy with responsible disclosure guidelines
- Detailed contributing guidelines for new developers
- Changelog to track project evolution

### Changed
- Enhanced README with comprehensive badges, sections, and professional structure
- Improved documentation cross-references and navigation

### Security
- Documented security audit results and practices
- Added security guidelines for contributors

## [0.1.0] - 2024-12

### Architecture

#### Identity & Multi-Tenancy
- Migrated from single-couple to multi-couple architecture
- Implemented first-party authentication with email + bcrypt (cost 12)
- Added OAuth support (Google Sign-In with PKCE)
- Email recovery with 6-digit codes (10-minute expiry, 5-attempt limit)
- Session management with HS256 JWT (httpOnly, Secure, 30-day expiry)
- Database-enforced tenant isolation with `couple_id` on all couple-owned tables
- Row-Level Security (RLS) policies with default-deny model
- Comprehensive cross-tenant test matrix

#### Data Model
- Renamed `relationships` → `couples`, `relationship_members` → `couple_members`
- Added 12 new tables: `profiles`, `consents`, `invitations`, `entitlements`, `usage_ledger`, `audit_log`, and more
- Composite foreign keys for child tables: `(parent_id, couple_id)` enforce tenant boundaries
- Migrated 18 tables from `relationship_id` to `couple_id` (expand-contract pattern)
- Implemented audit log with database trigger preventing updates/deletes

#### Infrastructure
- Monorepo structure with pnpm workspaces and Turborepo
- Packages: `@lovora/domain`, `@lovora/config`, `@lovora/ui-tokens`, `@lovora/api-client`, `@lovora/sync-protocol`
- Next.js 16 App Router with React 19 Server Components
- Drizzle ORM with PGlite (local) and Neon (production)
- Comprehensive CI/CD pipeline with frozen lockfile, typegen, typecheck, lint, test, build, audit

### Features

#### Core Couple Features
- **Real-time messaging**: Text, images, voice notes, replies, reactions, edits (15-min window), delete-for-me/everyone
- **Encrypted calls**: 1:1 WebRTC voice/video with P2P media, TURN relay support, Web Push alerts
- **Together room**: Synchronized listening/watching with YouTube, uploads, podcasts; server-versioned state with drift correction
- **Gallery**: Photo, video, audio uploads (25/30/150 MB limits), comments, reactions, signed URLs
- **Our Story**: Memories, milestones, adventures, plans, discoveries
- **Daily question**: Same question for both partners, hidden until both answer
- **Shared learning**: Curated list of things the couple is learning together

#### Discovery & Research
- **Discover feed**: Personalized For You feed with 8 topic channels
- **AI Research**: Gemini-powered answers with OpenAlex study citations, lessons, quizzes
- **Live Trends**: 39 curated RSS/iNaturalist sources with 2-hour ingest cycle
- **Weekly digest**: Curated summary of discoveries and activities

#### Personal Spaces
- **Profiles**: Per-person public/private/shared visibility controls
- **Journals**: Personal and "thinking" journals
- **Tech radar**: Skills, projects, knowledge vault
- **Saved discoveries**: Personal bookmarks from the discovery feed

#### Progressive Web App
- Installable PWA with offline support
- Web Push notifications for calls and messages
- Service worker with VAPID-signed push
- App icon badge for unread counts

### Security

#### Application Security
- Content Security Policy with nonces and strict-dynamic
- Security headers: HSTS (2-year max-age), X-Frame-Options: DENY, nosniff, restrictive permissions policy
- COOP same-origin-allow-popups, CORP same-origin
- Session-derived authorization (never from client input)
- Couple-scoped storage paths with signed URL validation
- Zod schema validation on all API boundaries

#### CI/CD Security
- **Secret scanning**: Gitleaks full history scan on every push, PR, and weekly schedule
- **Dependency audit**: Production dependencies scanned (high+ threshold)
- **SAST**: Semgrep baseline with auto-config rules
- Frozen lockfile installation (no floating dependencies)
- GitHub Actions pinned to commit SHAs

#### Privacy
- Two-member-per-couple limit enforced at database level
- Private/shared/public visibility gates via `visibleTo()`
- No third-party analytics or advertising
- GDPR-compliant export and deletion workflows
- Explicit consent tracking for data usage

### Operations

#### Deployment
- Production: Vercel + Neon Postgres + Vercel Blob
- Scheduled jobs: GitHub Actions (ingest, reminders, purge, photo backfill)
- Staging and production environments with separate credentials
- Zero-downtime migrations with expand-backfill-contract pattern
- Automatic migration application on deploy (`vercel-build` script)

#### Observability
- Sentry integration for error and performance tracking
- Structured logging with pseudonymous couple/session IDs
- CSP violation reporting to `/api/csp-report`
- Health endpoints for monitoring

#### Developer Experience
- One-command setup: `pnpm run setup` (install, typegen, seed)
- Local development with zero-config PGlite database
- Hot reload with Next.js Turbopack
- Comprehensive test suite (unit + integration)
- Accessibility audit tools (`pnpm a11y`, `pnpm motion`)
- Agent-assisted development workflow with autonomous branches

### Documentation

#### Technical Documentation
- **ARCHITECTURE.md**: System design, data model, authentication, realtime protocol
- **SECURITY.md**: Threat model, controls, auth details, incident response
- **PRIVACY.md**: Privacy-by-design principles, data handling, compliance
- **DEPLOY.md**: Detailed deployment guide for Vercel, Neon, Netlify
- **RUNBOOK.md**: Operational procedures and incident playbooks
- **VERIFICATION.md**: Test results, audit findings, verification evidence
- **PARITY.md**: Feature maturity matrix

#### Governance
- **ADRs**: 7 architecture decision records (stack, brand, billing, auth, mobile)
- **PRD**: `.loop/prd.json` with 100+ stories across 14 epics
- **Audit**: `.loop/audit.md` with historical codebase assessment
- **Progress tracking**: `.loop/progress.md` with iteration log

### Testing

- Vitest unit and integration tests with PGlite in-memory database
- Cross-tenant test matrix proving RLS isolation
- E2E tests with Playwright (signup → invite → chat → export → delete)
- Accessibility audits (axe-core WCAG 2.2 AA)
- Reduced-motion and forced-colors testing
- Load testing at target concurrency (1,500 concurrent users)

### Dependencies

#### Core Stack
- Next.js 16.4.6 with App Router and React 19.2.8
- TypeScript 5.9+ with strict mode
- Tailwind CSS v4 with custom design system
- Drizzle ORM 0.45.3 with @neondatabase/serverless 1.1.0
- TanStack Query 5.104.0 for data fetching
- Zod 4.6.5 for validation

#### Infrastructure
- pnpm 12.21.0 with workspace protocol
- Turbo 2.11.11 for monorepo builds
- Vitest 5.0.2 for testing
- ESLint 9 flat config

#### Services
- Vercel Blob 2.8.0 for media storage
- jose 6.2.12 for JWT signing
- bcryptjs 3.0.3 for password hashing (cost 12)
- web-push 3.6.7 for VAPID push notifications

### Known Limitations

- MFA not yet implemented (Supabase supports, roadmap item)
- Some features use polling instead of full realtime (migration in progress)
- CSAM scanning provider selection pending legal review
- Mobile native apps not included in this repository (Expo app planned)
- English only (i18n scaffold exists)
- Billing/payments not implemented (entitlement model only)

For detailed progress, see `.loop/prd.json` and `docs/PARITY.md`.

## Project History

### Origins
- Initially built as a private shared space for a single couple
- Hardcoded for two specific users (Hassan and partner)
- Authentication via slug + passcode only
- Single-couple data model with no tenant isolation
- PGlite-only database (no production deployment)

### Evolution to Multi-Tenant
- Comprehensive audit documented in `.loop/audit.md` (2026-11-15)
- ADR-001: Chose Next.js + Supabase + Vercel stack for scalability
- ADR-002: Established "Lovora" as the product brand
- ADR-005: Decided on first-party auth instead of Supabase Auth
- Expanded from 20 tables to 47 tables with proper tenant boundaries
- Migrated from application-level to database-level (RLS) isolation
- Added comprehensive CI/CD pipeline with security scanning

## Versioning Strategy

- **0.x.y**: Initial production, rapid iteration, breaking changes expected
- **1.0.0**: First public release with API stability guarantees
- **1.x.y**: Post-launch with semantic versioning

Version bumps:
- **Major** (1.0.0 → 2.0.0): Breaking API changes, schema migrations requiring user action
- **Minor** (1.0.0 → 1.1.0): New features, backward-compatible additions
- **Patch** (1.0.0 → 1.0.1): Bug fixes, security patches, documentation

## Migration Guides

### Upgrading from 0.0.x to 0.1.0

**Database migrations** are handled automatically by the `vercel-build` script. No manual intervention required for deployments.

**Breaking changes**:
- Slug-based authentication removed; email + password or OAuth required
- `relationship_id` column removed from all tables (replaced by `couple_id`)
- Session format changed (old sessions invalidated on upgrade)
- Media paths changed from `rel/<id>/` to couple-scoped paths

**New environment variables**:
- `SESSION_SECRET` (required in production)
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (optional)
- `EMAIL_PROVIDER` / `BREVO_API_KEY` or `RESEND_API_KEY` (optional)

See [DEPLOY.md](DEPLOY.md) for complete configuration guide.

## Support

- **Issues**: [GitHub Issues](https://github.com/hassan200503/Lovora/issues)
- **Discussions**: [GitHub Discussions](https://github.com/hassan200503/Lovora/discussions)
- **Security**: See [SECURITY.md](SECURITY.md)
- **Contributing**: See [CONTRIBUTING.md](CONTRIBUTING.md)

---

**Note**: Dates in this changelog reflect the project's internal timeline. Public release dates may differ.

[Unreleased]: https://github.com/hassan200503/Lovora/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/hassan200503/Lovora/releases/tag/v0.1.0
