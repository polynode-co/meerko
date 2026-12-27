ALTER TABLE "oauth_grants" ADD COLUMN IF NOT EXISTS "previous_refresh_hash" text;--> statement-breakpoint
ALTER TABLE "oauth_grants" ADD COLUMN IF NOT EXISTS "previous_refresh_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "oauth_grants" ADD COLUMN IF NOT EXISTS "rotation_salt" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "oauth_grants_previous_refresh_idx" ON "oauth_grants" USING btree ("previous_refresh_hash");
