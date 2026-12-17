CREATE TABLE "animal_protect"."chat_greetings" (
	"id" serial PRIMARY KEY NOT NULL,
	"message" varchar(500) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "animal_protect"."animal_requests" ADD COLUMN "greeting_id" integer;--> statement-breakpoint
ALTER TABLE "animal_protect"."animal_requests" ADD CONSTRAINT "animal_requests_greeting_id_chat_greetings_id_fk" FOREIGN KEY ("greeting_id") REFERENCES "animal_protect"."chat_greetings"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "animal_protect"."chat_greetings" ("message")
VALUES ('안녕하세요 동물보호센터입니다
무엇을 도와드릴까요?');
