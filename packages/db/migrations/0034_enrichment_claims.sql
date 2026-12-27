CREATE TABLE IF NOT EXISTS "enrichment_claims" (
	"row_id" uuid PRIMARY KEY NOT NULL,
	"claim_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "enrichment_claims" DROP CONSTRAINT IF EXISTS "enrichment_claims_row_id_table_rows_id_fk";--> statement-breakpoint
ALTER TABLE "enrichment_claims" ADD CONSTRAINT "enrichment_claims_row_id_table_rows_id_fk" FOREIGN KEY ("row_id") REFERENCES "public"."table_rows"("id") ON DELETE cascade ON UPDATE no action;