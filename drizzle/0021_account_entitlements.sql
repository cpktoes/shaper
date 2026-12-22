CREATE TABLE "account_entitlements" (
	"clerk_user_id" text PRIMARY KEY NOT NULL,
	"grant_tier" text,
	"grant_source" text,
	"grant_ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
