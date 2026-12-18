# 공용 패키지와 Turborepo 작업 컨텍스트

## 현재 구조

Node.js 24와 pnpm 워크스페이스에 Turborepo를 연결했습니다. `pnpm-workspace.yaml`에 `apps/*`와 `packages/*`를 등록했으며, 공용 패키지는 해당 기능을 구현할 때 추가합니다.

```text
apps/
  web/         Nuxt 사용자·관리자 웹
  api/         NestJS REST·Socket.IO 서버
  desktop/     Windows 관리자용 Electron 앱과 Vue 화면
docs/
  frontend.md
  backend.md
  electron.md
  common.md
```

## 공용 패키지 설계

[채팅·알림·입양 이력 계약](operations.md)을 웹과 Electron에서 공유합니다. 실시간 채팅 전송과 REST 이력에서 같은 메시지 ID를 사용합니다.

[문의와 입양 신청](backend.md#동물-선택과-문의입양-신청)은 웹과 Electron에서 같은 REST API를 사용합니다. 동물 ID는 등록 대상 선택에, 접수 ID는 내역 조회와 처리에 사용합니다. `INQUIRY`는 문의, `ADOPTION`은 입양 신청입니다.

`packages/contracts`, `packages/api-client`, `packages/ui`는 아직 생성하지 않았습니다.

현재 [백엔드](backend.md)의 신규 REST JSON 응답과 Socket.IO ACK는 성공 시 `{ data, requestId }`, 실패 시 `{ code, message, requestId, details? }`를 사용합니다. 기존 `GET /api/health`와 `health:ping`은 성공 시 `{ status: 'ok' }`를 유지합니다. [동물 이미지](backend.md#회원과-동물-등록)는 성공 시 WebP 바이너리를 반환합니다. 공용 계약을 만들 때 이 차이를 반영합니다.

- `contracts`는 세 앱이 쓰는 API 경계입니다. 기능별 문서에서 입력 검증, 응답, 오류, 권한, 실시간 이벤트와 재시도 규칙을 확정한 뒤 타입을 추가합니다. DB 모델과 프레임워크 전용 객체는 각 앱 안에 둡니다.
- `api-client`는 `contracts`에 의존합니다. HTTP 호출과 실시간 구독에 필요한 공통 동작을 제공하며 주소와 인증 정보는 앱이 전달합니다. Nuxt에서 필요한 웹 통신 설정과 Electron의 IPC·세션 처리는 각 앱에서 조합합니다.
- `ui`는 웹과 Electron 모두에서 사용되는 Vue 컴포넌트가 생길 때 추가합니다. 컴포넌트는 `props`와 이벤트로 연결합니다. 공용 패키지는 앱 경로를 직접 가져오지 않으며, 각 앱은 사용하는 공용 패키지를 `package.json`의 의존성으로 선언합니다.

## 현재 실행과 빌드

1. 루트에 `turbo`와 `turbo.json`을 추가했습니다. pnpm 버전은 `packageManager`에 명시하고 루트 `pnpm-lock.yaml` 하나로 워크스페이스를 설치합니다. [저장소 구조](https://turborepo.dev/docs/crafting-your-repository/structuring-a-repository)
2. `pnpm.cmd run dev`는 웹과 API 개발 서버를 실행합니다. `dev`는 장기 실행 작업이라 캐시를 끄고 기존 개발 환경 변수를 전달합니다. `pnpm.cmd run build`는 `^build`로 의존 패키지의 빌드를 먼저 실행하며, NestJS `dist`와 Nuxt `.output` 또는 `.vercel/output`을 캐시합니다. 개별 앱 빌드는 `--filter`로 범위를 정합니다. [태스크 설정](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks)
3. 두 서버가 실행 중일 때 `pnpm.cmd run check:connections`로 REST와 WebSocket 연결을 확인합니다. DB 연결은 [로컬 DB 설정](../README.md#supabase-데이터베이스)에 따라 별도로 확인합니다.
4. Electron은 API 서버를 켠 뒤 `pnpm.cmd run dev:desktop`으로 별도 실행합니다. 루트 빌드에는 데스크톱 Vue 화면도 포함됩니다. [Windows 앱 실행과 테스트](electron.md)를 참고하세요.
5. `pnpm.cmd run test:api`는 임시 포트에서 NestJS 통합 테스트를 실행합니다. 개발 서버와 DB를 먼저 실행할 필요가 없습니다.

## 다음 단계

- 현재 전용 Vue 화면에서 재사용 중인 웹 컴포넌트와 API 계약을 공용 패키지로 분리합니다.
- Vercel의 웹과 API 프로젝트가 저장소 루트 잠금 파일과 공용 패키지를 포함해 빌드되는지 확인합니다. Windows 설치 파일은 Electron 패키징으로 검증합니다. [Vercel 모노레포 설정](https://vercel.com/docs/monorepos)

## 작업에 첨부할 문서

작업할 영역의 문서와 변경되는 경계의 문서를 첨부합니다. 기능이 바뀌면 해당 영역 문서에서 결정된 계약과 검증 기준을 갱신합니다.

| 작업                                 | 첨부할 문서                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------- |
| Nuxt 화면만 수정                     | [frontend.md](frontend.md)                                                   |
| NestJS 구현만 수정                   | [backend.md](backend.md)                                                     |
| Electron 창·전용 화면만 수정         | [electron.md](electron.md)                                                   |
| Turborepo, 워크스페이스, 공용 패키지 | [common.md](common.md)와 영향을 받는 앱 문서                                 |
| 분양 신청 API 또는 채팅 계약 변경    | [backend.md](backend.md), [common.md](common.md), 변경을 반영할 소비 앱 문서 |

요청에는 작업 목표, 수정할 흐름, 완료 조건을 적습니다. 예를 들어 “Electron 분양 신청에 선택한 동물과 신청 결과를 표시한다. `electron.md`, `common.md`, `backend.md`를 참고한다. 웹과 같은 신청 ID와 상태가 조회되면 완료한다”처럼 전달할 수 있습니다.
