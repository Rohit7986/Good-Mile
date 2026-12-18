CREATE TABLE "contact_messages" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"status" text DEFAULT 'New' NOT NULL,
	"name" text NOT NULL,
	"company" text,
	"email" text NOT NULL,
	"phone" text,
	"department" text NOT NULL,
	"message" text NOT NULL,
	"internal_notes" text,
	"recaptcha_score" numeric,
	"notified_at" timestamp with time zone,
	"notify_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "carrier_inquiries" ADD COLUMN "internal_notes" text;--> statement-breakpoint
ALTER TABLE "carrier_inquiries" ADD COLUMN "recaptcha_score" numeric;--> statement-breakpoint
ALTER TABLE "carrier_inquiries" ADD COLUMN "notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "carrier_inquiries" ADD COLUMN "notify_error" text;--> statement-breakpoint
ALTER TABLE "quote_requests" ADD COLUMN "recaptcha_score" numeric;--> statement-breakpoint
ALTER TABLE "quote_requests" ADD COLUMN "notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "quote_requests" ADD COLUMN "notify_error" text;--> statement-breakpoint
CREATE INDEX "messages_status_idx" ON "contact_messages" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "carrier_inq_status_idx" ON "carrier_inquiries" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "quotes_status_idx" ON "quote_requests" USING btree ("status","created_at");