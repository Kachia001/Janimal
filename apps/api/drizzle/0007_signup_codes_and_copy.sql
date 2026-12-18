CREATE TABLE "animal_protect"."signup_codes" (
	"email_hash" text PRIMARY KEY NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
-- Preserve previous conversations and any staff-defined greeting.
INSERT INTO "animal_protect"."chat_greetings" ("message")
SELECT E'안녕하세요. 포근 동물보호센터입니다.\n무엇을 도와드릴까요?'
WHERE (SELECT replace("message", chr(13), '')
       FROM "animal_protect"."chat_greetings" ORDER BY "id" DESC LIMIT 1)
      = E'안녕하세요 동물보호센터입니다\n무엇을 도와드릴까요?';
--> statement-breakpoint
UPDATE "animal_protect"."animals"
SET "description" = replace("description",
  '입양 신청 테스트용 예시 동물이며, 사진도 예시입니다.',
  '입양 신청 테스트용 동물로, 예시 사진을 사용했습니다.')
WHERE "description" LIKE '%입양 신청 테스트용 예시 동물이며, 사진도 예시입니다.%';
