import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { securityHeaders } from "./src/lib/security/headers";

const nextConfig: NextConfig = {
  reactCompiler: true,
  transpilePackages: ["@lovora/api-client", "@lovora/domain", "@lovora/sync-protocol"],
  // PGlite ships WASM and data files that must be loaded from node_modules, not bundled;
  // web-push relies on Node's crypto and https modules, so it runs as-is from node_modules too.
  serverExternalPackages: ["@electric-sql/pglite", "web-push"],
  // The migrations are read from disk at runtime when a server finds its database behind
  // (see withSchema in src/lib/db/client.ts), so every function carries them.
  outputFileTracingIncludes: {
    "/**": ["./drizzle/*.sql", "./drizzle/meta/_journal.json"],
  },
  async headers() {
    const headers = securityHeaders(process.env.NODE_ENV === "production");
    return [
      {
        source: "/(.*)",
        headers: Object.entries(headers).map(([key, value]) => ({ key, value })),
      },
      {
        // The landing loops are content-addressed by hand: rename the file when
        // the cut changes so repeat visits and the CDN can cache them forever.
        source: "/media/loops/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

// Source-map upload and release injection run only when CI/CD provides Sentry
// project credentials (the same commit therefore ships differently
// instrumented artifacts with and without them); local and telemetry-free
// deploys keep the plain config. An upload failure must degrade to
// un-symbolicated traces, never fail the deploy.
const sentryBuildOptions =
  process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
    ? {
        org: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        authToken: process.env.SENTRY_AUTH_TOKEN,
        silent: true,
        errorHandler: (error: Error) => console.warn("[sentry]", error.message),
        bundleSizeOptimizations: { excludeDebugStatements: true },
        widenClientFileUpload: true,
      }
    : null;

export default sentryBuildOptions ? withSentryConfig(nextConfig, sentryBuildOptions) : nextConfig;
