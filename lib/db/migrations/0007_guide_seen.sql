ALTER TABLE "account_settings" ADD COLUMN "guide_seen_at" timestamp with time zone;--> statement-breakpoint
-- Accounts that already exist have learned the app; only new accounts see the guide on their own.
INSERT INTO "account_settings" ("owner_id", "guide_seen_at")
SELECT "id", now() FROM "users"
ON CONFLICT ("owner_id") DO UPDATE SET "guide_seen_at" = EXCLUDED."guide_seen_at";
