# 백엔드 작업 컨텍스트

## 범위

`apps/api`의 NestJS가 회원 인증과 역할, 동물 정보, 분양 신청, 1:1 대화를 관리합니다. 웹 사용자, 웹 관리자, Electron 사용자가 같은 API를 이용합니다.

## 현재 코드

- `apps/api/src/main.ts`가 NestJS를 시작합니다. `configure-api.ts`에서 REST 경로에 `/api`를 붙이고 요청 로그, Guard, 인터셉터, 검증 파이프, 예외 필터를 등록합니다. Socket.IO에서는 `common/socket.ts`의 `@ApiGateway()`가 같은 규칙을 적용합니다.
- `modules/health`가 첫 기능 모듈입니다. HTTP와 Socket.IO가 `HealthService`를 공유하고 DB 준비 상태 확인에는 `HealthRepository`를 사용합니다.
- `apps/api/src/database`에 Supabase PostgreSQL용 Drizzle ORM 연결을 구성했습니다. `DatabaseModule`이 `DatabaseService`를 제공하고, 첫 DB 작업에서 연결 풀을 초기화합니다. 기본 상태 API는 DB 설정 없이 실행할 수 있습니다.
- `0000_init_schema`가 `animal_protect` 스키마를 만들고 `0001_accounts_animals`가 회원·세션·동물 테이블을 추가합니다.
- `0002_animal_requests`가 문의와 입양 신청 테이블을 추가합니다. `0003_member_chat_history`는 회원 관리, 채팅, 처리 이력과 알림 필드를 추가하고 기존 접수 기록을 이관합니다. [추가 API 및 Socket.IO 명세](operations.md)를 참고하세요. 기존 설치에서도 API를 시작하기 전에 `pnpm.cmd --filter @animal-protect/api run db:migrate`를 실행합니다.
- `modules/auth`가 이메일 가입, 세션과 역할을 관리합니다. `modules/animals`가 동물 등록과 공개 조회를, `modules/requests`가 문의와 입양 신청을 처리합니다.

### 실행 중인 API 계약

| 경로 또는 이벤트        | 정상 응답                                          | 용도                                                                                                  |
| ----------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `GET /api/health`       | `{ "status": "ok" }`                               | DB 없이 서버 생존 확인. Nitro가 이 경로를 호출합니다.                                                 |
| `health:ping`           | `{ "status": "ok" }` ACK                           | Socket.IO 경로 `/socket.io`, WebSocket 전송만 사용합니다.                                             |
| `GET /api/health/ready` | `{ "data": { "status": "ok" }, "requestId": "…" }` | NestJS에 직접 요청합니다. Drizzle로 `SELECT 1`을 실행하며 DB 설정 누락·접속 실패 시 503을 반환합니다. |

위 세 진단은 `@Public()`입니다. 신규 REST와 요청·응답형 Socket.IO 이벤트의 성공 결과는 `{ data, requestId }`입니다. 기존 생존 확인 두 곳은 `@RawResponse()`로 원래 형식을 유지합니다. HTTP는 `X-Request-Id` 헤더에도 서버가 생성한 UUID를 넣습니다. 요청 로그에는 ID, 메서드, 상태, 소요 시간을 남깁니다.

## 회원과 동물 등록

