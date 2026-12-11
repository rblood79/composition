# ADR-340 design breakdown — App frame preset 완성

> 본문: [ADR-340](../completed/340-app-frame-preset-header-content-area-mobile-nav.md). 이 문서는 구현 단위 · 파일 · 시험 목록을 든다. 결정은 본문에 있다.
> 조사 기준: 2026-12-11, HEAD `3b3bf604d4`. `B/` = `apps/builder/src/builder/`, `S/` = `packages/shared/src/catalog/`.

## 1. 원문 대조 (2026-12-11)

| 페이지       | 원문                                                             | 지금                                     | 이 ADR                     |
| ------------ | ---------------------------------------------------------------- | ---------------------------------------- | -------------------------- |
| Overview     | 헤더 · 사이드 · 콘텐츠 영역                                      | 뼈대 있음 (ADR-304). 틀 배경 · 카드 없음 | Phase 1                    |
| Header       | 56 · 로고와 이름 · 가운데 검색 · 우측 두 묶음 · CTA 하나         | `Nav` 링크 셋                            | Phase 1 · 2                |
| Side nav     | 내비게이션 한 곳 · mobile overlay · 접힘                         | 두 곳 · overlay 없음 · 접힘 있음         | Phase 1 · 2                |
| Content area | 단일 · 가로 · 세로 · 격자 · 한 덩어리 스크롤                     | 안쪽 적용 있음 · 카드와 간격 없음        | Phase 3                    |
| Bluelines    | 접근 가능한 이름 · 랜드마크 · 제목 · focus 순서 · skip link · F6 | `main` 하나 보장                         | Phase 4 (제목은 작성자 몫) |

도면 환산 (2000 px 원본, 헤더 56 이 56 px 로 그려진 도면): 간격 12 · 모서리 16 · 보조 영역 약 236 · 접힌 레일 42 + 12 · 격자 2 + 4 / 3 + 3 / 6. 토큰 정본이 아니라 참고 값이다. 확정 값은 본문 Status.

## 2. 헤더 원본 구조

```
AppHeader/Navigation | AppHeader/Search        frame (header) · 56 · grid 1fr auto 1fr · paddingX 16 · sticky top 0
├─ start      frame (row)
│  ├─ SheetTrigger (mobile 만)
│  │  ├─ ActionButton (menu)
│  │  └─ SheetOverlay (position start) > Sheet (240) > SheetContent
│  │     └─ frame — slot "Menu" > SideNav (Pages)
│  ├─ Link > 로고 + 이름 (이름은 mobile 에서 숨김)
│  └─ Nav                                     Navigation 만 · mobile 에서 숨김
├─ center     Search: SearchField (최대 440 · mobile 에서 숨김) / Navigation: 빈 frame
└─ end        frame (row, 끝 정렬)
   ├─ ActionButton (search)                   Navigation: 늘 / Search: mobile 만
   ├─ Button (outline)                        mobile 에서 숨김
   ├─ ActionMenu                              항목: 주요 동작 (mobile 만) · 공유 · 내보내기 · 설정
   ├─ Separator (vertical)                    mobile 에서 숨김
   ├─ DialogTrigger > ActionButton (circle-help) + Popover
   ├─ DialogTrigger > ActionButton (bell) + Popover > ListBox
   └─ MenuTrigger > ActionButton (circle-user · avatar) + Popover > Menu
```

- `start` · `end` 는 슬롯으로 선언해 사용자가 요소를 더 놓을 수 있게 한다. 두 묶음 사이 구분선은 원본이 갖는다.
- mobile 폭 확인: 좌우 여백 32 + 왼쪽 72 (32 · 8 · 32) + 오른쪽 5 버튼 192 (32 × 5 + 8 × 4) = 296 ≤ 390.
- SearchField 의 440 은 도면 환산이다. 본문 확정 값이 아니므로 구현에서 조정할 수 있다.
- 글자와 접근 가능한 이름은 `localizedProps` en · ko. 원본 안 이름은 trigger 의 `aria-label`.
- 원본은 생성 파일이 아니라 `S/document/appHeaderOrigins.ts` 에 두고 `sideNavPanelEndOrigins.ts` 와 같은 방식으로 합친다.

