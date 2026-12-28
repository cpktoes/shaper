CREATE TABLE "billing_consents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" text NOT NULL,
	"tier" text NOT NULL,
	"interval" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"words_version" text NOT NULL,
	"words" text NOT NULL,
	"checkout_session_id" text
);
--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "stripe_customer_id" text;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "stripe_subscription_id" text;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "paid_tier" text;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "paid_interval" text;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "paid_status" text;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "paid_period_end" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "paid_cancel_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "past_due_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "refunded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "billing_synced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "account_entitlements" ADD COLUMN "paid_plan_count" integer;--> statement-breakpoint
CREATE INDEX "billing_consents_owner_idx" ON "billing_consents" USING btree ("clerk_user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "account_entitlements_stripe_customer_idx" ON "account_entitlements" USING btree ("stripe_customer_id");