CREATE TABLE "animal_protect"."favorites" (
	"user_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL
);
--> statement-breakpoint
DROP INDEX "animal_protect"."request_event_status";--> statement-breakpoint
ALTER TABLE "animal_protect"."animal_requests" ADD COLUMN "stage" text;--> statement-breakpoint
ALTER TABLE "animal_protect"."animal_requests" ADD COLUMN "visit_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "animal_protect"."animal_requests" ADD COLUMN "memo" text;--> statement-breakpoint
ALTER TABLE "animal_protect"."animals" ADD COLUMN "photos" jsonb;--> statement-breakpoint
ALTER TABLE "animal_protect"."request_events" ADD COLUMN "stage" text;--> statement-breakpoint
ALTER TABLE "animal_protect"."request_events" ADD COLUMN "visit_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "animal_protect"."favorites" ADD CONSTRAINT "favorites_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "animal_protect"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animal_protect"."favorites" ADD CONSTRAINT "favorites_animal_id_animals_id_fk" FOREIGN KEY ("animal_id") REFERENCES "animal_protect"."animals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "favorite_member_animal" ON "animal_protect"."favorites" USING btree ("user_id","animal_id");--> statement-breakpoint
CREATE INDEX "request_timeline" ON "animal_protect"."request_events" USING btree ("request_id","id");