ALTER TABLE "timers" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "timers" CASCADE;--> statement-breakpoint
ALTER TABLE "projects" DROP CONSTRAINT "projects_budget_positive";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "budget_cents";