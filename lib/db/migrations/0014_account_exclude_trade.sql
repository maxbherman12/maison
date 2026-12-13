ALTER TABLE "account_settings" ADD COLUMN "exclude_trade" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "furniture_items" ALTER COLUMN "exclude_trade" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "furniture_items" ALTER COLUMN "exclude_trade" DROP NOT NULL;--> statement-breakpoint
-- Unchecked pending pieces follow the account, which starts off, so no bill changes.
-- Checked pending pieces keep true, and invoiced pieces keep the value they were billed with.
UPDATE "furniture_items" SET "exclude_trade" = NULL WHERE "invoice_id" IS NULL AND NOT "exclude_trade";--> statement-breakpoint
ALTER TABLE "furniture_items" ADD CONSTRAINT "furniture_items_exclude_trade_frozen" CHECK ("furniture_items"."invoice_id" is null or "furniture_items"."exclude_trade" is not null);
