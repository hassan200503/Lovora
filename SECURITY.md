# Security Policy

## Reporting a Vulnerability

The Lovora team takes security vulnerabilities seriously. We appreciate your efforts to responsibly disclose your findings.

### How to Report

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, please report security vulnerabilities by emailing:
- **Security Contact**: hassan200503@github.com

Include the following information in your report:

- Type of vulnerability (e.g., cross-site scripting, SQL injection, authentication bypass)
- Full paths of source file(s) related to the manifestation of the vulnerability
- Location of the affected source code (tag/branch/commit or direct URL)
- Step-by-step instructions to reproduce the issue
- Proof-of-concept or exploit code (if possible)
- Impact of the issue, including how an attacker might exploit it

### What to Expect

- **Acknowledgment**: We will acknowledge receipt of your vulnerability report within 48 hours
- **Updates**: We will keep you informed about our progress toward resolving the issue
- **Fix Timeline**: We aim to address critical vulnerabilities within 7 days, high severity within 30 days
- **Disclosure**: Once a fix is deployed, we will publicly disclose the vulnerability (crediting you if desired)

## Security Measures

### Application Security

Lovora implements multiple layers of security controls:

#### Tenant Isolation
- **Database-level isolation**: Every couple-owned record includes `couple_id` with Row-Level Security (RLS) policies
- **Session-derived authorization**: Couple context is derived from verified session tokens, never from client input
- **Cross-tenant testing**: Comprehensive test matrix ensures no data leakage between couples
- **Private storage paths**: Media stored with couple-scoped paths (`<couple_id>/...`) and signed URLs

#### Authentication & Sessions
- **First-party authentication**: Email + bcrypt (cost 12), OAuth (Google, Apple)
- **Session management**: HS256 JWT with httpOnly, Secure, SameSite=Lax cookies (30-day expiry)
- **Session revocation**: Password changes and "sign out everywhere" invalidate all sessions via version bumping
- **Recovery codes**: 6-digit codes with 10-minute expiry, 5-attempt limit, single-use, stored as HMAC hashes
- **Rate limiting**: Per-IP and per-email buckets prevent brute-force attacks

#### Data Protection
- **Encryption in transit**: HTTPS only (HSTS with 2-year max-age in production)
- **Encryption at rest**: Database encryption via Neon/managed Postgres
- **Secrets management**: Environment-based secrets, never committed to repository
- **Media security**: Signed URLs with short TTL, MIME validation, EXIF stripping, size limits
- **Private channels**: WebRTC media is peer-to-peer encrypted (DTLS-SRTP)

#### Input Validation & Output Encoding
- **Schema validation**: Zod schemas on all API boundaries
- **SQL injection prevention**: Parameterized queries via Drizzle ORM
- **XSS prevention**: React auto-escaping, nonce-based CSP with strict-dynamic
- **CSRF protection**: SameSite cookies, origin validation on state-changing endpoints

### Infrastructure Security

#### CI/CD Pipeline
- **Frozen lockfile**: Ensures reproducible builds with pinned dependencies
- **Secret scanning**: Gitleaks scans full git history on every push (`.github/workflows/security.yml`)
- **Dependency audit**: Production dependencies scanned for known vulnerabilities (high+ threshold)
- **SAST**: Semgrep baseline scanning with auto-config rules
- **Multi-stage verification**: typegen → typecheck → lint → test → build → audit

#### Security Headers
- **Content Security Policy**: Nonce-based with strict-dynamic, no unsafe-inline for scripts
- **X-Frame-Options**: DENY (prevents clickjacking)
- **X-Content-Type-Options**: nosniff
- **Referrer-Policy**: strict-origin-when-cross-origin
- **Permissions-Policy**: Restrictive (camera/mic require user-gesture)
- **COOP/CORP**: same-origin isolation

#### Dependency Management
- **Package manager**: pnpm with workspace protocol and lockfile integrity
- **Version pinning**: Exact versions for security-critical packages
- **Audit policy**: Documented allowlist in `security/audit-allowlist.json` with expiry dates
- **GitHub Actions**: Pinned to commit SHAs, not floating tags

### Privacy & Compliance

- **Privacy by design**: Two-member-per-couple limit enforced at database level
- **Data minimization**: No unnecessary data collection or retention
- **User controls**: Export, deletion, block/report functionality
- **Visibility model**: Explicit private/shared/public gates via `visibleTo()`
- **No tracking**: No third-party analytics, advertising, or data selling

For detailed security documentation, see:
- [Security Model](docs/SECURITY.md)
- [Privacy Design](docs/PRIVACY.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Runbook](docs/RUNBOOK.md)

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.x     | :white_check_mark: |

Production deployment: https://lovora-app.vercel.app/

## Security Audit Results

### Latest Scan Results
- **Dependency Audit**: 0 high/critical vulnerabilities in production dependencies (193 total)
- **Secret Scanning**: Gitleaks clean (3 historical false positives documented)
- **SAST**: Semgrep baseline established, findings triaged

### Known Limitations
Current implementation gaps documented in [docs/SECURITY.md](docs/SECURITY.md):
- MFA not yet implemented (Supabase supports, roadmap item)
- Some features use polling instead of full realtime (migration in progress)
- CSAM scanning provider selection pending legal review

All gaps are tracked with implementation stories in `.loop/prd.json`.

## Security Best Practices for Contributors

When contributing to Lovora:

1. **Never commit secrets**: Use `.env.example` for structure, never actual keys
2. **Validate all inputs**: Use Zod schemas, never trust client data
3. **Derive tenant context**: Always use session-derived couple, never from request params
4. **Test tenant isolation**: Add cross-couple tests for new data access patterns
5. **Follow least privilege**: Request minimal permissions, shortest TTLs
6. **Document security decisions**: ADRs for authentication, authorization, data handling changes
7. **Review security docs**: Read `docs/SECURITY.md` before working on auth, storage, or realtime features

## Responsible Disclosure

We kindly ask that you:
- Give us reasonable time to fix vulnerabilities before public disclosure
- Make a good faith effort to avoid privacy violations, data destruction, and service disruption
- Do not exploit vulnerabilities beyond what is necessary to demonstrate the issue

## Security Acknowledgments

We will acknowledge security researchers who responsibly disclose vulnerabilities:
- In release notes and security advisories
- In a CONTRIBUTORS.md file (if desired)
- With swag/recognition (once program is established)

Thank you for helping keep Lovora and its users safe!
