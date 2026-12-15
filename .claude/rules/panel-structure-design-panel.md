---
description: Design 패널 (id `properties`) 전용 패널 규칙 — Property 탭의 섹션 채널 · 칸 조건, Properties · Styles 두 본문의 차이. 패널 공통 골격 · 네이밍 · CSS 는 panel-structure.md
paths:
  - "apps/builder/src/builder/panels/properties/**/*.ts*"
  - "apps/builder/src/builder/panels/styles/**/*.ts*"
  - "apps/builder/src/builder/panels/design/**/*.ts*"
---

# 빌더 패널 표준 구조 규칙 — Design 패널 (Property · Styles 본문)

> [panel-structure.md](panel-structure.md) 에서 가른 Design 패널 전용 항목이다 (절 번호 유지). 패널 공통 골격 · 네이밍 · CSS · 상관관계 계약 · 금지 패턴은 그 파일이 정본이다.

## 1. DOM 계층 규칙 — Property 탭 항목

- **catalog 파생 섹션에 비-catalog 컨트롤을 넣는 채널은 `GenericFieldRenderer` 의 `contentExtras` (content 선두) · `sectionLeads` (section 별 앞머리 — 데이터 원천 행 바로 뒤) · `sectionExtras` (section 별 말미)** 셋뿐. Collection 은 Data source (`dataBinding`) 행이 늘 첫 행이다 — Chart 의 데이터 (원천 · 모드 · 값 필드 · 시간축 · 축 필드 · 표본 행) 도 목록과 같은 Collection 이고 (「Data」 섹션 없음, 2026-11-12 섹션 병합 5단계) 모드 · 값 필드 · 시간축은 축 필드보다 먼저 정하는 것이라 `sectionLeads` 로 선다. 섹션 순서 · 제목 · 분류 묶음은 `GenericFieldRenderer` 의 `DISPLAY_SECTIONS` 표 한 곳이다 — 순서 (Content → Appearance → Layout → Data (계약 `collection`) → Series → Value → Selection → 전용 구획 (표: Sort · Rows / 간트: Timeline · Schedule / 일정 달력: Calendar) → Popup (`overlay`) → Validation · Forms → Behavior (`state`) → Format · Locale — 사용자 결정 2026-12-12 「속성 재분류 시안」, 2026-11-12 「Property 탭 섹션 병합」 을 대체), 계약의 `section` 은 필드의 뜻 (분류) 이라 표의 `members` 가 분류를 화면 섹션에 모은다 (Validation · Forms = `validation` + `forms`, Behavior = `state` · `behavior` · `interaction` · `accessibility`). prop key 하나는 모든 컴포넌트에서 같은 분류다 — `propSectionConsistency.test.ts` (예외 키는 그 파일 `SAME_NAME_DIFFERENT_PROP`). 표 밖 섹션은 그 뒤에 계약의 `section` 첫 등장 순서로 선다. 섹션 구성은 catalog 계약이 소유한다 — 패널 코드에서 `PropertySection` 을 직접 쌓아 순서를 만들지 않는다. 계약 밖 컨트롤 (옛 고정 섹션 — Slot · Item roles · Item fields · 항목 「+」 · Show when · Accessibility) 도 자기 섹션을 세우지 않고 `CatalogFields` 가 `sectionExtras` 로 Content · Data · Behavior (`accessibility` 끝) 에 넣는다. 행 오른쪽 칸에는 액션이 하나 (`FieldRowActions` — 오류 표시 · 규칙 추가 · 뒤집기 · 유사 검색 · 링크 대상 · 여러 항목 펼침 · 빈 선택 금지), 「기본값으로」 가 생기면 ⋮ 메뉴 하나로 합친다. 주입 컨트롤만 든 섹션은 `section-when-filled` 라 그 컨트롤이 아무것도 그리지 않으면 제목째 숨는다. **Why**: 계약 등장 순서가 컴포넌트마다 달라 (Pagination 은 Appearance → Content, Disclosure 는 State 가 Appearance 앞) 같은 패널에서 섹션 자리가 바뀌었다.
- **칸은 그 대상이 읽는 prop 만 — 「전 종류 공통」 이라 조건을 빼지 않는다**: 한 binding 이 여러 종류를 받으면 (Chart 36 종) 모든 종류가 읽는 칸만 조건 없이 두고 나머지는 `visibleWhen` 을 단다 — 종류 판정은 그리는 쪽의 소비 목록 (Chart descriptor `options` → `chartTypesReading`) 에서 읽는다. 다른 값에 달린 칸은 `all` · `any` 로 (구멍 없는 pie 의 Center Label). 검사는 값을 바꿔 그림이 달라지는지로 하고 조건 없는 칸도 본다 (`chartVisibleWhen.test.ts`).

## 1-1. Design 패널의 두 본문 — Properties · Styles (2026-10-28 사용자 결정)

Design 패널 (id `properties`) 의 Property 탭은 `CatalogPropertiesBody`, Layout · Style · Text · Screen 탭은 `StylesTabBody` 다. 두 본문은 아래 두 점에서 **의도적으로** 다르다 — 맞추지 않는다.

- **다중 선택 의미**: Properties 는 첫 선택과 **같은 definition** 인 대상에만 쓴다 (`CatalogPropertiesPanel.runtime.ts` — 섞인 선택은 첫 대상만). Styles 는 **선택 전체**에 쓴다 (`catalogStylesHost.ts` `styleCommandOf`). **Why**: prop 은 컴포넌트마다 이름 · 값 집합이 달라 다른 definition 에 같은 값을 쓸 근거가 없고, CSS 축 (색 · 크기 · 간격) 은 모든 요소에 공통이다.
- **패널 ↔ 문서 연결 (DI) 형태**: Styles 는 큰 `StylesHost` 인터페이스 하나를 Context 로 주입한다 (`stylesHostContext.ts` — 읽기 hook · 쓰기 · 미리보기 · 위치를 한 객체에). Properties 는 hook 객체 `FieldValueSource` · `ItemsSource` 를 주입한다 (`generic/fieldValueSource.ts` — `GenericFieldRenderer` 가 workspace 를 모르게). **Why**: 둘 다 구현이 catalog 하나뿐이라 한 형태로 합쳐도 동작 이득이 없다 (사용자 결정 — 통합 리팩터 기각). 새 본문을 만들 때는 가까운 쪽 형태를 따른다.
