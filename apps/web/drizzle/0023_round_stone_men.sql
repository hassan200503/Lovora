-- Idempotent on purpose: an interim mobile build shipped this table as its own
-- 0019 before the trust-contract history was merged, so a database that ran
-- that build already has push_devices. See 0024 for the other reconciliation.
CREATE TABLE IF NOT EXISTS "push_devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"expo_token" text NOT NULL,
	"app_version" text,
	"device_name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_success_at" timestamp with time zone
);
--> statement-breakpoint
DO $$
BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'push_devices_person_id_people_id_fk') THEN
		ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "push_device_token" ON "push_devices" USING btree ("expo_token");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "push_device_person" ON "push_devices" USING btree ("person_id");
