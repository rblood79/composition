# ADR-340: App frame preset 완성 — 헤더 원본 · 콘텐츠 카드 배치 넷 · mobile 내비게이션 · 랜드마크 이동

## Status

Implemented — 2026-12-11 (G0 ~ G4 통과 · [Live Exercise](#live-exercise)). 같은 날 Accepted (사용자 `/execute-adr 340` · [리뷰](../reviews/340.md) Round 2 pending 0, CRITICAL/HIGH 0). 착수 HEAD `9a9e97d082` — F1 ~ F12 가 가리키는 파일은 `3b3bf604d4` 뒤로 바뀌지 않았다 (ADR-339 · Publish 셸 변경만 있음).

> **Phase 0 (G0) 통과 — 2026-12-11**: R1 · R2 · R9 가능. R2 는 틀에 `overflow: visible` 이 필요하다 (페이지 본문의 `overflow: auto` 가 sticky 를 막음). R3 은 대안 확정 — 추가 메뉴의 주요 동작 항목은 모든 폭에서 보인다 (숨긴 항목에서 화살표 이동이 멈춤). 새 발견: slot 있는 frame 루트 원본이 모든 frame 의 자식 허용을 바꾼다 — Phase 1 에서 수리. [실측](../design/340-app-frame-preset-header-content-area-mobile-nav-breakdown.md#8-실측-기록)
>
> **Phase 1 (G1) 통과 — 2026-12-11**: 헤더 원본 둘 · App frame 3 종.
>
> **Phase 2 (G2) 통과 — 2026-12-11**: 헤더 오른쪽 동작 · mobile Sheet 메뉴 · Pages 연결.
>
> **Phase 3 (G3) 통과 — 2026-12-11**: Content area 4 종.
>
> **Phase 4 (G4) 통과 — 2026-12-11**: skip link · F6 (layout 슬롯만). 구현 판독 1 회 (HIGH 1 · MEDIUM 2) 수리 뒤 닫음.

> 설계 리뷰 (2026-12-11): [Round 1 · 2](../reviews/340.md) — F6 이동 대상에 사이드 (`SideNavPanel`) 를 넣고, 보이는 랜드마크만 등록하도록 고쳤다 (Decision 7 · 사용자 결정 1 · G4). 남은 이슈 없음. 사용자 결정 3 건과 Phase 0 확인은 그대로 남아 있다.

- 사용자 요청 (2026-12-11, 대화 순서대로):
  - Spectrum App frame 5 페이지 URL 과 함께 「5개page 분석부터해 분석이끝난후 navigator-layouts탭 layout preset 에 적용하게 설계해」
  - 설계안의 「간격 12, 모서리 16」 에 「간격 16, 모서리 16」
  - 「추가로 링크에서와 같이 헤더 우측에 정보, 추가메뉴컴퍼넌트 구조 도 있다」
  - 「이대로 확정하고, 설계를 새 ADR(Proposed)로 작성할까요?」 에 「작성해」
- **사용자가 확정한 것** (위 대화 — 재질문하지 않는다):
  1. 카드 사이 간격과 `main` 좌우 여백 16 · 카드 모서리 16.
  2. 틀 배경 `{color.layer-1}` · 카드 `{color.base}`.
  3. Vertical 의 보조 영역 폭 240.
  4. mobile 메뉴 · skip link · F6 이동을 이 범위에 넣는다 — ADR-304 가 범위 밖으로 둔 항목을 이 ADR 에서 다룬다.
  5. 헤더 우측의 구조 = 구분선으로 나뉜 두 묶음 (제품 동작 · 공통 동작) 과 각 버튼이 여는 컴포넌트. 안에 처음 들어가는 예시 글자는 구현에서 조정할 수 있다.
- 선행 ADR 과의 관계 (fork 점검 4 질문 — 사용자가 이번 요청으로 직접 지시한 분리):
  1. **base / 응용**: [ADR-304](304-app-frame-layout-presets.md) (preset 모델 · 안쪽 적용 · 판정 서명 · tablet 접힘) 가 base, 이 ADR 이 응용이다. [ADR-337](337-pages-system-collection-navigation-binding.md) 의 Pages 연결과 [ADR-316](316-frame-element-type-section-removal.md) 의 `elementType` 을 소비한다.
  2. **schema**: 저장 형식을 더하지 않는다. preset 의 TypeScript 형과 Library 원본만 늘어난다.
  3. **선행 전제 재확인**: 304 의 「header 56 = Nav M」 은 지금 코드와 맞지 않고 (F1), 304 Context 는 Bluelines 를 「치수 표기」 로 요약했지만 원문은 접근성 주석 지침이다. 이 둘은 승계하지 않는다. 304 의 Hard 제약 「기존 preset 의 값과 적용 표시 유지」 도 App frame 3 종에는 승계하지 않는다 — 정의가 바뀌고, 이미 적용한 layout 은 모양을 지키되 「적용됨」 표시를 잃는다 (R6). 나머지 10 종에는 그대로 지킨다. 안쪽 `main` → `section` 변환 · 서명 판정 · 패널 자신이 `nav` 슬롯이라는 전제는 코드에서 확인하고 승계한다.
  4. 리뷰는 사용자가 요청할 때 `/review-adr 340`.

## Context

### 도메인

**D3** — 틀 · 카드의 배경, 간격, 모서리, 헤더 높이, breakpoint 배치. **D1** — 랜드마크 요소, skip link, F6 이동, overlay 의 focus. overlay 는 RAC 것을 그대로 쓴다. **경계 교차**: skip link 요소와 랜드마크의 `role` · F6 은 RAC 컴포넌트가 주지 않아 composition 이 사용자 DOM 에 더한다 — `ssot-hierarchy.md` §1 D1 예외의 **새 항목**이다. 근거는 원문의 접근성 요구와 사용자 확정 4 이고, 이동 동작은 직접 만들지 않고 설치된 `react-aria` hook 을 쓴다. **D2** — 새 prop 없음.

### 원문이 요구하는 것 (Spectrum Hub, 2026-12-11 에 5 페이지 본문과 도면 확인)

- **틀**: 헤더 (필수) + 사이드 내비게이션 (선택) + 콘텐츠 영역 (필수). 내비게이션 항목은 헤더와 사이드 중 **한 곳에만**.
- **헤더**: 높이 56. 왼쪽 제품 로고와 이름, 가운데 검색 (자리가 없으면 아이콘), 오른쪽 동작. 주요 버튼 (CTA) 은 하나이고 나머지는 메뉴 하나로 묶거나 다른 버튼으로 낸다. 도면은 제품 동작과 공통 동작 (도움말 · 알림 · 프로필) 을 세로 구분선으로 나눈다.
- **사이드 내비게이션**: 작은 화면은 헤더의 햄버거로 여는 overlay. Esc 로 닫는다. 햄버거와 패널 아이콘을 동시에 쓰지 않는다.
- **콘텐츠 영역**: 단일 · 가로 분할 · 세로 분할 · 격자. 페이지는 한 덩어리로 스크롤한다.
- **Bluelines**: 이름 있는 랜드마크, `main` 안의 `h1`, skip link, F6 로 영역 이동.
- **값의 출처**: 헤더 56 은 원문 글에 있다. 간격 · 모서리 · 보조 영역 폭은 App frame 토큰이 없어 (design-data 조회 0 건) 사용자 확정 값을 쓴다. 틀 배경은 원문끼리 다르다 — 글 (Background layers) 은 layer-2, 도면 색은 `#f8f8f8` (layer-1). light 의 layer-2 는 카드와 같은 흰색이라 구분되지 않아 layer-1 로 확정했다.

### 코드 사실 (2026-12-11, HEAD `3b3bf604d4` — 줄 번호는 Phase 0 에서 다시 맞춘다)

- **F1 — 헤더가 링크 막대다.** App frame 3 종의 `header` 슬롯은 `Nav` 원본의 instance (`presetDefinitions.ts` `NAV_ORIGIN_ID`) 이고 기본 내용은 Home · About · Contact 링크 셋이다. `Nav` rule 의 모든 size 가 `height: 0` 이라 56 을 정하는 곳이 없다. 요소는 `<nav>` 라 `banner` 랜드마크가 없다.
- **F2 — `app-shell` 은 내비게이션이 두 곳이다.** 헤더의 `Nav` 와 사이드의 `SideNavPanel` 이 함께 링크를 낸다. 사이드는 Pages 에 연결되지만 (`catalogPagesNavPlacement`) `Nav` 는 `PAGE_NAV_TABLE` 에 `placed` 가 없어 표본 링크로 남는다.
- **F3 — mobile 에 사이드 내비게이션을 여는 길이 없다.** `nav` 슬롯은 mobile 에서 `display: none` 이다 (`APP_SHELL_SLOTS`).
- **F4 — 긴 본문에서 사이드가 같이 늘어난다.** `SideNavPanel` rule 은 `height: 100%` 이고 격자 둘째 행을 채운다. 접기 버튼과 End 구획이 문서 끝에 놓인다.
- **F5 — 콘텐츠 preset 에 카드와 간격이 없다.** 적용 명령이 지우는 키는 배치 축 다섯 (`OWNED_CONTAINER_KEYS`) 이고 배경 · 모서리 · gap 은 없다.
- **F6 — preset 의 `content` 는 평면 목록이다.** `SlotContent` 는 원본 id 와 그 노드 자신의 prop 만 적는다. 원본 안쪽 (메뉴 항목 · trigger 아이콘) 을 고칠 수 없고 `instanceOf` 슬롯에는 쓰이지 않는다.
- **F7 — Library template 은 필요한 표현을 이미 갖고 있다.** `LibraryTemplateNode` 는 `responsive` · `slotFills` · `descendantPatches` · `localizedProps` · `slot` 을 받는다. `SideNavPanel/End` (`sideNavPanelEndOrigins.ts`) 가 preset 용 별도 원본의 선례다.
- **F8 — 저장할 수 있는 길이에 `calc()` 가 없다.** 검증기는 `%` · `vh` · `vw` 류만 받는다 (`validation.ts`). `calc(100vh - 56px)` 로 사이드 높이를 적을 수 없다.
- **F9 — `borderRadius` 와 배경은 breakpoint 별 값이 될 수 없다** (`RESPONSIVE_ELIGIBLE_STYLE_PROPS`). 간격 · 여백 · 크기 · `display` 는 된다.
- **F10 — trigger 로 받는 버튼이 다르다.** `requiredParts.ts` 에서 `MenuTrigger` 는 Button · ActionButton 을 받고 `DialogTrigger` · `SheetTrigger` 는 Button 만 받는다.
- **F11 — ActionButton 의 Avatar 는 이미지가 있을 때만 보인다** (`presence.ts` `catalogAvatarHasImage`). 있으면 아이콘이 빠진다.
- **F12 — Frame 은 ARIA role 을 쓰지 않는다** (ADR-130, `domBinding.runtime.ts` `frame`). 설치된 `react-aria` 에는 F6 이동을 주는 `useLandmark` 가 있고, 이 hook 은 `role` 을 필수로 받는다. 등록된 랜드마크만 문서 순서로 돌고, `aria-hidden` 조상이 있는 것만 건너뛴다 — `display: none` 인 랜드마크는 건너뛰지 않아 focus 가 움직이지 않는다 (`useLandmark.mjs` `getNextLandmark` · `navigate`). 사이드는 Frame 이 아니라 `SideNavPanel` instance 이고, 이름이 있으면 이미 `role="region"` 인 `div` 다 (`sideNav.components.tsx`).

### 제약

- **Hard**: 문서 저장 필드와 명령 종류를 더하지 않는다. 변환 코드 0. 이미 만든 layout 의 노드는 바뀌지 않는다.
- **Hard**: 한 페이지에 `main` 요소 하나 (ADR-316 HC1) · 페이지 링크 묶음은 한 화면 폭에서 한 곳만 보인다.
- **Hard**: 적용 판정 서명 (이름 · `definitionId` · `display`) 은 preset 마다 유일하다.
- **Hard**: tablet 접힘은 `SideNavPanel` 이 `nav` 슬롯 **자신**일 때만 동작한다 (`catalogSideNavBreakpointCollapsed`). 사이드를 Frame 으로 감싸지 않는다.
- **Hard**: Canvas (1920 · 768 · 390) 와 Preview 의 같은 상자가 1 px 안에서 같다. Canvas 는 scroll 0 기준.
- **Soft**: Adobe 전용인 Top App Bar 와 universal nav 의 제품 전환 격자는 넣지 않는다. 접기 버튼 이름은 설치된 S2 문구를 유지한다. Dashboard preset 은 사용자가 정한 shadcn 구성이라 건드리지 않는다.

## Alternatives Considered

### 대안 A: preset 정의에 중첩 content 를 더해 헤더 전체를 펼친다

- 설명: `SlotContent` 에 자식 · style · breakpoint 층 · 원본 안쪽 덮어쓰기를 더하고, 적용할 때마다 헤더 노드를 새로 만든다.
- 근거: Dashboard 의 `content` · `wires` 가 이 방식이다. 사용자는 보통 노드를 바로 고친다.
- 위험: 기술(M — 노드 덮어쓰기 주소를 preset 이 만들어야 한다) / 성능(L) / 유지보수(**H** — Library template 이 이미 가진 표현 (F7) 을 preset 정의에 한 벌 더 만들고 두 표현을 계속 맞춰야 한다) / 마이그레이션(L)

### 대안 B: 헤더를 Library 원본 둘로 만들고 preset 은 그 instance 를 놓는다

- 설명: `AppHeader/Navigation` (헤더 내비게이션) 과 `AppHeader/Search` (사이드 내비게이션용) 원본을 둔다. preset 의 `header` 슬롯은 그 instance 다. 콘텐츠 배치 넷은 빈 Frame 슬롯만 쓰므로 preset 정의로 충분하다.
- 근거: `SideNavPanel/End` 와 같은 길이다. Spectrum 도 헤더를 `hasNavigationItems` · `hasSearch` 옵션을 가진 부품 하나로 본다.
- 위험: 기술(M — 원본 안 overlay 의 SideNav 를 Pages 에 연결하는 길이 새로 필요) / 성능(L) / 유지보수(L — 원본 하나를 고치면 모든 layout 에 반영) / 마이그레이션(L)

### 대안 C: `AppFrame` 컴포넌트 type 을 새로 만든다

- 설명: 헤더 · 사이드 · 본문과 mobile overlay 를 runtime 컴포넌트 하나가 갖는다.
- 근거: shadcn 의 `SidebarProvider` · `SidebarInset` 방식. 열림 상태를 한 곳이 갖는다.
- 위험: 기술(**H** — RAC · S2 에 없는 type 의 DOM · 키보드 · Canvas 그리기를 모두 만든다) / 성능(L) / 유지보수(H — layout 슬롯 모델과 겹치는 두 번째 틀) / 마이그레이션(M)

### Risk Threshold Check

| 대안 | HIGH+ 축          | 판정                                             |
| ---- | ----------------- | ------------------------------------------------ |
| A    | 유지보수 1        | B 가 같은 결과를 기존 표현으로 낸다              |
| B    | 없음              | 채택                                             |
| C    | 기술 · 유지보수 2 | D2 확장이 필요하고 ADR-304 의 슬롯 모델과 겹친다 |

HIGH 없는 대안이 있어 추가 대안 루프는 필요 없다.

## Decision

**대안 B — 헤더는 Library 원본, 콘텐츠 배치는 preset.**

**위험 수용 근거**: 남는 기술 위험은 원본 안 SideNav 의 Pages 연결 (R1), sticky 사이드 (R2), mobile 전용 overlay 표시 (R9) 셋이다. 셋 다 기존 기능의 조합이라 Phase 0 의 작은 확인으로 되는지 안 되는지가 갈리고, 안 될 때 쓸 안을 Gate 에 적어 두었다.

1. **헤더 원본 둘** — root 는 `elementType: header` Frame, 높이 56 (이 값을 적는 곳은 원본 하나 — layout 격자의 첫 행은 `auto`), 열 `1fr auto 1fr`. 왼쪽은 햄버거 (mobile 만) · 로고 · 이름, 가운데는 `Navigation` 이 빈칸 · `Search` 가 SearchField, 오른쪽은 아래 3 이다. `Navigation` 은 이름 옆에 `Nav` 를 둔다. `Search` 에는 페이지 링크가 없다 (F2 해소).
2. **App frame preset 3 종** — `app-header` = `AppHeader/Navigation` + `main`, `app-shell` · `app-shell-end` = `AppHeader/Search` + `SideNavPanel` 두 종 + `main`. preset 의 key 는 유지한다. 틀은 `{color.layer-1}`, `main` 은 `{color.base}` · 모서리 16 · 좌우 여백 16 (mobile 0) 이다. 본문 시작 x 는 펼침 216 · 접힘 58 · `app-header` 16 · mobile 0 이다.
3. **헤더 우측** — `[검색 아이콘] [주요 버튼] [추가 메뉴] | [정보] [알림] [계정]`.

   | 자리        | 구조                                                         | 처음 내용                                 |
   | ----------- | ------------------------------------------------------------ | ----------------------------------------- |
   | 검색 아이콘 | ActionButton                                                 | `Navigation` 은 늘, `Search` 는 mobile 만 |
   | 주요 버튼   | Button (outline)                                             | 하나. mobile 에서 숨김                    |
   | 추가 메뉴   | `ActionMenu` (`MenuTrigger > ActionButton + Popover > Menu`) | 공유 · 내보내기 · 설정                    |
   | 구분선      | Separator (세로)                                             | mobile 에서 숨김                          |
   | 정보        | `DialogTrigger > ActionButton + Popover`                     | 제목 · 설명 · 도움말 링크                 |
   | 알림        | `DialogTrigger > ActionButton + Popover > ListBox`           | 예시 셋                                   |
   | 계정        | `MenuTrigger > ActionButton + Popover > Menu`                | 프로필 · 계정 설정 · 로그아웃             |

   아이콘만 있는 trigger 는 모양을 맞추려고 모두 quiet ActionButton 이다. 그래서 `DialogTrigger` · `SheetTrigger` 가 ActionButton 도 받게 한다 (F10 — `MenuTrigger` 와 같은 규칙). 계정은 사람 아이콘으로 시작하고 이미지를 넣으면 Avatar 로 바뀐다 (F11). 주요 버튼이 숨는 mobile 에서는 같은 동작이 추가 메뉴 안에 나온다. 추가 메뉴와 각 버튼이 여는 내용은 원문에 없는 composition 구성이다.

4. **mobile 내비게이션** — 햄버거는 `SheetTrigger`, 왼쪽 (`start`) 에서 폭 240 으로 열리고 안에 SideNav 가 있다. 사이드와 같은 Pages 에 연결해 항목이 같다. 닫기 버튼 · Esc · focus 반환은 RAC 이 준다. 햄버거는 mobile 에만, 패널 접기 버튼은 desktop · tablet 에만 보인다.
5. **스크롤** — 문서가 한 번에 스크롤한다. 헤더와 사이드는 `sticky` 다. `calc()` 를 저장할 수 없으므로 (F8) 사이드는 `top: 0` · `height: 100vh` · 위 여백 56 으로 격자 두 행을 차지하고 헤더가 그 위에 놓인다.
6. **콘텐츠 배치 넷** — 새 카테고리 「Content area」, 범위 `content`.

   | preset     | 배치                           | mobile    |
   | ---------- | ------------------------------ | --------- |
   | Single     | 카드 1                         | 같음      |
   | Horizontal | 위 (내용 높이) + 아래 (나머지) | 같음      |
   | Vertical   | 본문 + 보조 240 (`aside`)      | 세로 쌓기 |
   | Grid       | 6 열 — 2 + 4 · 3 + 3 · 6       | 1 열      |

   적용하면 바깥 `main` 은 투명 · 모서리 0 · gap 16 이 되고 안쪽 슬롯이 카드가 된다. 슬롯 정의에 이름과 별개인 `element` 를 더한다 (지금은 이름이 곧 요소라 `section` 이 둘이면 이름이 겹친다). 슬롯 `display` 를 선언해 2-Row · Right Sidebar · Fullscreen 과 서명을 가른다. 다른 preset 으로 바꿀 때 배경 · 모서리 · gap 은 **이 카테고리가 쓴 값일 때만** 지운다. 사용자가 고친 값은 남긴다.

7. **랜드마크** — 헤더 = `header`, 본문 = `main`, 보조 = `aside`, 나뉜 카드 = 이름 있는 `section`. 첫 focus 자리에 「본문으로 건너뛰기」 링크를 runtime 이 넣고, F6 이동은 `react-aria` `useLandmark` 로 준다. 사이드는 `nav` 슬롯인 `SideNavPanel` 자신을 지금의 `region` 역할과 이름 그대로 등록한다 — Frame 으로 감싸면 tablet 접힘 (패널 자신이 `nav` 슬롯) 이 깨진다. **등록은 화면에 보이는 랜드마크만** 한다: 폭이 바뀌어 `display: none` 이 되면 등록을 풀고 다시 보이면 등록한다 (F12). 이 항목은 D1 예외 목록에 닫힌 범위로 등록하고 대조 게이트를 둔다 (범위 = 사용자 결정 1). 등록 전에는 구현하지 않는다.

**기각 사유** — A: 같은 template 표현을 두 벌로 유지한다. C: 상위 라이브러리에 없는 type 을 만들고 ADR-304 의 슬롯 모델과 겹친다. `ContextualHelp` 를 정보 버튼에 쓰는 안: 본문 옆 작은 도움말용 크기라 헤더 버튼과 맞지 않는다. 기존 2-Row · Right Sidebar 를 카드로 바꾸는 안: layout 루트에서도 쓰이는 preset 이라 App frame 밖의 모양까지 바뀐다.

**넣지 않는 것** — 사이드의 「만들기」 버튼은 선택 요소라 기본 구성에 넣지 않는다 (사용자가 `SideNavPanel` 의 Content 슬롯에 놓을 수 있다). 사이드 폭 끌기, 그라데이션, `h1` 자동 생성, 접힘 상태의 세션 간 저장도 넣지 않는다.

> 구현 상세: [340-app-frame-preset-header-content-area-mobile-nav-breakdown.md](../design/340-app-frame-preset-header-content-area-mobile-nav-breakdown.md)

### 사용자 결정 3 건 (`/execute-adr` 가 닿을 때 묻는다)

> 2026-12-11 답: 결정 2 = (a) `app-header` 의 `Nav` 를 Pages 에 연결 · 결정 3 = (a) 예시 알림 셋. 결정 1 = (a) layout 슬롯만 (Phase 4 착수 때 답).

1. **D1 예외 등록과 범위 (F6 이동 · skip link)** — 목록에 더하는 것은 셋이다: skip link 요소 하나, 랜드마크 (Frame 과 `SideNavPanel`) 의 `useLandmark` 속성 (`role` · 이름 · `tabIndex`), F6 / Shift + F6 이동. 대상은 (a) layout 슬롯인 랜드마크 Frame 과 `nav` 슬롯인 `SideNavPanel` 만 (**권고** — 슬롯이 아닌 요소의 DOM 이 그대로다) / (b) `header` · `main` · `nav` · `aside` 요소인 모든 Frame 과 모든 `SideNavPanel`. ADR-130 의 「Frame 은 role 을 쓰지 않는다」 에도 같은 범위만큼 예외가 생긴다.
2. **`app-header` 의 `Nav` 를 Pages 에 연결할지** — (a) 연결 (**권고** — mobile 메뉴와 항목이 같아진다. 최상위 페이지만) / (b) 표본 링크 유지 (ADR-337 사용자 결정 3 의 범위 그대로).
3. **알림의 처음 모습** — (a) 예시 셋 (**권고** — 확정된 설계 그대로, 쓰임을 바로 보여 준다) / (b) 빈 상태 문구. (a) 는 사용자가 지우지 않으면 예시가 publish 된다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                          | 심각도 | 대응                                                                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 원본 안 SideNav 가 Pages 에 연결되지 않는다 — `catalogPagesNavPlacement` (`dataBindingCommand.ts`) 는 `PAGE_NAV_TABLE.placedIn` 의 `SideNavPanel` 만 열고 (`collectionItems.ts`), 연결은 놓인 instance 가 소유한 노드에만 된다. 적용 명령 (`layoutPreset.ts`) 도 이 함수의 type 판정을 따른다 |  HIGH  | G0 — Sheet 본문을 원본의 슬롯으로 두고 소유 노드가 되는지 확인 · G2                                                             |
| R2  | sticky 사이드가 Canvas 와 Preview 에서 다르다 — 헤더와 겹치는 격자 자리, `100vh` 의 기준, 조상 overflow (`SideNavPanel` rule `overflow: hidden`, 엔진 `sticky_constraints`, Canvas `resolveStickyOffset`)                                                                                     |  HIGH  | G0 — 스크롤 0 · 중간 · 끝에서 대조 · G1                                                                                         |
| R3  | 숨긴 메뉴 항목이 키보드 순서에 남는다 — desktop 에서 `display: none` 인 항목에 화살표 focus 가 멈출 수 있다                                                                                                                                                                                   |  MED   | G0 — 실제 키보드로 확인. 멈추면 그 항목을 모든 폭에서 보인다                                                                    |
| R4  | Sheet 를 연 채 화면이 넓어지거나 링크로 이동하면 overlay 가 남는다                                                                                                                                                                                                                            |  MED   | G2 — 폭 전환 · 링크 이동 뒤 닫힘과 focus 위치                                                                                   |
| R5  | preset 교체가 배경 · 모서리 · gap 을 남기거나 사용자가 고친 값을 지운다                                                                                                                                                                                                                       |  MED   | G3 — 교체 왕복과 사용자 값 보존 시험                                                                                            |
| R6  | 이미 만든 App frame layout 은 「적용됨」 표시가 사라진다 (header 의 원본이 달라짐)                                                                                                                                                                                                            |  LOW   | 모양은 그대로다. 같은 preset 을 다시 적용하면 표시된다. CHANGELOG 에 적는다                                                     |
| R7  | trigger 허용 (F10) 이 다른 Dialog · Sheet 원본의 검증과 이름 짓기에 영향을 준다. `overlayLayout.ts` 는 ActionButton 을 Button 자리로 이미 받지만 나머지 소비자는 전수 확인 전이다                                                                                                             |  LOW   | G0 — `RAC_REQUIRED_PARTS` 소비자 (`nestingRules.ts` · `setFields.ts` · `structure.ts`) 와 trigger 를 type 으로 고르는 자리 확인 |
| R8  | 헤더 원본의 글자가 한 언어로 고정된다                                                                                                                                                                                                                                                         |  LOW   | `localizedProps` 로 en · ko                                                                                                     |
| R9  | mobile 전용 햄버거가 desktop 에 보이거나 자리를 차지한다 — Library template 은 breakpoint 별 `layout` · `visual` 만 받고 `visibility` 는 없다. `SheetTrigger` 는 상자가 없는 감싸개 (`WRAPPER_STRUCTURE`) 라 숨김을 trigger 버튼에 걸어야 한다                                                |  MED   | G0 — 버튼에 base `display: none` + mobile 표시가 Canvas · Preview 에서 되는지 확인                                              |

## Gates

| Gate | 시점         | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 실패 시 대안                                                                                                                                                                                                                                     |
| ---- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| G0   | Phase 0 종료 | 시제품으로 R1 · R2 · R3 · R9 가 되는지 확정 · R7 의 소비자 확인 · Frame 의 `metadata.ariaLabel` 이 DOM 에 나오는지 · 두 원본 추가가 `LIBRARY_CONTRACT_VERSION` 을 바꾸는지 확인 · 적용 서명 목록 freeze                                                                                                                                                                                                                                                   | R1 — 적용 명령이 Sheet 안 SideNav 를 직접 소유 노드로 만들고 연결 · R2 — 사이드는 문서와 같이 스크롤하고 헤더만 sticky · R9 — 적용 명령이 instance patch 의 `visibility` 로 쓴다 (되는지 함께 확인). 결과가 확정 설계와 달라지면 사용자에게 보고 |
| G1   | Phase 1 종료 | App frame 3 종 — 헤더 56 · 본문 x (216 · 58 · 16 · 0) · 여백 · 모서리가 Canvas = Preview 1 px 안 (1920 · 768 · 390) · 긴 본문에서 접기 버튼이 화면 안 · `app-shell` 의 페이지 링크 묶음 1 · 원복 RED                                                                                                                                                                                                                                                      | 결함 수리 뒤 재실행                                                                                                                                                                                                                              |
| G2   | Phase 2 종료 | 우측 메뉴 셋과 Popover 둘이 열리고 닫힘 · 햄버거 → Sheet → Esc → focus 가 햄버거로 · Sheet 의 항목 = 사이드의 항목 (페이지 추가 뒤에도) · R3 · R4 시나리오                                                                                                                                                                                                                                                                                                | 결함 수리 뒤 재실행                                                                                                                                                                                                                              |
| G3   | Phase 3 종료 | 배치 넷이 App frame `main` 안에서 간격 16 · 모서리 16 · 보조 240 · Grid 2 + 4 / 3 + 3 / 6 · mobile 1 열로 Canvas = Preview · 안쪽 `main` 0 · 교체 왕복 · 사용자 값 보존 · 전체 preset 서명 유일 · 기존 preset 무변경                                                                                                                                                                                                                                      | 결함 수리 뒤 재실행                                                                                                                                                                                                                              |
| G4   | Phase 4 종료 | skip link 가 첫 Tab 에 나오고 `main` 으로 이동 · F6 이 보이는 영역만 헤더 → 사이드 → 본문 → 보조 순서로 이동 (Shift + F6 은 반대) · 사이드가 숨은 mobile 에서는 헤더 → 본문 · 폭을 desktop → mobile → desktop 으로 바꾼 뒤에도 같음 · 나뉜 영역마다 이름 · 결정 1 의 대상 밖 DOM 무변경 · D1 예외 대조 시험 통과 · live (새 프로젝트: 적용 → 안쪽 배치 → 페이지 추가 → breakpoint 전환 → Preview · Publish → Undo) · 콘솔 오류 0 · `codex:preflight` 통과 | 결함 수리 뒤 재실행. live 결과는 `### Live Exercise`                                                                                                                                                                                             |

게이트는 로컬 시험과 pre-push 로 집행한다.

### Live Exercise

2026-12-11, Chrome (Playwright), 로컬 dev 의 새 프로젝트. 하니스 `apps/builder/scripts/adr340-g{1,2,3,4}-live.mjs` — 판독 수리 뒤 다시 실행해 74 · 23 · 37 · 10 항목 모두 통과.

- G1: App frame 3 종을 1920 · 768 · 390 에서 Canvas 와 Preview 창 대조 (헤더 56 · 본문 x 216 / 58 / 16 / 0 · 모서리 16 · 스크롤 중 헤더와 사이드 고정).
- G2: 헤더의 메뉴 · 팝오버, mobile Sheet 메뉴 (열기 → Esc → focus 복귀), 페이지 추가 뒤 항목 일치, 화면 넓힘 · 링크 이동 뒤 닫힘.
- G3: `main` 안의 Content area 4 종 (간격 16 · 옆 240 · Grid 2+4 / 3+3 / 6 · mobile 한 열 · `main` 1).
- G4: 첫 Tab 의 skip link, F6 / Shift + F6 순서, mobile 에서 사이드 제외, Undo.

WebKit 은 G2 · G4 의 동작 검사가 통과했다 (판독 수리 전 실행 · 콘솔 경고만 실패로 셈). publish 창의 404 자원 1 건은 원인을 확인하지 않았다. Components 패널의 Library page 와 Code 보기 화면은 브라우저에서 열어 보지 않았다 (Code 보기는 단위 시험).

## Consequences

### Positive

- App frame 을 한 번 적용하면 헤더 · 사이드 · 본문 카드 · mobile 메뉴가 동작하는 상태로 선다.
- 페이지 링크가 한 곳에서만 나오고 desktop 과 mobile 의 항목이 같다.
- 헤더 원본 하나를 고치면 그 원본을 쓰는 모든 layout 에 반영된다.
- 키보드 사용자가 본문과 각 영역으로 바로 이동한다.

### Negative

- 헤더 안쪽을 고치는 것은 instance 덮어쓰기다. 구조를 크게 바꾸려면 instance 를 풀어야 한다.
- 예전에 적용한 App frame layout 은 새 모양을 받지 않는다. 다시 적용해야 한다.
- 추가 메뉴 · 정보 · 알림 · 계정의 처음 내용은 예시라 사용자가 채워야 한다.
- 콘텐츠 배치와 비슷한 기존 preset (2-Row · Right Sidebar) 이 함께 보인다. 이름과 카테고리로 구분한다.
