ALTER TABLE "invoice_line_items" ADD COLUMN "date" date;--> statement-breakpoint
ALTER TABLE "invoice_line_items" ADD COLUMN "markup_bps" integer;--> statement-breakpoint
-- Backfill what existing invoices now print. Dates come from the billed
-- charges. The trade fee is the markup the frozen client price was reached
-- with when the piece's or project's markup reproduces it exactly, otherwise
-- (a fixed price) the markup that price implies over trade.
UPDATE "invoice_line_items" AS li SET "date" = c."date"
FROM "charges" AS c
WHERE li."source_id" = c."id" AND li."kind" IN ('hours', 'charge');--> statement-breakpoint
UPDATE "invoice_line_items" AS li SET "markup_bps" = CASE
  WHEN f."client_price_cents" = (f."trade_cents"::bigint * (10000 + coalesce(f."markup_bps", p."markup_bps")) + 5000) / 10000
    THEN coalesce(f."markup_bps", p."markup_bps")
  WHEN f."trade_cents" > 0
    THEN round((f."client_price_cents" - f."trade_cents") * 10000.0 / f."trade_cents")::integer
END
FROM "furniture_items" AS f
JOIN "projects" AS p ON p."id" = f."project_id"
WHERE li."source_id" = f."id" AND li."kind" = 'furniture' AND f."client_price_cents" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "account_settings" DROP COLUMN "invoice_style";--> statement-breakpoint
ALTER TABLE "invoices" DROP COLUMN "style";--> statement-breakpoint
DROP TYPE "public"."invoice_style";