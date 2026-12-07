/**
 * The one public origin for absolute metadata URLs (canonical, OG images).
 * APP_URL wins; on Vercel the production domain is the next-best signal;
 * local development falls back to localhost.
 */
export function siteUrl(): string {
  const app = process.env.APP_URL?.trim().replace(/\/+$/, "");
  return (
    app ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000"
  );
}
