# 포근 동물보호센터 웹

[한국 동물보육원 연합회](https://kanimal.org/)의 입양 동물 탐색과 입양 안내, 상담 메뉴를 참고했습니다. 포근은 프로젝트에서 사용한 임시 브랜드입니다.

## 화면과 데이터

- 홈 `/`에는 메인 배너와 입양 동물 미리보기가 있습니다. `/animals`에서 이름이나 품종으로 검색할 수 있습니다. 종류 필터는 URL의 `category`를 따르며 전체를 선택하면 해당 쿼리만 제거합니다. 관심 동물은 비회원일 때 브라우저에, 회원일 때 계정에 따로 보관하며 `/favorites`에서 확인합니다.
- `/about`은 센터 소개, `/guide`는 입양 절차와 준비 체크리스트, `/faq`는 주제별 질문과 답변 페이지입니다. 체크리스트는 페이지를 벗어나면 초기화됩니다. 기존 `/#animals`, `/#guide`, `/#faq` 주소는 해당 페이지로 연결됩니다.
- 동물 상세에서 문의와 입양 신청을 시작합니다. 가입 코드 요청이 `required: true`를 반환할 때만 인증 코드를 입력합니다. 회원가입이 완료되면 자동으로 로그인합니다. 로그인 전 선택한 항목은 인증 후 작성 화면으로 이어집니다. 같은 동물에 검토 대기 중인 신청이 있으면 작성 전에 나의 신청으로 안내합니다. 탭의 세션 저장소에 액세스 토큰을 보관하며 새로고침 시 회원 정보를 다시 확인합니다.
- 상단 말풍선과 동물 상세의 1:1 문의에서 `/chat`으로 이동합니다. 첫 메시지를 보내면 대화방이 만들어지고, 같은 동물을 다시 선택하면 진행 중인 대화가 열립니다. 관리자는 `/admin/chat`에서 상담합니다.
- 채팅방에서는 Socket.IO로 메시지와 읽음 상태를 받습니다. 대화는 페이지당 30개, 메시지는 최근 40개부터 불러옵니다. 변경 이벤트가 오면 현재 페이지를 갱신하며, 화면이 보이면 연결 중에는 30초, 미연결 시에는 6초마다 누락분을 확인합니다. 담당자가 답변 후 상담을 종료하면 회원은 같은 동물에 새로 문의할 수 있습니다. Enter로 보내고 Shift+Enter로 줄을 바꿉니다. 대화방을 바꿔도 작성 중인 초안은 채팅 페이지를 떠날 때까지 유지됩니다.
- `/desktop`은 웹 회원의 나의 신청 화면입니다. 채팅 바로가기와 입양 심사 결과를 제공합니다.
- 로그인 창에서 이메일로 비밀번호 재설정 코드를 요청합니다. 마이페이지에서 현재 비밀번호와 탈퇴 확인을 입력하면 회원 탈퇴가 가능합니다.
- 상단 종 아이콘은 `/notifications` 알림함으로 연결됩니다. 개별 알림을 선택하면 읽음 처리 후 해당 대화나 신청으로 이동합니다.
- 입양 신청서는 가족과 주거 환경, 돌봄 계획, 입양 동기를 나눠 받아 기존 신청 본문에 저장합니다. 회원은 진행 이력을 확인하고 인도 전 승인 건의 포기 사유를 남길 수 있습니다.
- 로그인 후 내 계정을 선택하면 `/mypage`에서 이름과 비밀번호를 변경하고, 나의 신청 내역과 관심 동물을 확인할 수 있습니다. 비밀번호를 변경하면 모든 기기에서 다시 로그인해야 합니다.
- 관리자와 최고 관리자는 `/admin`에서 운영 현황과 최근 상담·신청을 확인합니다. 왼쪽 메뉴는 PC에서 아이콘만 보이도록 접을 수 있고 모바일에서는 햄버거 버튼으로 엽니다. 개인 문의·관심 동물·나의 신청 메뉴는 숨겨지며 계정 설정은 오른쪽 위 프로필에서 엽니다.
- 상담 채팅은 `/admin/chat`, 입양 심사는 `/admin/applications`, 동물 등록·수정·삭제 및 대표 사진 관리는 `/admin/animals`에서 처리합니다. 운영 현황에서 최근 상담이나 신청을 선택하면 해당 항목이 열립니다.
- `/admin/users`에서 이름이나 이메일로 이용자를 찾고 이용 정지·해제를 처리합니다. 최고 관리자만 일반 회원과 관리자 사이에서 권한을 변경할 수 있습니다. 권한은 NestJS에서 검증합니다. 최초 관리자 설정은 [백엔드 문서](backend.md)를 참고하세요.
- **채팅 인사말 설정**(`/admin/greeting`)에서 줄바꿈을 포함해 최대 500자의 문구를 미리 보고 저장합니다. 새 문의를 열면 센터의 자동 안내가 먼저 보입니다. 고객이 첫 메시지를 보내야 대화방이 생성되며 처음 표시된 인사말이 해당 대화에 유지됩니다.
- 조회 가능한 동물이 없거나 API에 연결할 수 없으면 목록에 예시 동물을 표시합니다. 예시 동물의 하트는 현재 브라우저에 비회원과 각 회원별로 나누어 저장합니다. 예시 동물로는 문의와 신청을 접수할 수 없습니다. 직접 올린 사진이 없는 등록 동물은 종별 기본 사진에 예시 표시를 붙이며, 회원의 관심 목록은 서버에 저장합니다. 공개 서비스로 전환하기 전에 실제 사진으로 교체하고 입양 절차 문구를 확인하세요.

## 구현

Nuxt 4와 Vue Composition API를 사용합니다. 경로는 `apps/web` 기준입니다.

| 위치                                       | 책임                                                            |
| ------------------------------------------ | --------------------------------------------------------------- |
| `app/pages`, `app/layouts`                 | 페이지 조합, 공통 탐색과 대화상자                               |
| `app/components/ui`, `app/assets/main.css` | shadcn-vue 컴포넌트와 Tailwind CSS 4 테마, 로컬 Pretendard 글꼴 |
| `app/stores`                               | Pinia로 인증 상태, 관심 목록, 선택한 동물과 신청 종류 관리      |
| `app/composables`                          | 동물 조회와 필터링, 채팅방 접속과 재연결 후 메시지 동기화       |
| `app/services/center.ts`                   | 타입이 지정된 REST 호출, 오류 응답 처리                         |
| `server/api`                               | Nitro에서 NestJS로 요청 전달, 응답 상태와 사진 형식 유지        |

`NUXT_API_BASE_URL`은 서버가 연결할 NestJS 주소입니다. `NUXT_PUBLIC_SOCKET_URL`은 브라우저에서 연결할 Socket.IO 주소입니다. 생략하면 API 주소의 origin을 사용합니다. 배포 시 웹 출처를 API의 `WEB_ORIGINS`에 추가하고 WebSocket을 지원하는 서버를 지정하세요.

## 입력과 검증

`FormField`는 입력란 아래에 오류와 안내 문구의 공간을 확보합니다. `useFormValidation`은 입력란을 벗어나거나 제출할 때 값을 확인합니다. 제출 시 첫 오류로 포커스를 옮기며 수정하면 해당 오류를 지웁니다. 동물 검색은 타이핑이 280ms 멈추면 목록을 갱신합니다. 엔터를 누르거나 검색어를 지우면 바로 반영합니다.

## 스크롤 효과

- `useSmoothScroll`은 [Lenis](https://github.com/darkroomengineering/lenis)로 휠 스크롤에 관성을 줍니다. 첫 프레임부터 화면 갱신 주기를 따르도록 휠 입력이 있을 때만 직접 `requestAnimationFrame`을 실행합니다. Lenis의 `autoRaf`와 함께 사용하지 않습니다. 터치는 기기 기본 동작을 유지합니다. 대화상자가 열리거나 시스템에서 동작 줄이기를 켜면 Lenis를 해제합니다.
- `useSlideIn`은 [VueUse](https://vueuse.org/core/useIntersectionObserver/)로 목록 항목이 화면 아래에서 들어오는 순간을 감지합니다. 반복 항목의 `:ref`에 반환된 함수를 연결합니다. 처음부터 보이는 항목과 이미 본 항목에는 효과를 적용하지 않습니다.
- `HomeHero.vue`의 사진은 CSS 스크롤 애니메이션을 지원하는 브라우저에서 본문보다 천천히 올라갑니다. 휠 관성이 작동할 때는 `useWheelFrame`에서 읽은 실제 스크롤 위치를 같은 프레임에 반영합니다. 동작 줄이기 설정은 사진과 목록 효과에도 적용됩니다.

## 검증

프로젝트 루트에서 실행합니다. 통합 테스트는 Nuxt의 Node 빌드와 NestJS를 임시 포트에 실행하고 PGlite 메모리 DB를 사용합니다. 기존 사용자 계정과 등록 데이터에 영향을 주지 않습니다.

```powershell
pnpm.cmd run lint
pnpm.cmd --filter @animal-protect/web run build
pnpm.cmd --filter @animal-protect/web exec vue-tsc --noEmit -p .nuxt/tsconfig.app.json
pnpm.cmd --filter @animal-protect/web exec vue-tsc --noEmit -p .nuxt/tsconfig.server.json
pnpm.cmd --filter @animal-protect/api exec node --require ts-node/register --test test/web.integration.ts
```

## 이미지

예시 카드의 원본과 사진 출처는 [동물 이미지 목록](../apps/api/assets/animals/README.md)에 있습니다. 배너는 내장 ImageGen으로 생성한 뒤 `apps/web/public/images`에 WebP로 저장했습니다.

### hero-dog.webp

Create an original photographic asset for a Korean shelter's welcoming homepage. Photorealistic lifestyle editorial hero banner, ultra wide landscape 3:1 panoramic composition (as wide as possible). A truly charming joyful small young fluffy ivory and pale-golden Korean mixed-breed rescue dog, floppy tan ears flying upwards in motion, bright curious dark round eyes, black nose, open smiling mouth, a bit of pink tongue, running toward camera through sunlit lush spring meadow with little yellow buttercups and white daisies. Candid low angle, eye level with the puppy. The dog is the sole star in the RIGHT HAND third, its face centered at x=70%, y=46%. Show its entire head and both ears clearly with ample margin above, front paws reaching through flowers. Body in natural athletic running motion. Pup takes about 32 percent width with its fluffy ears, fills the right portion of the frame. The LEFT HALF MUST be empty negative space, very softly blurred light pale warm yellow-green foliage and luminous bokeh under sunlight, pale buttery cream near left edge. Background continues to right in soft spring greens with a few out of focus trees, dappled warm sunlight rim lighting the fine wispy fur. Bright inviting rich colors, airy natural warm daylight, high-end Japanese lifestyle magazine quality, detailed clean film photograph, authentic moment, not overly saturated. This is only the raw photographic banner artwork intended for a very wide short crop. No graphic design, no letters, no people, no logos, no typography, no text, no UI, no collar, no artifacts.

### hero-cat.webp

Create an original photorealistic editorial hero photograph, ultra wide landscape 3:1 aspect ratio, for Korean shelter adoption guide page. Joyful curious white and ginger short-haired cat, distinctive warm orange tabby markings, pink nose, warm clear golden eyes, whiskers, looking curiously up at camera, head tilted a little, relaxed with front paws extended on an ivory rumpled linen sofa at home in warm late afternoon sunlight, dark sage houseplant bokeh and cream wall behind. The cat is only in RIGHT hand third, face centered at x=70%, y=46%, with BOTH ears fully in frame and ample air around it. LEFT half is unoccupied, out-of-focus warm white cream sofa and blurry wall with soft dappled light. Very wide landscape crop, cat's head takes up 23% width of frame, natural candid high quality photography, authentic, tender, timeless, intimate with real texture and emotional eye contact. Full-bleed photograph only, no text no logo no UI no letters no human no collar.

### hero-rabbit.webp

Create an original photorealistic editorial photograph as a 3:1 ultra wide panoramic website hero banner for a Korean pet rescue and adoption homepage. A little honey brown and white lop-eared bunny lying on the short soft green grass of a meadow with tiny white clover flowers and a few purple wildflowers, close up at rabbit eye-level. The rabbit's sweet curious face is located at x=70% y=48%, right-hand third. Capture floppy long ears, subtle nose, alert dark glossy eyes, fine fur, realistic tiny front paws, a natural cozy nuzzling expression. Large, fills around 33% image width but the ears and head completely within the image, has plenty of headroom. LEFT half of image must be unoccupied, blurry pale mint and sage green grass and bokeh in sun, near-white cream at left edge. Summer morning soft dappled warm light. Peaceful bright tones with rich color detail at right and airy light green on left. Japanese lifestyle magazine natural editorial photography. No letters, no text, no UI no logo no collar no people no graphics. Just one beautiful panoramic photo.
