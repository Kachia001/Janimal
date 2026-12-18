# 회원 관리·동물 관리·채팅·알림 API

기본 주소는 `http://127.0.0.1:4000`입니다. [회원가입과 접수](backend.md#회원과-동물-등록)에서 발급한 로그인 토큰을 `Authorization: Bearer <accessToken>`으로 전달합니다. 관리자에는 `ADMIN`과 `SUPER_ADMIN`이 포함됩니다. 기존 DB에는 루트에서 `pnpm.cmd --filter @animal-protect/api run db:migrate`로 `0006_unique_request_events`까지 적용하세요. 기존 신청의 접수·최종 처리 이력과 기존 문의 본문·답변을 채팅 메시지로 옮깁니다.

## 회원과 비밀번호

| 요청                                    | 권한   | JSON 본문과 동작                                                                                                              |
| --------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `PATCH /api/auth/me`                    | 본인   | `{"displayName":"보리네"}`로 표시 이름을 1~50자로 변경합니다. 이메일은 로그인 ID로 유지합니다.                                |
| `DELETE /api/auth/me`                   | 본인   | `{"currentPassword":"…"}`로 본인 확인 후 탈퇴합니다.                                                                          |
| `PATCH /api/auth/password`              | 본인   | `{"currentPassword":"…","newPassword":"…"}`로 변경합니다.                                                                     |
| `POST /api/auth/password/forgot`        | 공개   | `{"email":"member@example.org"}`로 재설정 코드를 요청합니다.                                                                  |
| `POST /api/auth/password/reset`         | 공개   | `{"token":"메일로 받은 코드","newPassword":"…"}`로 재설정합니다.                                                              |
| `GET /api/admin/users?page=1&size=20`   | 관리자 | 탈퇴한 계정을 제외한 회원 목록을 조회합니다.                                                                                  |
| `GET /api/admin/users/:id`              | 관리자 | 이메일, 표시 이름, 역할, 가입일과 정지일을 조회합니다.                                                                        |
| `PATCH /api/admin/users/:id/suspension` | 관리자 | `{"suspended":true}`로 정지하고 `false`로 해제합니다. 일반 관리자는 일반 회원만, 최고 관리자는 관리자까지 정지할 수 있습니다. |

회원 목록에 선택 쿼리 `search`를 추가하면 이메일이나 표시 이름에 검색어가 포함된 회원을 찾습니다. 최대 254자까지 입력할 수 있고 대소문자를 구분하지 않습니다. 검색 결과를 기준으로 전체 건수와 페이지 수를 반환합니다.

최고 관리자와 자기 계정은 정지할 수 없습니다. 비밀번호 변경·재설정, 정지, 탈퇴 시 기존 로그인 세션과 재설정 코드를 폐기합니다. 정지를 해제해도 다시 로그인해야 합니다.

최고 관리자의 탈퇴는 403입니다. 본인이 접수한 대기 건 또는 인도 전 승인 건이 있으면 탈퇴 시 409입니다. 탈퇴 계정의 이메일을 임의의 비활성 주소로 대체하고 표시 이름과 비밀번호 해시를 지웁니다. 기존 신청과 채팅 본문은 기록으로 남으므로 본문에 적힌 개인정보까지 지워지지는 않습니다. 현재 자동 삭제 기한은 없습니다. 보존 기간과 삭제 기준이 확정되면 탈퇴 안내와 실제 삭제 절차에 함께 반영합니다.

### 메일 설정

`apps/api/.env` 또는 배포 환경에 `SMTP_URL`과 `SMTP_FROM`을 설정합니다. 예를 들어 로컬 테스트 SMTP 서버를 사용한다면 `SMTP_URL=smtp://127.0.0.1:1025`, `SMTP_FROM=no-reply@example.org`를 지정합니다. 테스트 메일 서버는 별도로 실행해야 합니다. 운영에서는 TLS를 사용하는 메일 서버와 인증된 발신 주소를 지정하세요. 두 설정 중 하나라도 없으면 코드 요청은 503입니다.

코드 요청은 계정 존재 여부와 무관하게 202와 `{ "accepted": true }`를 반환합니다. 발송 성공을 뜻하지는 않습니다. 가입한 활성 계정에만 15분 유효한 일회용 코드를 보내며 DB에는 해시만 남깁니다. 재발급하면 이전 코드는 무효가 됩니다. 비밀번호는 12~128자입니다. [OWASP 비밀번호 재설정 지침](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)과 [Vercel의 비동기 처리](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package#waituntil)를 참고하세요.

## 동물과 입양

| 요청                                                           | 권한               | 동작                                                                                                                             |
| -------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/animals?q=보리&species=개&sex=FEMALE&available=true` | 공개               | 이름·품종·종류의 부분 문자열과 종류, 성별, 입양 가능 여부를 조합해 검색합니다. 각 조건은 선택 사항입니다.                        |
| `PATCH /api/animals/:id`                                       | 관리자             | 등록 필드 중 변경할 값만 보냅니다. 종류가 바뀌면 예시 이미지를 다시 선택합니다.                                                  |
| `DELETE /api/animals/:id`                                      | 관리자             | 목록, 상세, 이미지와 신규 접수에서 제외합니다. 기존 신청과 채팅 이력은 보존합니다. 대기 또는 인도 전 승인 건이 있으면 409입니다. |
| `PATCH /api/admin/requests/:id`                                | 관리자             | 기존 심사 API에 `{"status":"COMPLETED","reply":"인도 완료"}`를 보내 승인된 입양을 완료합니다. `reply`는 선택 사항입니다.         |
| `GET /api/requests/:id/history`                                | 신청자 또는 관리자 | 접수부터 현재까지 각 상태·답변·시각을 오름차순으로 반환합니다. 관리자에게는 처리자 ID도 표시합니다.                              |
| `GET /api/admin/dashboard`                                     | 관리자             | `members`에 전체 및 정지 회원 수, `animals`에 전체 및 입양 가능 수, `requests`에 접수 총계와 유형·상태별 건수를 반환합니다.      |

입양이 승인되면 다른 대기 건은 `CLOSED`로 마감합니다. `APPROVED`에서만 `COMPLETED`로 변경할 수 있고 인도 후에도 신규 입양 신청은 마감 상태입니다.

### 사진과 관심 동물

동물 등록과 수정 시 선택 필드 `photos`는 WebP 데이터 URL 배열입니다. 웹은 10MB 이하의 JPEG, PNG, WebP를 긴 변 1,200px 이내로 줄입니다. API는 최대 5장, 장당 650,000자 이내를 허용하고 디코딩과 재인코딩 후 DB에 저장합니다. 첫 사진이 대표이며 `GET /api/animals/:id/image?photo=1`은 두 번째 사진입니다. 수정 시 생략하면 기존 사진을 유지하고 빈 배열은 전체 제거입니다. 조회 응답의 `photoCount`가 0이면 예시 사진입니다.

- `GET /api/favorites`는 본인 관심 동물 ID, `GET /api/favorites/animals?page=1&size=20`은 동물 목록입니다. 마감 동물을 포함하며 삭제된 동물은 제외합니다.
- `POST /api/favorites/:id`로 저장하고 `DELETE /api/favorites/:id`로 해제합니다. 탈퇴 시 회원 관심 목록을 지웁니다.

### 입양 심사

- `GET /api/admin/requests`의 `q`는 동물 이름과 신청자 이메일을 검색합니다. `status`와 함께 쓸 수 있습니다.
- `PATCH /api/admin/requests/:id/schedule`에 `{"stage":"REVIEW"}` 또는 `{"stage":"VISIT","visitAt":"2030-05-10T05:00:00Z"}`를 보냅니다. 예약은 미래 시각만 허용합니다. 선택 필드 `reply`는 신청자에게 전달됩니다. 두 단계는 심사 중인 `PENDING` 상태를 유지하며 일정 변경은 매번 이력에 남습니다.
- `PATCH /api/admin/requests/:id/memo`의 `{"memo":"내용"}`은 관리자 목록에서만 보입니다. 빈 문자열로 지웁니다.
- 인도 전 신청자는 `PATCH /api/requests/:id/cancel`에 `{"reply":"포기 사유"}`를, 관리자는 `PATCH /api/admin/requests/:id`에 `{"status":"CANCELLED","reply":"취소 사유"}`를 보냅니다. 승인 취소 시 신규 신청을 다시 받으며 이미 마감한 다른 신청은 자동 복구하지 않습니다. 인도 완료 시 답변을 생략하면 기존 승인 답변이 목록에 유지됩니다.

## 알림

신청자가 `GET /api/notifications?page=1&size=20`으로 문의 첫 답변·종료, 서류 검토, 방문 예약, 입양 승인·거절·마감·취소·인도 완료를 확인합니다. 응답의 `unread`는 전체 미확인 건수입니다. `PATCH /api/notifications/:id/read` 또는 `PATCH /api/notifications/read-all`을 본문 없이 호출하면 읽음 처리한 건수 `changed`를 반환합니다. 알림 ID는 숫자입니다. 채팅 메시지 읽음과 알림 읽음은 별개입니다. 앱 내부 알림만 제공합니다.

회원은 Socket.IO의 `chat:watch-inbox`를 구독하고 `chat:unread-changed` 이벤트에서 알림과 채팅 수를 다시 조회합니다. 관리자 전용 `chat:watch-staff`는 `chat:rooms-changed` 이벤트로 목록 변경을 알립니다.

관리자의 `GET /api/requests/:id` 단건 조회에는 관리자 전용 `memo`가 포함됩니다. 일반 회원에게는 반환하지 않습니다.

## 문의 채팅

- 목록에서 `q`로 검색하고 `room`으로 단일 방, `animal`로 해당 동물의 진행 중인 방을 찾습니다.
- 메시지는 `before=0&size=40`으로 최신 40개를, `before=<가장 오래된 ID>`로 이전 메시지를 조회합니다. 응답은 시간순입니다. 새 메시지 동기화는 기존 `after`를 씁니다.
- `PATCH /api/admin/chats/:id/close`로 담당 관리자가 답변한 상담을 종료합니다. 종료 후 이력 조회와 새 상담 개설이 가능합니다. 진행 중인 상담이 있을 때 기존 문의 등록 API는 409를 반환합니다.

인사말 설정은 `0004_chat_greetings` 마이그레이션이 필요합니다. 기존 문의와 입양 신청은 변경하지 않습니다.

- `GET /api/chats/greeting`으로 로그인한 회원이 현재 인사말의 `id`와 `message`를 조회합니다. 조회만으로 문의를 등록하지 않습니다.
- `PATCH /api/admin/chats/greeting`은 관리자만 사용할 수 있습니다. 본문의 `message`에 1~500자의 일반 텍스트를 전달하면 새 버전이 저장됩니다.
- 처음 메시지를 보낼 때 `greetingId`에 화면에 표시한 버전을 지정할 수 있습니다. 생략하면 현재 버전을 사용합니다. 첫 메시지 목록 조회 시 `data.greeting`으로 인사말을 별도로 반환합니다. 인사말 도입 전 대화나 후속 페이지에서는 이 값이 `null`입니다. 자동 안내는 읽음 수, 상담 담당자 지정, 답변 처리에 영향을 주지 않습니다.

- `POST /api/animals/:animalId/chat`에 `message`와 UUID v4 형식의 `clientId`를 전달합니다. 회원과 동물이 같은 진행 중인 문의가 있으면 대화를 이어가며 없으면 새 문의와 첫 메시지를 함께 저장합니다. 응답의 `data.requestId`가 채팅방 ID입니다.
- `GET /api/chats`는 본인 대화, `GET /api/admin/chats`는 담당자에 관계없이 전체 대화를 최신 메시지 순으로 반환합니다. `page`와 `size`로 페이지를 지정하며 각 항목에 최근 메시지와 읽지 않은 수가 포함됩니다.
- 관리자 목록에만 신청자 ID(`applicantId`), 담당자(`handler`, 미배정 시 `null`, 배정 시 `displayName`과 `email`), 담당 권한(`canManage`), 최신 메시지가 신청자의 글인지 나타내는 `lastFromApplicant`를 포함합니다.

`INQUIRY` 접수 ID가 대화방 ID입니다. 최초 문의 본문과 관리자 답변도 메시지로 저장합니다. 첫 답변 전에는 관리자가 공동으로 응대할 수 있고, 첫 관리자 메시지 또는 기존 답변 API가 상태를 `ANSWERED`로 변경하며 담당자를 지정합니다. 모든 관리자는 이력을 읽고 실시간 대화를 구독할 수 있습니다. 다른 관리자가 담당 중인 상담은 읽기 전용이며 답변·읽음 처리·종료는 담당 관리자만 할 수 있습니다. 담당자가 정지·탈퇴하거나 일반 회원으로 변경되면 다른 관리자가 이어받을 수 있습니다. 취소한 문의에는 새 메시지를 쓸 수 없습니다.

| REST 요청                                        | 입력과 동작                                                                                                                                                            |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/requests/:id/messages?after=0&size=50` | 메시지 ID 오름차순으로 `items`, `hasMore`, `nextAfter`를 반환합니다. 한 번에 최대 100건입니다.                                                                         |
| `POST /api/requests/:id/messages`                | `{"message":"방문 가능한 시간이 궁금해요.","clientId":"UUID v4"}`를 보냅니다. 본문은 1~2000자이며 재시도할 때 같은 선택 필드 `clientId`를 쓰면 중복 저장을 방지합니다. |
| `PATCH /api/requests/:id/messages/read`          | `{"throughId":12}`로 해당 방의 메시지 ID 12까지 상대방이 보낸 메시지를 읽음 처리합니다.                                                                                |

Socket.IO 연결 시 `auth.token`에 Bearer 접두어 없이 로그인 토큰을 넣습니다. 서버는 이벤트 처리와 실시간 전달 전에 세션과 방 접근 권한을 확인합니다. 한 소켓에서 한 개의 문의를 구독하며 다른 방에 들어가면 기존 구독을 교체합니다. [OWASP WebSocket 권한 검사](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html)

```ts
const socket = io(apiOrigin, { transports: ['websocket'], auth: { token: accessToken } })
socket.on('chat:message', onMessage)
socket.on('chat:read', onReadReceipt)
socket.on('connect', async () => {
  await socket.timeout(5000).emitWithAck('chat:join', { requestId })
})
```

보내기는 `chat:send`에 `{ requestId, message, clientId }`, 읽음은 `chat:read`에 `{ requestId, throughId }`, 구독 해제는 `chat:leave`에 `{}`를 전달합니다. 여기서 입력의 `requestId`는 문의 ID입니다. ACK 최상위 `requestId`는 서버가 발급한 추적 ID이며 결과는 `data`에 있습니다. 실시간 이벤트는 수신자와 발신자 양쪽에 전달하므로 메시지 ID로 중복을 제거합니다.

재접속할 때는 다시 구독하고 마지막으로 저장한 메시지 ID를 `after`에 넣어 누락된 내용을 조회합니다. 실시간 전파는 같은 API 프로세스 안에서 동작합니다. 여러 인스턴스로 배포할 때는 인스턴스 간 이벤트 전달 계층이 필요합니다.
