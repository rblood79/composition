---
description: 연결된 목록의 반복 표시 (`repeat` · 반복 구간 · Code 보기) · Tabs 항목 노드 · Tree 선택 스타일 · Select 값 모양 · 고를 수 없는 날짜 계약 — data-interaction.md §6. resolver · 문서 · 명령 · Code 보기 · 행 템플릿 파일 작업 시 적용
paths:
  - "packages/shared/src/codeView/*.ts*"
  - "packages/shared/src/codeView/[a-z]*/*.ts*"
  - "packages/shared/src/catalog/resolution/*.ts*"
  - "packages/shared/src/catalog/commands/*.ts*"
  - "packages/shared/src/catalog/document/*.ts*"
  - "packages/shared/src/catalog/runtime/dataBinding.ts"
  - "packages/shared/src/catalog/runtime/unavailableDates.ts"
  - "packages/shared/src/catalog/runtime/selectValueTemplate*"
  - "apps/builder/src/builder/catalogRuntime/row*.ts"
  - "apps/builder/src/builder/catalogRuntime/codeView*.ts"
  - "apps/builder/src/builder/catalogRuntime/itemInsert.ts"
---

# 데이터 · 상태 변수 · Interaction 규칙 — 반복 표시 · 항목 노드 · 값 모양

> [data-interaction.md](data-interaction.md) 에서 가른 §6 의 반복 · 항목 구조 항목이다 (절 번호 유지). §6 의 나머지 — When · Do · capability [data-interaction-rules.md](data-interaction-rules.md) · 세션의 collection 실행 (표시 창 · 쪽 · 트리 데이터) [data-interaction-session.md](data-interaction-session.md), 공통 규칙 [state-management.md](state-management.md). 새 반복 · 항목 구조 파일이 생기면 이 파일의 frontmatter 에 등재.

## 6. Interaction — 반복 표시 · 항목 노드 · 값 모양