먼저 [로컬 DB 마이그레이션과 pepper 설정](../README.md#supabase-데이터베이스)을 완료합니다. 인증이 필요한 요청에는 로그인 응답의 `data.accessToken`을 `Authorization: Bearer <토큰>`으로 보냅니다. 운영 환경에서는 HTTPS를 사용합니다.

| 요청                             | 권한                   | 입력과 성공 응답의 `data`                                                                                   |
| -------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/signup/code`     | 공개                   | `{ email }` → 200 `{ required }`. 인증이 활성화된 경우에만 이메일로 코드를 보냅니다.                        |
| `POST /api/auth/signup`          | 공개                   | JSON `{ email, password, code? }` → 201 `{ id, email, role, displayName }`. 항상 `USER`로 가입합니다.       |
| `POST /api/auth/login`           | 공개                   | JSON `{ email, password }` → 200 `{ accessToken, expiresAt, user }`.                                        |
| `GET /api/auth/me`               | 로그인                 | `{ id, email, role, displayName }`                                                                          |
| `POST /api/auth/logout`          | 로그인                 | 현재 세션만 폐기하고 `{ loggedOut: true }`를 반환합니다.                                                    |
| `PATCH /api/auth/users/:id/role` | `SUPER_ADMIN`          | JSON `{ "role": "ADMIN" }` 또는 `{ "role": "USER" }` → 변경된 회원. 최고 관리자는 변경 대상에서 제외합니다. |
| `POST /api/animals`              | `ADMIN`, `SUPER_ADMIN` | 아래 등록 양식 → 201 `{ id, createdAt, imageUrl }`. 사진이 없으면 기본 이미지를 표시합니다.                 |
| `GET /api/animals/:id/image`     | 공개                   | 성공 시 `image/webp` 파일을 직접 반환합니다. 동물이나 파일이 없으면 404입니다.                              |

이메일은 양끝 공백을 제거하고 소문자로 저장합니다. 중복 가입은 409, 가입 시 역할 지정 등 잘못된 입력은 400, 로그인 실패·세션 만료는 401, 권한 부족은 403입니다. 회원가입과 로그인에는 서버 프로세스별로 각 경로에서 IP당 1분에 10회 제한이 적용됩니다. 초과 시 429를 반환합니다.

비밀번호는 12~128자입니다. [Node.js Argon2id](https://nodejs.org/docs/latest-v24.x/api/crypto.html#cryptoargon2algorithm-parameters-callback)에 64 MiB, 3회, 병렬도 1을 사용합니다. 회원마다 새로 생성한 16바이트 salt를 해시와 함께 저장합니다. 32바이트 pepper는 DB와 분리한 `PASSWORD_PEPPER` 환경 변수에서 읽어 Argon2의 `secret`으로 전달합니다. 64자리 16진수가 아니면 비밀번호 처리가 503으로 중단됩니다. [OWASP 비밀번호 저장 지침](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

`NODE_ENV=production` 또는 `VERCEL_ENV=production`이면 기본적으로 신규 가입에 이메일 인증이 필요합니다. 운영 API에 `SIGNUP_EMAIL_VERIFICATION=false`를 명시하거나 개발·테스트 환경에서 실행하면 코드 요청은 메일을 발송하지 않고 `required: false`를 반환합니다. 이 경우 이메일과 비밀번호만으로 가입할 수 있으며 이메일 소유권을 확인하지 않습니다. 기존 계정의 로그인 조건은 바뀌지 않습니다.

인증을 사용하는 경우 `SMTP_URL`과 `SMTP_FROM` 중 하나라도 없으면 코드 요청이 503으로 실패합니다. 이메일당 1분에 한 번 코드를 발급하며, 새 코드 발급 시 이전 코드는 무효가 됩니다. DB에는 정규화한 이메일과 코드의 해시만 저장하고, 15분 안에 같은 이메일로 가입할 때 한 번 사용합니다. 만료된 행은 다음 코드 발급 시 정리합니다. 코드가 없거나 일치하지 않으면 계정을 만들지 않습니다. 비밀번호 재설정은 가입 인증 설정과 관계없이 SMTP가 필요합니다.

로그인할 때마다 24시간 유효한 32바이트 임의 토큰을 발급합니다. DB에는 토큰의 SHA-256 해시를 저장합니다. 각 보호 요청에서 현재 역할과 만료 여부를 확인합니다. 최초 최고 관리자는 가입 후 해당 계정의 소유자를 확인하고 루트에서 아래 명령으로 한 번 지정합니다.

```powershell
pnpm.cmd --filter @animal-protect/api run admin:bootstrap "<가입 응답의 data.id>"
```

### 동물 등록 예시

JSON 또는 파일 없는 `multipart/form-data`로 `name`(1~80자)과 `species`(1~50자)를 보냅니다. 선택 필드는 `breed`(1~80자), `sex`(`MALE`, `FEMALE`, 기본 `UNKNOWN`), `ageMonths`(0~1200 정수), `description`(1~2000자)입니다. 등록자는 현재 세션으로 결정합니다. 파일 또는 이미지 이름을 보내면 400을 반환합니다.

```powershell
$base = 'http://127.0.0.1:4000/api'
$credentials = @{ email = 'admin@example.org'; password = '<가입한 비밀번호>' } | ConvertTo-Json
$login = Invoke-RestMethod "$base/auth/login" -Method Post -ContentType 'application/json; charset=utf-8' -Body $credentials
$animal = @{ name = '보리'; species = '개'; ageMonths = 6 } | ConvertTo-Json
Invoke-RestMethod "$base/animals" -Method Post -ContentType 'application/json; charset=utf-8' -Headers @{ Authorization = "Bearer $($login.data.accessToken)" } -Body $animal
```

서버는 등록 시 [프로젝트의 WebP 파일](../apps/api/assets/animals/README.md) 중 개·고양이·토끼는 해당 종류의 사진을, 나머지는 공용 발자국 그림을 무작위로 선택합니다. 서로 다른 동물에 같은 이미지가 배정될 수 있습니다. 파일명은 `animals.image_name`에 저장하며 조회할 때 다시 뽑지 않습니다. `imageUrl`은 API 서버 기준 상대 경로입니다. 업로드한 사진이 있으면 첫 번째 사진이 우선합니다. 사진 요청 규칙은 [운영 API](operations.md)를 참고하세요. 기존 업로드 파일은 `apps/api/uploads/animals`에 남아 있는 경우 계속 조회할 수 있습니다.

## 동물 선택과 문의·입양 신청

동물 목록과 상세는 공개입니다. 접수와 내역 조회에는 로그인 토큰이 필요합니다. 관리자는 `ADMIN`과 `SUPER_ADMIN`이며 공용 접수함에서 처리합니다. 접수 시 이메일이나 푸시 알림을 보내지 않습니다.

| 요청                                   | 권한             | 동작                                                                             |
| -------------------------------------- | ---------------- | -------------------------------------------------------------------------------- |
| `GET /api/animals`                     | 공개             | 등록 동물 목록을 최신순으로 조회합니다.                                          |
| `GET /api/animals/:id`                 | 공개             | 동물의 정보, `imageUrl`, 입양 신청 가능 여부 `adoptionAvailable`을 조회합니다.   |
| `POST /api/animals/:animalId/requests` | 로그인           | 선택한 동물에 대한 문의 또는 입양 신청을 `PENDING`으로 접수합니다.               |
| `GET /api/requests`                    | 로그인           | 로그인한 계정이 작성한 내역만 조회합니다.                                        |
| `GET /api/requests/:id`                | 본인 또는 관리자 | 접수 내용과 처리 결과를 조회합니다.                                              |
| `PATCH /api/requests/:id/cancel`       | 본인             | 대기 중인 접수를 `CANCELLED`로 변경합니다. 본문은 필요 없습니다.                 |
| `GET /api/admin/requests`              | 관리자           | 모든 계정의 접수 내역을 최신순으로 조회합니다.                                   |
| `PATCH /api/admin/requests/:id`        | 관리자           | 문의에 답변하거나 입양을 승인·거절합니다. 본인이 작성한 건은 처리할 수 없습니다. |

### 요청 예시

`GET /api/animals` 응답의 `data.items`에서 동물을 선택하고 해당 `id`를 `:animalId`로 사용합니다. 문의와 입양 신청 모두 본문에 `type`과 `message`(양끝 공백 제외 1~2000자)를 보냅니다. 작성자는 세션으로 결정합니다.

| 작업             | JSON 본문                                                                              |
| ---------------- | -------------------------------------------------------------------------------------- |
| 문의 등록        | `{"type":"INQUIRY","message":"다른 강아지들과도 잘 지내나요?"}`                        |
| 입양 신청        | `{"type":"ADOPTION","message":"가족과 입양을 희망합니다. 주말에 방문할 수 있습니다."}` |
| 관리자 문의 답변 | `{"status":"ANSWERED","reply":"다른 강아지들과 잘 지냅니다."}`                         |
| 관리자 입양 승인 | `{"status":"APPROVED","reply":"방문 일정 조율을 위해 연락드리겠습니다."}`              |
| 관리자 입양 거절 | `{"status":"REJECTED","reply":"이번 신청은 승인하기 어렵습니다."}`                     |

접수 성공 시 HTTP 201과 함께 `data`에 `id`, `animalId`, `applicantId`, `type`, `message`, `status`, `reply`, `createdAt`, `resolvedAt`을 반환합니다. 여기서 `id`가 조회·취소·처리에 사용하는 접수 ID입니다. 목록과 상세에는 `animalName`, `species`, `applicantEmail`도 포함됩니다. 관리자 답변 `reply`는 1~2000자이며 입양 심사에서만 생략할 수 있습니다.

동물과 접수 목록은 `page`와 `size`를 받습니다. 내역과 관리자 접수함은 `type`, `status`, `animalId` 필터를 조합할 수 있습니다. 예를 들어 `GET /api/admin/requests?type=ADOPTION&status=PENDING&page=1&size=20`으로 심사 대기 중인 입양 신청을 조회합니다.

### 처리 규칙

- 같은 회원이 같은 동물에 대해 처리 대기 중인 입양 신청을 또 제출하거나 진행 중인 문의가 있을 때 별도의 문의를 등록하면 409입니다. 전송 결과를 받지 못했을 때는 `GET /api/requests?animalId=<동물 ID>`로 확인합니다.
- 대기 중인 건에는 답변·심사·취소가 가능합니다. 입양 승인 후에는 사유를 적어 취소할 수 있고, 인도 완료는 `COMPLETED`로 전환합니다. 거절·취소 후에는 입양이 열려 있는 동안 다시 신청할 수 있습니다. 다른 회원의 비공개 내역에 접근하면 404, 관리자 권한이 부족하면 403입니다.
- 한 동물에 입양 한 건을 승인하면 같은 동물의 다른 대기 중인 입양 신청은 같은 트랜잭션에서 `CLOSED`로 마감합니다. `adoptionAvailable`이 `false`가 되며 후속 입양 신청은 409입니다. 문의는 계속 가능합니다. 동물 행 잠금과 고유 인덱스로 중복 승인을 방지합니다.

## 기능 추가 방법

1. `apps/api/src/modules/health`를 참고해 `modules/<기능>/`에 모듈을 만들고 `AppModule`에 등록합니다. `presentation/`에 Controller·Gateway·DTO, `application/`에 Service, `domain/`에 업무 규칙과 Repository 인터페이스, `infrastructure/`에 Drizzle 구현체를 둡니다.
2. 새 HTTP 경로와 `@ApiGateway()` 이벤트는 기본적으로 인증이 필요합니다. 공개 핸들러에만 `@Public()`을 붙이고, 역할 제한은 `@Roles('ADMIN', 'SUPER_ADMIN')`처럼 허용 역할을 모두 나열합니다. 메서드 설정이 클래스 설정보다 우선합니다.
3. HTTP의 `AccessGuard`는 Bearer 토큰으로 검증한 계정을 `request.user`에 설정합니다. Socket.IO는 채팅 이벤트마다 `auth.token`을 검증해 `socket.data.user`를 설정합니다. 리소스 소유권은 Service에서 확인합니다.
4. DTO 클래스에는 `class-validator` 규칙을 선언합니다. `ValidationPipe`가 DTO를 변환하고 허용되지 않은 필드를 거절합니다. 숫자 변환은 `@Type(() => Number)`처럼 명시합니다.
5. 목록은 `common/pagination.ts`의 `PageQuery`를 사용합니다. `page` 기본값은 1, `size`는 기본 20, 최대 100입니다. `query.offset`과 `query.size`로 조회하고 `pageResult(items, total, query)`로 `{ items, page, size, total, totalPages }`를 반환합니다. 채팅 이력에는 `after` 메시지 ID를 사용합니다.

## NestJS 계층 구조

Spring Boot의 `Controller → Service → Repository` 흐름을 적용합니다. 회원, 동물, 분양 신청, 문의를 기능별 NestJS 모듈로 나누고, 각 모듈 안에서 계층의 책임을 구분합니다.

| Spring Boot에서의 역할              | NestJS 구성                                    | 책임                                                                                                                                                 |
| ----------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@RestController`, WebSocket 핸들러 | `@Controller()`, `@WebSocketGateway()`         | HTTP·Socket.IO 요청을 받아 인증 주체와 입력을 서비스에 전달합니다. 전송 방식에 맞게 응답합니다.                                                      |
| `@Valid`로 요청 검증                | DTO, `ValidationPipe`                          | 필수 항목, 타입, 길이 같은 입력 형식을 검증합니다. 신청 상태처럼 기존 데이터를 봐야 하는 규칙은 서비스와 도메인에서 판단합니다.                      |
| `@Service`, 트랜잭션 경계           | `@Injectable()` Service                        | 유스케이스를 실행하고 대상 조회, 리소스 접근 권한, 트랜잭션 범위를 결정합니다. REST와 WebSocket에서 동일한 동작이 필요하면 같은 서비스를 호출합니다. |
| 도메인 모델                         | TypeScript 도메인 모델                         | 분양 신청 상태 전이처럼 전송 방식이나 DB와 무관한 규칙을 표현합니다.                                                                                 |
| `@Repository`                       | Repository 인터페이스와 `@Injectable()` 구현체 | 데이터 조회·저장을 수행합니다. ORM 모델과 오류를 저장소 경계에서 변환합니다.                                                                         |
| `@RestControllerAdvice`             | HTTP `ExceptionFilter`                         | 알려진 오류를 공통 응답 본문과 HTTP 상태로 변환합니다. Gateway는 별도 WebSocket 필터로 같은 오류 코드를 전달합니다.                                  |

Repository는 서비스가 사용하는 TypeScript 인터페이스로 정의합니다. 기능 모듈이 `Symbol` 토큰과 구현체를 연결하고, 서비스는 `@Inject()`로 주입받습니다. 도메인과 서비스는 업무 규칙과 오류 코드로 결과를 표현합니다. [NestJS 모듈](https://docs.nestjs.com/modules) · [NestJS 커스텀 프로바이더](https://docs.nestjs.com/fundamentals/custom-providers) · [Spring Controller Advice](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-advice.html)

예를 들어 분양 승인에서는 Controller가 신청 ID와 인증된 관리자 정보를 전달하고, Service가 신청을 조회해 도메인의 상태 전이 규칙을 적용한 뒤 Repository를 통해 저장합니다. 트랜잭션이 필요한 여러 저장 작업은 서비스가 한 단위로 묶습니다.

## Supabase PostgreSQL과 Drizzle ORM

기능 모듈은 `DatabaseModule`을 가져오고 Repository 구현체가 `DatabaseService`를 주입받아 `db`로 쿼리합니다. 스키마와 Drizzle의 행 타입은 API 내부에서 사용합니다. Nuxt와 Electron은 NestJS의 요청·응답 계약을 사용합니다.

로컬 개발은 루트 `compose.yaml`의 Supabase PostgreSQL, Postgres Meta, Studio를 사용합니다. NestJS와 Drizzle Kit는 모두 `127.0.0.1:56322/postgres`로 연결합니다. `pnpm.cmd run db:up`으로 시작하고 `pnpm.cmd run db:stop`으로 중지합니다. [로컬 설정](../README.md#supabase-데이터베이스)

호스팅된 Supabase 프로젝트에서는 아래 두 연결을 용도에 맞게 설정합니다.

| 환경 변수                | 사용처                     | Supabase 대시보드의 Connect 옵션                               |
| ------------------------ | -------------------------- | -------------------------------------------------------------- |
| `DATABASE_URL`           | NestJS 실행과 `db:check`   | Vercel에서는 Transaction pooler, 포트 `6543`                   |
| `MIGRATION_DATABASE_URL` | Drizzle Kit의 `db:migrate` | Direct connection, IPv4 환경에서는 Session pooler, 포트 `5432` |

같은 프로젝트의 PostgreSQL 접속 문자열을 `apps/api/.env`에 설정합니다. 비밀번호의 특수 문자는 URL 인코딩하고 호스팅된 DB는 SSL 연결을 사용합니다. Vercel API 프로젝트에는 실행용 주소만 설정합니다. Postgres.js는 트랜잭션 풀러에 맞춰 `prepare: false`를 사용하며 초기 연결 상한은 NestJS 인스턴스당 1개입니다. [Supabase 연결 방식](https://supabase.com/docs/guides/database/connecting-to-postgres) · [Supabase Drizzle 가이드](https://supabase.com/docs/guides/database/drizzle)

### 스키마 변경

1. `apps/api/src/database/schema.ts`에서 내보낸 `animalProtect.table(...)`로 업무 테이블을 정의합니다. 초기 마이그레이션은 앱 전용 `animal_protect` 스키마를 생성합니다.
2. 저장소 루트에서 `pnpm.cmd --filter @animal-protect/api run db:generate`를 실행합니다. 생성한 `apps/api/drizzle`의 SQL과 메타데이터를 함께 검토하고 관리합니다.
3. 대상 DB에 적용할 때 `pnpm.cmd --filter @animal-protect/api run db:migrate`를 별도로 실행합니다. 앱 시작과 빌드는 마이그레이션을 실행하지 않습니다.
4. `pnpm.cmd --filter @animal-protect/api run db:check`는 NestJS에서 Drizzle로 `SELECT 1`을 실행해 런타임 연결을 확인합니다.

여러 Repository가 참여하면 Service가 범위를 정하고 `DatabaseService.transaction(signal, async tx => ...)`의 `tx`를 모든 쿼리에 전달합니다. 헬퍼는 트랜잭션 안에서 SQL 한 문장당 5초의 `statement_timeout`을 설정하고 작업 전과 커밋 직전에 취소 여부를 확인합니다. 콜백에서 예외가 발생하면 Drizzle이 롤백합니다. [Drizzle 트랜잭션](https://orm.drizzle.team/docs/transactions)

## 오류 계층과 응답

서비스 내부에서 다루는 오류는 `AppError` 아래에 `DomainError`, `ApplicationError`, `InfrastructureError`로 둡니다. 요청 형식과 인증처럼 진입점에서 발견한 오류는 `ValidationPipe`와 Guard에서 처리합니다. HTTP와 WebSocket 필터는 계층별 오류를 공유 오류 코드로 매핑합니다. [NestJS HTTP 예외 필터](https://docs.nestjs.com/exception-filters) · [NestJS WebSocket 예외 필터](https://docs.nestjs.com/websockets/exception-filters)

| 발생 계층           | 사례                                        | 공개 오류 코드 예시      | HTTP  |
| ------------------- | ------------------------------------------- | ------------------------ | ----- |
| 진입점              | 요청 형식 오류                              | `VALIDATION_FAILED`      | `400` |
| 진입점              | 인증 정보 누락·만료                         | `UNAUTHENTICATED`        | `401` |
| 진입점·애플리케이션 | 관리자 역할 또는 리소스 접근 권한 부족      | `FORBIDDEN`              | `403` |
| 애플리케이션        | 조회 대상 없음                              | `NOT_FOUND`              | `404` |
| 도메인              | 현재 상태와 작업이 충돌함                   | `CONFLICT`               | `409` |
| 애플리케이션        | 서버 작업 제한 시간 초과                    | `OPERATION_TIMEOUT`      | `503` |
| 인프라              | DB 또는 필수 의존 서비스 일시 장애          | `DEPENDENCY_UNAVAILABLE` | `503` |
| 인프라              | 게이트웨이 역할 중 외부 HTTP 응답 대기 초과 | `UPSTREAM_TIMEOUT`       | `504` |
| 예외 필터           | 예상하지 못한 오류                          | `INTERNAL_ERROR`         | `500` |

- REST 오류와 Socket.IO 오류 ACK는 `{ code, message, requestId }`를 사용합니다. 입력 검증 오류에는 `details: [{ field, rules }]`가 붙습니다. ACK가 없는 경우 요청한 소켓에 `exception` 이벤트를 보냅니다. 공개 연결 진단과 채팅 이벤트 인증을 구분합니다.
- 코드 추가 시 `common/errors/app-error.ts`의 `ErrorCode`와 `error-response.ts`의 상태·공개 메시지 매핑을 함께 수정합니다. `packages/contracts`로 응답 타입을 공유하는 작업은 예정입니다.
- 인프라 오류의 내부 원인은 `cause`에 보관합니다. 5xx 오류 로그에는 요청 ID, 오류 코드, 원인 클래스 이름을 기록합니다. 응답에 스택, SQL, 토큰, 입력값을 포함하지 않습니다.

## `AbortController`와 작업 취소

`OperationInterceptor`가 Guard 통과 후 HTTP 요청 또는 Socket.IO 메시지마다 Node.js `AbortController`를 만듭니다. `AsyncLocalStorage`로 동시 요청을 구분합니다. Controller와 Gateway에서 `@RequestSignal() signal: AbortSignal`을 받아 Service와 Repository에 전달합니다. `OPERATION_TIMEOUT_MS` 기본값은 10000입니다. [Node.js AbortController와 AbortSignal](https://nodejs.org/api/globals.html#class-abortcontroller)

| 상황                     | 처리                                                                                                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP 연결 중단           | 응답의 `close` 시점에 `writableFinished`를 확인합니다. 응답이 완료되기 전에 연결이 닫히면 서버 작업을 취소하고 취소 사유를 기록합니다.                                     |
| WebSocket 연결 중단      | 해당 소켓에서 진행 중인 취소 가능한 작업을 중단합니다. 정상 처리·오류·연결 종료 시 타이머와 구독을 정리합니다.                                                             |
| 서버 작업 제한 시간 초과 | `abort(reason)`에 시간 초과 원인을 전달합니다. 연결이 살아 있으면 HTTP 또는 ACK로 `OPERATION_TIMEOUT`을 반환합니다. 사용자 연결 종료는 별도의 내부 취소 사유로 기록합니다. |

- HTTP와 WebSocket 모두 작업이 끝나면 타이머와 등록한 리스너를 해제합니다. 프록시를 거치는 요청은 클라이언트, Nitro, NestJS, 외부 서비스의 제한 시간을 함께 정합니다. [Node.js HTTP 응답 종료 이벤트](https://nodejs.org/docs/latest-v24.x/api/http.html#event-close_2) · [응답 완료 판별](https://nodejs.org/docs/latest-v24.x/api/http.html#responsewritablefinished)
- `fetch`처럼 `AbortSignal`을 받는 작업에는 신호를 넘깁니다. 새 I/O나 저장 전에는 `signal.throwIfAborted()`로 확인합니다. 이미 실행 중인 SQL은 신호만으로 즉시 중단되지 않으므로 트랜잭션 헬퍼의 문장별 제한 시간도 적용합니다. [PostgreSQL 실행 시간 제한](https://www.postgresql.org/docs/current/runtime-config-client.html#GUC-STATEMENT-TIMEOUT)
- 신청 또는 메시지가 이미 저장됐다면 연결 종료 후에도 결과를 유지합니다. 응답을 받지 못한 요청을 다시 보낼 수 있으므로, 해당 쓰기 기능을 구현할 때 중복 제출 방지와 결과 재조회 기준을 정합니다.

## 배포 및 검증

- [추가 API 명세](operations.md)와 `apps/api/test/operations.test.ts`에서 계정 정지와 탈퇴, 세션 차단, 비밀번호 복구, 실시간 문의, 동물 관리, 알림, 통계와 입양 완료를 확인합니다. 서비스 배포 전에는 SMTP 발신 설정과 다중 인스턴스 간 메시지 전파를 별도로 검증합니다.

- `apps/api/test/requests.test.ts`에서 동물 선택, 문의·입양 신청, 소유자와 관리자 권한, 중복 제출, 취소·재신청, 동시 승인과 자동 마감을 검증합니다.

- `apps/api/test/registration.test.ts`가 메모리 내 PostgreSQL(PGlite)에 마이그레이션을 적용하고 인증, 권한 변경, 종류별 이미지 무작위 배정과 반복 조회를 확인합니다.

- 루트에서 `pnpm.cmd run test:api`로 DB 없이 통합 테스트를 실행합니다. `apps/api/test/foundation.test.ts`에서만 가상 사용자와 테스트 경로를 등록합니다. 오류 매핑, DTO와 페이지네이션, 권한, Swagger, HTTP·Socket.IO의 시간 초과와 연결 종료를 확인합니다.
- `apps/api/.env`에 `SWAGGER_ENABLED=true`를 설정한 뒤 API를 다시 시작하면 `/api/docs`에서 Swagger UI, `/api/docs-json`에서 OpenAPI 문서를 봅니다. 기본값은 꺼짐이며 `NODE_ENV=production`에서는 활성화되지 않습니다.
- `pnpm.cmd run build`로 웹과 API를 빌드합니다. 두 개발 서버를 실행한 뒤 `pnpm.cmd run check:connections`로 NestJS·Nitro·Socket.IO를 확인합니다. DB가 실행 중이면 별도로 `GET http://127.0.0.1:4000/api/health/ready`를 요청합니다.

- Vercel 프로젝트 루트는 `apps/api`입니다. Fluid Compute 환경에서 REST 응답, `/socket.io` 업그레이드, 인증, 메시지 수신을 확인합니다. Socket.IO 클라이언트는 WebSocket 전송을 직접 사용합니다. Hobby의 300초 제한으로 연결이 종료된 뒤 재접속과 이력 복구도 확인합니다. [NestJS 배포](https://vercel.com/docs/frameworks/backend/nestjs) · [Vercel WebSocket](https://vercel.com/docs/functions/websockets) · [Hobby 연결 제한](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections#websocket-limits-and-pricing-on-vercel)
- 기존 상태 API와 연결 진단은 기능 추가 후에도 확인합니다. 변경한 기능은 사용자·관리자 권한, 다른 계정의 데이터 접근, 중복 제출이나 재접속 등 관련 시나리오까지 검증합니다.
- 업무 데이터 저장을 추가할 때 트랜잭션 롤백과 커밋 직후 재시도에 대한 테스트를 추가합니다.

**함께 첨부할 문서** — API 계약·이벤트 변경 시 [common.md](common.md), 웹과 데스크톱을 연동할 때 각각 [frontend.md](frontend.md)와 [electron.md](electron.md).
