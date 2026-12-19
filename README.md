# 동물보호센터

Nuxt 4 웹, NestJS API, Windows용 Electron 앱을 pnpm 워크스페이스와 Turborepo로 관리합니다. Nuxt의 Nitro 서버는 웹 SSR과 서버 라우트를 담당하고, 회원·동물·문의·입양 신청 데이터와 권한은 NestJS에서 관리하는 구조입니다.

| 워크스페이스                 | 제공 기능                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| `apps/web` 사용자 (`/`)      | 센터 소개, 회원가입·탈퇴·비밀번호 복구, 동물 탐색·관심 목록, 1:1 문의, 입양 신청·이력·알림            |
| `apps/web` 관리자 (`/admin`) | 동물·사진 관리, 상담 종료, 입양 심사·방문 예약·승인 취소·인도 완료                                    |
| `apps/desktop` 관리자        | [Windows용 Electron 앱](docs/electron.md)에서 1:1 문의 응대, 새 메시지 팝업, 입양 심사와 독립 상세 창 |
| `apps/api`                   | NestJS REST API, Socket.IO 게이트웨이, Drizzle ORM과 Supabase PostgreSQL 연결                         |

NestJS의 [회원가입·로그인·권한 관리와 동물 등록 API](docs/backend.md#회원과-동물-등록), [동물 조회·문의·입양 신청 API](docs/backend.md#동물-선택과-문의입양-신청)를 사용할 수 있습니다. 관리자는 접수함에서 답변과 입양 심사를 처리합니다. [웹 화면 구성과 테스트 방법](docs/frontend.md)에서 Nuxt와 API의 연결 방식을 확인할 수 있습니다. [회원·동물 관리, 실시간 채팅, 알림, 입양 이력과 통계 API](docs/operations.md)도 구현했습니다. 비밀번호 재설정에는 `SMTP_URL`과 `SMTP_FROM`이 필요합니다.

기존 개발 DB는 [DB 설정](#supabase-데이터베이스)에 따라 `0006_unique_request_events`까지 적용한 뒤 시작합니다. [운영 API](docs/operations.md)에서 사진, 관심 목록, 입양 심사와 상담 종료 규칙을 확인하세요.

## 로컬 실행

Node.js 24.7 이상 24.x 버전과 루트 `package.json`에 명시된 pnpm 버전을 사용합니다. Windows PowerShell 예시는 루트에서 `pnpm.cmd`로 실행합니다. 다른 셸에서는 `pnpm`을 사용합니다.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd run dev
```

- 사용자 웹 `http://127.0.0.1:3000/`
- 관리자 웹 `http://127.0.0.1:3000/admin`
- 나의 신청 웹 화면 `http://127.0.0.1:3000/desktop`
- NestJS 상태 API `http://127.0.0.1:4000/api/health`
- DB 연결을 포함한 준비 상태 `http://127.0.0.1:4000/api/health/ready` (DB 미설정 시 503)

루트에서 `pnpm.cmd run test:api`로 DB 없이 백엔드 통합 테스트를 실행합니다. 개발용 Swagger는 `apps/api/.env`에서 `SWAGGER_ENABLED=true`로 설정하고 API를 재시작한 뒤 [Swagger UI](http://127.0.0.1:4000/api/docs)에서 확인합니다.

개발 서버를 실행한 상태에서 별도 터미널로 아래 명령을 실행합니다. Electron은 API만 실행 중이어도 사용할 수 있습니다. `pnpm.cmd run package:desktop`으로 Windows 실행 폴더를 만들 수 있습니다.

```powershell
pnpm.cmd run check:connections
pnpm.cmd run dev:desktop
```

`check:connections`는 NestJS REST 응답, Nuxt의 Nitro 라우트를 거친 REST 응답, Socket.IO의 WebSocket 연결과 `health:ping` 응답을 확인합니다. `pnpm.cmd run dev:web`과 `pnpm.cmd run dev:api`는 각각 하나의 개발 서버를 실행합니다. `pnpm.cmd run build`는 Turborepo로 Nuxt, NestJS와 데스크톱 화면을 빌드하고, 단독 빌드는 `pnpm.cmd run build --filter=@animal-protect/web`처럼 앱을 지정합니다.

기본 주소로 웹과 API를 실행하고 연결을 진단할 때는 `.env`가 필요 없습니다. 웹이나 API 주소를 바꿀 때는 해당 앱의 `.env.example`을 같은 폴더의 `.env`로 복사하고 수정합니다. Electron에서 다른 API 서버를 쓰려면 실행 전에 PowerShell에서 `$env:DESKTOP_API_URL = 'https://api.example.org'`로 설정합니다.

## 린트와 포맷

루트에서 ESLint로 JavaScript, TypeScript, Vue 코드를 검사하고 Prettier로 코드와 문서, 설정 파일을 정리합니다.

| 명령                        | 동작                                              |
| --------------------------- | ------------------------------------------------- |
| `pnpm.cmd run lint`         | ESLint 검사. 경고가 있어도 실패합니다.            |
| `pnpm.cmd run lint:fix`     | ESLint가 자동으로 고칠 수 있는 문제를 수정합니다. |
| `pnpm.cmd run format:check` | 파일을 수정하지 않고 Prettier 규칙을 확인합니다.  |
| `pnpm.cmd run format`       | Prettier 규칙에 맞게 파일을 수정합니다.           |

빌드 결과물, 캐시, Drizzle 마이그레이션과 `pnpm-lock.yaml`은 포맷 대상에서 제외합니다.

## Supabase 데이터베이스

Docker Desktop에서 로컬 PostgreSQL, Postgres Meta, Supabase Studio를 사용합니다. 처음 구성하는 PC에서는 `apps/api/.env.example`을 `apps/api/.env`로 복사합니다. `POSTGRES_PASSWORD`와 `PG_META_CRYPTO_KEY`에 서로 다른 임의의 16진수 값을 지정하고, 예시에 따라 두 DB 주소에 같은 로컬 비밀번호를 넣습니다. 비밀번호는 볼륨을 처음 만들 때 적용됩니다.

프로젝트 루트에서 아래 명령을 실행합니다. 마이그레이션 적용 전 `MIGRATION_DATABASE_URL`이 로컬 DB를 가리키는지 확인합니다.

```powershell
pnpm.cmd run db:up
pnpm.cmd --filter @animal-protect/api run db:migrate
pnpm.cmd --filter @animal-protect/api run db:check
```

- PostgreSQL은 `127.0.0.1:56322`에서 실행합니다. DB 이름은 `postgres`, 앱 스키마는 `animal_protect`입니다.
- [Supabase Studio](http://127.0.0.1:56323)에서 스키마와 데이터를 확인할 수 있습니다. 로컬 MCP 주소는 `http://127.0.0.1:56323/api/mcp`입니다.
- 프로젝트의 `.codex/config.toml`은 `animal_protect_supabase` 서버에서 `list_tables`와 `list_extensions`만 사용하도록 설정합니다. Codex 세션에서 두 도구가 보이는지 별도로 확인합니다.
- `pnpm.cmd run db:stop`으로 서비스를 중지합니다. 데이터는 Docker 볼륨 `animal-protect_db-data`에 보존됩니다.

포트폴리오용 DB에 마이그레이션을 적용한 뒤 `pnpm.cmd --filter @animal-protect/api run db:seed`를 실행하면 강아지 3마리, 고양이 3마리, 토끼 2마리가 등록됩니다. 로그인한 회원은 이 동물들에게 문의하거나 입양을 신청할 수 있습니다. 다시 실행해도 기존 동물의 수정·삭제 상태가 유지됩니다. 등록자 참조에는 로그인할 수 없는 전용 레코드를 사용합니다.

회원가입과 로그인에는 `apps/api/.env`의 `PASSWORD_PEPPER`도 필요합니다. 처음 한 번만 `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`로 별도의 값을 생성하고 안전하게 보관합니다. 이 값이 바뀌면 기존 비밀번호 검증이 실패합니다.

운영 API는 기본적으로 [신규 가입 이메일 인증](docs/backend.md#회원과-동물-등록)을 요구합니다. 체험 사이트에서는 API에 `SIGNUP_EMAIL_VERIFICATION=false`를 설정하면 이메일 인증 없이 가입할 수 있습니다. 인증을 다시 사용하려면 `SMTP_URL`과 `SMTP_FROM`을 설정하고 `SIGNUP_EMAIL_VERIFICATION=true`로 변경한 뒤 API를 재배포합니다. 로컬 개발과 테스트에서는 인증 메일 없이 가입할 수 있습니다.

최초 최고 관리자는 가입 후 계정 소유자를 확인하고 아래 명령으로 지정합니다. [API 계약과 요청 예시](docs/backend.md#회원과-동물-등록) 및 [호스팅된 DB 설정](docs/backend.md#supabase-postgresql과-drizzle-orm)을 참고하세요.

```powershell
pnpm.cmd --filter @animal-protect/api run admin:bootstrap "<가입 응답의 data.id>"
```

## Vercel 배포

관리자는 동물당 사진을 최대 5장까지 올릴 수 있습니다. 서버는 검증한 사진을 WebP로 변환해 PostgreSQL에 저장합니다. 사진이 없는 경우를 위해 동물을 등록할 때 [기본 이미지](apps/api/assets/animals/README.md) 중에서 종류에 맞는 한 장을 무작위로 골라 파일명을 DB에 저장합니다. 서버의 로컬 파일 시스템에는 사진을 쓰지 않습니다. 배포 후에는 사진이 없는 동물의 `imageUrl`에서 기본 WebP 이미지가 반환되는지 확인합니다.

같은 저장소를 두 Vercel 프로젝트에 연결하고 각 프로젝트의 Node.js 버전을 `24.x`로 설정합니다. 웹과 API는 배포 URL이 각각 생깁니다. Windows용 Electron 앱은 번들된 화면을 열고 API에 직접 연결합니다. [Vercel 모노레포 설정](https://vercel.com/docs/monorepos)

| 프로젝트 | Root Directory | Framework Preset | 환경 변수                                                                               |
| -------- | -------------- | ---------------- | --------------------------------------------------------------------------------------- |
| 웹       | `apps/web`     | Nuxt             | `NUXT_API_BASE_URL=https://<API 도메인>`, `NUXT_PUBLIC_SOCKET_URL=https://<API 도메인>` |
| API      | `apps/api`     | NestJS           | `WEB_ORIGINS=https://<웹 도메인>`, `DATABASE_URL`, `PASSWORD_PEPPER`                    |

`WEB_ORIGINS`에는 접속을 허용할 웹 origin을 경로와 끝 슬래시 없이 쉼표로 구분해 지정합니다. Preview와 Production의 웹·API 주소가 다르면 각 환경에 맞는 값을 설정합니다. 운영용 `DATABASE_URL`과 `PASSWORD_PEPPER`는 API 프로젝트의 Production 환경에만 등록하고, 변경한 뒤에는 API를 재배포합니다. NestJS 프로젝트에서 Fluid Compute를 켜고, REST 진단과 함께 `/socket.io`의 실제 업그레이드를 배포 후 확인합니다.

```powershell
$env:WEB_URL = 'https://웹-배포-도메인'
$env:API_URL = 'https://API-배포-도메인'
pnpm.cmd run check:connections
```

- **Nuxt와 NestJS** 모두 Vercel에서 지원합니다. Nuxt SSR과 Nitro 서버 라우트는 `nuxt build`로 배포할 수 있고, NestJS는 `src/main.ts`에서 시작하는 Vercel Function으로 배포됩니다. [Nuxt 배포 문서](https://vercel.com/docs/frameworks/full-stack/nuxt), [NestJS 배포 문서](https://vercel.com/docs/frameworks/backend/nestjs)
- **WebSocket**은 Hobby를 포함한 모든 플랜에서 Fluid Compute 기반 공개 베타로 제공됩니다. Vercel은 Socket.IO 클라이언트에서 `transports: ['websocket']` 설정을 요구합니다. Hobby의 연결당 최대 지속 시간은 300초입니다. [WebSocket 문서](https://vercel.com/docs/functions/websockets), [Hobby 연결 시간 제한](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections#websocket-limits-and-pricing-on-vercel)
- **실시간 문의**는 같은 NestJS 프로세스 안에서 전달됩니다. 여러 인스턴스를 사용할 경우 Redis Pub/Sub 등으로 이벤트를 중계해야 합니다. [채팅 계약](docs/operations.md#문의-채팅)
- **Hobby 무료 사용**은 약관상 개인 또는 비상업적 용도에 적용되며 월간 할당량이 있습니다. 센터 공식 운영에 사용할 경우 운영 주체와 용도가 Hobby 조건에 맞는지 확인해야 합니다. DB나 Redis의 무료 할당량은 사용하는 서비스에서 별도로 적용합니다. [Hobby 플랜](https://vercel.com/docs/plans/hobby), [Vercel 이용 약관](https://vercel.com/legal/terms#4-hobby-plan)
