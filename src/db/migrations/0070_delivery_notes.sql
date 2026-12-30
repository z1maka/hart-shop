CREATE TABLE "delivery_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" integer NOT NULL,
	"order_id" uuid NOT NULL,
	"status" text NOT NULL,
	"issued_on" date NOT NULL,
	"buyer" jsonb NOT NULL,
	"seller" jsonb NOT NULL,
	"lines" jsonb NOT NULL,
	"total_cents" integer NOT NULL,
	"basis" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "delivery_notes_number_positive_check" CHECK ("delivery_notes"."number" > 0)
);
--> statement-breakpoint
ALTER TABLE "delivery_notes" ADD CONSTRAINT "delivery_notes_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "delivery_notes_number_key" ON "delivery_notes" USING btree ("number");--> statement-breakpoint
CREATE UNIQUE INDEX "delivery_notes_order_issued_key" ON "delivery_notes" USING btree ("order_id") WHERE "delivery_notes"."status" = 'issued';--> statement-breakpoint
CREATE INDEX "delivery_notes_order_created_at_idx" ON "delivery_notes" USING btree ("order_id","created_at");