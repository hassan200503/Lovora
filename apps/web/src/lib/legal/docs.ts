import "server-only";

/**
 * Version stamps recorded per person in the `consents` table at sign-up.
 * Bump a version when its text changes materially and surface the change in
 * the app; the audit trail stays per-person and per-version forever.
 */
export const TERMS_VERSION = "2025-01";
export const PRIVACY_VERSION = "2025-01";
export const AGE_VERSION = "2025-01";

/** Lovora is built for adults; every account attests to this at sign-up. */
export const MINIMUM_AGE = 18;
