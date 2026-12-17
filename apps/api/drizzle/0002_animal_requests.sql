CREATE TYPE "animal_protect"."request_status" AS ENUM('PENDING', 'ANSWERED', 'APPROVED', 'REJECTED', 'CANCELLED', 'CLOSED');--> statement-breakpoint
CREATE TYPE "animal_protect"."request_type" AS ENUM('INQUIRY', 'ADOPTION');--> statement-breakpoint
CREATE TABLE "animal_protect"."animal_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"animal_id" uuid NOT NULL,
	"applicant_id" uuid NOT NULL,
	"type" "animal_protect"."request_type" NOT NULL,
	"message" text NOT NULL,
	"status" "animal_protect"."request_status" DEFAULT 'PENDING' NOT NULL,
	"reply" text,
	"handled_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "animal_protect"."animal_requests" ADD CONSTRAINT "animal_requests_animal_id_animals_id_fk" FOREIGN KEY ("animal_id") REFERENCES "animal_protect"."animals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animal_protect"."animal_requests" ADD CONSTRAINT "animal_requests_applicant_id_users_id_fk" FOREIGN KEY ("applicant_id") REFERENCES "animal_protect"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animal_protect"."animal_requests" ADD CONSTRAINT "animal_requests_handled_by_users_id_fk" FOREIGN KEY ("handled_by") REFERENCES "animal_protect"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "requests_applicant_idx" ON "animal_protect"."animal_requests" USING btree ("applicant_id","created_at");--> statement-breakpoint
CREATE INDEX "requests_inbox_idx" ON "animal_protect"."animal_requests" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "requests_animal_idx" ON "animal_protect"."animal_requests" USING btree ("animal_id","type","status");--> statement-breakpoint
CREATE UNIQUE INDEX "pending_adoption_per_applicant" ON "animal_protect"."animal_requests" USING btree ("animal_id","applicant_id") WHERE "animal_protect"."animal_requests"."type" = 'ADOPTION' and "animal_protect"."animal_requests"."status" = 'PENDING';--> statement-breakpoint
CREATE UNIQUE INDEX "approved_adoption_per_animal" ON "animal_protect"."animal_requests" USING btree ("animal_id") WHERE "animal_protect"."animal_requests"."status" = 'APPROVED';