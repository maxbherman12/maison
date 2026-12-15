CREATE TYPE "public"."notification_channel" AS ENUM('email');--> statement-breakpoint
CREATE TABLE "notification_deliveries" (
	"owner_id" uuid NOT NULL,
	"key" text NOT NULL,
	"channel" "notification_channel" NOT NULL,
	"delivered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_deliveries_owner_id_key_channel_pk" PRIMARY KEY("owner_id","key","channel")
);
--> statement-breakpoint
CREATE TABLE "notification_dismissals" (
	"owner_id" uuid NOT NULL,
	"key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_dismissals_owner_id_key_pk" PRIMARY KEY("owner_id","key")
);
--> statement-breakpoint
ALTER TABLE "account_settings" ADD COLUMN "overdue_alerts" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "account_settings" ADD COLUMN "unbilled_alerts" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "account_settings" ADD COLUMN "unbilled_after_days" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "account_settings" ADD COLUMN "email_digest" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_dismissals" ADD CONSTRAINT "notification_dismissals_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_settings" ADD CONSTRAINT "account_settings_unbilled_after_days_valid" CHECK ("account_settings"."unbilled_after_days" between 1 and 365);