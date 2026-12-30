CREATE TABLE "email_answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_user_id" text NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"said_yes" boolean NOT NULL,
	"place" text NOT NULL,
	"words_version" text NOT NULL,
	"words" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_choices" (
	"clerk_user_id" text PRIMARY KEY NOT NULL,
	"choice" text NOT NULL,
	"asked_as_early_user" boolean NOT NULL,
	"words_version" text NOT NULL,
	"chosen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "email_answers_owner_idx" ON "email_answers" USING btree ("clerk_user_id","answered_at" DESC NULLS LAST);