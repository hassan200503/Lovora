# GitHub Secrets Setup Guide

This document explains how to configure the required GitHub repository secrets for Lovora's automated workflows.

## Required Secrets for Backfill Photos Workflow

The `backfill-photos.yml` workflow requires two secrets to be configured in your GitHub repository:

### 1. CRON_SECRET

**Purpose:** Authenticates the GitHub Actions workflow when calling the `/api/cron/backfill-photos` endpoint.

**How to get the value:**
- This should match the `CRON_SECRET` environment variable set in your Vercel production deployment
- If you haven't set one yet, generate a secure random token:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

**Where to set it:**
1. In Vercel: Go to your project → Settings → Environment Variables → Add `CRON_SECRET`
2. In GitHub: (see instructions below)

### 2. APP_URL

**Purpose:** The production URL where your Lovora app is deployed.

**Value format:** `https://your-domain.com` (no trailing slash)

**Example:** `https://lovora.vercel.app` or your custom domain

---

## How to Add Secrets to GitHub

1. Go to your repository: https://github.com/hassan200503/Lovora
2. Click **Settings** (top menu)
3. In the left sidebar, click **Secrets and variables** → **Actions**
4. Click **New repository secret**
5. Add each secret:
   - Name: `CRON_SECRET`
   - Value: (paste the value from Vercel or the generated token)
   - Click **Add secret**
6. Repeat for `APP_URL`

## Verifying the Setup

After adding the secrets:

1. The workflow will run automatically every hour at 41 minutes past the hour
2. Or trigger it manually:
   - Go to **Actions** tab
   - Select "Backfill photos to storage"
   - Click **Run workflow**
3. Check the workflow run logs to see output like:
   ```json
   {
     "ranAt": "2024-12-28T10:41:00.000Z",
     "moved": 50,
     "failed": 0,
     "remaining": 123
   }
   ```

## When to Disable the Workflow

Once `remaining: 0` is reported (no more legacy photos to migrate), you can:

1. Delete the workflow file: `.github/workflows/backfill-photos.yml`
2. Or disable the schedule by commenting out the cron line (already done)

## What This Workflow Does

**Background:** Photos uploaded before object storage was implemented were stored as base64-encoded strings directly in the Postgres `photos` table. This is inefficient and expensive at scale.

**Migration process:**
- Runs hourly via GitHub Actions
- Moves 50 photos per run from Postgres to object storage (R2/S3)
- Updates the `photos.path` column and clears `photos.bytes`
- Reports how many remain

**Why it's safe:**
- Each run is idempotent (safe to retry)
- Failed uploads are left for the next run
- No data is deleted until successfully stored in object storage
- The endpoint requires authorization and has a 5-minute timeout
- Couple-scoped paths ensure proper isolation

## Troubleshooting

### "Unauthorized" (401)
- `CRON_SECRET` is missing or doesn't match between GitHub and Vercel

### "skipped: no store configured"
- Object storage is not configured in production
- Check that `CLOUDFLARE_R2_*` or `AWS_S3_*` variables are set in Vercel

### Workflow keeps failing in 2-5 seconds
- Secrets are not configured in GitHub (this was the original issue)
- `APP_URL` is incorrect or unreachable

### remaining: null
- Storage mode is "none" (no object storage configured)
- The workflow will skip processing until storage is set up

---

## Related Files

- Workflow: `.github/workflows/backfill-photos.yml`
- API endpoint: `apps/web/src/app/api/cron/backfill-photos/route.ts`
- Storage layer: `apps/web/src/lib/media/storage.ts`
- Schema: `apps/web/src/lib/db/schema.ts` (photos table)
