CREATE TABLE "model_ratings" (
	"model_id" uuid NOT NULL,
	"clerk_user_id" text NOT NULL,
	"stars" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_ratings_model_id_clerk_user_id_pk" PRIMARY KEY("model_id","clerk_user_id"),
	CONSTRAINT "model_ratings_stars_check" CHECK ("model_ratings"."stars" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "hidden_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "started_from_id" uuid;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "started_from_name" text;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "copy_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "model_ratings" ADD CONSTRAINT "model_ratings_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "models_shop_idx" ON "models" USING btree ("is_public","hidden_at","updated_at");