ALTER TABLE "projects" ADD COLUMN "share_token" text;--> statement-breakpoint
CREATE UNIQUE INDEX "projects_share_token_unique" ON "projects" USING btree ("share_token");