## 3. 파일

| #   | 파일                                                                              | 바뀌는 것                                                                                                             | Phase |
| --- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | :---: |
| 1   | `S/document/appHeaderOrigins.ts` (신규)                                           | 헤더 원본 둘                                                                                                          | 1 · 2 |
| 2   | `S/document/generated/reusableOriginLibrary.ts`                                   | 새 원본 합치는 줄 (End 원본 선례)                                                                                     |   1   |
| 3   | `B/panels/properties/editors/LayoutPresetSelector/presetDefinitions.ts`           | App frame 3 종 · Content area 넷 · 카테고리 · 순서                                                                    | 1 · 3 |
| 4   | `…/LayoutPresetSelector/types.ts`                                                 | 카테고리 `content` · `SlotDefinition.element` · `SlotDefinition.ariaLabel` · 카드 값 소유 표시                        |   3   |
| 5   | `…/LayoutPresetSelector/index.tsx` · `derivePreviewAreas.ts`                      | 카테고리 아이콘 · 썸네일의 간격과 겹친 사이드                                                                         | 1 · 3 |
| 6   | `B/catalogRuntime/layoutPreset.ts`                                                | `element` 쓰기 · 카드 값 쓰고 지우기 · 헤더 원본의 Pages 연결 호출                                                    | 1 ~ 3 |
| 7   | `B/catalogRuntime/dataBindingCommand.ts` · `S/document/collectionItems.ts`        | 헤더 원본 안 SideNav (· 결정 2 의 Nav) 연결                                                                           |   2   |
| 8   | `S/nesting/requiredParts.ts`                                                      | `DialogTrigger` · `SheetTrigger` 가 ActionButton 도 받음                                                              |   2   |
| 9   | `S/runtime/` 의 Frame DOM · page body · `sideNav.components.tsx` (`SideNavPanel`) | `useLandmark` (보이는 랜드마크만 등록 · 폭 전환 때 등록과 해제) · skip link (Phase 0 에서 자리와 보임 판정 방법 확정) |   4   |
| 10  | `apps/builder/src/i18n/` (en-US · ko-KR · types)                                  | preset 이름과 설명 · 카테고리                                                                                         | 1 · 3 |
| 11  | `.claude/rules/ssot-d1-exceptions.md` · `ssot-hierarchy.md` §1 의 목록            | D1 예외 새 항목 (사용자 결정 1 의 범위)                                                                               |   4   |
| 12  | `adr340D1Landmark.static.test.ts` (신규)                                          | 예외 목록 ↔ 구현 대조                                                                                                 |   4   |
| 13  | `docs/CHANGELOG.md`                                                               | 사용자에게 보이는 변경 · 「적용됨」 표시가 사라지는 것                                                                | 1 ~ 4 |

추정: 신규 ≈ 6 (시험 포함) + 변경 ≈ 15. 근거 — `SideNavPanel/End` 추가 커밋 `95cc85b621` 은 원본 모듈 1 · 합치는 줄 · preset 파일 4 · 시험 3 을 고쳤고 팔레트와 contract 는 닿지 않았다. Phase 0 에서 freeze 한다. 다른 세션이 ADR-339 로 `i18n` · `CHANGELOG` 를 고치고 있어 커밋 때 자기 hunk 만 나눈다.

## 4. 배치 값

**App shell** — 틀: grid `auto 1fr` / `auto 1fr` (첫 행의 56 은 헤더 원본이 정한다), 배경 `{color.layer-1}`.

| 슬롯     | 자리 (열 / 행) | 값                                                                                    |
| -------- | -------------- | ------------------------------------------------------------------------------------- |
| `header` | 1-3 / 1-2      | 높이 56 · `sticky` top 0 · 사이드보다 위                                              |
| `nav`    | 1-2 / 1-3      | 폭 200 · `sticky` top 0 · `height: 100vh` · `paddingTop: 56` · mobile `display: none` |
| `main`   | 2-3 / 2-3      | `{color.base}` · 모서리 `{radius.xl}` · 좌우 margin `{spacing.lg}` (mobile 0)         |

