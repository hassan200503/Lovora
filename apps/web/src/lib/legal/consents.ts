import "server-only";
import type { Db } from "@/lib/db/client";
import { consents } from "@/lib/db/schema";
import { AGE_VERSION, PRIVACY_VERSION, TERMS_VERSION } from "./docs";

/**
 * Records the standing consents every account gives at sign-up: the age
 * attestation, the terms, and the privacy policy. Idempotent — the unique
 * index on (person, kind, version) makes re-recording a no-op.
 */
export async function recordSignupConsents(db: Db, personId: string): Promise<void> {
  await db
    .insert(consents)
    .values([
      { personId, kind: "age", version: AGE_VERSION },
      { personId, kind: "terms", version: TERMS_VERSION },
      { personId, kind: "privacy", version: PRIVACY_VERSION },
    ])
    .onConflictDoNothing();
}
