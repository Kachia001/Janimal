ALTER TYPE "animal_protect"."request_status" ADD VALUE 'COMPLETED' BEFORE 'REJECTED';--> statement-breakpoint
CREATE TABLE "animal_protect"."chat_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"client_id" uuid,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "animal_protect"."request_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" uuid NOT NULL,
	"status" "animal_protect"."request_status" NOT NULL,
	"actor_id" uuid,
	"reply" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
DROP INDEX "animal_protect"."approved_adoption_per_animal";--> statement-breakpoint
ALTER TABLE "animal_protect"."animals" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "animal_protect"."users" ADD COLUMN "display_name" varchar(50);--> statement-breakpoint
ALTER TABLE "animal_protect"."users" ADD COLUMN "suspended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "animal_protect"."users" ADD COLUMN "withdrawn_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "animal_protect"."users" ADD COLUMN "reset_hash" text;--> statement-breakpoint
ALTER TABLE "animal_protect"."users" ADD COLUMN "reset_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "animal_protect"."chat_messages" ADD CONSTRAINT "chat_messages_request_id_animal_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "animal_protect"."animal_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animal_protect"."chat_messages" ADD CONSTRAINT "chat_messages_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "animal_protect"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animal_protect"."request_events" ADD CONSTRAINT "request_events_request_id_animal_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "animal_protect"."animal_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animal_protect"."request_events" ADD CONSTRAINT "request_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "animal_protect"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chat_messages_order" ON "animal_protect"."chat_messages" USING btree ("request_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "chat_sender_retry" ON "animal_protect"."chat_messages" USING btree ("request_id","sender_id","client_id");--> statement-breakpoint
CREATE UNIQUE INDEX "request_event_status" ON "animal_protect"."request_events" USING btree ("request_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "accepted_adoption_per_animal" ON "animal_protect"."animal_requests" USING btree ("animal_id") WHERE "animal_protect"."animal_requests"."type" = 'ADOPTION' and "animal_protect"."animal_requests"."status" not in ('PENDING','REJECTED','CANCELLED','CLOSED','ANSWERED');--> statement-breakpoint
ALTER TABLE "animal_protect"."users" ADD CONSTRAINT "users_reset_hash_unique" UNIQUE("reset_hash");--> statement-breakpoint
INSERT INTO animal_protect.request_events(request_id,status,actor_id,created_at)
SELECT id,'PENDING',applicant_id,created_at FROM animal_protect.animal_requests;--> statement-breakpoint
INSERT INTO animal_protect.request_events(request_id,status,actor_id,reply,created_at)
SELECT id,status,CASE WHEN status = 'CANCELLED' THEN applicant_id ELSE handled_by END,reply,coalesce(resolved_at,created_at)
FROM animal_protect.animal_requests WHERE status <> 'PENDING';--> statement-breakpoint
INSERT INTO animal_protect.chat_messages(request_id,sender_id,message,created_at)
SELECT id,applicant_id,message,created_at FROM animal_protect.animal_requests WHERE type='INQUIRY';--> statement-breakpoint
INSERT INTO animal_protect.chat_messages(request_id,sender_id,message,created_at)
SELECT id,handled_by,reply,coalesce(resolved_at,created_at) FROM animal_protect.animal_requests
WHERE type='INQUIRY' AND handled_by IS NOT NULL AND reply IS NOT NULL;
