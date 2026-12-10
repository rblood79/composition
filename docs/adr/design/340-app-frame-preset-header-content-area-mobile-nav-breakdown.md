# ADR-340 design breakdown — App frame preset 완성

> 본문: [ADR-340](../340-app-frame-preset-header-content-area-mobile-nav.md). 이 문서는 구현 단위 · 파일 · 시험 목록을 든다. 결정은 본문에 있다.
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

(Phase 0 부터 기재)
