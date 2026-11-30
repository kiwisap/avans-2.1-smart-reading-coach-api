CREATE TYPE "public"."dismiss_reason" AS ENUM('too_hard', 'too_long', 'not_interested', 'already_read', 'other');--> statement-breakpoint
ALTER TABLE "advice_suggestions" ADD COLUMN "dismissed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "advice_suggestions" ADD COLUMN "dismiss_reason" "dismiss_reason";