- 간격을 컨테이너 `gap` 이 아니라 `main` 의 margin 으로 주는 이유: 사이드가 숨은 mobile 에서도 grid gap 은 남는다.
- `nav` 는 `SideNavPanel` instance 그대로다 — `paddingTop` 이 rule 의 안쪽 배치와 맞는지 Phase 0 에서 확인한다.

**Content area** — 적용한 `main`: 배경 투명 · 모서리 0 · gap 16. 안쪽 슬롯은 모두 `{color.base}` · 모서리 16 · `display: flex` (column).

| preset               | 슬롯 (이름 → element)                                                                    | 컨테이너                       |
| -------------------- | ---------------------------------------------------------------------------------------- | ------------------------------ |
| `content-single`     | `main` → section                                                                         | flex column                    |
| `content-horizontal` | `header` → section · `main` → section                                                    | flex column                    |
| `content-vertical`   | `main` → section · `aside` → aside (240)                                                 | flex row · mobile column       |
| `content-grid`       | `main` (2) · `widget-1` (4) · `widget-2` (3) · `widget-3` (3) · `widget-4` (6) → section | grid 6 열 · mobile flex column |

- layout 에 다른 `main` 이 있으면 `main` 슬롯은 지금 규칙대로 이름도 `section` 이 된다 (`presetSlotsFor`). 다른 `main` 이 없으면 `element` 도 `main` 을 유지한다.
- 좁은 화면에서는 정의 순서대로 쌓인다 — 중요한 내용이 먼저라는 원문 규칙.

## 5. Phase

| Phase | 내용                                                                                                                                                                                                   | Gate |
| :---: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--: |
|   0   | 시제품 넷 (원본 안 SideNav 연결 · sticky 사이드 · 숨긴 메뉴 항목의 키보드 · mobile 전용 햄버거) · trigger 소비자 확인 · Frame 이름의 DOM 출력 · 랜드마크의 보임 판정 방법 · 서명 목록 · 파일 표 freeze |  G0  |
|   1   | 헤더 원본의 왼쪽과 가운데 · App frame 3 종 · 틀 색과 여백 · sticky · 썸네일                                                                                                                            |  G1  |
|   2   | 헤더 우측 메뉴와 Popover · mobile Sheet · Pages 연결 · trigger 허용 (사용자 결정 2 · 3)                                                                                                                |  G2  |
|   3   | Content area 넷 · `element` · 카드 값의 쓰기와 지우기 · 서명 유일성                                                                                                                                    |  G3  |
|   4   | D1 예외 등록 → skip link · F6 · 영역 이름 (사용자 결정 1) · 종결 live                                                                                                                                  |  G4  |

## 6. 시험

- 단위: 원본 구조와 검증 · preset 적용 (슬롯 · 요소 · 서명) · 교체 왕복 · 사용자 값 보존 · 페이지 내용 이동 (`moveLayoutContent`) · 안쪽 `main` 0 · Undo.
- 정적: 전체 preset 서명 유일 · 기존 preset 정의 무변경 · 기존 preset 정적 게이트 (grid 슬롯의 mobile 크기 · flex 슬롯 하나만 확장) 통과.
- browser parity: App frame 3 × 폭 3, Content area 4 × 폭 3.
- live: Chrome 과 WebKit 에서 메뉴 · Sheet · Esc · F6 · skip link, 스크롤 중 사이드. F6 은 desktop (헤더 → 사이드 → 본문 → 보조) 과 mobile (헤더 → 본문 → 보조) 에서 각각, 폭을 바꾼 뒤에도 확인한다.
- 원복 RED: 헤더 높이 · 사이드 sticky · Sheet 의 Pages 연결 · 카드 값 지우기 · 사이드의 랜드마크 등록 · 숨은 랜드마크의 등록 해제를 각각 되돌려 실패를 확인한다.

## 7. 범위 밖

Top App Bar · 제품 전환 격자 · 사이드 폭 끌기 · 사이드의 「만들기」 버튼 기본 배치 · 그라데이션 · 접힘 상태의 세션 간 저장 · `h1` 자동 생성 · Dashboard preset 변경 · 검색과 알림의 실제 동작 (데이터 연결은 사용자 몫).

