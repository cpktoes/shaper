ALTER TABLE "account_entitlements" ADD COLUMN "founding_launch_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "paid_amount_cents" integer;