- **반복 표시 `repeat` · 반복 구간 · Code 보기 (ADR-310 Phase 3 · 5 · 6, contract 67)**: 연결된 목록은 `NodeEntry.repeat: true` 항목 하나를 데이터 행마다 반복하고, 표시 없는 항목은 고정 항목으로 제자리 (앞 · 뒤) 에 그린다. resolver 의 세 경로가 `repeats(id)` 하나로, 행이 닿는 항목 단계는 shared `catalogRowItemGroups` 로 판정한다. 표시는 명령만 붙이고 뗀다 (`markRowTemplates` · `setRowTemplate` · `clearRowTemplates` · `rowTemplateInsert`). 반복 구간의 행은 resolver `repeatRows` 가 처음 맞는 곳에서 읽는다 — 그 노드 자신의 `binding` (key 없는) → Select 값 모양 (`selectValueRows`) → 바깥 행의 하위 행 (`fieldMap.children`) → owner 의 행 → Pagination 쪽 번호 (`paginationRows`) → Table 열 선택 메뉴 (`chooserRows`). 구간마다 자기 `LoadMoreItem` 을 둔다. 반복 행 안 편집은 행 record id 가 아니라 템플릿 자리로 적는다. 행 안의 버튼 (`CATALOG_ROW_CONTROL_TYPES`) 은 직접 쓴 글자를 보이고 빈 `{icon}` 을 행에서 채우지 않는다 (사용자 결정 2026-12-29). 목록 · 항목이 Detach 되거나 컴포넌트가 돼도 행은 그대로다 — `repeat` 은 그 자리에 선 instance 가 갖는다 (게이트 `listItemActions.test.tsx`). Code 보기는 반복 항목을 렌더 함수로 쓰고 그 본문은 읽기 전용이다. 상세 (Table 템플릿 Cell · 그룹 항목 key · key 중복 경고 · 끌기 경계 · Why): [reference/row-repeat.md](../skills/composition-patterns/reference/row-repeat.md) — 반복 · 고정 항목 · 구간을 고치기 전에 읽는다.
- **Tabs 항목 = 노드 (ADR-310 Phase 2, 2026-11-15 · contract 67)**: Tab 과 TabPanel 은 key (Tab `id` ↔ TabPanel `itemId`) 로 짝인 노드다 — Tabs 의 `items` 배열은 없다. 놓은 Tabs 는 원본의 루트 slot 으로 TabList · Tab · TabPanel 을 모두 자기 노드로 갖는다. Tab 의 삭제 · 복제는 같은 명령에서 짝 TabPanel 을 지우거나 새 key 로 복제한다 (`catalogPairedTabPanels` → `removeTargets` · `duplicateNodes`), 「+」 는 Tab + TabPanel 을 한 명령으로 넣는다. Why: row-repeat.md 「표시 창 · 쪽 · Tabs 항목 노드」.
- **Tree 선택 스타일**: TreeItem origin 의 `TreeItemContent` 첫 자식은 `Checkbox[slot=selection]` 이고, `selectionStyle=checkbox` 와 선택 가능한 `selectionMode` 에서만 Canvas presence · DOM 에 나타난다. Tree의 스타일 변경은 하위 selection Checkbox 의 presence 를 갱신한다. 노드가 없는 행에 붙는 자동 체크박스는 공용 `Tree` 의 데이터 행 경로에만 둔다 (`autoSelectionCheckbox` — 늘 그리면 DOM 에만 체크박스가 생긴다). Why: [reference/rac-s2-integrations.md](../skills/composition-patterns/reference/rac-s2-integrations.md) §13.
- **Select 값 모양 (S2 `renderValue`, S2 체크리스트 §9.3 — 2026-11-23 저장 모양 사용자 확인)**: SelectValue 의 자식 노드가 값 모양이고 (원본 SelectValue = slot `value`), `repeat` 노드는 그 Select 의 항목마다 반복된다 — resolver `repeatRows` 가 노드 자신의 binding 다음으로 `selectValueRows` (Select 바인딩의 행, 정적 Select 는 항목의 `id` · `label`) 를 읽고 사본마다 행 key 를 붙인다 (`selectValueRuns` — 첫 행도). 판정 `document/selectValueShape.ts` `catalogInSelectValue` 를 graph 검증 (`repeat` 허용) · 「행 템플릿으로 사용」 · Code 보기가 같이 쓴다. 보이는 것: Canvas 는 저장 선택 (`selectValueTemplate.ts` — `catalogValueTemplateHidden`, SelectValue 파생 `_valueTemplate` 이 글자 대신 상자), DOM 은 RAC SelectValue `state` 의 key (`CatalogSelectValueRowGate`). 새 소비처는 이 두 판정을 읽는다.
- **고를 수 없는 날짜 `isDateUnavailable` (S2 체크리스트 부록 D.3 2단계, 2026-11-23 — 사용자 결정: 요일 · 날짜 목록 · 데이터 표)**: 날짜 컴포넌트 5종 (`CATALOG_UNAVAILABLE_DATE_TYPES`) 의 prop `{weekdays, dates}` (`catalog/document/unavailableDates.ts`) 와 노드 자신의 binding (`fieldMap.unavailable` · `unavailableEnd`, 조건은 binding 의 보기) — `catalogBoundRows` 가 보기를 통과한 모든 행의 날짜를 `unavailableDates` (기간 = ISO 구간 `start/end`) 로 내고 resolver 가 record 의 `_unavailableDates` 로 싣는다 (template 루트로 넘기는 내부 값 — 문서에는 없다). DOM (RAC `isDateUnavailable` 함수) · Canvas 달력 모델이 `runtime/unavailableDates.ts` `catalogUnavailableDateTest` 하나를 읽는다. picker 의 달력은 picker 의 것 (`CATALOG_PICKER_CALENDAR_PROPS`).