## 8. 실측 기록

### Phase 0 (2026-12-11, HEAD `9a9e97d082`) — G0 통과

| 항목                | 결과               | 근거 · 구현에 반영할 것                                                                                                                                                                                                                                                                                                                  |
| ------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 원본 안 SideNav  | **go**             | 시제품 (`SheetTrigger > … > SheetContent > frame slot "Menu" > SideNav` composite 원본): 놓을 때 `ownSlotContents` 가 SideNav 를 소유 노드로 만들고 `catalogPagesNavPlacement` 의 walk 가 Pages 에 연결. 남은 것은 type 판정뿐 — 헤더 instance 의 type 은 `frame` 이라 그 문을 열어야 한다 (Phase 2)                                     |
| R2 sticky 사이드    | **go (조건 하나)** | Publish 1920×900 · scroll 0 / 1000 / 2156 — 헤더 y 0, 사이드 y 0 · 높이 900, 접기 버튼 y 864. Canvas 0 위치 헤더 56 · 본문 x 216 · 사이드 높이 1080. **조건**: 페이지 본문 `<main>` 이 `overflow: auto` 라 그대로면 sticky 가 함께 스크롤된다 → App frame preset 의 틀에 `overflow: visible` 을 쓰고, preset 교체 때 이 값일 때만 지운다 |
| R3 숨긴 메뉴 항목   | **no-go → 대안**   | 가운데 항목을 `display: none` 으로 두면 ArrowDown 이 첫 항목에서 멈춘다 (4회). 추가 메뉴의 주요 동작 항목은 **모든 폭에서 보인다**                                                                                                                                                                                                       |
| R9 mobile 전용 버튼 | **go**             | base `display: none` + mobile `flex` — Publish 1920 none / 390 flex, Canvas desktop 0×0                                                                                                                                                                                                                                                  |
| R7 trigger 허용     | 고칠 곳 1          | `requiredParts.ts` SheetTrigger · DialogTrigger 에 ActionButton. `PART_SCOPE_TYPES` (`structure.ts`) 에 `SheetOverlay` 가 없어 Sheet 안 버튼이 trigger 로 세어질 수 있다 — Phase 2 에서 함께 확인                                                                                                                                        |
| **새 발견 (HIGH)**  | Phase 1 에서 수리  | slot 을 가진 `frame` 루트 원본이 생기면 `derivePartsHosts` 가 **문서의 모든 frame** 을 부품 전용 host 로 만든다 (`nestingRules.ts`). `frame` 을 제외하고 `partsHosts.static.test.ts` 에 고정                                                                                                                                             |
| Frame 이름 DOM      | 나온다 (코드 판독) | `metadata.ariaLabel` → `aria-label`. preset 적용 명령은 슬롯 노드에 아직 metadata 를 쓰지 않는다                                                                                                                                                                                                                                         |
| contract version    | 올리지 않음        | 원본 추가는 기존 template ID 를 바꾸지 않는다 (`95cc85b621` 선례)                                                                                                                                                                                                                                                                        |
| 적용 서명           | freeze             | 새 content-single · horizontal · vertical 은 fullscreen · vertical-2/feed · sidebar-right 와 이름 · 원본이 같아 슬롯 `display: flex` 로만 갈린다. content-grid 와 App frame 3 종은 고유                                                                                                                                                  |
| 랜드마크 보임 판정  | 확정               | responsive 는 JS breakpoint (전환 때 root 재생성 · 페이지 remount). `catalogHasDisplayedLayout(node, root.domInputs)` 가 참일 때만 `useLandmark` 를 부르는 자식을 렌더한다                                                                                                                                                               |

파일 표 추가: `S/nesting/nestingRules.ts` (Phase 1).

### Phase 1 (2026-12-11) — G1 통과

