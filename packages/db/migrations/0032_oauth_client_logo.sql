ALTER TABLE "oauth_clients" ADD COLUMN IF NOT EXISTS "logo_uri" text;--> statement-breakpoint
ALTER TABLE "oauth_clients" ADD COLUMN IF NOT EXISTS "client_uri" text;