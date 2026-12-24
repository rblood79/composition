## [Publish 는 쓰는 아이콘만 싣는다 — 방문자 첫 로드 −89 kB] - 2026-12-24

### Performance

- **Publish (`publish/index.html`) 의 첫 로드 JS 가 1,195,410 → 1,106,629 B gzip 으로 줄었습니다 (−88,781 B · −7.4%). Lucide 아이콘 전체 (2,020 개 · gzip 98 kB) 가 첫 로드에서 빠졌습니다.**
  - **Why**: 아이콘 조회 (`getIconData`) 가 전체 path 데이터를 정적으로 물고 있어, 아이콘을 몇 개 쓰는 사이트도 2,020 개를 다 받았습니다. 팔레트 148 개 컴포넌트를 다 넣은 문서가 실제로 조회하는 아이콘은 37 개입니다.
  - Publish 가 처음부터 싣는 것은 **기본 묶음** 입니다 — 원본 template · rule · runtime 코드가 고정으로 그리는 아이콘 (chevron · check · x · 경고 …). Publish 가 닿는 소스의 문자열 literal 에서 자동으로 고릅니다 (177 개 · gzip 8 kB, `pnpm -F @composition/rendering generate:icons`).
  - 문서가 고른 아이콘은 **프로젝트 파일이 싣고 옵니다**. Builder 의 「Preview」 가 내용에 적힌 아이콘 이름의 path 데이터를 파일의 `icons` 에 넣습니다 (팔레트 문서: 42 개 · 7 kB). 디자인 시스템 한 벌 (`designSystem`) 과 같은 Publish 전용 part 입니다.
  - 둘 다에 없는 이름 — API 가 준 값, 아이콘을 싣지 않은 파일 (프로젝트 내보내기 ZIP 을 Publish 로 연 경우) — 은 처음 그릴 때 전체를 받아 그립니다. 그동안 아이콘 자리는 그대로 있고 글리프만 나중에 채워집니다 (화면을 다시 만들지 않습니다 — 입력 중인 값 · 열린 overlay 가 그대로). 아이콘이 빠지는 경우는 없고 늦게 뜨는 경우만 있습니다.
  - Builder · Canvas · Preview 는 전과 같이 시작 때 전체를 갖습니다 (Builder 초기 JS 1,811,985 → 1,812,789 B · Preview 750,955 → 751,475 B — 등록부 코드만큼).
  - 위치: `packages/rendering/src/icons/iconRegistry.ts` (조회 · 설치) · `icons/lucideIcons.ts` (전체 설치 — Builder 쪽 진입이 import) · `scripts/coreIconNames.mjs` · `packages/shared/src/catalog/runtime/projectIcons.ts` · `coreIconData.ts` · `apps/publish/src/catalogSession.ts`

### Changed

- **`@composition/rendering` 의 barrel 이 아이콘 이름 목록 (`ICON_NAMES` · `LUCIDE_ICON_NAMES` · `LUCIDE_ALIASES`) 을 내보내지 않습니다.** `@composition/rendering/icons/lucideIcons` 에서 직접 import 합니다 (그 모듈을 import 하면 전체가 설치됩니다 — Builder 쪽 전용). barrel 에 두면 Publish 첫 로드에 전체가 다시 실립니다.
- **프로젝트 파일 형식에 `icons` part 가 생겼습니다 (`{version: 1, lucide: {이름: path 데이터}}`).** Publish 로 보내는 파일만 씁니다. 없는 파일도 그대로 열립니다 (Publish 가 필요할 때 전체를 받습니다) — 형식이 다른 `icons` 는 파일을 거절합니다 (`INVALID_PROJECT_DATA:icons`).

### Tests

- `packages/rendering/src/icons/__tests__/iconRegistry.test.ts` — 설치한 이름만 조회 · alias · 없는 이름의 조회가 전체를 한 번만 부름 · 아이콘 이름 꼴이 아닌 값 (`{icon}` · 빈 값) 은 부르지 않음 · 로드 실패 · 끝내 없는 이름일 때만 알림.
- `packages/rendering/src/icons/__tests__/lucideCoreIcons.generated.test.ts` — 기본 묶음이 소스의 literal 과 같다 (어긋나면 그 화면이 전체를 받게 되므로 이 대조가 유일한 신호).
- `packages/shared/src/catalog/runtime/__tests__/projectIcons.test.ts` — 내용 어디에 적혔든 아이콘 이름이면 싣는다 · 읽기 검증 · JSON 과 v2 묶음이 그대로 나른다.
- `apps/publish/src/__tests__/publishIconData.test.tsx` — 싣고 온 아이콘 · 기본 묶음은 전체 없이 바로 그림 · 싣지 않은 아이콘은 자리를 잡아 두고 도착하면 같은 요소에 글리프만 채움 · 없는 이름은 도착 뒤 자리를 거둠.
- `apps/builder/src/publish/__tests__/publishIconData.static.test.ts` — Publish 가 닿는 소스에 전체 아이콘 모듈의 정적 import · 재수출 0, Builder · Preview 진입의 첫 import 가 전체 설치.
- 실행 확인: 팔레트 148 개 프로젝트를 변경 전 (배포된 빌드) · 후 빌드의 Publish 에 넣어 대조 — 28 화면 (본문 + overlay 13 × light · dark) 요소 차이 0, 전체 페이지 픽셀 차이 0. 아이콘을 싣지 않은 파일도 요소 차이 0 · 픽셀 차이 0 (전체 청크 1 회 요청). 남은 style 차이는 React 생성 id 이름과 Gantt 오늘 선의 시간 경과분.