- 원본 `S/document/appHeaderOrigins.ts`. 로고와 이름은 `Link` 하나로 감싸지 않고 `Icon` + `Link` (secondary · standalone · quiet) 다. 원본의 부품은 슬롯이 아니어서 원본을 고치면 놓인 헤더 모두에 반영된다. 슬롯은 놓은 헤더가 노드를 갖는 자리뿐이다 — 빈 `Start` · `End` 와 Navigation 헤더의 `Navigation` (Pages 에 연결할 `Nav`).
- `derivePartsHosts` 는 `frame` 루트 원본을 host 로 세지 않는다.
- 틀의 배경 · `overflow` 는 preset 교체 때 preset 이 쓴 값 그대로일 때만 지운다 (`PRESET_SURFACE_CONTAINER_KEYS`). 본문 좌우 여백은 `16px` 리터럴이다 (margin 은 토큰 참조를 받지 않는다).
- 썸네일: 헤더 행까지 차지하는 sticky 사이드는 헤더 아래부터 그린다.
- live `apps/builder/scripts/adr340-g1-live.mjs` (Chrome, Canvas ↔ Preview 창, 1920 · 768 · 390): 헤더 56 `<header>` · 본문 x 216 / 58 / 16 / 0 · 모서리 16 · 스크롤 중 헤더와 사이드 고정 · 접기 버튼이 화면 안 · Canvas = Preview 1 px 안 · page error 0.
- Code 보기: frame 루트 원본은 컴포넌트가 없어 instance 를 부품 트리로 편다 (`codeViewExpandedRoot`). preset 은 헤더 instance 에 `elementType: header` 를 적는다.
- 원복 RED: `frame` host 제외 · 칠 지우기 · 헤더 높이 · 사이드 높이 · 위 여백 · 틀 `overflow` · 원본 부품의 슬롯화 — 각각 실패 확인.
- Canvas 카드 radius 16 도 확인. Components 패널의 Library page 는 열어 보지 않았다.
- 검사: shared 3,831 통과 · builder unit 11,182 통과 · 1 실패 (`collectionResolve.static` — `pageRecord.ts` 의 두 줄. 그 파일과 시험은 HEAD 와 같고 마지막 변경이 `0ef5b1a3fd` ADR-339 다) · type-check 통과.

- Phase 2 메모: 헤더 원본의 Pages 연결 문은 type `frame` 이 아니라 원본 definition id 로 연다.

### Phase 2 (2026-12-11) — G2 통과

- 사용자 결정 2 (a) Pages 연결 · 3 (a) 예시 셋. header 원본의 연결은 `PAGE_NAV_TABLE.SideNav.placedIn` 의 `AppHeader` (mobile 메뉴) 와 preset 명령의 `connectHeaderNav` (최상위 · 동적 경로 제외).
- 메뉴 · 알림 항목은 원본 (`menu-item-default`) 이 아니라 `MenuItem` · `ListBoxItem` + label 글자 노드다 (원본은 `label` prop 을 받지 않고 descendant patch 는 번역을 못 싣는다). 알림 목록은 `Notifications` 슬롯 (ADR-337 — 데이터 연결 자리).
- trigger 허용: `SheetTrigger` 는 ActionButton 을 필수 부품으로, `DialogTrigger` 는 허용만 (`RAC_OPTIONAL_PARTS`) — 필수로 하면 Gantt 툴바의 작업 추가 버튼 삭제 (ADR-332) 가 막힌다. `PART_SCOPE_TYPES` 에 `SheetOverlay`.
- R4: trigger 버튼이 그 폭에서 보이지 않으면 Sheet 를 닫는다 (`sheetTrigger.components.tsx`).
- live `apps/builder/scripts/adr340-g2-live.mjs` (Preview 창): 메뉴 둘 · 팝오버 둘 · 추가 작업이 열리고 Esc 뒤 focus 복귀 · mobile 헤더 390 안 · Sheet 가 왼쪽 240 × 화면 높이 · 항목 = 사이드 · 링크 이동과 화면 넓힘 뒤 overlay 0 · page error 0. app-header Preview 에 404 자원 1 건 (원인 미확인).
- 원복 RED: mobile 메뉴 Pages 연결 · 헤더 Nav 연결 · Sheet 닫기 — 각각 실패 확인.
- 검사: shared 3,831 통과 · builder unit 11,186 통과 · 1 실패 (Phase 1 과 같은 ADR-339 건) · type-check 통과.

