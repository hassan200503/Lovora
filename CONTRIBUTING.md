# Contributing to Lovora

Thank you for your interest in contributing to Lovora! This guide will help you get started.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Pull Request Process](#pull-request-process)
- [Coding Standards](#coding-standards)
- [Testing Requirements](#testing-requirements)
- [Security Guidelines](#security-guidelines)
- [Documentation](#documentation)

## Code of Conduct

This project adheres to a [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

## Getting Started

### Prerequisites

- **Node.js 24+** - Use the exact version specified in `.nvmrc`
- **pnpm 12.21.0** - Enabled through Corepack
- **Git** - For version control

### Environment Setup

1. **Fork and clone the repository**

```bash
git clone https://github.com/YOUR_USERNAME/Lovora.git
cd Lovora
```

2. **Enable pnpm via Corepack**

```bash
corepack enable pnpm
```

3. **Install dependencies**

```bash
pnpm install --frozen-lockfile
```

4. **Set up local environment**

```bash
# Option 1: Fresh setup with demo data (fictional accounts)
pnpm run setup

# Option 2: Clean slate (create accounts via /welcome)
pnpm reset
```

5. **Start development server**

```bash
pnpm dev
# Open http://localhost:3000
```

### IDE Setup

**Recommended: Visual Studio Code**

Install these extensions:
- ESLint (`dbaeumer.vscode-eslint`)
- Prettier (`esbenp.prettier-vscode`)
- Tailwind CSS IntelliSense (`bradlc.vscode-tailwindcss`)
- Error Lens (`usernamehw.errorlens`)

Workspace settings are pre-configured in `.vscode/settings.json`.

**Other IDEs**: Ensure TypeScript, ESLint, and EditorConfig support.

## Development Workflow

### Branch Strategy

- **`main`** - Production-ready code, protected branch
- **`autonomous/*`** - Agent/automated development branches
- **Feature branches** - `feat/feature-name` or `fix/issue-description`

### Making Changes

1. **Create a feature branch**

```bash
git checkout -b feat/your-feature-name
```

2. **Make your changes**

Follow the [coding standards](#coding-standards) and [architecture guidelines](docs/ARCHITECTURE.md).

3. **Run verification gates**

```bash
# Generate route types (required after app route changes)
pnpm typegen

# Typecheck across workspace
pnpm typecheck

# Lint
pnpm lint

# Run tests
pnpm test

# Build
pnpm build

# Full check (runs all of the above)
pnpm check
```

4. **Commit your changes**

Use [Conventional Commits](https://www.conventionalcommits.org/):

```bash
git commit -m "feat: add presence indicator to chat"
git commit -m "fix: resolve memory leak in room sync"
git commit -m "docs: update deployment guide for Neon"
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`

5. **Push and create a pull request**

```bash
git push origin feat/your-feature-name
```

## Pull Request Process

### Before Submitting

Ensure your PR includes:

- [ ] All verification gates pass (`pnpm check`)
- [ ] New features have tests (unit + integration where applicable)
- [ ] Documentation updated (README, docs/, inline comments)
- [ ] No secrets, credentials, or personal data committed
- [ ] `docs/PARITY.md` updated if behavior changes
- [ ] Cross-tenant tests added for new couple-owned data

### PR Template

Follow `.github/pull_request_template.md`:

1. **Story context** - Link to issue/story, PRD reference
2. **What changed** - User-visible behavior and implementation boundary
3. **Acceptance evidence** - Paste actual command output (not "should pass")
4. **Docs and parity** - What documentation was updated
5. **Risk and rollback** - Impact assessment and rollback plan
6. **Security and privacy** - Authorization checks, tenant isolation tests
7. **Screenshots** (optional) - Visual changes or traces

### Review Process

1. **Automated checks** - CI must pass (GitHub Actions runs the full gate suite)
2. **Code review** - At least one maintainer approval required
3. **Security review** - Required for auth, storage, realtime, tenant boundaries
4. **Documentation review** - Ensure docs match implementation
5. **Merge** - Squash and merge preferred for clean history

### After Merge

- Delete your feature branch
- Monitor deployment (Vercel auto-deploys `main`)
- Watch for errors in Sentry (if configured)

## Coding Standards

### TypeScript

- **Strict mode enabled** - No `any` without justification
- **Explicit return types** - For public functions and exported interfaces
- **Zod schemas** - For all API boundaries and form validation
- **Type imports** - Use `import type` for type-only imports

```typescript
// Good
import type { Couple } from '@/lib/db/schema';
export async function getCoupleById(id: string): Promise<Couple | null> {
  // ...
}

// Avoid
import { Couple } from '@/lib/db/schema';
export async function getCoupleById(id: string) {
  return db.query.couples.findFirst({ where: eq(couples.id, id) });
}
```

### React & Next.js

- **Server Components by default** - Use `'use client'` only when necessary
- **Server Actions** - Prefer over route handlers for mutations
- **Suspense boundaries** - Wrap async components with error boundaries
- **No prop drilling** - Use context or composition for deep props

### Database & Schema

- **Couple-scoped data** - Every couple-owned table must have `couple_id uuid not null`
- **Indexes** - Add indexes for foreign keys and common query patterns
- **RLS policies** - Required for all couple-owned tables (default deny)
- **Migrations** - Use expand/backfill/contract pattern for schema changes

```sql
-- Good: couple-scoped table with RLS
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id),
  sender_id uuid not null references public.people(id),
  content text not null,
  created_at timestamptz default now()
);

create index messages_couple_id_idx on public.messages(couple_id, created_at desc);

alter table public.messages enable row level security;

create policy messages_member_access on public.messages
  for all
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id));
```

### Authorization Rules

**Non-negotiable**: Couple context is derived from the verified session, never from request input.

```typescript
// Good
export async function getMessages() {
  const ctx = await ctxFor();
  return db.query.messages.findMany({
    where: eq(messages.couple_id, ctx.couple.id),
  });
}

// NEVER DO THIS - Security vulnerability!
export async function getMessages(coupleId: string) {
  return db.query.messages.findMany({
    where: eq(messages.couple_id, coupleId), // Client can supply any coupleId!
  });
}
```

### File Organization

```
apps/web/
├── src/
│   ├── app/              # Next.js App Router pages and API routes
│   │   ├── (authenticated)/  # Layout group requiring auth
│   │   ├── api/          # Route handlers
│   │   └── layout.tsx    # Root layout with providers
│   ├── components/       # UI components (organized by feature)
│   │   ├── chat/
│   │   ├── gallery/
│   │   └── ui/           # Reusable primitives
│   ├── lib/              # Domain/service layer
│   │   ├── actions/      # Server actions
│   │   ├── db/           # Drizzle schema and queries
│   │   ├── auth/         # Authentication utilities
│   │   └── [feature]/    # Feature-specific logic
│   └── proxy.ts          # Middleware for auth and CSP
packages/
├── domain/               # Framework-free shared types
├── ui-tokens/            # Design tokens (colors, spacing, etc.)
└── config/               # Shared configs (TypeScript, etc.)
```

### Naming Conventions

- **Files**: kebab-case (`user-profile.tsx`, `get-couple.ts`)
- **Components**: PascalCase (`UserProfile`, `MessageList`)
- **Functions**: camelCase (`getCoupleById`, `validateSession`)
- **Constants**: UPPER_SNAKE_CASE (`SESSION_DURATION`, `MAX_FILE_SIZE`)
- **Types/Interfaces**: PascalCase (`Couple`, `MessageInput`)

### Error Handling

```typescript
// Good: Explicit error handling
try {
  const result = await riskyOperation();
  return { success: true, data: result };
} catch (error) {
  logger.error('Operation failed', { error, context });
  return { success: false, error: 'Operation failed' };
}

// Better: Use Result types for expected errors
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };
```

## Testing Requirements

### Test Structure

```
apps/web/
├── src/
│   └── lib/
│       └── [feature]/
│           ├── index.ts
│           ├── [feature].test.ts    # Unit tests
│           └── [feature].int.test.ts # Integration tests
└── vitest.config.mts
```

### Writing Tests

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { createTestContext } from '@/lib/test-utils';

describe('getCoupleMessages', () => {
  let ctx: Awaited<ReturnType<typeof createTestContext>>;

  beforeEach(async () => {
    ctx = await createTestContext();
  });

  it('returns only messages for the authenticated couple', async () => {
    const messages = await getCoupleMessages(ctx);
    
    expect(messages).toHaveLength(2);
    expect(messages.every(m => m.couple_id === ctx.couple.id)).toBe(true);
  });

  it('denies access to other couples\' messages', async () => {
    const otherCouple = await createCouple();
    const otherMessages = await db.query.messages.findMany({
      where: eq(messages.couple_id, otherCouple.id),
    });

    expect(otherMessages).toHaveLength(0); // RLS prevents access
  });
});
```

### Test Coverage Requirements

- **New features**: >80% coverage for logic, 100% for auth/tenant-scoped code
- **Bug fixes**: Add regression test that would have caught the bug
- **Data access**: Cross-tenant test proving denial
- **API routes**: Test both success and error paths

### Running Tests

```bash
# All tests
pnpm test

# Watch mode
pnpm test --watch

# Coverage
pnpm test --coverage

# Specific file
pnpm test src/lib/chat/server.test.ts
```

## Security Guidelines

### Mandatory Security Practices

1. **Never commit secrets**
   - Use `.env.local` (gitignored) for local secrets
   - Reference `.env.example` for structure only
   - Rotate any accidentally committed secrets immediately

2. **Validate all inputs**
   ```typescript
   const InputSchema = z.object({
     message: z.string().min(1).max(5000),
     couple_id: z.string().uuid(), // Will be ignored, session-derived
   });
   
   export async function sendMessage(input: z.infer<typeof InputSchema>) {
     const validated = InputSchema.parse(input);
     const ctx = await ctxFor(); // Always use session-derived couple
     // ...
   }
   ```

3. **Tenant isolation**
   - Every couple-owned query must filter by session-derived `couple_id`
   - Add cross-couple tests for all new data access
   - Never trust `couple_id` from request parameters

4. **Storage paths**
   - Always use couple-scoped paths: `${couple.id}/filename`
   - Validate path before signed URL generation
   - Test path traversal attempts

5. **Content Security Policy**
   - Use provided nonce for inline scripts (auto-handled by Next.js)
   - No `eval()` or `Function()` constructors
   - Load third-party scripts from allowed origins only

### Security Checklist for PRs

- [ ] No secrets, credentials, or personal data committed
- [ ] All inputs validated with Zod schemas
- [ ] Authorization derived from verified session, not request input
- [ ] New couple-owned data has cross-tenant tests
- [ ] File uploads validate MIME type, size, and path
- [ ] Error messages don't leak sensitive information
- [ ] Database queries use parameterized statements (Drizzle ORM)

For detailed security guidelines, see [SECURITY.md](SECURITY.md) and [docs/SECURITY.md](docs/SECURITY.md).

## Documentation

### When to Update Docs

- **README.md** - New features, setup changes, deployment updates
- **docs/ARCHITECTURE.md** - Structural changes, new services, data model updates
- **docs/PARITY.md** - Feature maturity changes, new capabilities
- **docs/SECURITY.md** - Auth changes, new threat models, security controls
- **docs/RUNBOOK.md** - Operational procedures, incident response updates
- **ADRs** (`docs/adr/`) - Significant technical decisions

### Documentation Standards

- Write in clear, active voice
- Include code examples for complex concepts
- Keep architecture diagrams up to date (Mermaid preferred)
- Link to related docs and ADRs
- Update inline code comments for non-obvious logic

### Inline Comments

```typescript
// Good: Explains WHY, not WHAT
// Use polling as fallback when WebSocket connection fails
// to ensure message delivery on degraded networks
if (!ws.connected) {
  startPolling();
}

// Unnecessary: Code is self-documenting
// Set x to 10
const x = 10;
```

## Development Tips

### Common Tasks

```bash
# Reset local database and start fresh
pnpm reset

# Generate TypeScript types from Next.js routes (run after adding/changing routes)
pnpm typegen

# Run specific script
pnpm --filter @lovora/web seed
pnpm --filter @lovora/web ingest --force

# Check accessibility
pnpm a11y

# Audit dependencies
pnpm audit:deps

# Generate migration from schema changes
pnpm db:generate

# Apply pending migrations
pnpm db:migrate
```

### Troubleshooting

**PGlite "database is locked" error**
- Stop `pnpm dev` before running scripts that access the database
- PGlite allows only one process at a time

**TypeScript errors about `PageProps` or `LayoutProps`**
- Run `pnpm typegen` to generate Next.js route types

**pnpm not found**
- Ensure Corepack is enabled: `corepack enable pnpm`
- On Windows without admin: create shims in a user directory and add to PATH

**Tests failing with database errors**
- Tests use in-memory PGlite instance; ensure migrations are applied
- Run `pnpm test` from workspace root, not individual packages

### Debugging

**Server-side**
- Use `console.log()` in server components and actions (logs appear in terminal)
- Check Sentry for production errors (if configured)
- Enable verbose logging: `DEBUG=* pnpm dev`

**Client-side**
- Use React DevTools and browser console
- Check Network tab for failed requests
- TanStack Query DevTools (auto-enabled in development)

**Database queries**
- Enable Drizzle logging: `export DEBUG=drizzle:*`
- Use `db.query.*` with `.toSQL()` to inspect generated SQL

## Getting Help

- **Questions**: Open a [Discussion](https://github.com/hassan200503/Lovora/discussions)
- **Bugs**: Open an [Issue](https://github.com/hassan200503/Lovora/issues)
- **Security**: Email hassan200503@github.com (see [SECURITY.md](SECURITY.md))
- **Documentation**: Check [docs/](docs/) folder and [README](README.md)

## Recognition

Contributors will be acknowledged in:
- Release notes
- CONTRIBUTORS.md (once created)
- Project README (for significant contributions)

Thank you for contributing to Lovora! 🎉
