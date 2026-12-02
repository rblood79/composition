# ADR-329: Blocks — Components 패널 컴포넌트의 조합을 한 걸음으로 넣는다 (recipe · 기존 명령 열 · 13 분류)

## Status

Proposed — 2026-12-03

- 사용자 요청: `/create-adr` (2026-12-03) — 원문 「components패널의 컴퍼넌트들의 조합으로 blocks - https://ui.shadcn.com/blocks, https://reui.io/blocks, deep-research를 통해 여러 조합의 blocks 를 create-adr로 설계해」.
- 사용자가 이미 정한 것: 블록의 재료는 **Components 패널의 컴포넌트** 다 (새 컴포넌트를 만드는 ADR 이 아니다) · 레퍼런스는 shadcn/ui blocks 와 ReUI blocks · 조합은 여러 개를 설계한다.
- 조사 (2026-12-03, 병렬 4건 — 결론은 [breakdown §12](design/329-component-blocks-recipe-insert-breakdown.md#12-레퍼런스-조사-2026-12-03)): shadcn/ui 블록 27 + chart 70 (registry 색인 · 블록 소스 104 파일 집계) · ReUI 블록 687 (7 그룹 · 79 분류, 블록별 「Built with」) · 다른 라이브러리 9 와 빌더 11 의 분류 · 삽입 뒤 관계 · 데이터 연결 · 탐색 UI · 저장 · 현재 코드 실측.
- 선행 ADR 과의 관계: [ADR-311](311-catalog-anatomy-svg-asset-previews.md) (Proposed) 이 자산 종류 `block` (「여러 컴포넌트를 조합한 재사용 구획 — 등록된 composition recipe」) 을 예약하고 「Blocks 삽입 후 관계」 를 **Blocks 활성화 때의 사용자 결정** 으로 남겼다. 이 ADR 이 그 활성화다 — 블록 목록 · recipe · 삽입을 정하고, 그 결정은 아래 사용자 결정 1 로 옮긴다. ADR-311 은 이 ADR 의 등록표를 읽어 카드 그림을 만드는 쪽이다 (전제 점검 4 질문 — [breakdown §1](design/329-component-blocks-recipe-insert-breakdown.md#1-전제-점검-fork-4-질문)). [ADR-304](304-app-frame-layout-presets.md) (Proposed) 의 페이지 틀 (header · side nav · content) 은 Layouts 의 일이고 블록은 그 content 안에 들어간다.
- 리뷰 · 착수는 사용자 요청 때 (`/review-adr 329` → `/execute-adr 329`).

## Context

### 도메인

**D1 · D2 · D3 어느 것도 바꾸지 않는다 — 문서 저작 (authoring) 층이다.** 블록은 팔레트가 만드는 것과 같은 노드를 여러 개 한 번에 만든다. DOM · ARIA (D1) 는 RAC 그대로, prop 이름 · 값 (D2) 은 binding 의 `accepts` 그대로, 모양 (D3) 은 catalog rule 그대로다. 블록이 쓰는 것은 내용 prop 과 배치 값 (컨테이너의 `display` · gap · grid 트랙 · 크기 · breakpoint 층) 뿐이고, 컴포넌트의 색 · 글자 · 모서리 값을 덮어쓰지 않는다 — 작성값이 rule 변경을 가리는 사고 (메모리 `feedback-origin-template-authored-value-masks-rule-change`) 를 블록이 만들지 않게 한다.

### 레퍼런스가 보여 주는 것

- **shadcn/ui** — 블록 27 (sidebar 16 · login 5 · signup 5 · dashboard 1) 과 chart 블록 70. 변형 축이 뚜렷하다: sidebar 는 Sidebar prop 3 (`variant` · `collapsible` · `side`) × 메뉴 깊이 표현 × Header · Footer 부품, login · signup 은 배치 5 (card · 2단 + 그림 · muted 배경 · card 안 2단 · email 만). dashboard-01 은 사이드바 + 지표 카드 4 + 기간을 바꾸는 면 차트 + 탭 · 열 표시 · 행 선택 · 페이지 · 행 상세 서랍이 붙은 표다. 블록은 registry 항목 (파일 · 의존 · 분류) 이고 CLI 가 **소스를 복사** 한다.
- **ReUI** — 블록 687 (Application 305 · Data Grid 70 · Charts 54 · Solutions 82 · AI 22 · eCommerce 87 · Marketing 67). 데이터 화면이 중심이다: Data Grid 를 쓰는 블록 124 · Chart 84 · Filters 60 · Timeline 41 · Stepper 30 · Cascader 28 · Kanban 14 · Event Calendar 7 · Gantt 6. 블록은 「props 없음 · fetch 없음 · handler 미연결 · 데모 데이터는 상수」 이고 전부 유료 (Pro) 다 — 이 ADR 은 **분류와 조합 어법만** 참고하고 코드 · 화면을 가져오지 않는다.
- **다른 라이브러리 · 빌더** — 분류 이름이 반복된다: Stats · Page header · Table + 주변 (actions · pagination) · Filter bar · Form layout · 상세 · Empty state · Feed · Shell · Auth · Settings · Marketing. 그리고 거의 모든 곳이 「블록」 위에 「페이지 예시 · 템플릿」 층을 따로 둔다.
- **삽입 뒤 관계** — 라이브러리는 전부 복사다. 빌더는 두 개념을 **이름을 갈라** 같이 둔다: WordPress (pattern ↔ synced pattern) · Builder.io (Template ↔ Symbol) · Plasmic (Template ↔ Component) · Figma · Penpot (detach). composition 에는 연결형이 이미 있다 — 「Create component」 (`commands/components.ts:452` `createComponent` — 요소가 원본이 되고 그 자리에 instance).
- **데이터** — 라이브러리 블록은 표본 데이터를 코드에 굳힌다. Budibase · Appsmith 는 데이터 원본을 고르면 표 + 폼 화면을 만든다. Retool · ToolJet 의 module 은 입력 · 출력 계약을 둔다.

### 현재 (실측 2026-12-03, HEAD `c29898487`)

| 항목             | 지금                                                                                                                                                                                                                                                                                             | 블록에 필요한 것                                             | 빈 자리                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| 팔레트           | `PALETTE_ORDER` 101 항목 (`paletteItems.ts:315 ~ :460`) · Chart 는 종류별로 펼쳐져 화면 항목 145 · 분류 8 — content 17 · layout 21 · buttons 11 · forms 26 · collections 10 · charts 45 · dateTime 6 · overlays 9 (`__tests__/paletteOracle.ts`)                                                 | 조합의 재료                                                  | 없음 — 재료는 충분하다                                                             |
| 삽입             | 클릭 한 번 = 노드 **하나** — `catalogPaletteInsertPlan` (`paletteInsert.ts:167`) → `insertNodes` (`commands/structure.ts:264`). 자리는 선택 → 조상 → 페이지 content 중 명령이 받는 첫 자리 (`catalogInsertPlacement` `:257`) · 옮겨지면 알림 (`CatalogComponentsPanel.tsx:76 ~ :87`)             | 여러 노드 + 연결을 한 걸음으로                               | 조합을 넣는 입구 0 — 대시보드 한 화면을 만들려면 팔레트 클릭 수십 번 + 패널 연결   |
| 조합 명령        | `insertNodes` 는 새 id 의 노드 여러 개 · state 변수 · interaction 을 한 step 으로 받는다 (`structure.ts:252 ~ :262`) · `composeCommands` (`compose.ts:27`) · `sequence` (`viewAuthoring.ts:514`) 가 앞 단계의 노드를 다음 단계가 읽게 한다                                                       | 한 step 조립                                                 | 없음 — 명령은 이미 있다                                                            |
| 기능 단위 명령   | 「필터 바 추가」 (`filterBarAuthoring.ts:36` — FilterBar 삽입 + `setFilterBarTargets`) · 「Pages」 (`pagedList.ts:25` — Pagination 삽입 + `rowDisplay`) · 빠른 연결 (`catalogQuickConnectHost.ts:118 ~ :175` — collection 생성 + `insertTableColumns` + `catalogBindingCommand` 를 문서 한 step) | 블록 안 표 · 차트 · 필터가 **연결된 채** 놓이는 것           | 명령은 있고 그것을 묶어 부르는 것이 없다                                           |
| 연결의 노드 표현 | `NodeEntry.binding` (`types.ts:793` `DataBindingRef`) · `filtersOf` (`:1435`) · `pagesOf` (`:1423`) · `columnsOf` (`:1429`) · `presentWith` (`:1462`) · 소유 state 변수와 interaction (`insertNodes` 의 `related`)                                                                               | 블록의 「연결」 선언이 닿을 자리                             | 없음                                                                               |
| 표본 데이터      | DataTable preset 28 (9 분류 — users · orders · products · transactions · invoices …, `presets/dataTablePresets.ts`) 이 `@composition/sample-data` 로 스키마와 행을 만든다 · `CollectionEntry` (`types.ts:1781`)                                                                                  | 데이터가 든 블록의 행                                        | 블록이 preset 을 가리키는 길 0                                                     |
| 복합 원본의 안쪽 | 팔레트 항목은 대부분 원본의 instance 다 (`catalogPaletteDefinitionId` `paletteInsert.ts:52`) · 놓는 순간 slot 기본 내용이 소유 노드가 된다 (`ownSlotContents` `materialize.ts:829`) · 받는 자식은 `assertNestable` (`commands/context.ts:211`) 이 정한다                                         | Card · Dialog · Tabs · Form **안에** 다른 컴포넌트를 넣는 것 | 손으로는 되지만 원본마다 안쪽 자리 (slot · item) 가 다르다 — 블록이 풀어야 할 부분 |
| 글자의 언어      | 원본 template 은 `localizedProps` 로 site 언어의 글자를 낸다 (`types.ts:2065` · `templateLocalizedProps.ts:22` `catalogTemplateProps`) — 사이트 문구는 en · ko                                                                                                                                   | 블록의 제목 · 라벨 · 표본 문구                               | 블록 글자의 자리 0                                                                 |
| 연결형 재사용    | 「Create component」 (`componentActions.ts:197` · 메뉴 `canvasMenu.ts:741`) · 복사 · 붙여넣기 (`copyNodes` `structure.ts:1740` → `CatalogClipboard` `:1727` → `pasteNodes` `:1816` — 정의 · 토큰까지 옮김)                                                                                       | 사용자가 만든 조합의 재사용                                  | 연결형은 있다 · 「사본으로 다시 쓰는 저장」 은 클립보드뿐 (다음 복사에 사라진다)   |
| 패널 표시        | 항목 = lucide 아이콘 + 라벨 (`ComponentList.tsx`) · 검색 · 최근 · 즐겨찾기 · 분류마다 `Section` · 끌어 놓기 0                                                                                                                                                                                    | 블록 고르기                                                  | 블록 목록 · 그림 0 (ADR-311 이 그림을 만든다 — 미구현)                             |
| AI 패널          | `create_element` · `batch_design` (≤ 20 동작, History 한 항목) · 계획용 골격 `LAYOUT_TEMPLATES` 4 (type 이름 목록 — `services/ai/templates/layoutTemplates.ts:27`, 팔레트에 없는 `Heading` 포함)                                                                                                 | 검증된 조합을 AI 가 부르는 것                                | 골격이 노드 정의가 아니라 이름 목록이다                                            |
| 문서 계약 · 번들 | `LIBRARY_CONTRACT_VERSION` 92 (`types.ts:237` — 옛 판 문서는 열지 않는다) · Builder initial 1,736,105 B / 상한 1,740,000 (`adr201-bundle-gate.mjs:28`) — 여유 3,895 B                                                                                                                            | —                                                            | recipe 94 개를 첫 화면 번들에 넣을 자리가 없다                                     |

### 제약

- **Hard — 문서 스키마 · 명령 신설 0 (contract 92 유지)**: 블록 삽입이 문서에 남기는 것은 팔레트 · 패널이 지금 만드는 노드 · collection · state 변수 · interaction 뿐이다. 문서에 「블록」 이라는 종류 · 필드를 두지 않는다 (마이그레이션 코드 0 원칙 — 메모리 `feedback-no-document-migration-code-dev-stage`).
- **Hard — 한 블록 = History 한 step**: Undo 1회 뒤의 문서가 삽입 전과 같다 (블록이 만든 collection 포함). 거부되는 부분이 하나라도 있으면 아무것도 쓰지 않는다.
- **Hard — 손으로 한 것과 같은 문서**: 블록이 만든 노드 · 연결은 같은 동작 (팔레트 클릭 · 「필터 바 추가」 · 빠른 연결 …) 을 손으로 한 결과와 id 를 빼고 같다. 블록 전용 노드 모양을 만들지 않는다.
- **Hard — 재료는 팔레트 항목뿐**: recipe 의 type 은 `getPaletteItems()` 에 있는 것 (`libraryOnly` · `layoutOnly` 제외) 이고 목록은 등록표에서 읽는다 — 손으로 적은 허용 목록을 두지 않는다 (메모리 `user-non-developer-list-first-mental-model` 재발 기록).
- **Hard — 모양 값을 쓰지 않는다**: recipe 가 쓰는 style 은 컨테이너 배치 · 크기 · breakpoint 층뿐이고 값은 TokenRef 다. 색 · 글자 · 모서리 · 그림자 키는 정적 검사가 막는다.
- **Hard — 번들**: Builder initial ≤ 1,740,000 B (여유 3,895 B · ADR-328 이 같은 여유를 쓰는 중) · Preview · Publish Δ = 0 (블록은 Builder 저작 코드다). recipe 는 lazy chunk 다.
- **Hard — 연결 없는 컨트롤 금지**: FilterBar · Pagination · 열 메뉴 · overlay 를 여는 버튼 · 기간 고르기처럼 **다른 요소를 움직이는** 컨트롤은 그 연결과 함께만 블록에 든다. 연결을 지금 노드 표현으로 적을 수 없는 조합은 등록하지 않는다 (ReUI 식 「handler 미연결」 블록을 만들지 않는다).
- **Soft — 사용자의 생각 단위**: 블록 이름 · 분류는 「지표 카드 · 조회 화면 · 폼 · 상세」 같은 기능 단위다 (메모리 `user-non-developer-list-first-mental-model`). 주 고객은 대량 데이터의 정렬 · 차트 · 다중 조건 필터 조회 화면을 만든다 (메모리 `user-customer-profile-large-data-sort-chart-filter`) — 그 분류를 먼저 낸다. Builder 의 행은 디자인 표본이다 (메모리 `project-builder-data-rows-are-design-samples`).
- **Soft — 원본 template 은 자주 바뀐다**: 원본 라이브러리는 12,744 줄 생성 파일이고 contract 는 두 달 남짓에 92 까지 올랐다. 블록이 원본 안쪽 모양에 기대면 원본이 바뀔 때마다 깨진다.

## Alternatives Considered

### 대안 A: 블록 = 원본 정의 (library origin) — 삽입 = instance

- 설명: 블록마다 `lib:definition:origin-block-*` 와 template 을 라이브러리에 더하고 팔레트처럼 instance 하나를 놓는다. 블록을 고치면 놓인 instance 가 모두 따라온다 (Builder.io Symbol · WordPress synced pattern). 변형: 삽입할 때마다 프로젝트 정의 (Local component) 를 만들어 그 instance 를 놓는다.
- 위험: 기술(M — template 안 데이터 binding · 연결 필드를 원본이 실어야 한다) / 성능(M — Library page 가 블록 수만큼 는다 · 원본 변경이 `libraryDependents` 전체를 무효화) / 유지보수(**H** — 블록은 출발점이라 사용자가 곧바로 안쪽을 고친다. instance 의 안쪽 편집은 override 주소 (`InstanceAddress`) 로 쌓이거나 detach 가 첫 동작이 된다 · 블록 template 을 고치면 이미 놓인 화면이 예고 없이 바뀐다) / 마이그레이션(**H** — 블록 template 을 바꾸면 저장된 override 주소가 어긋난다 · 변환 코드를 둘 수 없다). 변형은 Local page 가 삽입 수만큼 는다 (ADR-311 권고 「모든 block 을 자동으로 linked definition 으로 만들지 않는다」 와 반대).

### 대안 B: 블록 = recipe — 기존 명령 열을 한 step 으로 재생

- 설명: 블록은 선언 하나다 — 팔레트 type 의 트리 · 내용 prop · 배치 · 데이터 (preset 이름) · 연결 (필터 · 페이지 · 열 · 열기). 삽입할 때 Builder 가 그 선언을 **사용자가 손으로 하는 동작과 같은 명령 열** (팔레트 삽입 · 안쪽 자리에 넣기 · 「필터 바 추가」 · 빠른 연결) 로 풀어 `sequence` 한 step 으로 실행한다. 놓인 뒤 문서에는 블록의 흔적이 없고, 안의 컴포넌트는 팔레트로 넣은 것과 같은 원본 instance 다. 연결형이 필요하면 놓은 뒤 「Create component」 를 쓴다.
- 위험: 기술(M — 복합 원본의 안쪽 자리 (slot · item) 에 넣는 단계가 원본마다 다르다 · collection 생성이 data store 를 거친다) / 성능(L — recipe 는 lazy chunk · 삽입은 노드 수에 비례) / 유지보수(M — recipe 94 개가 원본 template · binding 변경에 깨질 수 있다. 전 recipe 를 실제 라이브러리에 컴파일하는 게이트가 받는다) / 마이그레이션(L — 문서 0 · 되돌리기는 등록표와 탭을 지우는 것).

### 대안 C: 블록 = 저장된 스냅샷 (`CatalogClipboard` JSON) — 삽입 = 붙여넣기

- 설명: Builder 에서 손으로 만든 조합을 `copyNodes` 로 떠 JSON 으로 저장해 배포하고 `pasteNodes` 로 넣는다 (shadcn registry 의 「파일 통째 JSON」 과 같은 모양).
- 위험: 기술(L — 붙여넣기는 이미 있다) / 성능(M — 스냅샷은 크다. Library page 가 531 노드에 257 KB 였다 (ADR-282 기록) · 블록 94 개의 JSON 이 chunk 를 키운다) / 유지보수(**H** — 스냅샷은 그 순간의 원본 · contract 모양을 굳힌다. contract 가 오를 때마다 94 개를 다시 떠야 하고 (옛 판은 거부된다) 글자 · 표본 데이터 · 언어도 스냅샷에 굳는다) / 마이그레이션(M — 다시 뜨는 절차가 사람 손이다).
- 단, **사용자가 자기 프로젝트에서 저장하는 블록** 에는 이 모양이 맞다 (같은 contract · 사용자가 만든 내용) — 사용자 결정 5.

### 대안 D: AI 가 요청마다 조합을 만든다

- 설명: 블록 목록 없이 AI 패널이 「주문 조회 화면」 같은 요청을 `batch_design` 으로 만든다.
- 위험: 기술(**H** — 결과가 실행마다 다르다 · 연결 (필터 대상 · 페이지 · binding) 을 모델이 맞춰야 한다 · 로컬 모델 지연 (메모리 `project-ai-assistant-ollama-latency-rootcause` — 26.8 s) · 사용자는 Claude API 를 쓰지 않는다 (메모리 `user-claude-pro-plan-no-api`)) / 성능(M) / 유지보수(M) / 마이그레이션(L).

### Risk Threshold Check

| 대안 | HIGH+                       | 판정                                                  |
| ---- | --------------------------- | ----------------------------------------------------- |
| A    | 유지보수 H · 마이그레이션 H | 기각                                                  |
| B    | 없음 (기술 M · 유지보수 M)  | **채택**                                              |
| C    | 유지보수 H                  | 기각 (기본 블록) — 사용자 저장 블록의 모양으로만 사용 |
| D    | 기술 H                      | 기각 — AI 는 B 의 등록표를 **부르는** 쪽 (결정 10)    |

루프 1회 — B 가 HIGH 0 이라 추가 대안 불필요.

## Decision

**대안 B — 블록은 recipe 이고, 삽입은 기존 명령 열의 한 step 재생이다.** 위험 수용 근거: 두 M 은 모두 이미 있는 길 위에 있다 — 명령은 `insertNodes` · `sequence` · 기능 단위 명령 그대로이고, 안쪽 자리 문제는 손으로 넣을 때와 같은 검사 (`assertNestable` · `ownSlotContents`) 가 받는다. recipe 가 깨지는 위험은 전 recipe 컴파일 게이트 (G1) 가 pre-push 에서 막는다. 문서에 남는 것이 보통 노드뿐이라 되돌리기는 등록표와 탭을 지우면 끝난다.

1. **recipe 의 모양** — 블록 하나 = 안정 id · 분류 · 이름 · 검색어 · **트리** (노드마다 팔레트 type · 내용 prop · 언어별 글자 · 배치 · 자식 · 자식이 들어갈 안쪽 자리 이름) · **데이터** (이름 → DataTable preset) · **연결** (필터 대상 · 페이지 대상 · 열 메뉴 대상 · 데이터 묶기 · 여는 버튼). 형과 예는 [breakdown §3](design/329-component-blocks-recipe-insert-breakdown.md#3-recipe-모양).
2. **삽입 = 명령 열 한 step** — 컴파일러가 recipe 를 위에서 아래로 풀어 단계마다 기존 명령을 낸다: 노드는 팔레트와 같은 함수 (`catalogPaletteDefinitionId` · `catalogCreationProps`) 로 만든 `insertNodes`, 복합 원본의 안쪽은 그 원본이 받는 자리 (`NodeParent`) 에 넣는 `insertNodes`, 연결은 `setFilterBarTargets` · `setRowDisplay` · `insertTableColumns` · `catalogBindingCommand`. 전체를 `sequence` 로 묶어 History 한 항목 「Insert block: 이름」 이 된다. 블록 전용 명령 · 노드 필드는 없다.
3. **삽입 뒤 관계 = 사본** (사용자 결정 1 의 권고) — 문서는 블록에서 왔다는 것을 기억하지 않는다. 안의 컴포넌트는 팔레트로 넣은 것과 같은 원본 instance 라 원본을 고치면 따라온다. 블록 묶음 자체를 여러 곳에서 같이 고치고 싶으면 놓은 뒤 「Create component」 다 — 연결형은 Components (원본 · instance), 사본은 Blocks 로 이름이 갈린다.
4. **recipe 가 쓸 수 있는 것과 없는 것** — 쓸 수 있다: 팔레트 type · binding 이 받는 내용 prop · 컨테이너 배치와 크기 (TokenRef) · tablet · mobile 층 · 위 연결. 쓸 수 없다: 팔레트에 없는 type · 색 · 글자 · 모서리 값 · 연결 없는 컨트롤 · 원본 template 의 노드 id (안쪽 자리는 **이름** 으로 가리킨다 — slot 이름 · item 자리). 넷 다 정적 검사다.
5. **데이터** — 데이터가 든 블록은 preset 이름을 선언한다. 삽입 때 그 preset 의 collection 이 프로젝트에 있으면 (이름과 필드 구성이 같다) 그것을 쓰고, 없으면 같은 step 에서 만든다 (행은 `@composition/sample-data`). 표의 열과 binding 은 빠른 연결과 **같은 명령** 으로 만든다 — recipe 가 열을 하드코딩하지 않는다. 지표 카드처럼 값 몇 개만 보이는 블록은 글자 그대로 둔다 (디자인 표본). 실제 데이터로 바꾸는 것은 지금의 Data source 칸이다. 방식은 사용자 결정 2.
6. **글자** — 블록의 제목 · 라벨 · 표본 문구는 원본 template 의 `localizedProps` 와 같은 모양 (en 기본 + ko) 이고 삽입 때 site 언어의 글자가 노드에 쓰인다. 패널의 블록 이름 · 설명은 `messages/` 다.
7. **패널** — Components 패널에 탭 `Components | Blocks` (`PanelIconTabList`), 블록 분류마다 `Section`, 검색 · 최근 · 즐겨찾기 (블록 id 는 `block:` 머리로 컴포넌트와 갈린다). 삽입 자리는 팔레트와 같은 규칙 (`catalogInsertPlacement`) 이고 옮겨지면 같은 알림이다. 블록은 **페이지 content 안** 에 들어간다 — layout 정의를 편집 중일 때는 Slot 이 받는 블록만 켠다. 자리는 사용자 결정 3, 카드 그림은 사용자 결정 4.
8. **블록 목록 — 13 분류 94** (설계 목록, [breakdown §6](design/329-component-blocks-recipe-insert-breakdown.md#6-블록-목록--13-분류-94)): 지표 7 · 차트 카드 7 · 조회 화면 13 · 페이지 머리 5 · 폼 9 · 로그인 6 · 상세 6 · 상태 안내 7 · 대화 상자 7 · 탐색 7 · 일정 5 · 소개 페이지 10 · 상품 5. 등록 조건은 게이트 통과다 — Phase 0 대조에서 「지금 노드 표현으로 적을 수 없음」 으로 나온 블록은 사유와 함께 목록에서 뺀다 (반쯤 동작하는 블록을 내지 않는다). 순서는 업무 화면 7 분류 → 나머지 6 (사용자 결정 6).
9. **내 블록** — 선택한 요소를 「Save as block」 으로 저장해 Blocks 탭의 「My blocks」 에서 다시 넣는다. 모양은 대안 C (`copyNodes` 의 `CatalogClipboard` + 이름 · 분류 · contract 판) 이고 삽입은 `pasteNodes` 다. 저장 자리는 사용자 결정 5.
10. **AI 패널** — 도구 `insert_block` (블록 id · 자리) 하나를 더하고, 계획용 골격 `LAYOUT_TEMPLATES` 는 등록표에서 만든 요약 (분류 · 이름 · 구성) 으로 바꾼다. AI 는 조합을 지어내지 않고 검증된 블록을 고른다 (사용자 결정 7).
11. **경계** — 페이지 틀 (header · side nav · content 의 배치) 은 Layouts ([ADR-304](304-app-frame-layout-presets.md)) 다. 블록의 「탐색」 분류는 틀이 아니라 그 안에 놓는 조각 (header 막대의 내용 · side nav 의 구획) 이다. 페이지 시작 구성 (template = layout + 블록 여러 개) 은 ADR-311 의 사용자 결정 2 그대로 범위 밖이다. 새 컴포넌트 · 새 prop 은 만들지 않는다 — 조합에 컴포넌트가 모자라면 그 블록을 빼고 breakdown §13 에 적는다 (예: OTP 입력 · Kanban).
12. **ADR-311 과의 계약** — 블록의 안정 id 가 ADR-311 의 `assetId` 이고 등록표가 그 `block` 종류의 출처다. ADR-311 이 구현되면 recipe 를 읽기 전용 snapshot 에 컴파일해 카드 그림을 만든다 — 이 ADR 은 그 입력 (등록표 · 컴파일러의 순수 함수 부분) 을 준다.

기각 사유 — A: 블록은 고쳐 쓰는 출발점인데 instance 는 안쪽 편집을 override 로 쌓고, 블록 template 을 고치면 저장된 주소가 어긋난다. C: contract 가 오를 때마다 94 개를 다시 떠야 한다. D: 결과가 실행마다 다르고 연결을 모델이 맞춰야 한다. **블록 전용 노드 필드 (`blockId`)**: 사본에는 읽는 곳이 없고 contract 만 오른다. **새 컴포넌트로 조합을 대신하기 (예: StatCard 컴포넌트)**: 조합마다 컴포넌트가 늘고 D2 확장 (`d2Provenance`) 이 쌓인다 — 블록은 있는 컴포넌트의 조합이다.

> 구현 상세: [329-component-blocks-recipe-insert-breakdown.md](design/329-component-blocks-recipe-insert-breakdown.md)

### 사용자 결정 (7 건 — `/execute-adr` 가 닿을 때 묻는다)

1. **삽입 뒤 관계** (ADR-311 사용자 결정 1 을 여기서 확정) — (a) 사본. 안의 컴포넌트만 원본 instance, 묶음의 연결형은 「Create component」 **권고** / (b) 블록도 원본 instance (대안 A).
2. **데이터가 든 블록의 데이터** — (a) 표본 collection 을 같은 step 에서 만들고 같은 preset 은 다시 쓴다 **권고** / (b) 프로젝트에 collection 이 있으면 삽입 때 고른다 (없으면 (a)) / (c) 연결 없이 빈 표 · 빈 차트로 넣는다.
3. **Blocks 의 자리** — (a) Components 패널 안의 탭 `Components | Blocks` **권고** / (b) 왼쪽 rail 의 새 패널 / (c) Components 목록 맨 위의 Section 하나.
4. **블록 카드의 그림** — (a) 아이콘 + 이름 + 구성 요약 (「FilterBar · Table · Pagination」) 으로 먼저 내고 ADR-311 이 그림을 채운다 **권고** / (b) ADR-311 을 먼저 구현한 뒤 Blocks 를 낸다 / (c) 이 ADR 에서 블록 전용 축소 그림을 따로 만든다 (그림 생성기가 둘이 된다 — 권고하지 않음).
5. **내 블록의 저장 자리** — (a) 브라우저 저장소 + 파일 내보내기 · 가져오기 (contract 0 · 프로젝트를 넘어 쓴다 · 그 기기에만 있다) **권고** / (b) 프로젝트 문서의 새 항목 (프로젝트와 함께 움직인다 · contract +1) / (c) 이번 범위에서 뺀다. 어느 쪽이든 옛 contract 판의 저장 블록은 읽을 때 버린다 (변환 코드 0).
6. **분류 범위와 순서** — (a) 13 분류 전부, 업무 화면 7 분류 (지표 · 차트 카드 · 조회 화면 · 페이지 머리 · 폼 · 상세 · 상태 안내) 먼저 **권고** / (b) 업무 화면 7 분류만 / (c) 순서를 다르게.
7. **AI 패널 연동** — (a) `insert_block` 도구 + 계획 골격을 등록표로 **권고** / (b) 이번 범위에서 뺀다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                                                                   | 심각도 | 대응                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 복합 원본의 안쪽 자리 — recipe 가 Card · Dialog · Tabs · Form · Stepper instance 안에 자식을 넣는 단계가 원본마다 다르다 (`insertNodes` 의 `itemContentParent` `structure.ts:141` · `ownSlotContents` `materialize.ts:829` · `assertNestable` `context.ts:211`). 자리를 잘못 풀면 내용이 거부되거나 기본 slot 내용과 겹쳐 두 번 보인다 |  HIGH  | G1 — 전 recipe 를 실제 라이브러리에 컴파일해 검증 (`validation.ts`) 통과 · 대표 블록은 손 동작 열과 문서 동등 · 안쪽 자리는 이름으로만 (template id 금지 정적 검사) |
| R2  | 원본 · binding 이 바뀌면 recipe 가 조용히 깨진다 — 원본 라이브러리는 생성 파일 12,744 줄 (`document/generated/reusableOriginLibrary.ts`) 이고 contract 는 92 (`types.ts:237`), 팔레트 항목도 자주 바뀐다 (`paletteItems.ts:315`). 깨진 블록은 사용자가 눌러 보기 전까지 드러나지 않는다                                                |  HIGH  | G1 의 전 recipe 컴파일 테스트를 unit 스위트에 두어 pre-push 가 막는다 · 원복 RED (원본 slot 이름을 바꾸면 실패) · type · prop 은 등록표에서 대조                    |
| R3  | 한 step — collection 생성은 data store 를 거친다 (`catalogQuickConnectHost.ts:118 ~ :175` — 명령 목록을 `store.apply` 에 넘긴다). 블록의 노드 삽입이 그 step 에 같이 들어가지 못하면 Undo 가 둘로 갈리거나 collection 만 남는다                                                                                                        |  MED   | G0 — 「노드 삽입 + collection 생성 + 열 + binding」 한 step RED. 갈리면 빠른 연결의 명령 조립을 공용 함수로 뽑아 블록이 같은 길을 쓴다 (스키마 아님)                |
| R4  | 번들 — Builder 여유 3,895 B 를 ADR-328 이 같이 쓴다. 탭 · loader · 등록표 요약이 첫 화면에 든다                                                                                                                                                                                                                                        |  MED   | G2 — recipe · 컴파일러 · Blocks 탭 본문은 lazy chunk, 첫 화면 Δ 를 HEAD 와 대조 (일반 `vite build`). 넘으면 ADR-201 재승인 (사용자) 이 Phase 2 종료 조건            |
| R5  | 연결 없는 컨트롤 — 기간 고르기 · 보기 전환 · 검색 칸이 블록에 들었는데 아무것도 움직이지 않는다                                                                                                                                                                                                                                        |  MED   | 정적 검사 — recipe 의 「움직이는 컨트롤」 type 은 연결 선언이 있어야 등록된다 · Phase 0 대조표가 블록마다 연결 수단을 적는다                                        |
| R6  | 작성값이 rule 을 가린다 — recipe 가 쓴 style 이 원본 rule 변경을 막는다                                                                                                                                                                                                                                                                |  MED   | 정적 검사 — recipe 의 style 키는 컨테이너 배치 · 크기 집합 안, 값은 TokenRef                                                                                        |
| R7  | 블록 94 개의 글자 (en · ko) 와 표본 문구가 낡는다 · 분류가 손 표가 된다                                                                                                                                                                                                                                                                |  MED   | 글자는 recipe 옆 한 곳 · 누락 언어 정적 검사 · 분류 · 개수는 등록표에서 센다 (문서의 숫자는 G0 대조표가 정본)                                                       |
| R8  | 사용자가 블록을 연결형으로 기대한다 (한 곳을 고치면 다 바뀐다)                                                                                                                                                                                                                                                                         |  LOW   | 탭 설명 한 줄 · History 라벨 「Insert block」 · 연결형은 Components 라는 이름 구분                                                                                  |
| R9  | ADR-311 과 id · 등록표 계약이 어긋난다 (311 은 Proposed)                                                                                                                                                                                                                                                                               |  MED   | G5 — 등록표 → `assetId` · snapshot 컴파일 fixture. 311 리뷰 때 이 ADR 의 등록표 모양을 반영                                                                         |
| R10 | 내 블록이 contract 올림 뒤 읽히지 않는다 (변환 코드 0)                                                                                                                                                                                                                                                                                 |  MED   | 저장에 contract 판을 적고 다른 판은 목록에서 빼며 한 줄로 알린다 · 사용자 결정 5 에 명시                                                                            |
| R11 | 큰 블록 (조회 대시보드 — 지표 4 + 차트 + 필터 + 표 + 페이지) 삽입이 22 장 프로젝트에서 느리다                                                                                                                                                                                                                                          |  MED   | G3 — 같은 노드를 하나씩 넣은 합과 대조 (결정적 카운트 + taskMs 방향) · 블록 삽입이 더 크면 수리                                                                     |

## Gates

측정 조건 (대표성 · 불리한 경우 · 대조군 · 소비 경로 · oracle) 은 [breakdown §11](design/329-component-blocks-recipe-insert-breakdown.md#11-측정-조건-measurement-validity-1).

| Gate | 시점         | 통과 조건                                                                                                                                                                                                                                                                                                                     | 실패 시 대안                                                                               |
| ---- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| G0   | Phase 0 종료 | 조합 대조표 — 블록 94 마다 type 이 팔레트에 있는지 · 중첩 (`assertNestable`) · 안쪽 자리 이름 · 연결 수단 · 데이터 preset 을 실제 코드로 대조해 「가능 · 조건부 · 불가 (사유)」 로 확정 · 한 step RED (R3) · 번들 기준선 · 사용자 결정 1 ~ 7                                                                                  | 불가 블록은 목록에서 뺀다 (§13 기록) · 한 step 이 갈리면 공용 조립 함수가 Phase 1 선행     |
| G1   | Phase 1      | unit — recipe 형 · 컴파일러 · 정적 검사 4 (팔레트 type · style 키 · 연결 없는 컨트롤 · template id) · **등록된 전 recipe** 가 실제 라이브러리에서 컴파일 · 검증 통과 · 한 step · Undo 뒤 문서 동일 · 대표 3 (지표 4칸 · 필터 + 표 + 페이지 · 세로 폼) 이 손 동작 열과 문서 동등 · 원복 RED (R1 slot 이름 · R2 원본 변경 각 1) | 결함 수리 후 재실행                                                                        |
| G2   | Phase 2      | Blocks 탭 — lazy 로드 · 검색 · 최근 · 즐겨찾기 · 삽입 자리 (선택 · 조상 · content · layout 편집 · 정의 편집 · 받지 않는 부모 · Library 잠금) · 옮김 알림 · 번들 첫 화면 Δ ≤ 여유 · Preview Δ 0 · live (5174+) 대표 3 삽입 → Undo → Redo · 콘솔 0                                                                              | 번들 초과는 사용자 재승인 또는 첫 화면 코드 축소                                           |
| G3   | Phase 3      | 업무 화면 7 분류 등록 (G0 가능 블록 전부) · browser parity — 분류마다 대표 1 을 Canvas 와 Preview (1920 · 768 · 390) 에서 상자 위치 · 크기 대조 (oracle = 실제 브라우저 `getBoundingClientRect`) · 연결 동작 live (필터가 표 · 차트를 좁힘 · 페이지 이동 · 대화 상자 열림) · 삽입 비용 대조 (R11)                             | 한쪽 consumer 만 고치지 않는다 — rule · 엔진에서 수리 · 블록이 원인이면 recipe 수리 · 제외 |
| G4   | Phase 4      | 나머지 6 분류 등록 · 분류마다 대표 1 parity · live                                                                                                                                                                                                                                                                            | 위와 같음                                                                                  |
| G5   | Phase 5 종료 | 내 블록 (결정 5 대로) 저장 → 다른 프로젝트 삽입 → contract 다른 판 버림 · AI `insert_block` (결정 7) · ADR-311 계약 fixture (R9) · 종결 live — 새 프로젝트에서 「조회 대시보드」 를 블록만으로 조립 → 데이터 원본 교체 → Preview 동작 · `### Live Exercise` 기록                                                              | 결함 수리 후 재실행                                                                        |
| G6   | 판독         | phase 당 판독 1 + 수리 검증 1, HIGH 0 — 실행자 종결 선언 (`.claude/rules/review-loop-closure.md`)                                                                                                                                                                                                                             | HIGH 는 수리, production 재현 없는 지적은 LOW deferred                                     |

### Live Exercise

(Implemented 승격 시 기재)

## Consequences

### Positive

- 조회 화면 하나 (필터 + 표 + 페이지, 데이터가 연결된 채) 가 클릭 한 번이다 — 지금은 팔레트 클릭과 패널 연결 여러 걸음이다.
- 블록이 만든 문서가 손으로 만든 것과 같아서 Canvas · Design 패널 · Interactions · Code 보기 · Preview · Publish 가 그대로 받는다. 새로 배울 편집 방식이 없다.
- 문서 계약이 그대로다 (contract 92) — 블록을 지워도 이미 놓은 화면은 남는다.
- 전 recipe 컴파일 게이트가 원본 · binding 변경이 조합을 깨는지를 미리 알려 준다 — 팔레트 컴포넌트의 조합 회귀 검사가 생긴다.
- AI 패널이 검증된 조합을 부를 수 있다.

### Negative

- recipe 94 개와 글자 (en · ko) 가 유지 대상이다. 원본 slot 이름 · prop 을 바꾸는 작업은 블록 게이트도 통과해야 한다.
- 블록은 사본이라 「블록을 고치면 놓인 곳이 다 바뀐다」 가 없다. 그 요구는 「Create component」 로 받는다 — 두 개념을 사용자가 구분해야 한다.
- 데이터가 든 블록은 프로젝트에 표본 collection 을 만든다 (결정 2 (a)) — 실제 데이터로 바꾸지 않으면 표본이 남는다.
- 카드 그림은 ADR-311 전까지 구성 요약 글자다 (결정 4 (a)) — 그림 없이 고르는 기간이 있다.
- 조합에 컴포넌트가 모자란 레퍼런스 블록 (OTP · Kanban · 채팅 · 지도 …) 은 이 ADR 로 생기지 않는다.
- 내 블록은 contract 가 오르면 버려진다 (결정 5 — 개발 단계의 변환 코드 0 원칙).
