-- Reconciliation for databases that applied the interim mobile build's 0019
-- (push_devices) before this history existed. That row is newer than the
-- trust-contract migrations 0019-0021, so Drizzle correctly skips them there;
-- every statement here is idempotent and safe on a database that already ran
-- 0019-0022 in order.
ALTER TABLE "people" ADD COLUMN IF NOT EXISTS "deletion_requested_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"person_id" uuid,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$
BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_person_id_people_id_fk') THEN
		ALTER TABLE "events" ADD CONSTRAINT "events_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE set null ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "events_name_created" ON "events" USING btree ("name","created_at");
--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN IF NOT EXISTS "path" text;
--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN IF NOT EXISTS "size_bytes" integer;
--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN IF NOT EXISTS "notified_at" timestamp with time zone;