### Phase 3 (2026-12-11) — G3 통과

- preset 넷 · 카테고리 `content` · `SlotDefinition.element` · `ariaLabel`. 지울 때 보는 칠 키에 `borderRadius` · `gap` 추가. 영역에서 칠을 걷으면 App frame 의 본문 카드 색은 되살아나지 않는다 (ADR 결정 6 그대로).
- 설계와 다른 값: grid 영역 이름은 `w1` ~ `w4` (저장 형식이 하이픈을 받지 않는다) · grid 행은 `auto auto 1fr` · mobile 에서 마지막 카드가 남는 높이를 갖는다.
- live `apps/builder/scripts/adr340-g3-live.mjs` (app shell 의 `main` 안, 1920 · 768 · 390): Canvas = Preview 1 px 안 · `main` 1 · 카드 모서리 16 · 간격 16 · 옆 240 · Grid 2+4 / 3+3 / 6 · mobile 한 열 · page error 0.
- 원복 RED: 카드 값 지우기 · `element` 쓰기 — 각각 실패 확인.
- 검사: shared 3,831 통과 · builder unit 11,240 통과 · 실패 3 (ADR-339 건 · `adr280Reach` Chart 와 `interactionWhenReach` Cascader 는 단독 재실행에서 통과/간헐 — 이 변경이 닿지 않는 경로) · type-check 통과.

### Phase 4 (2026-12-11) — G4 통과

- 사용자 결정 1 (a): layout 슬롯인 랜드마크 Frame 과 `nav` 슬롯의 `SideNavPanel` 만. 등록은 [D1 예외 목록](../../../.claude/rules/ssot-d1-exceptions.md).
- `useLandmark` (`runtime/landmarks.ts` · `landmarks.components.tsx`). 그 폭에서 상자가 없는 영역은 등록하지 않는다.
- skip link 는 `main` 슬롯이 있는 layout 의 본문 첫 자식인 RAC `Link` 다. `react-aria` 가 landmark controller 를 내보내지 않아, 누르면 `useLandmark` 가 듣는 Alt + F6 keydown 을 보낸다.
- live `apps/builder/scripts/adr340-g4-live.mjs`: Chrome 10/10 — 첫 Tab 의 skip link · Enter 로 `main` · F6 / Shift + F6 순서 · mobile 에서 사이드 제외 · 랜드마크는 슬롯 5 · `main` 1 · Undo. WebKit 은 동작 검사 통과, builder 콘솔의 SVG `calc()` 경고 1 종. publish 창 404 자원 1 건 (원인 미확인).
- 원복 RED: 숨은 랜드마크 제외 · 사이드 랜드마크 — 각각 실패 확인.
- 검사: shared 3,831 통과 · builder unit 11,247 통과 · 1 실패 (ADR-339 건) · publish 20 통과 · type-check 통과.

### 구현 판독과 수리 (2026-12-11)

- HIGH: App header 가 있는 파일의 Code 보기 Apply 가 모두 거부 (`readOnlyPosition`) — 원본의 두 `Menu` 항목이 template 항목이었다. 두 `Menu` 를 slot (`Actions` · `Account`) 으로 두어 놓은 헤더가 항목을 갖는다. palette 로 놓은 헤더도 Code 에서 `<header>`.
- MEDIUM: 랜드마크 판정이 모든 slot 이었다 — 페이지 layout 의 노드인 slot 으로 좁혔다 (`inPageLayout`).
- MEDIUM: preset 교체가 직접 쓴 `gap: 16` 등을 지웠다 — 컨테이너의 slot 과 맞고 그 preset 의 칠이 모두 있는 preset 의 값만 지운다.
- 검사: shared 3,831 · publish 20 · builder unit 11,250 통과 / 1 실패 (ADR-339 건) · type-check 통과 · 원복 RED (layout 한정 · `<header>`) · live G1 ~ G4 재실행 통과. 전체 builder 실행의 chart · parity browser 실패는 unit 밖이고 HEAD 대조를 하지 않았다.
