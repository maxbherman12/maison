ALTER TABLE "furniture_items" ADD COLUMN "room" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "furniture_items" ADD COLUMN "expected_on" date;--> statement-breakpoint
ALTER TABLE "furniture_items" ADD COLUMN "photo_pathname" text;