# ADR-353 breakdown — Publish 는 문서가 쓰는 것만 받는다

> 본문: [ADR-353](../completed/353-publish-document-scoped-install.md). 코드 위치와 수치는 `576e90ae1a` 기준이다. 경로 약어 — `C/` = `packages/shared/src/catalog/`, `S/` = `packages/shared/src/`, `P/` = `apps/publish/src/`.

## 1. 통합 기록

사용자 결정 2026-12-25: 「1번 (정의를 문서가 쓰는 것만) 은 3번 (runtime 분해) ADR 에 합친다」. 통합은 결정 지점이므로 네 질문의 답을 남긴다.

| 질문               | 답                                                                                                                                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| base / 응용        | 둘 다 같은 장치 (필요 집합 · 등록부) 위의 평면이다. 장치가 base, 평면 (정의 · DOM 구현 · type 기능 · 데이터 · CSS) 이 응용이다. 그래서 Phase 1 이 장치, Phase 2 이후가 평면이다                                       |
| schema 직교성      | 문서 형식 · 저장 형식 · library contract 변경 0. 새 schema 는 빌드 산출물 (의존 표 · 묶음) 뿐이고 저장소 · 프로젝트 파일에 들어가지 않는다                                                                            |
| 선행 ADR 전제      | ADR-912 (rule 표 구조 불변) · ADR-345 (기본·set library의 정의·template·binding id 집합 일치) · ADR-332 (실행 중 대화상자는 원본 template 노드) · ADR-248 (Preview · Publish 는 같은 shared runtime) 을 뒤집지 않는다 |
| 판독에 미루지 않기 | 위 세 답을 이 표로 고정한 뒤 리뷰에 들어간다                                                                                                                                                                          |

## 2. 현재 구조

### 2.1 Publish 부팅 순서

1. `P/main.tsx` → `App` 의 effect 가 `?project=` 를 읽고, 없으면 `/manifest.json` 을 `load` 한다. 파일 선택 · drop 도 같은 `load` 다.
2. **문서보다 먼저** `prepareDesignSystemLibrary()` 와 `loadThemeLadders()` (`P/App.tsx:219`).
3. 프로젝트 파일 읽기 (`P/catalogProject.ts`) → `readCatalogProjectContent` (`C/runtime/exchange.ts:144`) → `createCatalogGraph` (검증).
4. `createPublishedSession` (`P/catalogSession.ts`) → `session.receive(CATALOG_SNAPSHOT)`. receiver 가 `createCatalogGraph` 를 한 번 더 부른다 (`C/preview/receiver.ts:130`).
5. 저장형 set 이 있으면 `receiveDesignSystem` → 두 번째 library.
6. session 은 보이는 page 만 완성하고 나머지는 shell 로 둔다 (`stagedLoad.firstPage`, `C/runtime/catalogPreviewSession.ts:7657`). 다른 page 는 `navigate` (`:1164`) 때 채운다. 단, 프레임 크기가 내용에 달린 page 는 shell 이 될 수 없어 부팅 때 전부 해석한다 (`C/runtime/compositionRoot.ts:8681` · `:4734` — 리뷰 확인: 둘째 page 의 높이가 `fit-content` 면 그 page 의 Gantt 투영이 첫 화면 전에 실행된다).

### 2.2 library

- 사슬: `prepareDesignSystemLibrary` (`C/designSystem/library.ts:105`) → `codeCatalogLibraryInputs` (`C/document/codeCatalogLibrary.ts:1090`) → `catalogLibraryFromInputs` (`:1218`, 입력 JSON 전체의 SHA-256 이 revision) → `buildCatalogLibrary` (`C/document/library.ts`).
- 입력은 JSON 으로 나타낼 수 있는 자료다 (revision 이 `JSON` 의 digest).
- 문서는 library 의 revision 을 기록하지 않는다 — `libraryContractVersion` (109) 만 적는다. 범위로 만든 library 의 revision 이 달라도 문서 검증과 부딪히지 않는다.
- `buildCatalogLibrary` 는 닫힘을 강제한다: template → 정의 (`library.ts:347`), 자식 template (`:410`), part rule 의 자식 (`:566`).
- `registeredCatalogTypes()` (`C/document/ruleDefinition.ts:959`) 는 호출 때 계산하는 함수다 (rule 표 key ∪ primitive).

### 2.3 정의 사이의 암묵 의존 (찾은 만큼 — 전수는 Phase 0)

| 읽는 쪽                                  | 읽히는 쪽                                                               | 위치                                                 |
| ---------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------- |
| library 입력 전체                        | Table · Gantt template (무조건)                                         | `codeCatalogLibrary.ts` 의 template 조회             |
| part rule                                | 자식 정의의 accepts · choices                                           | `codeCatalogLibrary.ts:771-854` (없으면 버림 `:802`) |
| 다른 RAC type 으로 그리는 type           | 그 type 의 rule (TextArea → TextField)                                  | `rulePartRules.ts:934` `domStyleRuleType`            |
| Disclosure                               | Button                                                                  | `rulePartRules.ts:1491`                              |
| form label 규칙                          | `CATALOG_FORM_FIELDS` 전부                                              | `rulePartRules.ts:2079`                              |
| Tab ↔ TabList · Breadcrumbs → Breadcrumb | 서로                                                                    | `manualBoxRules.ts`                                  |
| MenuItem template                        | ListBoxItem 의 selection · check                                        | `selectionItemTemplates.ts`                          |
| rule 표 뒤 대입                          | CascaderItem ← MenuItem · LinkButton ← Button · RangeSlider ← Slider 등 | `componentRulesTable.ts:18083` 이하                  |
| 표 전체 뒤처리                           | 표 전체                                                                 | `componentRulesTable.ts:18357` · `:18360`            |
| `withOriginSpacing`                      | 표 전체 순회                                                            | `originSpacing.ts:39`                                |

### 2.4 library 밖에서 표를 직접 읽는 렌더 경로

`C/runtime/compositionRoot.ts:6201` · `C/runtime/libraryVisual.ts:278` · `C/runtime/presence.ts:748` 이 `activeComponentRulesTable()` (`C/designSystem/active.ts:56`) 을, `C/runtime/domBinding.runtime.ts:3868` 이 `getPrimitiveBinding` 을 부른다. 활성 표 accessor 와 binding accessor 가 등록부로 바꿀 이음매다.

모듈 수준에서 전체를 파생하는 상수: `PRIMITIVE_BINDINGS` (`C/bindings/index.ts:385`) · `componentCatalog` (`C/componentCatalog.ts`) · `CAPABILITY_REGISTRY` (`S/interactions/capabilityRegistry.ts`).

### 2.5 DOM 구현

- 정적 대응표는 넷이고 context 표가 하나 더 있다 (Phase 0 에서 고침 — §10.10): `INTERNAL_RENDERERS` 37 (`C/runtime/domRegistry.runtime.ts:75`) · `CATALOG_RAC_COMPONENTS` 41 (`C/runtime/domBinding.runtime.ts:5374`) · `DELEGATED` 96 (`C/runtime/delegatedDom.runtime.ts:2337`) · `bindings` 58 (`domBinding.runtime.ts:1624`) · type 이름 → RAC context 인 `RAC_NATIVE_SLOT_CONTEXTS` 47 (`C/runtime/racSlotScope.tsx:29`).
- `import * as RAC from "react-aria-components"` 는 네 파일이다: `domBinding.runtime.ts:144` · `domBinding.base.ts:4` · `domBinding.components.tsx:9` · `racSlotScope.tsx:13`. root specifier 의 named import 도 30 파일에 있다. `delegatedDom.runtime.ts` 는 RAC 하위 경로 약 25 개를 정적으로 import 한다.
- 이미 `lazy` 인 것: 간트 부품 (`domBinding.runtime.ts:583` 이하) · 간트 편집기 · DnD · Virtualizer (`domBinding.runtime.ts:7988-8010`) · 열 필터 (`columnFilterLoader.ts:7`) · EventCalendar · FilterBar (`delegatedDom.runtime.ts:1107` 이하) · SideNav (`sideNav.lazy`). 기다리는 동안 `null` 또는 기존 요소를 그린다.

### 2.6 컴포넌트 전용 로직 (등록부 없음)

| 파일 (줄 수)                       | 형태                                                                                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `compositionRoot.ts` (11,819)      | 전용 함수를 모든 record 에 직접 호출 (`:5610` navigationMenu · carousel · otp, `:2213` resizable · stepList · timeline · waterfall) · type 문자열 비교 · `TABLE_PART_TYPES` Set |
| `presence.ts` (7,056)              | timeline · cascader · stepList · resizable · sideNav 를 정적 import (`:29-86`)                                                                                                  |
| `resolver.ts` (6,887)              | gantt · carousel · filterBar · cascader · table 계열을 정적 import (`:13-35`)                                                                                                   |
| `catalogPreviewSession.ts` (8,298) | 표 controller 를 생성자에서 무조건 생성 (`:837`) · `ruleId === "Table"` (`:2526`) 등 분기 · eventCalendarSource · resizable · cascaderLevels 정적 import                        |

전용 모듈 (이름으로 가른 것, raw): `catalogTableController` 36 kB · `cascader` 12 · `tableColumns` 11 · `carousel.components` 9 · `imageCropper.components` 9 · `navigationMenu.components` 7 등 runtime 폴더 합 244 kB. 큰 core 파일 안에 섞인 몫은 Phase 0 에서 갈랐다 (§10.13) — 위 표는 일부이고, 전용 모듈은 115 개 · core 다섯 파일이 그것을 부르는 묶음은 461 개 · core 안에 직접 든 type 문자열 비교는 801 자리다. `presence.ts` 는 파일 전체가 여러 type 의 전용 로직이다.

### 2.7 데이터 엔진

`S/collections/` 를 정적으로 읽는 runtime 파일: `compositionRoot` · `catalogPreviewSession` · `resolver` · `graph` · `dataBinding` · `catalogData` · `catalogTableController` · `tableStateQuery`. 바인딩이 없어도 실행되는 것: `sessionNow` · `resolveScheduleTimeZone` · `sharedDefinitionSources` (빈 배열이라도). formula 엔진은 이미 lazy 다.

### 2.8 실행 중에 만드는 UI

| 자리                                                                                                  | 만드는 것                                                | 형태                                                              |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------- |
| 열 · 행 메뉴 · 칸 편집                                                                                | Popover · Menu · MenuItem · ActionButton                 | 원본 template (`C/document/tableActionOrigins.ts`)                |
| 열 필터                                                                                               | Popover · Dialog · TextField · Select · ListBox · Button | 원본 template (`columnFilterOrigins.ts`)                          |
| 필터 메뉴 · builder                                                                                   | Popover · Menu · Dialog                                  | 원본 template (`filterMenuOrigins.ts`)                            |
| 간트 편집 · 추가 · 일정 편집                                                                          | Modal 계열 · 필드                                        | 원본 template (`ganttDialogOrigins.ts` · `eventEditorOrigins.ts`) |
| Toast                                                                                                 | RAC Toast 또는 프로젝트가 고른 컴포넌트                  | 첫 toast 때 lazy (`S/components/Toast.tsx`)                       |
| Breadcrumbs 접힘 메뉴 · 간트 막대 Tooltip · 칸 출처 popover · 더 읽기 ProgressCircle · 토큰 제안 Menu | RAC 직접 생성 (노드 아님)                                | `C/runtime/*.components.tsx`                                      |

「원본 template」 행의 UI 는 실행 코드가 새로 만드는 것이 아니라 주인 원본 (Table · Gantt · EventCalendar · FilterBar) 의 template 에 달린 자식 자리다 — 주인을 참조하면 명시 참조 닫힘으로 따라온다. 전수 (원본을 여는 코드 16 · RAC 직접 생성 29) 와 따로 선언해야 하는 자리는 §10.11.

### 2.9 로드 뒤의 구조 변화

Publish 문서는 로드 뒤 바뀌지 않는다 (편집 명령 · History · Autosave 모듈이 Publish 의 정적 import 그래프에 없다). 바뀌는 것은 보이는 page (hash 이동) 와 breakpoint (root 재생성) 뿐이다.

### 2.10 검증이 library 에서 읽는 것 (찾은 만큼 — 전수는 Phase 0)

| 검사                     | 읽는 것                                                                                                                            | 위치                                                        |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| override 의 대상 정의    | `library.definitions` — 없으면 `DANGLING_DEFINITION`                                                                               | `C/document/graph.ts:2148`                                  |
| 값의 token 참조          | `library.tokens` — 없으면 `DANGLING_TOKEN`                                                                                         | `graph.ts:2521-2526`                                        |
| 규칙의 When              | `library.execution.triggerIds` — 없으면 `UNKNOWN_TRIGGER_ID`                                                                       | `graph.ts:2222`                                             |
| project 정의의 binding   | `library.execution.bindingIds` — 없으면 `UNKNOWN_BINDING_ID`                                                                       | `graph.ts:2144`                                             |
| 규칙의 Do 종류 · 대상    | `library.execution.actionOpCodes` · `capabilityIds` — 없으면 `UNKNOWN_ACTION_OPCODE` · `UNKNOWN_CAPABILITY_ID` (Phase 0 에서 더함) | `graph.ts:2230` · `:2239`                                   |
| 저장형 디자인 시스템 set | S2 표 전체 (`DEFAULT_TABLE` · `ruleShape()`) — 검사가 표 조립보다 먼저다                                                           | `C/designSystem/validate.ts:67` · `:131` · `hydrate.ts:158` |

- rule token은 정의·part rule을 만들면서 생긴다 (`C/document/codeCatalogLibrary.ts:147–160`, `ruleDefinition.ts:156–178`). 뒤에 `addLibraryTokenScale`이 공통 scale을 더한다 (`codeCatalogLibrary.ts:1204`). 문서는 S2의 token을 id로 직접 가리킬 수 있다 (`adr298TokenScale.test.ts:91–122`).
- 교체 행은 길이 식도 바꾼다. shadcn Badge의 `minHeight`·`paddingY` (`C/designSystem/shadcn/rules.ts:117–137`)에서 S2에 없는 token이 생긴다. `catalogLibraryIdentityChange`가 set 간에 비교하는 것은 정의·template·binding id다 (`C/document/library.ts:666–681`). 각 library의 revision에는 token과 그 순서도 들어간다 (`codeCatalogLibrary.ts:1230–1243`).
- 실행 어휘는 등록된 컴포넌트 전부의 `CAPABILITY_REGISTRY` 에서 모은다 (`C/document/executionVocabulary.ts:49-69`).
- 거절된 set 은 기록만 하고 기본 set 으로 남는다 (`C/runtime/catalogPreviewSession.ts:1087-1092`).

### 2.11 범위를 모르는 캐시와 고정 지점

- 준비한 library 의 캐시 키는 set 의 `id@revision` 이다 (`C/designSystem/library.ts:34-46` · `:105-132`, 키 `C/designSystem/active.ts:21`). 활성 표에서 파생한 값의 memo (`active.ts:69-80` `derivedFromActiveSet`) 와 set hydrate 캐시 (`hydrate.ts:154`) 도 같은 키다.
- receiver 는 생성자에서 받은 library 로 graph 를 만든다 (`C/preview/receiver.ts:60` · `:130`). session 의 root 는 그 runtime 을 쓴다 (`catalogPreviewSession.ts:7641-7645`).
- `graph.replaceCodeLibrary` 는 id 집합이 달라지는 교체를 `LIBRARY_IDENTITY_CHANGED` 로 거절한다 (`graph.ts:951`).
- 파일을 여는 중 오류가 나도 같은 탭에서 다른 파일을 고를 수 있다 (`P/App.tsx:293–305,327–333`). 이전 파일의 설치 결과는 남을 수 있다.
- `fill`이 실패하면 변경을 원복하고 해당 revision에 실패를 표시한다 (`C/runtime/compositionRoot.ts:5281–5286`). 일반 대기 목록과 `hasPendingFill`은 실패한 root를 제외한다 (`:4770–4793`). 그래서 해당 root만 남으면 `catalogPreviewSession.ts:1207`에서 `fillShown`이 끝난다.

### 2.12 CSS

- 컴포넌트 CSS 는 진입의 한 장이다 (`S/components/styles/index.css`). import 순서가 같은 layer 안의 우선순위다 — `Content.css` (`:127`) 다음에 `generated/Description.css` (`:139`).
- 저장형 set 으로 바꿀 때는 그 정적 시트 한 장을 끄고 set 의 CSS 를 그 자리에 넣는다 (`C/runtime/designSystemCss.dom.ts` 의 `staticComponentsBundleSheet` — 첫 규칙이 layer 순서 선언인 시트 하나 · `applyDesignSystemCss`). set 의 CSS 는 Builder 가 만든 한 문자열이고 (ADR-345 결정 5 — 최종 표 전체의 생성 sheet 한 묶음이 기본 생성 sheet 를 대체한다) Publish 에는 생성기가 없다 (ADR-345 G4 · `scripts/codex/design-system-bundle-gate.mjs`).
- 배포 빌드는 lazy JS 의 modulepreload 를 끄고 CSS 는 유지한다 (`apps/builder/vite.shared.ts:58-70`). Vite 8.3.8 의 preload 는 실패한 CSS 주소도 받은 것으로 기억한다.

### 2.13 이동과 Do 목록

- Do 목록은 순서대로 실행되고, `settled` 를 돌려준 Do 뒤의 Do 는 그것이 끝난 뒤 실행된다 (`S/interactions/dispatcher.ts:773-787` — 지금 `callEndpoint` · 업무 동작이 쓴다).
- `navigate` Do 는 이동을 부르고 바로 성공을 돌려준다 (`dispatcher.ts:1009-1013`). 호출부는 이동의 결과를 받지 않는다 (`C/runtime/catalogPreviewInteractions.ts:1238-1244`).
- Publish 는 snapshot 을 받은 뒤 파일의 선택 페이지로 (`P/catalogSession.ts:59-62`), 이어서 hash 경로로 (`P/App.tsx:98-100`) 다시 이동한다.

## 3. 설계

### 3.1 용어

- **필요 집합**: 문서의 library 참조와 기능 사용에서 출발해 의존 표를 따라 닫은 type · 기능 집합과 그것이 가리키는 묶음.
- **묶음**: 빌드가 낸 정적 파일. 자료 묶음 (rule 행 · origin template) 과 코드 묶음 (binding · DOM 구현 · type 기능 · 데이터 엔진) 이 있다.
- **등록부**는 탭에서 받은 모듈을 보관한다. 각 파일의 필요 집합은 그 파일에서 활성화할 코드와 원본 선언을 결정한다. 전체 설치와 범위 설치가 같은 조회 함수를 쓴다.
- **의존 표**: 빌드가 만든 `type · 기능 → 필요한 type · 묶음` 표. core 에 실린다.
- **검증 목록**은 기본 S2 전체 library의 token과 실행 어휘 (When·Do·opcode), binding id다. 빌드가 core에 싣는다. 저장형 set의 렌더링에 쓸 token은 §3.7에서 별도로 구한다.
- **범위 키**: 필요 집합의 식별자 (전체는 고정 값). 준비한 library 와 파생값 캐시의 키에 set 키와 함께 들어간다.

### 3.2 새 부팅 순서 (Publish)

1. 진입이 프로젝트 파일 요청을 JS 와 나란히 시작한다.
2. core 가 파일을 JSON 으로 읽고 형식 · version · contract version 을 본다 (library 없이 가능한 검사).
3. 문서의 참조·기능에서 필요 집합을 계산한다 (§3.3). 현재 문서에서 사용할 코드가 선언한 원본까지 포함한다. 이름은 닫힌 대응표의 key로만 쓰고, 표에 없는 이름의 거절은 검증에 맡긴다.
4. 필요 집합의 묶음 (정의 · 실행 코드 — 문서 전체) 을 한꺼번에 요청해 설치한다. 파일에 저장형 set 이 있으면 S2 rule 행 전체 (검사 기준 — 3.7) 를 함께 받는다.
5. 기본 library를 현재 범위의 정의와 S2 검증 목록 전체로 만든다. 현재 문서의 원본 선언을 검사하고 원본 문서를 검증한다. 동봉된 set이 있으면 §3.7에 따라 같은 범위로 미리 준비한다. session이 기본 library로 snapshot을 검증한 뒤 준비한 set을 적용하고 첫 화면을 그린다.
6. 첫 화면 뒤 한가할 때, 이미 `lazy` 인 자리 (2.5) 중 필요 집합에 든 것을 미리 받는다.

4·5에서 설치·library 생성·선언 확인·문서 검증이 실패하면 §3.8 (가)를 따른다. 저장형 자체의 거절은 §3.7의 기존 처리를 유지한다.

### 3.3 필요 집합의 출발점과 의존 표의 출처

출발점은 문서에서 읽는다.

| 출발점       | 읽는 것                                                                                                                                                                                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| library 참조 | 노드의 정의 · override 의 대상 정의 · 원본 template · project 정의 (사용자 컴포넌트) 의 `bindingId` (project 정의에 `ruleId` 는 없다 — rule 은 `bindingId → type` 대응으로 읽는다, §10.6) · 프로젝트의 `toastShapeId` 가 가리키는 정의 (page 노드에서 닿지 않을 수 있다 — §10.11) |
| 기능 사용    | 노드 binding · collection · endpoint · 보기 · 계산 식 · 일정 · 규칙의 Do 종류 (안쪽 Do 포함 — `catalogActionsDeep`). 데이터 엔진 · 제출기처럼 type 과 무관한 실행 코드의 필요가 여기서 나온다                                                                                     |

token 과 실행 어휘는 출발점이 아니다. 검증 목록이 전체라 (3.5) 따라갈 것이 없다.

의존 표의 출처:

| 출처                         | 얻는 방법                                                                                                                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| library 안의 명시 참조       | 전체 library 를 만든 뒤 template → 정의 · 자식 template · part rule 자식을 따라간다 (`buildCatalogLibrary` 가 강제하는 그 닫힘)                                                                                                                                           |
| 정의를 만드는 중의 암묵 읽기 | 빌드 때 rule 표 · binding · catalog 조회에 기록을 걸고 type 하나씩 정의를 만들어 읽은 type 을 모은다 (2.3 의 자리들). rule 표는 활성 set 의 표를 기록 Proxy 로 바꿔 잡힌다. binding 은 상수 `componentCatalog` 를 직접 읽으므로 그것을 accessor 로 바꾼 뒤에 건다 (§10.5) |
| 실행 중에 만드는 UI          | 원본 template 은 여는 코드가 등록할 때 선언한 목록에서 (3.4). RAC 직접 생성 (2.8 마지막 줄) 은 그 코드 모듈의 import 로 잡힌다                                                                                                                                            |
| 실행 코드                    | type → 코드 묶음, 기능 → 코드 묶음 대응 (DOM 구현 · type 기능 · 조회 엔진 · 제출기) 을 등록 선언에서 생성                                                                                                                                                                 |

추적이 놓치는 읽기 (상수 직접 import 등) 는 G1 이 type 단독 · 무작위 조합 대조로 잡는다. 놓친 것이 나오면 그 읽기를 accessor 뒤로 옮긴다 — 표에 손으로 한 줄을 더하지 않는다.

### 3.4 등록부 계약

- `install(묶음)`은 같은 모듈을 여러 번 받아도 한 번만 등록한다. 탭의 모듈은 누적되며 설치 순서와 파일을 연 순서가 결과를 바꾸지 않는다.
- 조회는 동기다. 설치되지 않은 것을 조회하면 실패를 알린다 (조용히 `undefined` 로 그리지 않는다). 복구가 켜져 있으면 3.8 로 간다.
- 기여 순서가 결과에 닿는 자리 (예: `compositionRoot.ts:2213` 의 spread 순서) 는 현재 문서에 활성화한 기여만 core의 고정 순서로 호출한다.
- 전체 설치 모듈은 진입에서 import 하는 부수 효과 모듈이다 (`packages/rendering/src/icons/lucideIcons.ts` 와 같은 자리). `sideEffects` 선언에 올린다.
- 등록부마다 「전체 설치 = 지금 동작」 을 먼저 맞춘 뒤 범위를 좁힌다.
- **library는 `(set, 필요 집합)`으로 만든다.** 정의·template·binding 조회와 실행용 파생값은 해당 문서의 범위를 따른다. 검증과 set별 token 생성이 읽는 전체 입력은 §3.5·§3.7을 따른다.
- **준비 캐시 키는 set 키와 범위 키를 합친다.** `C/designSystem/library.ts`의 `prepared`·`pending`과 `C/designSystem/active.ts`의 `derivedFromActiveSet`에 적용한다. 활성 범위의 코드가 추가되면 관련 실행용 파생값을 갱신한다. 실행 중 library는 고정한다.
- **원본 검사의 단위는 이번 문서다.** 실행 중 원본을 여는 코드는 자기 선언에 있는 원본만 열 수 있다 (G3). 빌드 때 코드별 선언을 의존 표에 실어, 아직 받지 않은 lazy 모듈과 선택 Phase의 다른 페이지도 검사할 수 있게 한다.

각 파일을 열 때 다음 순서로 검사한다.

1. §3.3의 모든 출발점에서 문서 전체의 type·기능을 따라 코드와 원본의 의존을 끝까지 수집한다. 원본이 추가로 쓰는 type도 포함한다. 파일에 임의로 적은 모듈 이름은 허용하지 않는다.
2. 그 코드들의 선언을 합쳐 필수 원본을 정한다. 이전 파일·중단된 로드·미리 받기·전체 설치로 이미 들어온 다른 코드의 선언은 제외한다. 같은 파일로 묶여 내려온 코드에도 이 규칙을 적용한다. 모듈을 재사용할 때도 활성 여부는 새로 계산한다.
3. 현재 library에 각 필수 원본의 정의와 template이 있는지 확인한다. 누락되면 §3.8 (가)다. 검사 대상을 library에 남은 원본과 교집합으로 줄이면 실제 누락이 가려진다. 실패한 시도의 활성 집합은 다음 파일에 넘기지 않는다.

### 3.5 평면별 설계

**정의 (rule 행 · origin template · binding · part rule)**

- `activeComponentRulesTable()`·`getPrimitiveBinding`·원본 조회는 현재 문서의 범위로 등록부를 읽는다. 저장형을 검사하고 token을 모을 때는 §3.7의 전체 표를 사용한다.
- rule 표 파일은 그대로 둔다. Publish 빌드의 생성 단계가 type 별 행 묶음을 낸다. **행은 저장형이다.** 평가된 표에는 기기별 길이 식이 getter 로 들어 있어 (`packages/rendering/src/tokens/ruleLength.ts:330` — 표 끝의 `defineRuleLengthForms`, `componentRulesTable.ts:18357`) JSON 으로 왕복하면 숫자 하나로 굳는다 (리뷰 확인: Button M 의 `paddingX` 가 16 만 남는다). 묶음은 식을 식으로 싣고, 설치는 저장형 set 과 같은 걸음 (`C/designSystem/hydrate.ts:177-191` — 복원 → 길이 식 → control 여백 → 파생 사본) 을 밟는다. 저장형으로 나타낼 수 없는 값을 가진 행은 Phase 0 에서 찾아 그 행만 코드 모듈로 낸다.
- origin template 은 생성 파일 (`C/document/generated/reusableOriginLibrary.ts`) 이므로 생성기가 type 별 묶음을 함께 낸다.
- binding 은 이미 type 별 파일이다. `C/bindings/index.ts` 의 정적 표를 등록부 설치로 바꾼다.
- library 를 만드는 코드 (`codeCatalogLibraryInputs` 이하) 는 core 에 남고 받은 필요 집합만 돈다 (3.4). `componentCatalog` · `CAPABILITY_REGISTRY` 는 설치된 binding 에서 파생한다 (모듈 로드 시점 파생 → 설치 뒤 파생) — 실행용이다.
- **파일과 snapshot을 검증하는 기준은 기본 S2다.** 빌드에서 기존 S2 전체 library의 token 항목과 순서, 실행 어휘, binding id를 보존한다. 기본 library는 정의를 줄여도 이 목록 전체를 쓴다. 실행 어휘와 binding id는 저장형에도 같다. set을 적용할 때는 §3.7의 token을 사용하고, 파일 검증의 수용·거절 기준은 바꾸지 않는다.

**DOM 구현**

- 대응표 넷과 context 표 (§2.5) 를 설치로 채우는 표로 바꾸고, 구현을 **family** (한 type 군의 DOM 구현 모듈 — `C/runtime/dom/<family>.ts`) 단위로 받는다. core 는 family 를 import 하지 않고 key 표로 「구현 없음」 과 「미설치」 를 가른다. 처음에는 `type → loader` 로 적었다 — 한 구현을 여러 type 이 쓰는 자리가 많아 단위를 family 로 고쳤다 (Phase 2 — §12.6).
- core 의 렌더 함수가 type 전용 분기 안에서 쥐는 컴포넌트 · hook 은 parts 조회로 옮긴다 (`domParts.ts`) — 표만 옮기면 그 정적 참조가 family 의 코드를 core 에 붙잡는다.
- core 가 쓰는 RAC 값은 `react-aria-components/<모듈>` 하위 경로로 받는다 (`domBinding.runtime.ts` 가 쓰는 값 export 75 개는 모두 설치본에 하위 경로가 있다 — §10.10). family 로 옮겨진 파일의 root import 는 첫 로드에 닿지 않아 그대로 둔다 (§12.6).
- 이미 `lazy` 인 자리는 그대로 두되, 그 묶음을 필요 집합에 올려 첫 화면 뒤 미리 받는다.

**type 기능**

- 확장 지점을 인벤토리로 고정한다 (Phase 0): resolve 때의 투영 · presence · 배치 파생 · session controller · 상호작용.
- 전용 모듈은 자기 확장 지점에 등록한다. core는 문서에서 활성화한 기여를 고정 순서로 호출한다. 등록부 누락은 실패한 단계와 대상 root를 담아 호출자에게 전달한다 (§3.8).
- 등록 단위는 「type 하나 = 지점 여럿」 이다. 한 type 의 기여는 resolve (표식 prop) → presence (파생 값) → 배치 (`styleOf` · `recordStyle`) 에 걸치고, 앞 지점이 빠지면 뒤 지점은 실패하지 않고 빈 값을 낸다 (§10.13).
- 누락을 묻는 자리는 record 가 type 을 처음 얻는 곳 하나로 둔다 (`flatten` 의 record 생성 · 증분 계획). 그 type 의 기여가 모두 설치됐는지 거기서 확인하고, 뒤 단계는 확인된 기여만 돈다. core 가 모든 record 에 전용 함수를 부르고 함수 안에서 거르는 자리에는 지금 type 을 묻는 곳이 없고, 배치 단계의 실패는 `fill` 의 원복 안에서 같은 조회를 다시 불러 `CATALOG_LAYOUT_UNRECOVERABLE` 로 `fill` 밖으로 나가기 때문이다 (§10.14).
- session controller (표 · EventCalendar · resizable) 는 그 type 이 필요 집합에 있을 때만 만든다.

**데이터 엔진**

- 받을지는 type 이 아니라 문서의 기능 사용으로 정한다 (3.3). collection · 바인딩 · 일정이 없어도 규칙의 `callEndpoint` 는 제출기를 쓴다 (`C/runtime/catalogPreviewSession.ts:285-300` · `S/collections/executeCollectionEndpoint.ts:608`). 제출기는 조회 엔진과 다른 묶음으로 두고 Do 종류에서 필요를 읽는다.
- 항상 필요한 가벼운 값 · 타입은 엔진과 다른 파일에 둔다 (차트 `metrics.ts` 를 가른 방식 — `b98f0ed0d6`).

**CSS**

- 기본은 지금처럼 진입의 한 장이다. 범위 묶음은 CSS 를 import 하지 않는다 — 번들러가 CSS 파일을 따로 내면 복구가 그것을 다시 받지 못한다 (2.12). 이미 `lazy` 인 묶음에 딸린 CSS 파일은 0 개다 (§10.12) — 진입 시트로 올릴 것이 없다. 다만 번들러는 진입 청크를 되읽는 lazy 청크의 preload 목록에 진입 CSS 를 붙이므로 (지금 두 자리), G6 는 CSS 파일 수와 함께 preload 목록에 `.css` 가 든 청크 수를 센다.
- 분할은 선택 Phase 다 (3.11).

### 3.6 범위의 단위

- 정의와 실행 코드 모두 문서 전체다. 문서 검증이 모든 entry 의 정의를 보고 (`graph.ts` `validateView`), 부팅이 표시 페이지 밖의 페이지도 해석하기 때문이다 (2.1 의 6).
- 페이지 이동과 breakpoint 전환의 root 재생성은 이미 설치된 것만 쓴다. 기다림이 없고 이동의 뜻이 지금과 같다.
- 페이지 단위로 좁히는 선택 Phase 의 계약은 3.10.

### 3.7 저장형 디자인 시스템 set

- 파일에 set 이 있으면 S2 rule 행 전체를 받는다. 저장형 전체를 지금 순서 그대로 검사한다 — `validateDesignSystem` 의 기준 (`DEFAULT_TABLE` · `ruleShape()`) 은 S2 표 전체이고 (`C/designSystem/validate.ts:67` · `:131`), 검사가 표 조립보다 먼저다 (`hydrate.ts:158` → `:192`).
- 검사는 표의 모든 type 의 binding `source` 도 읽는다 (V9 — DOM root 를 함께 쓰는 type, `validate.ts:723-728`). 받지 않은 binding 이 있으면 판정이 조용히 달라지므로, 그 `source` 는 등록 정보로 검증 목록과 함께 core 에 싣는다 (§10.6).
- 검사를 통과하면 S2 전체 표에 교체 행을 적용한다. 기본 library와 set library는 같은 필요 집합의 정의·template과 동일한 binding id 목록을 쓴다. token은 **같은 set을 전체 설치했을 때의 순서와 내용**을 유지한다.
- `withDesignSystemValues` 안에서 해당 set의 값으로 전체 type을 기존 생성 순서대로 읽는다. `codeCatalogLibraryInputs`의 token 수집을 전체·범위 생성이 공유하도록 분리한다. 텍스트·type 정의, 수동 상자, 자식 part rule에서 실제로 발생하는 참조를 같은 순서로 모으고 끝에 `addLibraryTokenScale`을 적용한다. 중복 id의 첫 삽입 순서, 값 충돌 검사, 종류·ref·값을 모두 보존한다. 표에 등장한 모든 문자열을 수집하거나 S2 id에 값을 대입하거나 두 목록을 합치면 이 결과를 얻을 수 없다.
- 수집기는 전체 표와 빌드에서 뽑은 등록 정보 (type 순서, 자식의 accepts·choices 등 생성에 필요한 입력)를 읽는다. Phase 0에서 미사용 type의 실행 모듈과 전체 origin library 없이 필요한 입력을 확보할 수 있는지 확인한다. 범위별 정의를 만들 때는 수집한 목록의 참조를 검증하고 새 id를 덧붙이지 않는다. 전체 token은 set과 생성 테마별로 재사용하며 문서의 설치 이력에는 의존하지 않는다.
- 검사 기준을 요약 (빌드가 만든 모양 표) 으로 줄이지 않는다. 검사 구현이 둘이 되고, 거절 결과가 어긋나면 정상 set 이 기본 set 으로 남는다 (`C/runtime/catalogPreviewSession.ts:1087-1092` 는 거절을 기록만 한다).
- 대가로 저장형 문서는 S2 rule 행 전체를 받고 (52 kB gzip) 전체 token을 계산한다. Phase 0에서 등록 정보의 크기와 생성 비용을 잰다. 기존 생성 결과를 재현할 수 없으면 그 파일의 정의 분할을 보류하고 기본·저장형 두 library 모두 기존 전체 범위로 만든다.

### 3.8 복구

| 단계 | 언제                                                                                                     | 동작                                                                                                                                 | 남는 것                                                                          |
| ---- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| (가) | 첫 화면 전 — 묶음 요청 실패 · library 생성 실패 (닫힘 강제 · 선언 원본 확인) · 범위에서의 문서 검증 실패 | 그 범위의 준비 결과를 버린다 → 전체 설치 모듈 → 전체 범위 키로 library 를 새로 만든다 → 원본 문서를 처음부터 다시 검증한다 → session | session 이 아직 없어 보존할 것이 없다                                            |
| (나) | 실행 중 DOM 구현·type 기능·엔진이 빠져 등록부 조회 실패                                                  | 누락된 코드를 설치하고 실패한 단계에서 한 번 재개한다. 완료한 계산·Do·제출은 반복하지 않는다.                                        | 기존 library·graph·runtime·session·root, 경로·입력·미저장 변경·표 상태·제출 기록 |
| (다) | 실행 중 — 열려는 UI 가 library 에 없는 정의 · template 을 요구한다                                       | library 를 바꾸지 않는다. 그 UI 만 열리지 않는다 → 이 탭의 다음 로드를 전체 설치로 표시한다 (`sessionStorage`)                       | session 전체 그대로                                                              |

- (가)는 현재 파일의 원본 선언과 검증 입력을 그대로 두고 전체 설치 모듈을 받은 뒤 기본·저장형 library를 모두 전체 범위로 준비해 한 번 다시 검증한다. 전체에서도 실패하면 해당 사유로 거절한다. 다음 파일은 필요 집합과 선언 검사를 새로 시작한다. 이전 파일이 (가)를 거쳤다는 사실은 (다)의 다음 로드 표시를 만들지 않는다.
- 준비 캐시는 범위 키로 갈려 있어 (3.4) 전체 범위의 library 가 첫 범위의 것을 다시 쓰지 않는다. receiver · runtime · root 는 session 과 함께 새로 만들어지므로 첫 범위의 library 를 든 것이 남지 않는다 (`C/preview/receiver.ts:60` 은 생성자에서 library 를 받는다).
- 실행 중에는 `graph.replaceCodeLibrary` 로 범위를 넓히지 않는다 — id 집합이 달라지는 교체는 거절된다 (`graph.ts:951`). session 을 새로 만들어 상태를 옮기지도 않는다 — 경로 · 입력 · 미저장 변경 · 이미 끝난 제출을 한 곳에서 지킬 수 없다.
- 첫 root 를 만드는 중의 등록부 조회 실패는 (가) 로 다룬다. 그 시점에는 session 의 runtime 만 새것으로 바뀌고 root 는 아직 없어 (§10.14 의 부팅 경로) 재개할 자리가 없고, 보존할 사용자 상태도 없다 — session 을 버리고 전체 범위로 새로 만든다.
- (나)는 등록부 누락으로 확인된 실패만 다룬다. 실패한 단계, 대상 페이지와 root id, 현재 session·root·revision과 요청을 식별해 둔다. 빠진 묶음을 받고, 받을 수 없으면 전체 설치 모듈로 한 번 시도한다. 같은 실패의 동시 요청은 합친다. 대기 중 파일·root·revision이 바뀌거나 이동이 취소되면 낡은 시도의 결과를 적용하지 않는다.

**(나)의 재개 지점**

1. DOM 구현만 빠졌고 record가 완성됐으면 해당 부분을 다시 렌더링한다. 기존 root와 입력 요소는 유지한다.
2. 전용 투영·resolver·데이터 계산 도중 멈췄으면 해당 입력에서 실패한 계산을 다시 수행한다. 페이지 채우기 중이면 `fill`이 원복한 root id를 직접 사용해 같은 root에서 `fill(rootId, { retryFailed: true })`을 한 번 호출한다. 실패 항목을 제외하는 `hasPendingFill`과 기본 대기 목록을 재시도 조건으로 쓰지 않는다 (§2.11). 실패를 찾을 때는 `pendingFillRoots({ failed: true })`로 해당 id를 확인한다.
3. 반환된 오류와 채우기 완료 여부를 확인하고 정상 경로로 record와 변경 알림을 전달한다. 대상 내용이 완성되어야 성공이다. 요청이나 제출이 끝난 뒤 계산이 실패했다면 받은 결과를 사용한다. 부수 효과가 있는 Do, 이전 네트워크 요청, 이동 전체는 재실행하지 않는다. 재시도도 실패하면 오류를 전달하고 멈춘다. 선택 Phase 5의 대기 이동은 그때 실패로 끝나며 뒤 Do를 실행하지 않는다.

- (다)는 현재 문서의 선언 확인 (§3.4)과 G3의 정적 검사로 예방한다.
- console에 type·묶음·원인·실패 단계를 남긴다. 일반 검증에서는 복구를 끄고 실패를 그대로 관찰한다. G5·G8의 복구 실험은 복구를 켠 경우와 끈 경우를 나눠 실행한다.

### 3.9 묶음의 단위

loader 는 type 별이지만 파일은 번들러의 묶음 설정으로 뭉친다. 단위는 Phase 0 의 실측으로 정한다 — 전체 팔레트 문서의 요청 수와 단순 문서의 수신량을 함께 본다 (아이콘을 hash bucket 으로 나눴을 때 20 개짜리 사이트가 36 kB 를 받던 선례).

### 3.10 선택 Phase — 페이지 단위

채택은 사용자 결정 5 다. 여러 페이지 표본에서 문서 단위 대비 줄어드는 양과 이동 대기 시간을 Phase 0 에서 잰 뒤 고른다 (§6 의 13).

**이동 완료 계약**

- 대상 페이지의 묶음이 설치돼 있으면 이동은 지금처럼 그 자리에서 끝난다. 전체 설치인 Builder · Preview 는 늘 이 경우다 — 동작 변경 0.
- 아직이면 대기 이동이다. 경로 · param (`session.path` · `params`) · 보이는 페이지는 설치가 끝나 대상 페이지를 채우는 순간에 함께 바뀐다. 그 전까지 이전 페이지가 그대로 보이고 그 페이지의 규칙은 이전 경로 값으로 정상 동작한다.
- `navigate` Do 는 대기 이동이면 `settled` 를 돌려준다. dispatcher 는 `callEndpoint` 와 같은 사슬 (`S/interactions/dispatcher.ts:773-787`) 로 남은 Do 를 이동이 끝난 뒤 실행한다. 지금은 이동의 결과를 버리고 바로 성공을 돌려준다 (`dispatcher.ts:1009-1013` · `C/runtime/catalogPreviewInteractions.ts:1238-1244`).
- 이동이 실패하거나 (복구 (나) 도 실패) 더 새로운 이동에 밀리면 `ok: false` 로 끝나 뒤 Do 를 실행하지 않는다. 마지막 이동이 이긴다.
- 링크 · hash · 뒤로 가기도 같은 대기 이동을 쓴다.

**부팅 해석 대상 계약**

- 표시할 경로를 session 을 만들기 전에 한 번 정한다 — hash → 파일의 선택 페이지 (`extras.currentPageId`) → Home. 지금은 snapshot 뒤에 두 곳이 따로 이동한다 (`P/catalogSession.ts:59-62` · `P/App.tsx:98-100`).
- 첫 화면 전 설치 범위는 root 가 부팅 때 채우는 페이지 전부다 — 표시 페이지와 shell 이 될 수 없는 페이지 (`C/runtime/compositionRoot.ts:4716-4743` `flattenShell`: 프레임 크기가 내용에 달리면 shell 이 아니다).
- 그 판정을 문서만 보고 따로 추정하지 않는다. 해석된 top record 의 크기를 읽는 판정이라 두 번째 구현은 어긋난다. root 의 부팅을 「shell 판정 (정의만 있으면 된다)」 과 「채우기」 두 걸음으로 나누고, 그 사이에 채울 페이지의 묶음을 설치한다. breakpoint 전환의 root 재생성도 같은 두 걸음이다.
- 나머지 페이지의 묶음은 첫 화면 뒤 한가할 때 미리 받는다.

### 3.11 선택 Phase — CSS 분할

채택은 사용자 결정 6 이다. 단순 · 폼 문서가 쓰지 않는 컴포넌트 CSS 의 몫을 Phase 0 에서 잰 뒤 고른다 (§6 의 14).

- **순서**: 컴포넌트 시트는 번들러의 CSS 자동 주입에 맡기지 않고 등록부 설치기가 넣는다. 시트마다 빌드가 매긴 자리 번호 (지금 `S/components/styles/index.css` 의 import 순서) 가 있고, 설치기는 도착 순서와 무관하게 번호 순서로 문서에 놓는다. 파일로 뭉쳐도 시트 단위의 순서는 지킨다. 같은 layer 안에서는 뒤 시트가 이기기 때문이다 — `Content.css` (`index.css:127`) 가 `generated/Description.css` (`:139`) 뒤로 가면 Description 글자가 14 → 12 px 가 된다 (리뷰 재현). layer 순서 선언만으로는 지켜지지 않는다.
- **set 교체**: 저장형 set 의 CSS 는 파일에 든 한 문자열이고 Publish 는 그것을 만들지 않는다 (ADR-345 결정 5 · G4 · `scripts/codex/design-system-bundle-gate.mjs`). 그 CSS 가 켜져 있는 동안 설치기가 넣은 S2 시트는 전부 꺼진다 — 이미 온 것도, 나중에 오는 것도 (설치기가 넣을 때 상태를 읽는다). 지금 `applyDesignSystemCss` 는 정적 시트 한 장만 끈다 (`C/runtime/designSystemCss.dom.ts`). set 의 CSS 를 설치된 type 만으로 다시 만드는 길은 없다.
- **적용 확인과 복구**: 설치기가 요청 · 적용 확인 · 다시 받기를 직접 맡는다. 번들러의 preload 에 기대지 않는다 — Vite 8.3.8 은 실패한 CSS 주소를 받은 것으로 기억해, 전체 설치 모듈의 import 가 성공해도 CSS 를 다시 받지 않는다 (리뷰 재현 — Chrome · WebKit). 싣는 형태 (코드 묶음에 문자열로 싣기 · 설치기가 `link` 를 직접 넣기) 는 Phase 0 의 수신량 비교로 정한다.

## 4. Phase

| Phase | 내용                                                                                                                                                       | 동작 변경                   | Gate                   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | ---------------------- |
| 0     | 기준선 · 표본 문서 · 평면별 상한 · 인벤토리 (§6) · 목표 확정                                                                                               | 0                           | G0                     |
| 1     | 문서 선행 로드, 의존 표·S2 검증 목록, set별 token 수집, 범위 키, 문서별 선언 확인, 복구 (가). 제품은 전체 설치로 유지하고 범위 입력은 테스트에서 대조한다. | 0                           | G1 · G5 · G6           |
| 2     | DOM 대응표 셋을 loader로 바꾸고 문서 단위로 설치한다. record가 완성된 경우의 DOM 복구를 확인한다.                                                          | Publish                     | G2 · G3 · G4 · G5 · G6 |
| 3     | 저장형 rule 행·origin template·binding 범위 설치, 저장형 set 전체 기준 검사와 set별 token, 같은 탭에서 다른 파일을 연 뒤 원본 검사                         | Publish                     | G1 · G2 · G4 · G5 · G6 |
| 4     | type 기능·데이터 엔진·제출기 등록, controller 조건부 생성, 원본 선언 연결, 실패한 계산과 페이지 채우기 재시도                                              | Publish                     | G2 · G3 · G4 · G5 · G6 |
| 5     | (선택 — 사용자 결정 5) 페이지 단위: 이동 완료 계약 · 부팅 해석 대상 계약 · 미리 받기                                                                       | Publish · shared dispatcher | G2 · G4 · G6 · G7      |
| 6     | (선택 — 사용자 결정 6) CSS 분할: 설치기 · 자리 번호 · set 교체 · 적용 확인                                                                                 | Publish                     | G2 · G4 · G6 · G8      |
| 7     | 종결: 묶음 단위 조정 · 복구 주입 검증 · 배포 주소 확인 · 문서 (새 컴포넌트를 만들 때의 선언 규칙) · Live Exercise                                          | —                           | G4 · G5                |

Phase 2 ~ 4 는 서로 독립으로 배포할 수 있다. 한 Phase 가 Gate 를 넘지 못하면 그 평면의 범위를 전체로 두고 다음으로 간다. Phase 5 · 6 은 고르지 않으면 건너뛴다.

## 5. 파일 변경 예상 (Phase 0 에서 고침)

| 영역                      | 파일                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 새로 만드는 것            | 등록부 (정의 · DOM · 기능) · 필요 집합 계산기 · 의존 표와 검증 목록 생성기 · rule 행 묶음 생성 단계 · 전체 설치 모듈 · 복구 · Gate 테스트 · 확인 스크립트 — 약 20 ~ 30                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 고치는 것                 | `P/App.tsx` · `P/catalogProject.ts` · `P/catalogSession.ts` · `C/designSystem/{library,active,hydrate}.ts` · `C/document/{codeCatalogLibrary,ruleDefinition,rulePartRules,manualBoxRules,originSpacing,libraryTokenScale,executionVocabulary}.ts` · `C/bindings/index.ts` · `C/componentCatalog.ts` · `C/runtime/{compositionRoot,presence,catalogPreviewSession,domBinding.runtime,domRegistry.runtime,delegatedDom.runtime,libraryVisual}.ts` · `C/resolution/resolver.ts` · origin 생성기 · `apps/builder/vite.publish.config.ts` · Builder · Preview 진입 · vitest setup · `.githooks/pre-push` · `deploy.yml` · `C/runtime/{racSlotScope,providerContexts,domBinding.components,sharedPicker.components,domBinding.base}` · RAC 를 root 로 import 하는 30 파일 · 전용 모듈 115 개 (inventory 3부 §3) — Phase 0 실측으로 약 160 (처음 추정은 40 ~ 60 이었다, §10.13) |
| 선택 Phase 에서 고치는 것 | 페이지 단위: `S/interactions/dispatcher.ts` · `C/runtime/catalogPreviewInteractions.ts` · `C/runtime/compositionRoot.ts` 의 부팅. CSS 분할: `C/runtime/designSystemCss.dom.ts` · `S/components/styles/index.css` 의 묶는 방식                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 손대지 않는 것            | `C/generated/componentRulesTable.ts` 의 구조 · 문서 형식 · `C/document/validation.ts` 와 `C/designSystem/validate.ts` 의 판정                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## 6. Phase 0 조사 항목

1. 표본 문서 셋을 고정한다 — 단순 (글 · 그림 · 버튼 · 링크 한 장) · 폼 (입력 · 선택 · 날짜 · 제출) · 전체 팔레트 (`.agent/runs/20261225-publish-parts/ab/project.json` 계열). 단순 · 폼은 Builder 에서 조립한다.
2. 기준선: 표본 셋의 첫 화면까지 수신 JS · CSS (gzip) · 요청 수 · 첫 화면 시각 (사용자 결정 2 의 조건).
3. 평면별 상한: 동적 import 를 external 로 돌린 가상 빌드 · 모듈 stub 으로 단순 문서가 실제로 쓰는 몫을 잰다 (`.agent/runs/20261225-publish-parts/inspect.mjs` 의 `EXT` · `STUB`).
4. rule 행을 저장형으로 왕복할 수 있는지 — 행별로. 대조 대상에 길이 식 (`ruleSizeLengthRef`) · control 여백 · 파생 사본 · 함수 · 공유 참조를 넣는다. 평가된 숫자만 비교하면 기기별 식이 사라진 것을 잡지 못한다.
5. 암묵 읽기의 전수: 조회에 기록을 걸고 type 하나씩 정의를 만들어 2.3 의 표를 완성한다. accessor 를 거치지 않는 읽기를 찾는다.
6. 확장 지점 인벤토리: `compositionRoot` · `presence` · `resolver` · `catalogPreviewSession` 의 전용 호출 자리 전수와 순서 의존.
7. RAC 대응표 인벤토리: type → RAC 모듈 · 위임 렌더러 · 내부 렌더러.
8. 실행 중에 만드는 UI 인벤토리 (2.8) 의 전수와 각 항목을 여는 시나리오 · 여는 코드가 선언할 원본 목록.
9. library 생성 시간 (전체 · 범위) 과 검증을 두 번 하는 비용 (`exchange.ts` · `receiver.ts:130`).
10. 목표 수치와 허용 폭을 정해 사용자 결정 1 · 2 로 올린다.
11. 검증이 library 에서 읽는 것의 전수 (2.10 을 완성한다) — `graph.ts` 의 거절 사유마다 어떤 library 항목을 읽는지. 닫힌 목록은 검증 목록으로, 나머지는 필요 집합의 출발점으로 가른다.
12. 기본 S2의 검증 목록과 저장형 token 수집에 필요한 등록 정보의 gzip 크기, 두 set의 전체 token 생성 시간, 같은 set에서 범위별 재사용을 잰다. 분할 전 전체 생성 경로로 S2·shadcn의 token 순서와 revision을 고정한다. 정의·수동 상자·part rule의 token 수집 경로와 필수 입력을 확인한다.
13. (사용자 결정 5 의 재료) 여러 페이지 표본에서 페이지 단위가 문서 단위보다 줄이는 양과 이동 대기 시간.
14. (사용자 결정 6 의 재료) 단순 · 폼 문서가 쓰지 않는 컴포넌트 CSS 의 몫 (79 kB gzip 중).
15. 이미 `lazy` 인 묶음 중 CSS 파일이 딸린 것의 목록 (3.5 의 CSS · G6).
16. 등록부를 조회하는 지점마다 실패 시 record가 완성됐는지, 원복되는 범위와 재개할 계산, 보존할 상태와 완료한 부수 효과를 기록한다. 같은 탭에서 다른 파일을 열 때 재사용할 모듈과 다시 계산할 선언도 구분한다.

## 7. 검증 매핑

| Gate | 수단                                                                                                                                                                                                                                | 집행                                              |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| G0   | breakdown 의 기준선 · 인벤토리 절                                                                                                                                                                                                   | Phase 0 종결 기록 + 사용자 확정                   |
| G1   | Vitest로 type 전부·무작위 조합 1,000건, S2와 shadcn 각각 Badge 유무, 같은 set의 token 순서·내용과 전체 범위 revision, 정상·오류 파일과 set의 수용·거절 사유를 대조한다 (§7.1).                                                      | pre-push (Publish 경로)                           |
| G2   | type 단독 문서 전부의 resolved tree · 생성 CSS 대조 (vitest) + 표본 셋의 화면 단위 픽셀 대조 10 회 (Playwright, Chrome · WebKit, 배포 설정 빌드)                                                                                    | vitest 는 pre-push · 픽셀은 Phase 종결 때         |
| G3   | 인벤토리 시나리오를 type 단독 문서에서 실행하는 Playwright 스크립트 — 조회 실패 · 복구 실행 수. 선언하지 않은 원본을 여는 호출의 정적 검사                                                                                          | 정적 검사는 pre-push · 나머지는 Phase 종결 때     |
| G4   | `adr209-bundle-closure.mjs` + 표본 문서를 연 실제 요청 목록 · 첫 화면 시각                                                                                                                                                          | Phase 종결 때 · `deploy.yml` 은 값 기록           |
| G5   | Vitest로 준비 캐시·문서별 원본·실패한 fill을 검사한다. Playwright로 각 단계의 복구 후 내용과 상태를 대조하고, 오류 파일 다음 정상 파일의 복구 횟수를 센다 (§7.2).                                                                   | Vitest pre-push, 브라우저는 Phase 2·3·4·7 종결 때 |
| G6   | 기존 스위트 · 잘못된 파일 거절 문구 대조 · 동적 import 인자 정적 검사 · 산출물 검사 (`publishFirstLoad.build.test.ts` 확장 — eval 0 · 실행 코드의 출처 · 기준선 원격 주소 목록 · 범위 묶음과 전체 설치 모듈이 함께 쓰는 CSS 파일 0) | pre-push · `deploy.yml`                           |
| G7   | `navigate` + `callEndpoint` 규칙 문서에서 fetch 를 가로채 요청 수 · 본문을 세는 Playwright 스크립트 (묶음 받음 · 아직 · 밀림 · 실패). 둘째 페이지 높이 두 경우 · 선택 페이지 · 직접 링크 · breakpoint 전환의 조회 실패 · 복구 수    | Phase 5 종결 때                                   |
| G8   | 표본 셋 + type 단독 문서의 계산 스타일을 한 장 빌드와 대조하는 Playwright 스크립트 (Chrome · WebKit, 이동 · set 전환 앞뒤). 함께 쓰는 CSS 요청 실패 주입 뒤 최종 스타일                                                             | Phase 6 종결 때                                   |

### 7.1 G1 — token과 검증

- Phase 1·3에서 기본 S2와 검증된 shadcn 각각에 대해 body만 있는 파일과 body에 Badge가 있는 파일을 연다. 각 범위의 token 전체를 같은 set의 분할 전 전체 생성 결과와 항목 순서대로 대조한다 (id·ref·tokenType·값·source). 전체 범위의 revision도 그 set의 변경 전 값과 일치해야 한다. 범위를 줄인 library의 revision은 전체와 달라도 된다.
- 현재 shadcn에서는 Badge가 없어도 `lib:token:length_size_unit_0_1_light`·`…_1_1_light`·`…_28_1_light`가 남고 S2 전용 `lib:token:radius_control-xs_light`는 빠진다. S2 목록을 강제로 쓰거나 두 목록을 합친 대조군은 실패해야 한다. 개수만 같은 경우도 id·값·순서가 다르면 실패한다.
- 복구를 끄고 직접 token 참조와 미사용 type의 When, 잘못된 token·trigger, 미사용 Switch 교체 행이 정상인 set과 잘못된 set을 대조한다. 문서 검증은 S2 전체와 수용·거절 사유가 같아야 한다. set의 승인·거절과 실제 활성 set도 대조한다.

### 7.2 G5 — 복구와 파일 전환

- **Phase 1·3** — 묶음 요청·의존 표 한 항목·library 생성·범위 검증의 실패를 각각 주입한다. 준비 캐시가 찬 뒤에도 전체 범위로 새로 만든 library의 id와 검증 결과가 전체 설치와 같아야 한다. 실제로 필요한 선언 원본을 빼면 복구를 끈 검사는 실패하고, 켜면 전체 범위로 한 번 복구해야 한다.
- **Phase 3·4** — Table에 없는 자식을 연결한 파일을 `DANGLING_CHILD`로 거절한 직후 같은 탭에서 body만 있는 파일을 연다. 새 탭과 동일한 필요 집합·library·화면, 두 번째 파일의 누락과 복구가 각각 0건이어야 한다. 반대로 현재 문서가 Table을 쓰면 열 메뉴·필터 원본을 뺀 오류를 검출해야 한다.
- **Phase 2**에서는 완성된 record의 DOM 구현 누락을 주입한다. **Phase 4**에서는 계산 중 기능 누락을 주입한다. 두 번째 페이지의 높이를 500px로 고정하고 그 페이지에 Gantt 하나를 둔다. Home에서 이동할 때 `projectGanttNav`가 한 번 실패하도록 한다. 코드 복원과 변경 알림만으로는 빈 페이지인 대조군을 확인한 뒤, 같은 root에서 실패한 채우기를 한 번 재시도한다. 정상 이동과 record id·Gantt 투영·표시 내용이 같고 실패한 root가 남지 않아야 한다.
- **모든 실행 중 복구** — 정상 대조군과 경로·입력·표 상태·미저장 변경·제출 횟수와 본문을 비교한다. 기존 객체와 revision을 보존한다. 복구를 끄면 주입한 오류가 드러나고, 복구 도중 교체된 파일이나 취소된 이동에 늦은 결과가 적용되지 않아야 한다. Phase 7에서 위 시나리오를 통합 확인한다.

## 8. 열린 사용자 결정

본문 「사용자 결정 6건」 과 같다. 확정되면 이 절에 날짜와 원문을 적는다.

**확정 (2026-12-25, `/execute-adr 353` Phase 0 끝의 질문 — 답은 고른 선택지의 원문이다).** 질문에는 §10 의 실측값을 함께 보였다.

| 결정             | 질문                                                                                                                          | 답                                         | 뜻                                                                                                                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 표본 · 목표    | 단순 문서의 Publish 첫 로드 JS 를 지금 1,006 kB (gzip) 에서 얼마까지 줄일까 (실측 상한 −41 %)                                 | 「−30 % · 704 kB 이하」                    | 표본은 §10.1 의 셋. 단순 문서 첫 로드 JS ≤ 704 kB gzip (기준 1,005,659 B). 전체 팔레트 문서는 끝까지 받은 JS 1,426,980 B 의 +3 % · 첫 화면 5,101 ms 의 +5 % 안이면 「나빠지지 않음」                           |
| 2 측정 조건      | 「초기 로드 3 초」 를 어떤 조건 · 어떤 문서로 판정할까 (지금 단순 3.04 · 폼 3.23 · 전체 팔레트 5.10 초)                       | 「Fast 4G + CPU 4배 · 단순·폼」            | Chrome · DevTools Fast 4G · CPU 4 배 · HTTP/2 · cold · 탭 visible · 3 회 중앙값. 「첫 화면」 = `[data-catalog-id]` 가 처음 붙은 뒤 두 번째 rAF. 3 초 판정은 단순 · 폼 문서, 전체 팔레트는 기준선 대비로만 본다 |
| 4 실패 때의 동작 | 열려는 UI 의 정의가 library 에 없을 때 방문자에게 어떻게 할까                                                                 | 「그 UI 만 안 열림 + 다음 로드 전체 설치」 | §3.8 (다) 그대로. console 에 type · 원인을 남기고 방문자에게 알리지 않는다                                                                                                                                     |
| 3 Preview 범위   | Phase 2 부터 Publish 는 문서가 쓰는 컴포넌트만 받는다 — Builder 안의 Preview 는 어떻게 할까 (2026-12-25 Phase 2 착수 전 질문) | 「전체 설치 유지」                         | Preview · Builder · 테스트는 전체 범위로 설치한다 (결정 3 본문 그대로). 문서 범위는 Publish 만. 두 범위의 결과 동일성은 G1 · G2 가 대조한다                                                                    |
| (리뷰 밖 보강분) | 결정 7 의 S2 기준 차이 보관 (`8a147fa803`) 은 리뷰 Round 2 뒤에 더해져 판독을 받지 않았다 — 어떻게 다룰까                     | 「포함 — Phase 3 Gate 실측으로 판정」      | 추가 판독 없이 실행 범위에 둔다. 차이 복원이 G1 (revision · CSS 원문 일치) · G4 (전송량이 실제로 줄 때만) 를 넘지 못하면 전체 동봉으로 남긴다                                                                  |

**추가 확정 (2026-12-25, Phase 3 종결 · Phase 4 사전 실측 뒤의 질문).**

| 결정                       | 질문                                                                                                                                     | 답                              | 뜻                                                                                                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| binding 범위 설치          | Phase 3 의 원래 범위에 있던 binding 범위 설치를 어떻게 할까 (상한 25.6 kB · 로드 때 파생 상수 11 묶음)                                   | 「Phase 4 와 함께」             | Phase 3 은 rule 표 · origin 으로 닫는다. binding 은 Phase 4 에서 같은 모듈을 고칠 때 가른다                                                                                            |
| 1 의 허용 폭 (전체 팔레트) | Phase 4 는 어느 범위로 가르든 팔레트 148 종 문서가 +3 % 를 넘는다 (가르는 부대 비용 2 ~ 10 kB — §14.1). 단순 문서는 최대 −165 kB 더 준다 | 「허용 폭 +4 % · Phase 4 전체」 | 전체 팔레트 문서의 끝까지 받은 JS 허용 폭을 +3 % → **+4 %** (1,426,980 B × 1.04 = 1,484,059 B) 로 넓힌다. 데이터 엔진 · type 기능 · binding 을 모두 가른다. +4 % 도 넘으면 다시 묻는다 |

**확정 (2026-12-25, Phase 4 뒤 — 고른 선택지의 원문).**

| 결정        | 답                 | 뜻                                                                                                                                                                      |
| ----------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5 받는 단위 | 「문서 단위 유지」 | 페이지 단위 (Phase 5 · §3.10) 는 하지 않는다. 근거는 §14.6 의 상한 — 여러 페이지 문서를 빌드로 잰 값은 아니다                                                           |
| 6 CSS       | 「한 장 유지」     | CSS 분할 (Phase 6 · §3.11) 은 하지 않는다. 결정 7 의 CSS 차이 전송은 그 계약 (순서 · 원문) 에 묶여 있어 (§13.8) 적용하지 않는다 — 내장 shadcn 동봉 CSS 는 전체를 보낸다 |

남은 Phase 는 7 이다.

## 9. 리뷰 반영 기록

Round 1 (2026-12-24, codex — [기록](../reviews/353.md)). 이슈마다 인용된 코드를 읽어 확인한 뒤 반영했다 (2026-12-25). 리뷰의 실험 (범위 축소 · 대기 주입 · 브라우저 재현) 은 다시 돌리지 않았다.

| 이슈 | 확인한 코드                                                                                                                                                                            | 반영                                                                                                                         |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| h1   | `dispatcher.ts:773-787` (`settled` 사슬) · `:1009-1013` (navigate 는 바로 성공) · `catalogPreviewInteractions.ts:1238-1244`                                                            | 기본 단위를 문서로 (본문 결정 5 · 3.6) · 이동 완료 계약 (결정 12 · 3.10) · R13 · G7. 제출기의 필요는 Do 종류에서 (3.3 · 3.5) |
| h2   | `graph.ts:2521-2526` (`DANGLING_TOKEN`) · `:2222` (`UNKNOWN_TRIGGER_ID`) · `:2144` (`UNKNOWN_BINDING_ID`) · `codeCatalogLibrary.ts:147-160` · `:1204` · `executionVocabulary.ts:49-69` | 검증 목록 (결정 4 · 3.1 · 3.5) · 출발점 확장 (결정 2 · 3.3) · R11 · G1                                                       |
| h3   | `compositionRoot.ts:8677-8685` (`loadInitial`) · `:4716-4765` (`flattenShell` · `fixedPageFrame`) · `P/catalogSession.ts:59-62` · `P/App.tsx:98-100`                                   | 기본 단위를 문서로 (결정 5 · 2.1 의 6 · 3.6) · 부팅 해석 대상 계약 (결정 12 · 3.10) · R13 · G7                               |
| h4   | `designSystem/validate.ts:67` (`DEFAULT_TABLE`) · `:131` (`ruleShape`) · `hydrate.ts:158` → `:192` · `catalogPreviewSession.ts:1083-1099`                                              | set 은 전체 기준으로 검사 (결정 7 · 3.7) · R11 · G1                                                                          |
| h5   | `designSystem/library.ts:34-46` · `:105-132` · `active.ts:21-25` · `:69-80` · `preview/receiver.ts:60` · `:130` · `catalogPreviewSession.ts:7641-7645` · `graph.ts:951`                | library = `(set, 필요 집합)` · 범위 키 (결정 3 · 3.4) · 복구 세 단계 (결정 8 · 3.8) · R12 · G5                               |
| h6   | `components/styles/index.css:127` · `:139` · `designSystemCss.dom.ts` 의 `staticComponentsBundleSheet` · `applyDesignSystemCss`                                                        | CSS 는 한 장 유지 (결정 11 · 3.5) · 순서와 set 교체 계약 (결정 13 · 3.11) · 「설치된 type 만 내는 set CSS」 삭제 · R8 · G8   |
| h7   | `apps/builder/vite.publish.config.ts:37` · `vite.shared.ts:58-70` (CSS 는 preload 유지)                                                                                                | 범위 묶음은 CSS 를 끌고 오지 않는다 (3.5 · G6) · 적용 확인과 복구 계약 (결정 13 · 3.11) · R8 · G8                            |
| m8   | `P/App.tsx:51-75` (Google Fonts 스타일 주소)                                                                                                                                           | G6 의 대상을 원격 실행 코드로 (본문 G6 · §7)                                                                                 |

리뷰 「검증 범위」 의 참고 사항 — Phase 0 의 JSON 왕복 검사가 길이 참조를 봐야 한다 — 는 행 묶음을 저장형으로 바꿔 반영했다 (본문 결정 10 · 3.5 · §6 의 4, 확인: `ruleLength.ts:198-205` · `:330-341`).

### Round 2 반영 (2026-12-25)

[수리 검증 기록](../reviews/353.md)의 세 반례를 기준 커밋 `6d33e8850a`의 코드에 다시 대입했다. 아래 수치는 해당 입력의 결과다. Gate는 같은 입력의 정상 대조군과 비교한다.

| 이슈        | 실패 조건                                                                                                        | 수정한 계약과 확인 결과                                                                                                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| h1 · HIGH   | S2 551개를 강제하면 shadcn Badge가 `DANGLING_TOKEN`으로 실패한다. 합집합 554개는 전체 revision을 바꾼다.         | 결정 4·7, §3.5·3.7, R11, G1. shadcn 전체 553개를 유지한 body 단독과 Badge 포함 범위 모두 token 항목과 순서가 일치했다. 전체 범위 revision도 기존과 같았다.                                                   |
| h2 · HIGH   | 둘째 페이지 Gantt 해석 중 실패하면 기능 복원과 변경 통지, Home을 거친 재방문 뒤에도 DOM 입력 2개, Gantt 0개였다. | 결정 8 (나), §3.8, R12, G5. 같은 root에서 실패한 fill을 한 번 재시도하자 정상 대조군의 481개 입력과 모든 record id가 일치했다. Gantt 1개와 scale 투영 1개를 확인했고 session·graph·root·revision은 유지됐다. |
| m3 · MEDIUM | 잘못된 Table 파일 뒤 body만 있는 정상 파일에 누적 선언을 대입하면 열 메뉴와 열 필터가 누락된 것으로 판정됐다.    | 결정 3·8, §3.4, R2·R12, G5. 현재 문서의 선언만 적용하면 새 탭과 같은 누락 0건이었다. Table이 현재 문서에 있을 때는 두 원본의 누락을 모두 검출했다.                                                           |

로컬 실행 근거는 `20261225-043153-adr-353-round-2-high-2-medium-1`의 `artifacts/{h1,h2,m3}.mjs`와 같은 이름의 로그다. 실행 범위는 기존 library 입력의 token 교체, 실제 standalone 세션의 실패 주입과 명시적 재시도, 인증된 library에 대한 선언 집합 대조다. 새 수집기·설치기·자동 복구의 통합 동작과 브라우저에서의 화면·입력·제출 검증은 해당 구현 Phase에 남는다.

## 10. Phase 0 기록 (2026-12-25)

기준 커밋 `8a147fa803` (제품 코드는 `576e90ae1a` 와 같다). 스크립트 · 원자료는 `.agent/runs/20261225-045541-adr-353-phase-0-6-1-16-g0/artifacts/` (로컬), 인벤토리 전문은 [inventory](353-publish-document-scoped-install-inventory.md) (색인 + 세 부 — 1부 검증 · 암묵 의존, 2부 DOM · 실행 중 UI · CSS, 3부 확장 지점).

### 10.1 표본 문서 (§6-1)

| 표본        | 내용                                                                                                        | 파일 크기 | 노드 | 문서가 가리키는 library id |
| ----------- | ----------------------------------------------------------------------------------------------------------- | --------: | ---: | -------------------------: |
| 단순        | Body 아래 Text 2 · Image · Button · Link                                                                    |   3,077 B |    7 |                          5 |
| 폼          | Body 아래 Text · Form (기본 TextField 2 · ButtonGroup) + Select · DatePicker · Checkbox · TextArea          |  18,891 B |   54 |                         21 |
| 전체 팔레트 | 팔레트 148 종을 Body 에 한 번씩 (`.agent/runs/20261225-publish-parts/ab/project.json` — 스크립트로 넣은 것) | 387,228 B |  989 |                        458 |

- 단순 · 폼은 배포 설정 dist 의 Builder 에서 팔레트를 눌러 넣고 헤더 「Preview」 가 만든 독립 파일을 받았다 (`make-samples.mjs` — Builder UI 를 에이전트가 조작, JSON 을 손으로 만들지 않았다). 내용은 팔레트 기본값이다.
- 전체 팔레트는 합성물이다 — 규모와 닫힘 확인에만 쓴다 (본문 측정 계약).
- 표본 파일은 Phase 1 에서 G1 · G2 의 fixture 로 저장소에 넣는다 (`apps/publish/src/__tests__/`).

### 10.2 기준선 (§6-2)

**정적 첫 로드** (`adr209-bundle-closure.mjs`): JS 1,005,659 B gzip · 64 파일 · CSS 79,493 B gzip — 본문 수치와 같다.

**실제로 받은 것과 첫 화면 시각.** 조건: Chrome 159.0.8154.113 headless · 1440 × 900 · DPR 1 · 탭 visible · HTTP/2 (로컬 정적 서버 · 텍스트 gzip level 9 · `cache-control: no-store`) · 실행마다 새 context (cold) · Google Fonts 스타일 요청은 빈 응답으로 대체 · 3 회. 「첫 화면」 = `[data-catalog-id]` 요소가 처음 DOM 에 붙은 뒤 두 번째 rAF 의 시각 (navigation 기준). 회선 = DevTools Fast 4G (내려받기 1,012,500 B/s · 지연 165 ms).

| 표본        | Fast 4G + CPU 4 배 (3 회 · 중앙값) | Fast 4G 만 | CPU 4 배만 | 제한 없음 | 첫 화면 전 JS       | 끝까지 받은 JS       | 폰트 (첫 화면 뒤)  |
| ----------- | ---------------------------------- | ---------: | ---------: | --------: | ------------------- | -------------------- | ------------------ |
| 단순        | 2,981 / 3,043 / 3,054 → 3,043 ms   |      2,444 |        903 |       288 | 66 파일 1,015,171 B | 66 파일 1,015,171 B  | 2 파일 1,544,324 B |
| 폼          | 3,225 / 3,237 / 3,223 → 3,225 ms   |      2,480 |      1,173 |       292 | 66 파일 1,015,171 B | 66 파일 1,015,171 B  | 2 파일 1,544,324 B |
| 전체 팔레트 | 5,277 / 5,073 / 5,101 → 5,101 ms   |      2,998 |      2,868 |       721 | 66 파일 1,015,171 B | 113 파일 1,426,980 B | 4 파일 3,121,336 B |

- 요청 수 (첫 화면 전, 같은 origin): HTML 1 + JS 66 + CSS 1 + 프로젝트 파일 1. 정적 closure 64 파일 밖의 JS 2 파일은 앱이 시작 때 부르는 동적 import 다.
- 프로젝트 파일은 JS 가 거의 다 온 뒤에 요청된다 — Fast 4G + CPU 4 배에서 프로젝트 파일 도착 2,734 ms · 마지막 JS 도착 2,905 ms (단순). 결정 1 의 「나란히 요청」 이 줄일 수 있는 구간이다.
- 이 조건에서 첫 화면 시각의 대부분은 회선이다 (단순: 회선만 2,444 ms · CPU 만 903 ms). JS 수신량이 곧 시간이다.
- 같은 조건의 LCP 는 단순 2,052 ms · 폼 2,044 ms 다 — 내용보다 먼저 그려지는 요소가 잡힌다. 판정에는 쓰지 않고 기록만 한다.
- **HTTP/1.1 서버로 재면 1.2 초가 더 나온다** (단순 4,258 ms · 폼 4,499 · 전체 팔레트 6,371) — host 당 연결 6 개 제한이 파일 수를 지연으로 바꾼다. 배포 (GitHub Pages) 는 HTTP/2 이므로 Gate 의 시각 측정은 HTTP/2 서버로 한다 (`serve-dist.mjs` 의 `h2`).
- WebKit 은 회선 · CPU 제한 수단이 없어 시각 기준선을 재지 않았다 — WebKit 은 G2 의 픽셀 대조 대상이다.

**산출물 기준선 (G6).** 첫 로드 JS 64 파일: `eval(` 0 · `new Function(` 0 · `new Worker(` 0 · `import(` 50. 문자열로 든 원격 host: `www.w3.org` 21 (namespace) · `use.typekit.net` 13 · `fonts.googleapis.com` 1 (폰트 스타일) · `jsonplaceholder.typicode.com` 1 · `dummyjson.com` 1 (표본 endpoint 기본값) · `react.dev` 2 · `rolldown.rs` 1 (오류 문구 링크) · `localhost` 2.

### 10.3 평면별 상한 (§6-3)

**실행 기준 (모듈 단위).** sourcemap 을 낸 배포 설정 빌드에서 표본을 열고 Chrome precise coverage (함수 단위) 를 원본 모듈에 귀속시켰다 (`coverage.mjs`). 「닿지 않음」 = 그 모듈의 함수 (최상위 제외) 가 하나도 실행되지 않음. 수치는 범주별 단독 gzip kB (합 998 — 실제 파일 합 1,015 와 범주 사이 압축 공유만큼 다르다).

| 범주                                             | 전체 | 단순: 닿지 않음 | 폼: 닿지 않음 |
| ------------------------------------------------ | ---: | --------------: | ------------: |
| RAC · react-aria · react-stately · intl          |  183 |             141 |           108 |
| catalog runtime — 그 밖 (전용 모듈 · 공통 모듈)  |  243 |             103 |            92 |
| catalog runtime — 큰 core 넷                     |  109 |               0 |             0 |
| collections · 데이터 · 표                        |   80 |              61 |            60 |
| React                                            |   68 |               0 |             0 |
| catalog runtime — DOM (domBinding · delegated …) |   44 |               0 |             0 |
| library 생성 (codeCatalogLibrary · rule\*)       |   39 |               2 |             2 |
| rule 표                                          |   35 |               0 |             0 |
| 컴포넌트 구현 (`shared/components`)              |   33 |              30 |            28 |
| rendering 기타                                   |   32 |              19 |            19 |
| binding                                          |   28 |              15 |            15 |
| shared 기타                                      |   27 |              15 |            15 |
| origin 템플릿                                    |   21 |              21 |            21 |
| 문서 검증 · zod                                  |   20 |               0 |             0 |
| 그 밖 (차트 기본 13 · npm 4 · publish 4 · 기타)  |   38 |               8 |             7 |
| **합**                                           |  998 |         **414** |       **366** |

- 모듈로는 닿았지만 안이 대부분 실행되지 않는 큰 파일 (실행된 함수의 raw 비율, 단순 / 폼): `compositionRoot.ts` 37 % / 40 % · `catalogPreviewSession.ts` 12 % / 12 % · `presence.ts` 53 % / 61 % · `resolver.ts` 56 % / 60 % · `domBinding.runtime.ts` 50 % / 57 % · `delegatedDom.runtime.ts` 0.5 % / 16 % · `componentCatalog.ts` 4 %. 이 안의 전용 함수는 Phase 4 에서 등록부 뒤로 옮길 때 드러나는 몫이고 위 표에는 없다.
- 한계: 열지 않은 overlay · 누르지 않은 handler 만 있는 모듈은 「닿지 않음」 으로 잡힌다 (폼 문서의 Select · DatePicker popover). 범위 설치는 type 으로 정하므로 그 모듈은 받는다 — 위 수치는 절감의 상한이다.
- rule 표 · binding · origin 은 최상위 자료라 실행 기준으로 가를 수 없다 — 아래 닫힘으로 본다.

**정의의 닫힘** (전체 library 에서 문서가 가리키는 id 를 명시 참조로 따라간 것 — `lib-probe.mjs`):

| 표본        |      정의 |      template |      rule 행 |   binding | 필요한 rule 행의 gzip |
| ----------- | --------: | ------------: | -----------: | --------: | --------------------: |
| 단순        |   9 / 411 |     4 / 1,378 |      4 / 177 |   7 / 207 |                4.4 kB |
| 폼          |  80 / 411 |   121 / 1,378 |     39 / 177 |  60 / 207 |               17.8 kB |
| 전체 팔레트 | 321 / 411 | 1,137 / 1,378 |    164 / 177 | 192 / 207 |               48.0 kB |
| (전부)      |       411 |         1,378 | 177 (표 187) |       207 |               52.5 kB |

- 암묵 의존 (10.5) 을 더하면 닫힘은 이보다 넓다 — 글자 6 type · Table · Gantt · EventCalendar · 열 필터의 무조건 입력을 가르기 전에는 단순 문서도 그것들을 받는다.

**평면별 상한 (단순 / 폼, gzip kB — 첫 로드 1,006 중).**

| 평면 (Phase)            | 상한 (단순 / 폼) | 내역                                                                                                              |
| ----------------------- | ---------------: | ----------------------------------------------------------------------------------------------------------------- |
| DOM 구현 (2)            |        171 / 136 | RAC 141 / 108 + 컴포넌트 구현 30 / 28. `delegatedDom.runtime.ts` (65 kB raw) 안의 미실행분은 더해지지 않았다      |
| 정의 (3)                |          79 / 56 | origin 21 / 19 + binding 27 / 20 + rule 행 31 / 17 (전체 − 닫힘이 쓰는 몫). 더해지는 것: 검증 목록 11.4 · 의존 표 |
| type 기능 · 데이터 (4)  |        164 / 152 | runtime 전용 모듈 103 / 92 + collections 61 / 60. 큰 core 넷 안의 전용 함수는 더해지지 않았다                     |
| 평면 미배정             |          42 / 41 | rendering · shared 기타 · 차트 기본 · npm — barrel 로 닿는 모듈. 2번 작업의 방식 (대안 A) 으로만 줄어든다         |
| **모듈 단위 합 (상한)** |    **456 / 385** | 첫 로드의 45 % / 38 %                                                                                             |

- 제안한 목표 「단순 문서 −30 %」 (≤ 704 kB) 는 상한 안이다. 상한과의 차이 (15 %p) 가 type 으로 받는 것 (실행하지 않아도 받는 overlay · handler) 과 장치가 더하는 것 (검증 목록 · 의존 표 · 등록부) 의 여유다.

### 10.4 rule 행의 저장형 왕복 (§6-4)

행마다 「파생 사본 제거 (`stripRuleCopies`) → 길이 getter 를 ref 에서 `$length` 식으로 → JSON → 식 복원 → `defineRuleLengthForms` → `deriveRuleCopies`」 로 왕복시키고 원래 행과 값 · getter 여부 · 길이 ref (`ruleSizeLengthRef`) · 생략 표식 (`isFilledSizeKey`) 을 키마다 대조했다.

- **187 행 중 182 행이 그대로 돌아온다.** 길이 식 자리 285 개가 모두 네 식 (`ofHeight` · `scaled` · `em` · `center`) 으로 되돌아갔다 — 식으로 쓸 수 없는 ref 0 · ref 없는 getter 0 · 함수 값 0 · plain 이 아닌 객체 0.
- **다른 5 행은 값이 `undefined` 인 키다** (JSON 이 키를 지운다): `AvatarGroup` · `CardView` · `ColorField` · `Form` 의 `structure.containerStyles`, `SegmentedControlItem.sizes.M.minHeight`. 묶음 생성기는 이 키를 `undefined` 로 되살리거나 (key 존재를 읽는 곳이 있으면), 지워도 같음을 G1 로 확인한다 — 코드 모듈로 낼 행은 없다.
- 지금 표에는 기본 크기에서 읽는 키 (ADR-348 `fillOmissions`) 가 0 개다. 생기면 저장형에서 빼야 표식이 유지된다 (대조에 들어 있다).
- 설치 걸음은 저장형 set 의 검증기 (`validateDesignSystem`) 를 지나지 않는다 — 검증기는 set 이 바꿀 수 없는 type 36 개 (manual-sheet 22 · canvas-box 9 · code-shaped 5) 와 DOM root 를 함께 쓰는 쌍을 정책으로 거절한다. 행 묶음은 기본 표의 걸음 (`defineRuleLengthForms` → 파생 사본) 을 밟는다 (§3.5 의 「같은 걸음」 은 `hydrate.ts` 의 복원 · 길이 식 · 파생 사본이고 `stateControlPadding` 은 set 의 교체 행 전용이다).
- 행 사이에 같은 객체를 함께 쓰는 묶음이 있다 (Button · LinkButton 323 객체, ActionButton · ToggleButton 65, CascaderItem · MenuItem 54, Calendar · RangeCalendar 51, RangeSlider · Slider 48 …) — 표 뒤 대입의 결과다. 행을 type 별로 내면 사본이 된다 (값은 같다, identity 에 기대는 읽기는 G1 이 본다).
- **type 별로 따로 압축하면 2.3 배다**: 저장형 전체 한 묶음 51.9 kB gzip · type 별 gzip 합 119.3 kB. binding 원본도 한 묶음 141 kB · 파일별 합 244 kB (원본 TS 기준 1.7 배). 묶음 단위 (§3.9) 는 type 하나가 아니라 함께 쓰이는 type 의 묶음이어야 한다.

### 10.5 암묵 읽기 (§6-5)

- **추적할 수 있다 (rule 표).** 활성 set 의 표를 기록 Proxy 로 바꾼 set 을 `withDesignSystemValues` 로 켜고 `codeCatalogLibraryInputs` 를 돌리면 결과 (정의 · template · token) 가 기준과 같고, rule 행 읽기 6,540 회가 48 자리에서 잡힌다 — 고정 type 을 읽는 자리 34 · 표 전체를 도는 자리 14 (`lib-probe.json` 의 `trace`).
- **binding 은 accessor 로 잡히지 않는다.** library 생성 코드는 `getPrimitiveBinding()` 을 부르지 않고 모듈 로드 때 만든 상수 `componentCatalog` 를 `.find()` 로 읽는다 (여덟 자리). 기록은 `componentCatalog` 를 accessor 로 바꾼 뒤에 건다 (Phase 1).
- 정적 조사로 찾은 자리는 87 행이다 ([inventory 1부](353-publish-document-scoped-install-inventory-validation.md) 의 「인벤토리 B」). §2.3 표에 없던 것:
  - 무조건 입력 — 글자 6 type 의 binding · rule (없으면 throw), Gantt · EventCalendar · 열 필터의 정의 5 와 template, `component-table` · `component-gantt` template.
  - rule 사이 — owner 선택자가 가리키는 type 의 행 존재 (없으면 조용히 버림) · MenuTrigger / SubmenuTrigger → Menu · SelectBoxGroup → SelectBox · LabeledValue → Input · TextField · TextArea → Input · `manualBoxRules` 의 10 쌍.
  - `originSpacing` — rule 14 개의 template 키 35 개 중 22 개가 다른 origin 의 template 이다 (Popover rule → Table · Gantt 칸 편집기 …). 행은 있고 template 이 없으면 throw 한다. 행 단위가 아니라 행 안 항목 단위로 갈린다.
  - 모듈 로드 때 전체에서 파생하는 상수는 17 묶음이다 (§2.4 의 셋 외 14).
- 「없을 때의 동작」 은 코드 판독이다 — type 을 숨겨 실행하지 않았다. 실행 대조는 Phase 1 의 G1 이다.

### 10.6 검증이 library 에서 읽는 것 (§6-11)

- `graph.ts` 의 거절 code 는 71 종 (throw 116 자리) 이고 library 를 읽는 것은 21 종이다.
- 닫힌 목록은 다섯이다 — token · trigger · capability · opcode · binding id. `library.execution` 의 멤버는 넷 (`bindingIds` · `triggerIds` · `capabilityIds` · `actionOpCodes`) 이고, §2.10 표에 `UNKNOWN_ACTION_OPCODE` (`graph.ts:2230`) · `UNKNOWN_CAPABILITY_ID` (`:2239`) 가 더 있다. 범위에 따라 실제로 줄어드는 것은 token · capability (모든 binding 의 accepts 에서 유도) · binding id (library 에 든 정의에서 파생) 다.
- 문서가 library 를 가리키는 필드는 21 항목이다. project 정의 (`DefinitionEntry`) 에 `ruleId` 는 없다 — §3.3 출발점의 `ruleId` 는 `bindingId` 하나로 읽는다. `bindingId` 값은 type 이름이 아니라 binding 의 이름이라 `bindingId → type` 대응이 의존 표에 든다.
- 검증 모듈이 library 밖의 표를 읽는 자리 둘: `conceptStatePropsOf(type)` (`graph.ts:1976` — 상호작용 spec 표) · `catalogChildKind(type)` (`graph.ts:2043` → `nestingRules.ts:33-36` 이 생성 origin library 전체를 정적으로 import). 뒤쪽은 origin 을 type 별 묶음으로 내도 core 에 전체를 붙든다 — Phase 3 에서 leaf 판정에 필요한 것만 남기고 끊는다.
- 저장형 set 검사 V9 는 S2 표의 모든 type 에 대해 binding 의 `source` 를 읽는다 (`validate.ts:723-728`). §3.7 의 「S2 rule 행 전체」 에 「모든 type 의 binding `source`」 가 더해진다 — 등록 정보로 검증 목록 옆에 싣는다 (크기는 Phase 1 에서 잰다).
- 검증 두 번 (`exchange.ts` · `receiver.ts:130`) 은 같은 기본 S2 library 객체를 받는다.

### 10.7 검증 목록 · token · 생성 시간 (§6-9 · 12)

- **검증 목록의 크기**: token 551 개 6.3 kB gzip (raw 75.6 kB — id 만이면 2.3 kB) · 실행 어휘 3.7 kB · binding id 207 개 0.9 kB → 한 묶음 11.4 kB gzip.
- **분할 전 전체 생성으로 고정한 값** (`fixed-tokens-*.json`):

  | set       | 정의 | template | token | revision    | token 순서 digest |
  | --------- | ---: | -------: | ----: | ----------- | ----------------- |
  | spectrum2 |  411 |    1,378 |   551 | `5d1ab87e…` | `164576d9…`       |
  | shadcn    |  411 |    1,378 |   553 | `92825b4f…` | `88d6ecd5…`       |

  shadcn 전용 3 (`length_size_unit_0_1` · `1_1` · `28_1`) · S2 전용 1 (`radius_control-xs`) · 같은 id 중 값이 다른 것 50 — 리뷰 Round 2 와 같다. 두 library 사이에 같은 객체를 함께 쓰는 token 은 0 개다 (본문의 실측과 같다).

- **생성 · 검증 시간** (Node 24 · 예열 뒤 중앙값 — 브라우저 절대값이 아니라 비율): library 입력 24 ms · library 전체 53 ms (shadcn 51 ms). 문서 검증은 전체 팔레트가 `readCatalogProjectContent` 10.5 ms + `createCatalogGraph` 8.6 ms, 단순 0.3 + 0.2 ms. 검증을 두 번 하는 비용은 library 생성보다 작다. 범위 library 의 시간은 구현 뒤에 잰다.

### 10.8 CSS (§6-14)

- 진입 CSS 한 장 79,493 B gzip (raw 950 kB) 중 표본이 쓴 규칙 (CDP rule usage — 층 단위로 거칠게 잡힌다): 단순 15.9 kB gzip · 폼 21.2 kB · 전체 팔레트 70.4 kB. 단순 · 폼 문서가 쓰지 않는 몫은 58 ~ 64 kB gzip 이상이다 (사용자 결정 6 의 재료).

### 10.9 페이지 단위의 재료 (§6-13)

- 여러 페이지 표본의 실측은 하지 않았다 — 문서 단위 설치가 있어야 잴 수 있다. 상한은 위 표에서 읽는다: 첫 페이지가 단순하고 다른 페이지가 무거운 문서에서 페이지 단위가 더 줄이는 양은 (문서의 필요 − 첫 페이지의 필요) 이고, 이동 때 기다리는 것은 그 차이의 묶음이다 (Fast 4G 에서 100 kB 마다 약 0.1 초 + 지연 165 ms — 첫 화면 뒤 미리 받으면 대부분 사라진다). 사용자 결정 5 는 문서 단위로 시작하고, 여러 페이지 표본의 실측은 Phase 4 뒤에 한다.

### 10.10 DOM 대응표 (§6-7)

전문: [inventory 2부 A](353-publish-document-scoped-install-inventory-dom.md). 대응표의 key 수는 실행자가 AST 로 다시 세어 대조했다.

- 정적 대응표는 넷 + context 표 하나다 (§2.5 를 고쳤다). `renderNode` 가 record 를 가르는 순서는 `DELEGATED` → 필드의 부품 → 도움말 주인 → `bindings` → `ruleDom` (`CATALOG_RAC_COMPONENTS` · `INTERNAL_RENDERERS` · 일반 요소) 다.
- 비 composite 정의 207 개의 1차 경로:

  | 경로                                          |  수 |
  | --------------------------------------------- | --: |
  | `DELEGATED`                                   |  96 |
  | `bindings`                                    |  54 |
  | `INTERNAL_RENDERERS`                          |  27 |
  | `CATALOG_RAC_COMPONENTS`                      |  17 |
  | `ruleDom` 의 일반 요소 (표 밖)                |   8 |
  | binding 없음 (`Image` · `MenuItem`)           |   2 |
  | 자기 경로 없음 (주인이 그린다 — indicator 셋) |   3 |

- **표에 있어도 1차 경로가 아닌 항목이 있다.** `CATALOG_RAC_COMPONENTS` 41 key 중 24 · `INTERNAL_RENDERERS` 37 key 중 10 은 같은 type 이 앞 표에 먼저 잡힌다. RAC 쪽 6 은 홀로 선 항목의 host 조회로만 닿고, 18 은 닿는 경로를 찾지 못했다. 「전체 설치 = 지금 동작」 대조는 이 항목들의 loader 를 증명하지 못한다 — Phase 2 에서 닿는지 먼저 가르고 (project 정의에 `ruleId` 가 없으므로 닿지 않을 가능성이 높다), 닿지 않는 항목은 loader 를 만들지 않고 표에서 뺀다.
- `domBinding.runtime.ts` 의 `RAC.*` 사용은 94 곳 · 고유 export 76 (값 75) 이고 값 75 개 모두 설치본 (1.22.1) 에 하위 경로가 있다 — namespace import 를 하위 경로로 바꾸는 데 막히는 export 는 없다.
- 구현 모듈 117 개의 RAC import · lazy 자리 24 · 표 밖에서 type 으로 구현을 고르는 분기 25 가 2부 A-4 ~ A-6 에 있다. 파일 수준 닫힘은 `C/runtime/domView.components.tsx:5` 가 `S/components/index.ts` barrel 을 읽어 과대하다 — 실제 묶음은 빌드로 본다.

### 10.11 실행 중에 만드는 UI (§6-8)

전문: [inventory 2부 B](353-publish-document-scoped-install-inventory-dom.md) — 원본을 여는 코드 16 행 (여는 함수 · 주인 type · 시나리오 · 켜져 있어야 하는 prop · 닫힘이 쓰는 정의 type) · `*Origins.ts` 24 파일 · RAC 직접 생성 29 행.

- 원본 template 방식의 대부분은 주인 원본의 자식 자리라 명시 참조 닫힘으로 따라온다 (§2.8 에 적었다). 열 메뉴 · 행 메뉴 · 칸 편집기 · 열 필터는 `codeCatalogLibraryInputs` 가 `component-table` · `component-gantt` template 의 자식 끝에 붙인다.
- **따로 선언해야 하는 것은 상수 id 로 읽는 자리다**: `GANTT_TASK_TEMPLATE` (`C/resolution/resolver.ts:4263` — 문서에서 견본 행을 지웠어도 library 의 것을 읽는다) · 대화상자 정체 상수 넷 (`C/document/dialogIdentity.ts:8-16` → `dialogSample.ts`) · Cascader 경로 조각의 label template (`C/runtime/cascader.ts:1400`).
- **출발점에 하나가 더 있다**: `ProjectEntry.toastShapeId` (`C/document/types.ts:1173`) 가 가리키는 project 정의. page 노드에서 닿지 않을 수 있고, 규칙에 toast Do 가 없어도 실패 알림이 그 모양으로 뜬다 (§3.3 에 넣었다).
- 선언의 쓸모는 「조용한 미표시」 를 검사로 바꾸는 것이다 — `TableMenuOrigin` · `FilterMenuOrigin` 은 부품 id 가 없으면 `null` 을 그린다.
- RAC 직접 생성 29 행은 그 모듈의 import 로 잡힌다. 따로 선언할 원본은 없지만 모양은 진입 시트의 class 에 기댄다 (Menu · Popover · Tooltip 의 생성 시트) — CSS 가 한 장인 동안은 영향이 없고, 선택 Phase 6 을 고르면 이 class 들이 분할의 입력이다.
- 한계: 시나리오 문구 일부 (일정 날짜 목록을 여는 동작 · FilterBar 각 메뉴의 trigger) 는 코드 판독이다. 브라우저에서 여는 것은 G3 다. overlay 계열 이름으로 훑어 `Button` · `Link` 를 노드 없이 그리는 자리는 세지 않았다.

### 10.12 lazy 묶음의 CSS (§6-15)

- Publish 진입에서 닿는 동적 import 는 55 곳 (대상 모듈 45 · 외부 specifier 4) 이고, **lazy 모듈이 import 하는 `.css` 는 0 개다.** JS 의 `.css` import 는 `P/App.tsx:41` · `:42` · `P/publishBaseStyles.ts:1` 셋뿐이고 모두 진입의 정적 그래프다. lazy 전용 외부 패키지에도 CSS 가 없다.
- 그러므로 진입 시트로 올릴 것이 없고, G6 의 「함께 쓰는 CSS 파일 0」 은 지금 상태가 기준선이다.
- **다만 preload 목록에 진입 CSS 가 든 Publish 청크가 지금도 둘이다** (`executeCollectionEndpoint-*` · `filterBar.components-*` 의 `__vite__mapDeps` — 배포 dist 에서 확인). lazy 청크가 진입 청크를 되읽으면 번들러가 그 CSS 를 preload 의존으로 붙인다. G6 의 산출물 검사에 「preload 목록에 `.css` 가 든 청크 수 (기준선 2)」 를 더한다 (§3.5 에 적었다).

### 10.13 확장 지점 (§6-6)

전문: [inventory 3부](353-publish-document-scoped-install-inventory-extension-points.md) §2 ~ §5. 줄 번호 · 심볼 · 함수 이름은 AST 추출, 호출 형태 · 분류 · 순서는 코드 판독이다.

| 항목                                         | 수                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 전용 모듈 호출 (함수 × 모듈 묶음)            | 461 묶음 · 802 줄 — compositionRoot 127 · presence 174 · resolver 93 · session 32 · interactions 35    |
| 전용 모듈 없이 core 안에 든 type 문자열 비교 | 801 자리 · 252 함수 — presence 525 · resolver 123 · compositionRoot 104 · session 26 · interactions 23 |
| 전용 모듈 (type 전용 + type 을 key 로 둔 표) | 115 개                                                                                                 |
| `collections/` 정적 import 심볼              | 196 행 — 문서에 데이터가 없어도 실행되는 것 12                                                         |
| 순서가 결과에 닿는 자리                      | 26 — spread 7 · 먼저 맞은 가지가 이기는 사슬 6 · 앞 걸음의 결과를 읽는 고정 순서 13                    |

분류별 묶음: resolve 때의 투영 193 · 배치 파생 65 · 데이터 조회 57 · 상호작용 35 · presence 26 · session controller 23 · 기타 62. 호출 형태별: 호출 전에 type 으로 가름 171 · 표식 prop · 파생 값으로 가름 83 · 모든 record 에 부르고 안에서 거름 78 · 무조건 생성 9 · 섞임 11 · 읽지 않음 109 (모두 presence 의 helper).

설계에 닿는 것:

- **`presence.ts` 는 파일 전체가 여러 type 의 전용 로직이다** (type 비교가 든 함수 137 개). §2.6 의 다섯 모듈은 일부였다.
- **한 type 의 기여가 세 지점에 걸친다.** resolver 가 표식 prop 을 붙이고 presence 가 파생 값으로 바꾸고 `styleOf` · `recordStyle` 이 읽는다 (Table · Carousel · Resizable · StepList · Timeline · OtpInput · Cascader · SelectBox · ActionBar · Calendar — 3부 §5.4). 한 지점만 빠지면 실패 없이 빈 값이 된다 → 등록 단위는 type 이다 (§3.5 에 넣었다).
- **모든 record 에 부르는 형태에는 type 을 묻는 자리가 없다.** `flatten` 의 후처리 · `styleOf` · `recordStyle` · `partsFor` · `planInstances` 와 presence 의 사슬 함수가 그렇다. 설치된 기여만 돌면 누락이 조용히 지나간다 → 누락을 묻는 자리를 record 가 type 을 얻는 곳 하나로 둔다 (§3.5).
- **순서 의존은 `compositionRoot.ts:2213` 하나가 아니다.** `styleOf` 의 spread 에서 Resizable · StepList · Timeline 은 작성 값에 지고 SelectBox · Checkbox 도움말 · waterfall 은 이긴다. 같은 순서가 `flatten` 과 `planInstances` 에 두 벌 있다. core 의 고정 순서 표 (§3.4) 는 3부 §5 의 26 자리를 그대로 옮긴다.
- **이미 lazy 인 선례는 §3.4 와 반대로 동작한다.** `eventCalendarQuery` 가 오기 전 `boundRows` 는 실패하지 않고 빈 행을 돌려준 뒤 도착하면 `refreshRows` 한다 (`catalogPreviewSession.ts:5558-5565`). 이 자리는 그대로 둔다 (§3.5 「이미 lazy 인 자리는 그대로」) — 새 등록부 조회만 실패를 알린다.
- **데이터가 없어도 실행되는 `collections/` 심볼 12**: 날짜 시계 6 · `onFormulaEngineLoaded` · endpoint 실행기 · 제출기 생성 2 · 요청 slot 2 · `sharedDefinitionSources`. §3.5 「항상 필요한 가벼운 값은 엔진과 다른 파일에」 의 대상이다. 실행기 · 제출기는 빈 목록으로 객체를 만들 뿐이라 조건부 생성으로 바꾼다.

**작업량의 추정과 실측.** §5 는 고치는 파일을 약 40 ~ 60 으로 추정했다. 실측은 전용 모듈 115 · RAC 를 root 로 import 하는 34 파일 · core 다섯 · binding 과 생성기를 더해 160 파일 안팎이다 (약 3 배). 범위는 그대로이고 (승인된 Phase 2 ~ 4 의 내용이다) 추정이 얕았던 것이다 — §5 를 고쳤다. Phase 4 는 평면 하나가 아니라 type 묶음 단위로 나눠 반영한다 (R9 의 「자리 단위로 나눠 반영」).

**Phase 4 의 순서.** 먼저 전용 모듈의 정적 import 를 등록부 뒤로 옮긴다 (461 묶음 — 상한 164 / 152 kB, §10.3). core 안의 type 문자열 비교 801 자리는 모듈을 끌어오지 않으므로 그 자리에 남긴다. core 넷 안에서 표본이 실행하지 않은 함수의 몫 (§10.3 — `compositionRoot` 63 % · `catalogPreviewSession` 88 % · `presence` 47 % · `resolver` 44 %, 단순 문서) 에는 누르지 않은 handler 와 오류 경로가 섞여 있어 type 으로 가를 수 있는 양을 지금 수치로는 알 수 없다. 전용 모듈을 옮긴 뒤 G4 를 재고, 목표에 못 미치는 만큼만 `presence.ts` 를 type 별 파일로 가른다.

### 10.14 조회가 실패할 때의 상태 (§6-16)

전문: [inventory 3부](353-publish-document-scoped-install-inventory-extension-points.md) §1 (단계 코드 · 진입 경로 · journal 밖 부수 효과). 아래 세 행의 코드는 실행자가 직접 읽어 확인했다.

| 진입 경로                      | 실패하면                                                                                                                                                                                                                                                  | 재개                                                                                             |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 부팅 (첫 root · snapshot 수신) | journal 이 없다. `createRoot` 밖으로 그대로 나가고 receiver 는 구독자의 예외를 받지 않는다. session 은 runtime 만 새것 · root 는 이전 것 (첫 로드는 없음) 으로 갈린다 (`catalogPreviewSession.ts:878-903`)                                                | 재개할 자리가 없다 — (가) 로 session 을 새로 만든다 (§3.8 에 넣었다)                             |
| 페이지 채우기 (`fill`)         | `fill` 이 받아 **task 가 적용한 unit 전부** 를 되돌리고 `{status: "failed"}` 를 돌려준다 (`compositionRoot.ts:5281-5286`). 원복 안의 `buildLayout()` 이 같은 조회에서 다시 실패하면 `CATALOG_LAYOUT_UNRECOVERABLE` 이 `fill` 밖으로 나간다 (`:4607-4624`) | 같은 root 의 `fill(rootId, { retryFailed: true })` — task 의 첫 unit 부터                        |
| 행 · 노드 · 상태 재해석        | 계획 중이면 상태 변경 없이 호출자에게, 적용 중이면 원복 뒤 다시 던진다. `refreshState` 는 세 걸음 (행 → 구조 → 상태 독자) 이 각자 적용 · 전달되어 뒤 걸음이 실패해도 앞 걸음은 남는다                                                                     | 실패한 걸음부터 (요청은 다시 보내지 않는다 — 행은 저장소에 있다)                                 |
| 이동                           | `fill` 이 실패해도 던지지 않으므로 경로 · 페이지 값은 이미 바뀌고 뒤 걸음 (`refreshState` · `loadRouted`) 이 그대로 실행된다 — 화면은 shell 로 남는다                                                                                                     | `pendingFillRoots({ failed: true })` 로 찾아 채우기만 다시                                       |
| Do 실행                        | 실행 값 쓰기에는 journal 이 없다. `setRuntimeProps` 는 걸음마다 부수 효과라 중간에서 실패하면 앞 걸음이 남는다                                                                                                                                            | 실패한 Do 부터 — 앞 Do · 제출은 다시 하지 않는다 (dispatcher 의 예외 처리는 Phase 4 에서 읽는다) |

- **resolve 도중 journal 밖 부수 효과가 있다**: root 의 `rowsRead` · `cascaderCuts`, session 의 `rememberRowQuery` (microtask 로 조회 요청이 나갈 수 있다) · `ownerViews` · 일정 창 기억 · `paginationsOf` 등록. resolve 가 뒤에서 실패해도 남는다 — 재시도가 같은 요청을 한 번 더 낼 수 있으므로 G5 의 「제출 · 요청 횟수 대조」 에 조회 요청을 넣는다.
- **배치 단계의 조회 실패는 (나) 의 전제를 깬다.** (나) 는 `fill` 이 실패를 돌려준다고 보지만, 조회가 `styleOf` · `recordStyle` 단계에서 실패하면 원복이 같은 자리에서 다시 실패해 `fill` 이 던진다. 누락 확인을 record 생성 자리 하나로 올리면 (§3.5) 실패는 적용 전에만 나고 원복은 확인을 통과한 record 만 다시 그린다.
- **같은 탭에서 다른 파일을 열 때** (`P/App.tsx:213-306`): 파일마다 project · session · receiver · runtime · root 를 새로 만들고 이전 것은 `dispose` 한다. 늦게 끝난 load 는 `generation` 으로 버린다. 탭 수명으로 남는 것은 받은 모듈과 등록부 · 준비한 library 캐시 (`designSystem/library.ts` 의 `prepared` · `pending`) · set hydrate 캐시 · `derivedFromActiveSet` memo · 모듈 로드 때 파생한 상수 (1부 B-2 의 17 묶음) 다. 파일마다 다시 계산할 것은 필요 집합 · 활성 코드 집합 · 그 코드들의 원본 선언 검사다. 범위 설치의 늦은 결과도 같은 `generation` 검사를 지난다.

### 10.15 S2 와 shadcn 의 전체 · 차이 자료 크기 (G0 · 결정 7)

`set-probe.mjs` (Node gzip level 9, 항목마다 따로 압축). 본문 「shadcn에서 실제로 달라지는 값」 의 수치를 따로 다시 잰 것이다.

| 자료                                      | 전체 (gzip)                            | 차이                                                                          |
| ----------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------- |
| 기본 토큰 (leaf 81)                       | 582 B (S2 596 B)                       | 같음 64 · 다름 17 (반경 9 · control 높이 4 · 아이콘 크기 4) — 161 B           |
| 교체 규칙 (9 type)                        | 8,540 B (raw 102 kB)                   | type 별 512 ~ 3,398 B. 차이 형식은 만들지 않았다                              |
| 정의 (토큰 + 규칙)                        | 9,121 B                                | —                                                                             |
| 생성 시트 160 장                          | —                                      | 9 장 + 테마 초기 변수 시트가 다르다                                           |
| CSS 한 장 (autoprefixer 전)               | 118,541 B (S2 로 만든 한 장 118,858 B) | 다른 시트만 15,750 B · 줄 단위 집합 차 143 줄 994 B (순서를 무시한 크기 감각) |
| 동봉 전체 (`{definition, revision, css}`) | 128,696 B                              | —                                                                             |

- 본문의 수치와 맞는다 (582 B · 8,540 B · 다른 시트 9 장 + 초기 변수). CSS 는 autoprefixer 를 거치지 않아 본문의 119,213 B 보다 0.6 % 작다. 토큰 차이 161 B 는 본문의 144 B 와 차이 표기가 달라서다.
- **동봉 자료의 92 % 가 CSS 다.** 차이 보관이 전송에서 줄일 수 있는 양은 CSS 쪽이 최대 약 117 kB, 토큰 · 규칙 쪽이 최대 7 ~ 8 kB 다. 결정 7 의 전송 절감은 CSS 차이 복원이 성립할 때만 의미가 있다 — 순서와 원문이 같아야 하는 조건 (본문 「CSS」) 을 G1 · G2 로 먼저 본다.
- shadcn 사이트의 방문자는 지금 진입 CSS 79 kB 와 동봉 CSS 약 119 kB 를 함께 받는다. 동봉 CSS 는 minify 되지 않은 원문이다 (같은 S2 한 장이 진입에서는 79 kB).
- library token 의 차이 (S2 551 → shadcn 553 · 같음 500 · 값 다름 50 · 추가 3 · 제거 1) 는 §10.7 과 같다.

### 10.16 목표와 측정 조건의 제안 (§6-10)

사용자 결정 1 · 2 로 올린다. 확정되면 §8 에 적는다.

| 항목                   | 제안                                                                                                                                                        | 근거                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 표본                   | §10.1 의 셋                                                                                                                                                 | 단순 · 폼은 Builder 에서 조립 · 전체 팔레트는 불리한 경우                                           |
| 단순 문서의 첫 로드 JS | 기준 1,005,659 B 대비 −30 % (≤ 704 kB gzip)                                                                                                                 | 세 평면의 상한 414 kB (41 %) 안. 상한에는 type 으로 받는 미실행 코드와 장치가 더하는 몫이 빠져 있다 |
| 전체 팔레트의 허용 폭  | 끝까지 받은 JS 1,426,980 B 의 +3 % 이내 · 첫 화면 시각 5,101 ms 의 +5 % 이내                                                                                | 장치가 더하는 것 (검증 목록 11 kB · 의존 표 · 등록부) 과 3 회 측정의 폭 (5,073 ~ 5,277 ms — 4 %)    |
| 측정 조건              | Chrome · DevTools Fast 4G · CPU 4 배 · HTTP/2 · cold · 탭 visible · 1440 × 900 · 3 회 중앙값. 「첫 화면」 = `[data-catalog-id]` 가 처음 붙은 뒤 두 번째 rAF | §10.2 — 배포 (GitHub Pages) 가 HTTP/2 다. HTTP/1.1 로 재면 1.2 초가 더 나온다                       |
| 초기 로드 3 초의 대상  | 단순 · 폼 문서                                                                                                                                              | 지금 3,043 · 3,225 ms 로 이미 넘는다. 전체 팔레트 (5,101 ms) 는 「나빠지지 않는다」 로만 본다       |

- 이 조건에서 첫 화면 시각의 대부분은 회선이다 (§10.2). −30 % (약 300 kB) 는 Fast 4G 에서 약 0.3 초이고, 프로젝트 파일을 JS 와 나란히 요청하면 약 0.17 초가 더 준다 — 단순 · 폼 문서가 3 초 아래로 내려올 여지가 있다. 실제 값은 Phase 2 의 G4 에서 잰다.
- 폰트 (Pretendard 2 파일 1.5 MB) 는 첫 화면 뒤에 오고 이 ADR 의 범위 밖이다 — 수신량으로는 JS 전체보다 크다는 것만 적는다.

### 10.17 G0 판정

| G0 가 요구하는 것                                     | 기록                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| 표본 문서 셋 고정                                     | §10.1                                                                           |
| 수신량 · 요청 수 · 첫 화면 시각의 기준선              | §10.2                                                                           |
| 평면별 상한                                           | §10.3                                                                           |
| 의존 추적 가능 여부                                   | §10.5 (rule 표는 가능 · binding 은 accessor 로 바꾼 뒤)                         |
| 검증이 library 에서 읽는 것의 전수와 검증 목록의 크기 | §10.6 · §10.7                                                                   |
| S2 와 shadcn 의 전체 및 차이 자료 크기                | §10.15                                                                          |
| 자리 인벤토리                                         | §10.10 ~ §10.14 · [inventory](353-publish-document-scoped-install-inventory.md) |
| 사용자 결정 1 · 2 확정                                | §8                                                                              |

- 상한이 목표에 못 미쳐 범위에서 뺄 평면은 없다.
- §6 의 3 은 가상 빌드 (external · stub) 대신 실행 coverage 와 정의 닫힘으로 쟀다. 모듈을 stub 으로 바꾼 빌드는 지금 구조에서 정적 import 가 그대로 남아 평면을 가르지 못한다 — 가른 빌드의 실제 수신량은 각 Phase 의 G4 가 잰다.
- §6 의 13 (여러 페이지 표본) 은 문서 단위 설치가 생긴 뒤 잰다 (§10.9).
- Phase 0 에서 설계 절을 고친 곳: §2.5 · §2.6 · §2.8 · §2.10 · §3.3 · §3.5 · §3.7 · §3.8 · §5.

## 11. Phase 1 기록 (2026-12-25)

장치를 넣었다. 제품은 전체 설치 그대로다 (Publish 가 여는 library 는 전체 범위 하나) — 달라진 것은 Publish 의 부팅 순서와 프로젝트 파일을 요청하는 시점뿐이다. 스크립트 · 원자료는 Phase 0 와 같은 run 폴더 (로컬).

### 11.1 넣은 것

| 무엇                    | 어디                                                                                                        | 내용                                                                                                                                                                                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 문서 선행 로드          | `P/catalogProject.ts` · `P/App.tsx` · `P/openProject.ts`                                                    | 읽기 (`readCatalogProject*` — library 없이) 와 검증 (`loadedCatalogContent`) 을 갈랐다. 순서는 파일 → 범위 → library → 선언 원본 확인 → 검증 → session                                                                                           |
| 프로젝트 파일 조기 요청 | `apps/builder/publish/index.html` · `apps/publish/index.html` 의 inline script                              | 진입 모듈은 정적 import 가 모두 온 뒤에 실행되므로 첫 요청을 HTML 에서 시작해 `window.__compositionProjectRequest` 에 걸어 둔다. 본문까지 받아 둔다. 앱은 주소가 같을 때 한 번 쓴다 (`catalogProjectRequestUrl` 과 같은 식 — 정적 테스트가 대조) |
| 범위                    | `C/scope/libraryScope.ts`                                                                                   | `CatalogLibraryScope` (정의 · template 집합과 키) · `LibraryValidationLists` · 범위 키 (동기 hash)                                                                                                                                               |
| 의존 표                 | `C/scope/dependencyTable.ts` (읽기) · `C/scope/buildDependencyTable.ts` (생성) · `C/scope/openedOrigins.ts` | 정의 → template 루트 · part rule 자식, template → 정의 · 자식 · 나무의 루트, binding id → 정의, type → 선언한 원본, 정의 → 생성 중 읽은 rule 행 · 등록 정보. `closeLibraryScope` 가 닫는다 (template 은 나무 전체와 주인까지)                    |
| 필요 집합               | `C/scope/requiredSet.ts`                                                                                    | 문서 entry 의 모든 문자열 (값 · key) 에서 library id 를 찾는다 — 새 필드가 생겨도 놓치지 않고, 넓게 잡는 쪽으로만 틀린다. project 정의의 `bindingId` · 기능 사용 (바인딩 · collection · endpoint · 보기 · 계산 식 · Do 종류)                     |
| 범위 library            | `C/document/codeCatalogLibrary.ts` 의 `codeCatalogLibraryInputs(theme, scoped)`                             | 범위의 정의만 만든다 (등록된 type 전체를 돌지 않는다). token · 실행 어휘 · binding id 는 검증 목록 전체. 만든 token 이 목록에 없거나 다르면 `CODE_CATALOG_SCOPE_TOKEN`                                                                           |
| 등록 정보 accessor      | `C/componentCatalog.ts` 의 `primitiveRegistration` · `withRegistrationFilter`                               | library 생성 코드의 `componentCatalog.find` 일곱 자리를 옮겼다 — 범위 · 추적이 걸리는 이음매                                                                                                                                                     |
| 범위 키                 | `C/designSystem/library.ts` · `active.ts` · `C/runtime/designSystemInstall.ts`                              | 준비 캐시 (`prepared` · `pending`) 의 키 = set 키 + 범위 키. `derivedFromActiveSet` 의 키에 활성 범위. set 의 library 는 graph 가 읽는 범위의 것을 찾는다. session 은 자기 범위로 set library 를 준비한다                                        |
| 복구 (가)               | `C/scope/scopedLoad.ts` `loadWithScope`                                                                     | 범위 계산 · library · 선언 원본 · 검증 중 어디서 실패하든 전체 범위로 처음부터 다시 한다. 전체가 거절하면 그 사유로 거절. 밀려난 load 는 복구를 시작하지 않는다. 끄는 스위치는 `window.__compositionScopeRecovery = false`                       |

Publish 의 `scopeOf` 는 지금 `undefined` (전체) 를 돌려준다 — 범위 시도 자체가 없다.

### 11.2 G1

`C/scope/__tests__/adr353ScopedLibrary.test.ts` (25 건) · `adr353ScopedLoad.test.ts` 의 앞 6 건 · `P/__tests__/adr353SampleScopes.test.ts` (5 건). 기준은 같은 set 의 전체 설치다 — 「같다」 만 증명한다.

| 대조                                                                     | 입력                                                                          | 결과                                                                                          |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 정의 · template · rule · part rule = 전체의 그 범위                      | S2 · shadcn 각각 정의 411 개 단독 + 무작위 조합 1,000 건                      | 차이 0                                                                                        |
| token 전체 (id · ref · 종류 · 값 · 출처 · 순서) · 실행 어휘 · binding id | 위 모든 범위                                                                  | 전체 설치와 같음                                                                              |
| 전체 범위의 revision                                                     | 범위 경로로 전체를 만든 것과 전체 설치                                        | 같음 (S2 `5d1ab87e…` · shadcn `92825b4f…` — §10.7 의 고정값 그대로)                           |
| Badge 유무                                                               | S2 · shadcn × Badge 있는 범위 · 없는 범위                                     | token 은 그 set 의 전체 목록                                                                  |
| shadcn 의 자기 token                                                     | Badge 없는 범위                                                               | 길이 token 셋이 남고 S2 전용 하나는 없다                                                      |
| 대조군 — S2 목록으로 shadcn 범위를 읽기                                  |                                                                               | `CODE_CATALOG_SCOPE_TOKEN` 으로 거절                                                          |
| 대조군 — 두 set 의 목록 합치기                                           |                                                                               | token 순서 · revision 이 달라진다                                                             |
| 수용 · 거절                                                              | token 직접 참조 · 쓰지 않는 type 의 When · 없는 token · 없는 When · 없는 정의 | 사유 코드까지 전체 library 와 같음                                                            |
| 저장형 set                                                               | Switch 없는 범위 + Switch 를 교체하는 shadcn · 교체 행이 잘못된 set           | 정상 set 은 준비되고 잘못된 set 은 거절                                                       |
| 표본 문서 셋                                                             | §10.1 의 파일 (fixture `P/__tests__/fixtures/adr353/`)                        | 범위로 연 문서 = 전체로 연 문서. 범위는 단순 9 · 폼 80 · 전체 팔레트 321 정의 (§10.3 과 같다) |

원복 RED (변이 → 실패 → 바이트 복원, `red-check.sh`): part rule 자식을 닫지 않음 · 범위 token 을 전체 목록으로 바꾸지 않음 · template 의 주인을 데려오지 않음 · binding id 를 범위 정의에서 유도 — 넷 모두 잡혔다.

### 11.3 의존 표의 읽기 기록

- 범위 생성이 표 전체를 도는 자리가 둘 있었다 — `registeredCatalogTypes()` (만들 type 목록) 와 `withOriginSpacing` (모든 rule 의 `originSpacing`). 둘을 범위 순회로 바꾸기 전에는 정의 하나의 생성도 rule 행 187 개 · 등록 정보 201 개를 모두 읽은 것으로 잡혔다.
  - type 목록은 범위의 정의 id 에서 읽는다.
  - `originSpacing` 은 범위에 든 정의의 type 만 읽는다. template 의 주인 type 은 그 나무 안에 있어 범위가 template 을 가지면 주인도 가진다 (G1 이 확인). 범위에서는 rule 이 이름 붙인 template 이 없어도 던지지 않는다 — §10.5 의 「Popover 를 쓰는 문서는 Table · Gantt 의 template 이 없으면 throw」 가 범위 읽기에서 풀린다.
- 바꾼 뒤의 기록: 정의 하나가 읽는 rule 행은 중앙값 4 · 최대 70 (등록 정보도 같은 규모). Text 는 자기 행과 자기 등록 정보만 읽는다.
- **기록에 든 rule 행 · 등록 정보만 보이게 하고 다시 만들어도 같다** — S2 정의 411 개 단독 + 조합 300 건, shadcn 411 개 단독. 기록에 든 행 하나 (Button 의 Icon) 를 숨기면 달라진다 (대조군). Phase 3 가 rule 행 · binding 을 범위로 받을 근거다.
- origin template 은 Phase 1 에서 전체를 계산한 뒤 범위로 자른다 (`selectionItemTemplates` 가 다른 원본의 부품을 복사한다). origin 자료를 범위로 받는 것은 Phase 3 다.

### 11.4 G5 (Phase 1 몫) · G6

- **G5** (`adr353ScopedLoad.test.ts` 10 건): 범위 계산 · library (묶음 요청) · 선언 원본 · 범위 검증의 실패를 각각 주입 — 복구를 켜면 전체 library (자기 키로 준비된 그 객체) 로 같은 문서, 끄면 주입한 실패가 그대로 나온다. 의존 표의 한 항목 (원본의 template 루트) 을 빼면 library 생성이 `DANGLING_TEMPLATE` 로 실패하고 복구하면 전체와 같다. 필요한 선언 원본 (Gantt 의 새 작업 행) 을 뺀 범위는 검사가 잡고 한 번 복구한다. 전체가 거절하는 파일은 복구 뒤에도 그 사유로 거절된다. 준비 캐시가 찬 뒤에도 전체 범위는 범위 library 를 다시 쓰지 않는다.
- **G6**: `publishFirstLoad.build.test.ts` 에 산출물 사실 다섯을 더했다 — eval · Function 생성자 · Worker · 글자가 아닌 인자의 동적 import 0, 코드에 든 원격 host 12 개가 기준선에서 늘지 않음, CSS 파일 한 장, preload 목록에 CSS 가 든 청크 둘 (기준선), 진입 HTML 의 inline script 하나가 시트 · 진입 모듈 앞.
  - 이 게이트의 빌드는 `NODE_ENV=test` 로 돌고 있었다 (테스트 실행기가 띄워 React 개발판이 묶였다 — 개발 경고의 host 넷 · 풀리지 않은 동적 import 둘이 더 잡혔다). 스크립트가 배포 모드로 고정한다.
  - 문서 형식 · contract version 변경 0. 거절 문구는 G1 의 수용 · 거절 대조와 기존 Publish 테스트 (84 → 89 건) 가 본다.
  - `adr345RuleReadGate` 의 `designSystem/library.ts` 항목을 4 → 7 로 올렸다 (기본 set 의 검증 목록을 한 번 읽는 자리).

### 11.5 브라우저 확인

배포 설정으로 Phase 1 을 빌드해 (`dist-phase1`) 기준선 빌드 (`8a147fa803`) 와 같은 표본 셋을 열었다 (`compare-dists.mjs` · `measure-load.mjs`).

| 표본        | DOM 본문 (id 난수 정규화) | 화면 캡처 (화면 단위) | 노드 수 | 오류 | 프로젝트 파일 요청 순서 |
| ----------- | ------------------------- | --------------------- | ------- | ---- | ----------------------- |
| 단순        | 같음                      | 1 장 중 차이 0        | 7       | 0    | 68 번째 → 3 번째        |
| 폼          | 같음                      | 1 장 중 차이 0        | 54      | 0    | 68 번째 → 3 번째        |
| 전체 팔레트 | 간트 「오늘 선」 위치만   | 30 장 중 차이 0       | 989     | 0    | 68 번째 → 3 번째        |

Chrome 159 · WebKit 27.2 같은 결과다. 전체 팔레트의 DOM 차이는 캡처 시각에 따라 움직이는 `--gantt-grid-position` 하나다 (같은 빌드끼리도 달라진다).

**첫 화면 시각** (§8 결정 2 의 조건 · 3 회 중앙값 · 같은 시점에 번갈아 측정):

| 표본        | 기준선   | Phase 1 (두 번)  | 프로젝트 파일 도착 |
| ----------- | -------- | ---------------- | ------------------ |
| 단순        | 2,965 ms | 2,854 · 2,861 ms | 2,672 → 369 ms     |
| 폼          | 3,219 ms | 3,036 · 3,038 ms | 2,708 → 367 ms     |
| 전체 팔레트 | 5,012 ms | 4,869 · 4,857 ms | 2,816 → 498 ms     |

- 첫 로드 JS 는 1,005,659 → 1,006,752 B gzip (+1,093 B — 장치의 몫). 수신 JS 66 파일 1,016,265 B.
- 단순 문서는 순서를 바꾼 것만으로 3 초 아래다. 폼은 3.04 초 — 받는 양을 줄이는 Phase 2 이후의 몫이다.

**독립 확인 (evaluator · 2026-12-25)** — 구현자와 다른 에이전트가 이 worktree 의 dev 서버 (`localhost:5174`) 를 사용자 Chrome 에서 열어 확인했다 (Builder 조작은 Claude in Chrome · Publish 탭은 chrome-devtools-mcp, CPU 배율 미확인). **FAIL 0.** 증거는 run 의 `artifacts/evaluator-phase1/` (`observations.json` · 화면 캡처).

| 시나리오                 | 결과                    | 관찰                                                                                                                                                                                                      |
| ------------------------ | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Builder → Publish 열기 | PASS                    | 새 프로젝트에 Text · Button · TextField · Table 을 놓고 열었다 — 노드 30, 프로젝트 요청 (`blob:`) 1 회 · 44 ms (`readyState: loading`), `__compositionProjectRequest` 는 쓰인 뒤 비워진다, console 오류 0 |
| B Canvas · Preview       | PASS                    | Canvas 와 Compare mode 의 Preview iframe 이 같은 내용 (노드 30), undo · redo · 새로고침 뒤 유지, console 오류 0                                                                                           |
| C 파일 선택으로 열기     | PASS (교체는 경로 없음) | `?project=` 없이 열면 파일 선택 화면, 폼 · 단순 표본이 열린다. 프로젝트가 열린 뒤에는 파일 입력이 없어 같은 탭 교체를 화면에서 할 수 없다 (이번에 바뀌지 않은 분기)                                       |
| D 잘못된 파일            | PASS                    | 글자 파일 · 모양이 다른 JSON → `UNSUPPORTED_PROJECT_FORMAT`, 없는 정의 id → 그 id 를 든 거절, 「Try again」 뒤 정상 파일이 열리고 Select · 달력이 동작                                                    |
| E 없는 주소              | PASS                    | 프로젝트 요청은 경우마다 1 회, unhandledrejection 0 — HTML 응답 → `PROJECT_NOT_FOUND`, 연결 실패 → `Failed to fetch`, HTTP 400 → `PROJECT_HTTP_400`                                                       |

- evaluator 가 보지 못한 것: 배포 빌드 (위 `dist-phase1` 대조가 본다) · WebKit (sandbox 에서 실행 실패 — 위 표의 WebKit 대조는 실행자가 sandbox 밖에서 돌렸다) · 풀리지 않는 주소 (`http://[`) · 실제 404 응답.
- run ledger 의 `live-exercise pass` 는 기록하지 못했다 — worktree 로 옮긴 세션은 증거 파일을 Read 한 기록이 남지 않는다 (`.agent/memory/run-ledger-worktree-read-hook.md`). 결론은 이 절이 정본이다.

### 11.6 크기와 시간 (`table-probe.mjs`)

| 무엇                            | 값                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| 의존 표 (JSON 그대로)           | 30.6 kB gzip (raw 418 kB) — 정의 5.1 · template 16.5 · binding id 1.9 · 읽기 기록 7.2 |
| 검증 목록                       | 11.4 kB gzip (§10.7 과 같다)                                                          |
| 표 생성                         | 1.6 ms + 읽기 추적 0.7 초 (정의 411 개를 하나씩 읽는다 — 빌드 때)                     |
| library 생성 (Node 24 · 중앙값) | 전체 53 ms · Text 하나의 범위 1.6 ms · Button 6.6 ms · Form 18 ms                     |

### 11.7 다음 Phase 로 넘긴 것

- **의존 표와 검증 목록을 산출물에 싣는 일** — 표는 Phase 2 (DOM 구현을 고르는 데 처음 쓴다), 검증 목록은 Phase 3 (정의를 줄일 때부터 필요하다 — 그 전에는 11 kB 를 더할 뿐이다). 지금은 생성기와 테스트로만 있다. 표는 id 문자열을 그대로 실어 30.6 kB 다 — 실을 때 번호로 줄인다.
- **선언 원본의 자리** — 지금은 `openedOrigins.ts` 한 곳 (항목 하나: Gantt 의 새 작업 행). Phase 4 에서 type 기능 등록과 함께 그 코드 옆으로 옮기고 G3 의 정적 검사를 건다. §10.11 이 든 나머지 (대화상자 정체 상수 넷 · Cascader 의 경로 조각 label) 는 library 를 읽지 않고 이미 해석된 record 의 id 를 비교하는 자리라 선언할 것이 없다.
- **`validate` 가 읽는 binding `source`** (§10.6) 와 set 의 token 수집을 실행 모듈 없이 하는 일 — Phase 3.
- 프로젝트 파일이 없는 주소 (`/manifest.json` 이 404) 에서는 library 를 부팅 때 준비하지 않는다 — 파일을 처음 열 때 준비한다.

### 11.8 판독 (실행 범위 끝 1 회)

Phase 0 · 1 의 코드 변경을 다른 에이전트가 판독했다 (2026-12-25). **CRITICAL 0 · HIGH 0 · MEDIUM 0** — production 에서 재현되는 결함은 없다 (Publish 의 범위는 전체다). LOW 넷 가운데 범위를 켜는 Phase 2 에서 결함이 되는 셋을 지금 고쳤다. HIGH 가 없어 수리 검증 라운드는 열지 않고 닫는다.

| 지적                                                                                                                                                                                      | 처리                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| runtime 이 rule 을 상수 이름으로 읽는다 — `compositionRoot.ts` 의 `library.rules.get("Modal")?.underlay`. DialogTrigger 아래 Dialog 는 Modal 노드 없이 modal 이라 그 범위에 Modal 이 없다 | 선언에 rule 을 더했다 (`openedOrigins.ts` — `Dialog: { rules: ["Modal"] }`). 범위가 선언한 rule 행을 갖고 (`CatalogLibraryScope.rules`), `missingOpenedOrigins` 가 library 에 없으면 잡는다. 테스트 추가 |
| `requiredSetOf` 가 project 정의의 `bindingId` 가 `constructor` · `toString` · `__proto__` 일 때 던진다                                                                                    | 표를 자기 키로만 읽는다 (`Object.hasOwn`). 테스트에 그 입력을 더했다                                                                                                                                     |
| G6 의 동적 import 검사가 보간이 든 template literal (``import(`./types/${t}.js`)``) 을 통과시킨다                                                                                         | 정규식을 고쳤다 — 보간 없는 글자만 허용                                                                                                                                                                  |
| `catalogProjectRead.test.ts` 의 거절 대조가 같은 구현끼리 견준다                                                                                                                          | 기대 사유를 글자로 적었다 (`DANGLING_DEFINITION`)                                                                                                                                                        |

- 판독이 남긴 관찰: library 대조만으로는 runtime 의 상수 이름 읽기가 보이지 않는다 — 같은 문서를 전체 · 범위 library 의 session 으로 열어 record 를 견줘야 드러난다. 그 대조는 G2 (type 단독 문서 전부의 resolved tree) 이고 Phase 2 에서 넣는다. 판독은 정의 411 개를 body 에 하나씩 놓은 문서에서 차이 0, DialogTrigger + Dialog 조합에서 위 한 건을 찾았다.
- 범위 밖 관찰 (HEAD 에도 있는 코드): `App.tsx` 의 `await next.receiveDesignSystem(shipped)` 뒤에 `generation` 확인이 없어, 그 사이 다른 파일을 열면 밀려난 load 가 화면을 덮을 수 있다 (재현하지 않음).

## 12. Phase 2 기록 (2026-12-25)

Publish 가 문서가 쓰는 DOM 구현만 받는다. Builder · Preview · 테스트는 전체 설치 그대로다 (결정 3). library (정의 평면) 는 아직 전체 범위다 — 이 Phase 에서 줄어든 것은 DOM 구현 코드뿐이다. 스크립트 · 원자료는 같은 run 폴더의 `artifacts/phase2/` (로컬).

### 12.1 넣은 것

| 무엇             | 어디                                                                                                                                                               | 내용                                                                                                                                                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| family           | `C/runtime/dom/<family>.ts` 32 개 (+ 옮긴 구현 `delegated.<family>.ts` 28 · `bindings.<family>.ts` 14)                                                             | 한 type 군의 DOM 구현을 자료 하나 (`DOM_FAMILY`) 로 낸다 — 위임 렌더러 · DOM binding · 내부 렌더러 · RAC 컴포넌트 · slot context · parts · Provider 행. key 는 모두 312 개 (위임 96 · binding 45 · 내부 36 · RAC 41 · slot context 45 · parts 49)                                                                               |
| key 표 · loader  | `C/runtime/domFamilies.ts`                                                                                                                                         | 어느 key 가 어느 family 의 것인지와 family 를 받는 닫힌 loader 표 (`() => import("./dom/<family>")`). family 를 import 하지 않는다 — core 가 「구현 없음 (일반 요소로 그린다)」 과 「그 family 가 아직 설치되지 않음」 을 가르는 근거다                                                                                         |
| 설치 · 조회      | `C/runtime/domInstall.ts` · `domFamilyState.ts` · `domFullInstall.ts`                                                                                              | `installCatalogDomFamily` 는 같은 family 를 여러 번 받아도 한 번만 등록한다. `installCatalogDomFamilies(names)` 는 모두 받은 뒤에 설치한다. 조회 자리는 `requireCatalogDom(kind, key)` 를 먼저 부르고, 미설치면 `CatalogDomNotInstalledError` (family · 종류 · key) 다. 전체 설치는 부수 효과 모듈 하나                         |
| core 의 표       | `C/runtime/delegatedDom.runtime.ts` (223 → 31 kB) · `domBinding.runtime.ts` (342 → 302 kB) · `domRegistry.runtime.ts` · `racSlotScope.tsx` · `providerContexts.ts` | 정적 표 다섯이 설치로 채우는 표가 됐다. core 에 남은 것은 모든 문서가 쓰는 13 binding (frame · text · heading · icon …) 과 `icon` 내부 렌더러, Text · Heading 의 slot context 다. Provider 행은 제 family 를 안다 (그 family 가 보일 때만 값을 채운다)                                                                          |
| parts            | `C/runtime/domParts.ts`                                                                                                                                            | core 의 렌더 함수 (`renderNode` · `ruleDom` · core binding) 가 type 전용 분기 안에서 쥐던 컴포넌트 · hook 49 개를 `catalogDomPart("<key>")` 조회로 바꿨다. 표 조회만 옮기면 이 정적 참조가 family 의 코드를 core 에 그대로 붙잡는다. 조회는 그리는 자리에서만 한다 — 비교 · 분기 조건에 쓰지 않는다 (§12.9)                     |
| 문서 → family    | `C/runtime/domFamilyPlan.ts` · `C/scope/{dependencyTable,buildDependencyTable,requiredSet}.ts`                                                                     | 정의마다 필요한 family 를 계산해 의존 표의 `dom` 에 싣는다 (정의의 `bindingId` · rule binding 의 `source` · slot 이 소비하는 context · type 직접 대응 `CATALOG_DOM_FAMILY_TYPES`). 문서의 family 는 **실제로 인스턴스가 되는 정의** 위에서 합친다 (`instantiatedDefinitions` — part rule 의 자식은 selector 라 따라가지 않는다) |
| Publish 의 설치  | `P/openProject.ts` · `P/App.tsx`                                                                                                                                   | library 를 준비한 뒤 문서의 family 를 받아 설치하고 session 을 만든다. 밀려난 load 는 설치하지 않고, 설치를 기다리는 사이 밀려났으면 거기서 끝나며 파일 자원을 놓는다                                                                                                                                                           |
| 부팅 힌트        | `P/boot.ts` · `C/scope/{domFamilyHints,buildDomFamilyHints}.ts` · `C/scope/generated/domFamilyHints.ts` · `packages/shared/scripts/generate-dom-family-hints.ts`   | 진입 HTML 의 두 번째 module script (`async`). 조기 요청한 프로젝트 파일의 글자에서 library 정의 id 와 `bindingId` 를 읽어 family 를 앱 청크와 나란히 요청한다. 힌트일 뿐이다 — 무엇을 설치할지는 앱이 정한다. 표는 생성물이고 (정의 389 · binding id 187, 3.8 kB gzip) 정적 테스트가 library 와 대조한다                        |
| 복구             | `P/openProject.ts` `installDocumentDom` · `C/runtime/domFamilyBoundary.tsx` · `domFamilyState.ts` `setCatalogDomRecovery`                                          | (가) 문서의 family 를 받지 못하면 전체 family 를 한 번 시도한다. (나) 그리는 중 미설치 family 를 만나면 그 조회가 family 의 요청을 기다린다 (React Suspense) — 이미 그려진 것은 숨겨질 뿐 남아 있고, 설치되면 같은 record 를 다시 그린다 (family 당 한 번). 둘 다 `window.__compositionScopeRecovery = false` 로 끈다           |
| 빌드             | `apps/builder/vite.publish.config.ts` · `apps/builder/scripts/publish-first-load-modules.mjs`                                                                      | 부팅 모듈을 두 번째 진입으로 묶고 빌드 뒤 HTML 에 넣는다. 청크 묶음 둘 — `publish-boot-data` (부팅 모듈의 것) · `publish-core` (모든 문서가 받는 것, 차트 계산 제외). JS 의 `modulepreload` 는 쓰지 않는다 (§12.3)                                                                                                              |
| 전체 설치의 자리 | `apps/builder/src/main.tsx` · `preview/index.tsx` · `apps/builder/src/test/domFamilies.ts` · `packages/shared/vitest.setup.ts` · `P/__tests__/setup.ts`            | Builder · Preview 진입과 세 패키지의 vitest setup 이 `domFullInstall` 을 import 한다. setup 은 `beforeAll` 의 동적 import 다 — 정적 import 는 테스트 파일의 `vi.mock` 보다 먼저 모듈을 만든다                                                                                                                                   |
| 집행             | `.githooks/pre-push` · `package.json` `test:publish-scope`                                                                                                         | catalog · 컴포넌트 · Publish 앱 · Publish 빌드가 바뀐 push 에서 `C/scope` · Publish 스위트 · `apps/builder/src/publish/__tests__` 를 돌린다 (ADR 「집행」 — Phase 1 에서 빠져 있었다)                                                                                                                                           |

새 컴포넌트의 DOM 구현을 두는 절차 (family 모듈 → key 표 → 힌트 표 재생성) 는 `.claude/skills/component-design/references/registration.md` 4 번에 적었다.

### 12.2 G2

`P/__tests__/adr353DomFamilies.test.tsx` (13 건). 기준은 같은 코드의 전체 설치다.

| 대조                                         | 입력                                                                                         | 결과                                                                             |
| -------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| key 표 = 각 family 모듈이 실제로 설치하는 것 | family 32 개                                                                                 | 같음. 두 family 에 든 key 0, loader 는 제 이름의 family 를 준다                  |
| 계산된 family 만 보이게 하고 그린 markup     | library 정의 411 개를 body 에 하나씩 놓은 문서                                               | 전체 설치와 같음 · 미설치 조회 0                                                 |
| record 단위 조회 (닫힌 overlay 안 포함)      | 위 문서 × 정의의 유한 prop 선택지 (`propChoices`) · boolean prop, session 의 runtime 과 함께 | 계획 밖 family 조회 0                                                            |
| core 가 그리는 type 을 다른 type 안에        | 모든 `type-*` 정의 × family 없는 type (Group · frame · Icon …) 을 자식으로                   | 계획 밖 family 조회 0                                                            |
| 상속 flag 아래의 markup                      | 정의 411 개 × page root 의 `isDisabled` · `isReadOnly` · `isRequired`                        | 전체 설치와 같음 (Provider 행도 family 와 함께 가려진다)                         |
| 표본 문서 셋                                 | §10.1 의 파일                                                                                | 전체 설치와 같음. family 는 단순 1 (`button`) · 폼 10 · 전체 팔레트 31 (전체 32) |
| 대조군 — 계획에 없는 family 의 type          | Button 문서에서 `button` 을 뺀다                                                             | 일반 요소로 그리지 않고 `CatalogDomNotInstalledError`                            |

- page 의 static markup 대조 하나로는 부족했다 — prop 값이 바꾸는 부품 (InlineAlert 의 variant 아이콘) · 닫힌 overlay 안 (AlertDialog 의 제목 글리프) · 원본을 분리한 구조 (field 의 control Group) · Provider 행을 보지 못한다. 가운데 세 줄은 판독이 찾은 누락을 재현하면서 더한 것이다 (§12.9 — 더하자 각각 2 · 11 · 1 건이 실패했고 수리 뒤 0 이다).
- 그 전에도 한 번 빈틈이 있었다 — `catalogDomPart` 가 부품이 이미 설치돼 있으면 family 제한을 묻지 않았다. 브라우저에서 단순 문서가 `picker` 의 부품을 복구로 받는 것을 보고 찾았고, 조회가 늘 `requireCatalogDom` 을 먼저 부르게 했다.
- 가벼운 부품 여섯은 core 의 정적 import 다 (`CatalogPickerValueTypography` · `CatalogPickerSelectionSlot` · `CatalogAlertGlyph` · `CatalogMoreActionsName` · `CatalogUnavailableGlyph` · `InlineAlertIcon`) — 자기 컴포넌트를 끌고 오지 않아 family 로 가를 이유가 없고, 쓰는 type 과 다른 family 에 두면 계획이 놓친다.
- **브라우저** (`compare-dists.mjs` — Phase 1 빌드 대 Phase 2 빌드, 배포 설정, 표본마다 10 회): Chrome 159 는 단순 · 폼의 DOM 이 10 회 모두 같고 화면 캡처 320 장 (단순 10 · 폼 10 · 전체 팔레트 300) 중 차이 0, 오류 0. WebKit 27.2 는 DOM 같음 · 320 장 중 1 장 차이 · 오류 0 — 그 한 장은 간트 「오늘 선」 이 두 캡처 사이에 1 px 넘어간 것이다 (Phase 2 빌드만 24 회 연속으로 찍으면 처음 4 회와 뒤 20 회로 갈리고, 뒤의 값이 Phase 1 빌드 12 회와 같다 — `screen-probe.mjs`). 전체 팔레트의 DOM 차이는 Phase 1 때와 같은 `--gantt-grid-position` 하나다.
- 수리 검증이 남긴 마지막 수리 (§12.9 — 실패 기록 비우기) 뒤의 빌드로 대조 2 회 · 조작 · 요청 실패 실험을 다시 돌렸다 — 두 브라우저 모두 위와 같다 (캡처 차이 0).
- resolved tree 와 생성 CSS 는 이 Phase 에서 달라질 수 없다 (library 와 session 은 전체 범위 그대로이고 CSS 는 한 장이다). 범위 library 의 session 으로 record 를 견주는 대조 (§11.8 의 관찰) 는 library 범위를 켜는 Phase 3 에 둔다.

### 12.3 G3 · G5

- **설치** (`P/__tests__/adr353DomInstall.test.tsx` 11 건): 문서를 열면 그 문서의 family 만 설치되고, 같은 탭의 두 번째 파일은 받은 것에 더한다. 밀려난 load 는 설치하지 않는다. family 를 기다리는 사이 밀려난 load 는 거기서 끝나고 (`SCOPED_LOAD_SUPERSEDED`) 검증한 파일의 자원을 놓는다. family 요청이 실패하면 전체를 한 번 설치하고, 복구를 끄면 그 실패가 나온다.
- **복구 (나)**: 그리는 중 미설치 family 를 만나면 그 family 를 설치한 뒤 같은 record 를 다시 그려 전체 설치와 같은 DOM 이 된다. **이미 그려진 요소는 그 요소 그대로 남는다** — 기다리는 동안 숨겨졌다가 같은 노드로 돌아온다 (§3.8 「기존 root 와 입력 요소는 유지한다」). 받을 수 없는 family 는 한 번만 요청하고 그 원인이 오류가 된다. 복구를 끄면 누락이 그대로 오류다.
  - 처음 구현은 error boundary 가 페이지 전체를 다시 mount 했다 — 입력 값은 session 에 있어 남았지만 요소가 새로 만들어졌다 (판독 재현). 조회가 family 의 요청을 던지고 Suspense 가 기다리는 방식으로 바꿨다. toast 영역도 같은 boundary 안이다 (프로젝트의 Toast 모양이 거기서 그려진다).
  - 기다리는 동안 화면은 잠깐 비어 보인다 (숨김) — 문서 높이가 줄어 스크롤 위치는 맨 위로 갈 수 있다. 계획이 맞으면 일어나지 않는 경로다.
- **힌트** (`C/scope/__tests__/adr353DomFamilyHints.test.ts` 4 건 · 위 파일의 3 건): 생성된 표가 library 와 같다. 정의 하나짜리 파일의 글자가 가리키는 family 는 계획의 family 를 모두 덮는다. 부팅 모듈은 앱의 모듈을 import 하지 않고, 조기 응답은 사본을 읽는다 (앱이 본문을 읽을 수 있어야 한다).
- **브라우저 조작** (`g3-interact.mjs` · 배포 설정 빌드 · Chrome 159 · WebKit 27.2 같은 결과): 표본 문서에서 누를 수 있는 요소를 열고 닫았다 — 단순 1 · 폼 4 · 전체 팔레트 95 개 (대상 125 중 눌린 것). family 누락 메시지 0 · 오류 0. 전체 팔레트는 조작 중 JS 요청이 하나 늘었다 (이미 `lazy` 인 자리).
- **요청이 계속 실패** (`date` family 의 청크를 막는다 — 폼 · 전체 팔레트): 복구를 켜면 경고 한 번 뒤 전체 family 를 시도하고, 그것도 같은 청크에서 실패해 「프로젝트를 불러올 수 없습니다 … 다시 시도」 화면이 된다 (빈 화면이 아니다). 끄면 바로 그 오류다. 그 청크를 쓰지 않는 단순 문서는 영향이 없다.
- **요청이 한 번 실패** (`fail-once.mjs` — 첫 요청만 실패시킨 뒤 새로고침, Chrome · WebKit 같은 결과):

  | 실패한 청크                                     | 첫 로드                                                    | 새로고침 |
  | ----------------------------------------------- | ---------------------------------------------------------- | -------- |
  | core (진입이 정적으로 읽는 청크)                | 빈 화면 (Phase 1 빌드도 같다)                              | 열린다   |
  | family (`button` — 부팅 힌트의 요청이 실패한다) | 열린다 — 앱의 설치가 같은 주소를 다시 요청한다 (요청 2 회) | 열린다   |
  - **진입 HTML 의 `modulepreload` 는 뺐다.** 넣었을 때 WebKit 에서 core 청크가 한 번 실패하면 새로고침을 두 번 해도 그 청크를 다시 요청하지 않아 (요청 수 1 그대로) 빈 화면이 남았다 — Builder 빌드가 lazy 청크에서 겪은 것과 같은 결함이다 (ADR-242 후속 · `vite.shared.ts` `lazyJsWithoutModulePreload`). 링크가 없는 Phase 1 빌드와 지금 빌드는 첫 새로고침에 열린다. 산출물 게이트가 `modulepreload` 0 을 본다.
  - 판독이 물은 「부팅 힌트의 실패가 앱의 설치를 막는가」 (ADR-244 의 Chrome module map 기록) 는 이 판에서 재현되지 않았다 — 앱의 요청이 다시 나간다.

- 원복 RED (변이 → 실패 → 바이트 복원, `red-check.sh`) 14 행 모두 잡혔다. 처음 7: MenuItem 의 type 대응을 뺌 · `renderNode` 의 조회 guard 를 뺌 · 인스턴스 닫힘이 part rule 자식을 따라감 · 열 때 설치하지 않음 · boundary 가 설치하지 않음 · 힌트 표가 낡음 · key 표에서 한 key 를 뺌. 판독 수리 7: 부품 조회를 비교에 씀 · 설치 뒤 밀려남 확인을 뺌 · field type 의 family 대응을 뺌 · Toast 의 family 대응을 뺌 · Suspense 를 뺌 · 실패한 family 를 다시 기다림 · 진입 HTML 에 `modulepreload` 를 되살림.

### 12.4 G4 — 크기와 시간

**정적 closure** (`adr209-bundle-closure.mjs` · gzip, 파일별 합 — 비율은 기준선 대비):

| 무엇                            | 기준선 (`8a147fa803`) | Phase 1     | Phase 2                            |
| ------------------------------- | --------------------- | ----------- | ---------------------------------- |
| 진입이 정적으로 닿는 JS         | 1,005,659 B           | 1,006,752 B | 790,591 B (7 파일)                 |
| + 단순 문서의 family (`button`) | —                     | —           | +9,451 B → **800,042 B** (−20.4 %) |
| + 폼 문서의 family 10 개        | —                     | —           | +149,887 B → 940,478 B (−6.5 %)    |
| CSS                             | 79,493 B              | 79,493 B    | 79,493 B (한 장 그대로)            |

**실제 요청** (Chrome 159 · Fast 4G · CPU 4 배 · HTTP/2 · cold · 탭 visible · 3 회 중앙값, Phase 1 빌드와 같은 시점에 번갈아 두 번씩 — `measure-load.mjs`):

| 표본        | 첫 화면 — Phase 1 | 첫 화면 — Phase 2 | 첫 화면 전 JS — Phase 1 | 첫 화면 전 JS — Phase 2 | 끝까지 받은 JS                            |
| ----------- | ----------------- | ----------------- | ----------------------- | ----------------------- | ----------------------------------------- |
| 단순        | 2,808 · 2,865 ms  | 2,641 · 2,548 ms  | 66 파일 1,016,265 B     | 17 파일 809,543 B       | 같음                                      |
| 폼          | 3,028 · 3,054 ms  | 2,922 · 3,011 ms  | 66 파일 1,016,265 B     | 70 파일 945,533 B       | 같음                                      |
| 전체 팔레트 | 4,931 · 5,030 ms  | 4,811 · 5,036 ms  | 66 파일 1,016,265 B     | 106 파일 1,051,983 B    | 113 파일 1,428,071 → 153 파일 1,462,216 B |

- **단순 문서 ≤ 704 kB** (결정 1): **아직 못 미친다 — 800,042 B, 남은 폭 약 96 kB.** 이 평면의 상한으로 잡았던 171 kB (§10.3) 보다 많은 206 kB 를 줄였다. 목표는 세 평면의 합으로 정한 값이라 정의 (Phase 3) · type 기능과 데이터 (Phase 4) 가 남은 폭을 맡는다.
- **G4 를 읽은 방식** (실행자 판단 — 완료 보고에 올린다): 단순 문서 목표는 세 평면의 누적 값이라 이 Phase 혼자 닿을 수 없다. 이 Phase 는 「이 평면이 제 몫을 냈는가」 (상한 171 kB 대비 206 kB) 와 「전체 팔레트가 나빠지지 않았는가」 로 닫고, 목표 판정은 Phase 4 뒤에 한다. §4 의 「Gate 를 넘지 못하면 그 평면의 범위를 전체로 둔다」 는 평면이 제 몫을 내지 못한 경우의 규칙이라 적용하지 않았다.
- **3 초** (결정 2): 단순 2.55 ~ 2.64 초로 통과. **폼은 2.92 · 3.01 초 — 경계다** (Phase 1 은 3.03 · 3.05 초). 두 측정 중 하나가 3 초를 넘는다. 받는 양이 더 줄어드는 Phase 3 · 4 뒤에 다시 판정한다.
- **전체 팔레트** (결정 1 의 「나빠지지 않음」): 끝까지 받은 JS 는 기준선 1,426,980 B 의 +2.5 % (허용 +3 %), 첫 화면은 Phase 1 과 같은 수준이고 기준선 5,101 ms 의 +5 % 안이다. 요청 수는 113 → 153 으로 늘었다.
- 진입 HTML 에 `modulepreload` 를 두었을 때는 더 빨랐다 — 단순 2,339 · 2,378 ms · 폼 2,708 · 2,745 ms (같은 시점의 Phase 1 은 2,801 · 2,803 / 2,994 · 2,988 ms). WebKit 의 결함 (§12.3) 때문에 뺐다. 발견 단계를 줄이는 다른 방법 (정적 청크를 module script 로 싣기 등) 은 재지 않았다 (§12.7).
- 묶음 설정 전의 첫 빌드는 Phase 1 보다 느렸다 — 단순 3,263 ms · 125 파일. family 를 동적 import 로 바꾸자 번들러가 두 family 가 함께 쓰는 모듈마다 청크를 냈고 (첫 로드 112 파일, 각각 따로 압축), family 요청은 앱 청크가 실행된 뒤에야 시작됐다. 고친 순서: 모든 문서가 받는 것을 한 청크로 (`publish-core`) → 부팅 힌트 → 그 묶음이 rendering barrel 을 타고 끌어온 차트 계산 110 kB 를 뺌.

### 12.5 G6

- 기존 스위트 (수리 뒤 전체 실행): shared 4,985 · Publish 113 · Builder 의 unit 프로젝트 12,989 건 통과, 실패 0 (Builder · Preview 는 전체 설치다 — setup 이 `domFullInstall` 을 싣는다). 세 패키지 type-check 통과.
- `publishFirstLoad.build.test.ts` 12 건 — eval · Function 생성자 · Worker · 글자가 아닌 동적 import 0, 원격 host 는 기준선 목록 그대로, CSS 한 장, module script 는 둘 (앱 · 부팅), `modulepreload` 0, 부팅 청크의 정적 import 0, 산출물에 `domFullInstall` 없음 (Publish 가 전체 설치 모듈을 정적으로 싣지 않는다). 「preload 목록에 CSS 가 든 청크 둘」 은 「preload 목록의 CSS 는 HTML 이 실은 그 시트뿐」 으로 바꿨다 — 청크 수는 묶음 설정에 따라 움직이는 대리 값이었다.
- 동적 import 의 인자는 닫힌 표 (`CATALOG_DOM_FAMILY_LOADERS`) 의 글자 경로뿐이다.
- 문서 형식 · contract version 변경 0. 거절 문구는 바뀌지 않았다 (library 와 검증은 손대지 않았다).
- 경로를 따라 고친 정적 게이트 여섯: `adr345RuleReadGate` · `adr318D1List` · `adr321D1Assembly` · `adr335RacAnatomy` (옮긴 구현 파일을 읽는다) · `adr334GanttIdentity` (생성된 힌트 표를 허용 목록에) · `adr308GroupSelection` (7 자리 → toggle 5 · card 1 · disclosure 1). `publishBuild.static` 은 진입 둘 · Publish 자신의 청크 묶음 둘로 고쳤다.

### 12.6 설계와 달라진 것

- **단위는 type 이 아니라 family 다** (§3.5 를 고쳤다). 한 구현을 여러 type 이 쓰는 자리가 많아 (picker · date · toggle) type 별 loader 는 같은 모듈을 가리키는 이름만 늘린다. 32 개로 나눈 기준은 「함께 쓰이는 구현」 이다.
- **의존 표를 산출물에 싣지 않았다** (§11.7 은 Phase 2 로 적었다). DOM family 는 library 가 전체인 동안 실행 중에 계산할 수 있다 — Publish 가 library 를 만든 뒤 그 표를 만든다. 싣는 일은 library 를 줄이는 Phase 3 로 옮긴다. 대신 부팅 힌트 표 3.8 kB 를 실었다.
- **RAC 의 root import 는 남았다.** root specifier 의 named import 약 30 파일과 `domBinding.components.tsx` 의 namespace import 는 그대로다 — family 로 옮겨진 뒤에는 첫 로드에 닿지 않아 번들이 달라지지 않는다. core 의 값 import 만 하위 경로 · parts 로 바꿨다.
- **가르지 않은 것**: RAC 컴포넌트 표의 닿지 않는 18 key (family 에 그대로 실었다) · landmark · scroll area · Toast (Button 을 거쳐 RAC Select · Slider 를 끈다) · `parseColor` 는 core 에 남았다.
- **family 사이에 함께 쓰는 청크는 번들러의 기본 분할이다** — 폼 문서가 70 파일을 받는다. 묶음 단위 조정은 Phase 7 (§3.9). (보강에서 RAC 공용 모듈만 한 청크로 묶었다 — §12.11 (3).)
- **계속 실패하는 family 청크는 오류 화면이다.** 전체 설치도 같은 파일을 요청하므로 (가) 가 구하지 못한다 — 새로고침으로 다시 받는다.
- **Provider 행이 늦게 설치되면** 그 아래가 다시 mount 된다 (Provider 의 중첩이 달라진다). 복구 (나) 에서만 생기고, 첫 화면 전 설치에서는 생기지 않는다.

### 12.7 다음 Phase 로 넘긴 것

- 의존 표 · 검증 목록을 산출물에 싣기, `deploy.yml` 의 산출물 확인 — Phase 3.
- 범위 library 의 session 으로 record 를 견주는 G2 (§12.2) — Phase 3.
- G3 의 「선언하지 않은 원본을 여는 호출」 정적 검사 — Phase 4 (선언을 코드 옆으로 옮길 때, §11.7).
- G5 의 「경로 · 입력 · 표 상태 · 미저장 변경 · 제출 횟수」 대조 — 이 Phase 의 (나) 는 record 가 완성된 뒤의 다시 그리기라 session 을 건드리지 않는다 (테스트가 요소가 남는 것까지 본다). 계산 도중의 실패는 Phase 4.
- 묶음 단위 (폼 70 파일) 와 첫 로드의 발견 단계 줄이기 (`modulepreload` 없이 — 0.15 초 안팎의 몫, §12.4) — Phase 7. 부팅 모듈이 `publish-rac-shared` 를 family 와 나란히 요청하는 것도 여기서 잰다 (지금은 family 청크가 도착한 뒤에 발견된다).
- 폼 문서의 3 초 판정 (§12.4) — Phase 3 · 4 뒤.
- 바운드 목록의 「더 보기」 를 실제 문서로 그리는 테스트 — 판독이 250 행 collection 문서로 재현했고 수리는 구조로 막았다 (부품 조회를 비교에 쓰지 못한다). 그 문서를 만드는 fixture 는 없다.

### 12.8 작업량

새 파일 93 (family 74 · 등록부 7 · 힌트 4 · 부팅 1 · 테스트와 setup 5 · 문서 조각 2), 고친 파일 36 (skill 문서 넷 포함). 옮긴 구현은 약 6,400 줄이다 (`delegatedDom.runtime.ts` 5,200 · `domBinding.runtime.ts` 1,400 — codemod `split-table.mjs` · `partize.mjs` · `gen-families.mjs`). §5 의 추정 (전체 약 160) 안이다.

### 12.9 판독 (실행 범위 끝 1 회 + 수리 검증 1 회)

Phase 2 의 코드 변경을 다른 에이전트가 판독했다 (2026-12-25). **HIGH 3 · MEDIUM 1 · 미확인 2 · LOW 3.** HIGH 셋은 판독이 실제 `App.tsx` 를 jsdom 에서 돌려 재현했다. 모두 수리했다.

| 지적                                                                                                                                                        | 처리                                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HIGH — 목록의 「더 보기」 가 무관한 family 를 차례로 요구한다. `Item === catalogDomPart("TreeLoadMoreItem")` 이 「Tree 의 것인가」 를 tree family 로 물었다 | 모양 (`tree` · `list` · `menu` · `table`) 을 호출자가 넘긴다 — `loadMoreLook` 은 부품을 조회하지 않는다. 정적 게이트: 부품 조회를 비교 · 분기 조건에 쓰지 못한다 |
| HIGH — 계획이 prop · 닫힌 overlay 에 따라 쓰는 부품을 빠뜨린다 (AlertDialog 의 제목 글리프 → `menu` · InlineAlert 의 variant 아이콘 → `display`)            | 이름만 붙이는 가벼운 부품 넷을 core 의 정적 import 로 돌렸다. 게이트: record 단위 × prop 선택지 (§12.2)                                                          |
| HIGH — 밀려난 load 가 나중에 끝나 새 파일을 덮는다 (설치의 await 뒤에 generation 확인이 없었다)                                                             | 설치 뒤 밀려났으면 파일 자원을 놓고 끝난다. set 준비의 await 뒤에도 확인한다 (§11.8 이 남긴 관찰 — 같이 고쳤다)                                                  |
| MEDIUM — 원본을 분리한 field 의 control Group 이 `fieldparts` 를 요구하는데 계획에 없다 (field type 11 개)                                                  | field type 을 `fieldparts` 의 type 대응에 올렸다. 게이트: core 가 그리는 type 을 모든 type 안에                                                                  |
| 미확인 — 진입 HTML 의 `modulepreload` 가 WebKit 에서 실패를 기억한다                                                                                        | **실측으로 확인됐다** (새로고침 두 번에도 재요청 0). 링크를 뺐다 — 첫 화면 0.1 ~ 0.17 초를 내줬다 (§12.3 · §12.4)                                                |
| 미확인 — 부팅 힌트의 요청이 실패하면 앱의 설치가 막힌다                                                                                                     | 실측으로 반증됐다 (Chrome 159 · WebKit 27.2 — 앱의 요청이 다시 나간다). 코드 변경 없음                                                                           |
| LOW — Provider 행의 조용한 차이 (Toast 의 닫기 버튼이 상속 `isDisabled` 를 받지 못한다)                                                                     | Toast 를 `button` 의 type 대응에 올렸다. Provider 행이 제 family 를 알아 검증에서 함께 가려진다 — 게이트: 상속 flag 아래의 markup                                |
| LOW — toast 영역이 복구 boundary 밖이다                                                                                                                     | boundary 가 toast 영역까지 감싼다                                                                                                                                |
| LOW — pre-push 경로에 컴포넌트 폴더 · `vite.shared.ts` 가 없다                                                                                              | 더했다                                                                                                                                                           |
| (판독의 관찰) 복구가 페이지 전체를 다시 mount 한다 — 요소가 새로 만들어진다                                                                                 | Suspense 방식으로 바꿨다 (§12.3) — 그려진 요소가 남는다                                                                                                          |

- **수리 검증 (1 회)**: CRITICAL 0 · HIGH 0 · MEDIUM 0 — 재현됐던 HIGH 셋과 MEDIUM 은 수리 뒤 코드에서 재현되지 않는다. 판독이 다시 대입한 것: 250 행에 바인딩한 origin 27 종의 record 1,427 회 (계획 밖 조회 0) · 250 행 Menu 를 실제 App 에서 누르기 (첫 번에 열림 · 경고 0) · 정의 × prop 값 2,377 문서의 record 13,733 회 (0) · 밀려난 load (나중 파일이 끝까지 남는다) · 원본 template 1,378 개를 분리한 사슬 (0). `kind` 는 HEAD 의 모양과 같다 (코드 읽기).
  - 복구를 일부러 태운 확인 (계획에서 family 를 뺀다): 기다리는 동안 페이지는 숨겨질 뿐 같은 요소가 남고, 돌아온 뒤 input 과 입력 값 · 목록 · 표의 행 수 · label 연결이 누락 없는 대조군과 같다. Dialog 가 열리고 focus 가 들어가며 Escape 뒤 trigger 로 돌아온다 (`aria-hidden` · `inert` 가 남지 않는다). 받지 못한 family 는 요청 1 회 뒤 오류 화면이고 unhandled rejection 은 없다.
  - 게이트의 「부모 × core 가 그리는 자식」 을 자식 = 모든 type 으로 넓혀 38,502 쌍 (전체의 약 90 %) 을 그렸다 — 누락 0 (나머지는 판독 스크립트의 메모리 부족으로 끝내지 못했다).
  - 남긴 LOW 하나 — 받지 못한 family 를 같은 탭에서 파일을 다시 열어도 다시 요청하지 않는다 — 는 고쳤다 (파일을 열 때마다 실패 기록을 비운다 · 테스트 추가).
  - 판독이 보지 못한 것: 실제 브라우저의 스크롤 · 픽셀 (실행자의 대조가 본다) · 저장형 set 을 기다리는 동안 밀려난 load (확인 코드는 읽었다).
- HIGH 가 0 이라 실행자가 닫는다 (판독 1 + 수리 검증 1).

### 12.10 독립 확인 (evaluator · 2026-12-25)

구현자와 다른 에이전트가 이 worktree 의 dev 서버 (`localhost:5175`) 를 chrome-devtools-mcp 의 새 탭에서 열어 확인했다 (CPU 배율 없음). **FAIL 0.** 증거는 run 의 `artifacts/evaluator-phase2/` (`B-result.json` · `B-publish-families.json` · 화면 캡처).

| 시나리오                           | 결과   | 관찰                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B 여러 family 의 문서를 Publish 로 | PASS   | 새 프로젝트에 Button · TextField · Select · DatePicker · AlertDialog · InlineAlert (variant 를 Negative 로) 를 놓고 헤더로 열었다. 여섯이 보이고 InlineAlert 의 아이콘이 그려진다. 요청된 family 는 10 개 (`actions` · `button` · `card` · `date` · `fieldparts` · `listbox` · `overlay` · `picker` · `textfield` · `toggle`) — `gantt` · `chart` · `carousel` · `table` 없음. 글자 입력 · Select 고르기 · 달력에서 날짜 고르기 · AlertDialog 열고 닫기 뒤에도 family 가 늘지 않고, 누락 경고 · `CATALOG_DOM_NOT_INSTALLED` · 오류 화면 0 |
| A Builder · Preview (전체 설치)    | PASS   | Canvas 에 여섯이 그려지고 Compare mode 의 Preview 가 같은 내용이다. Preview 에서 Select 가 열린다. undo · redo · 새로고침 뒤 유지, console 오류 · 경고 0                                                                                                                                                                                                                                                                                                                                                                                  |
| C 단순 문서 · D 파일로 열기        | 미실행 | 도구 호출 한도 — 단순 문서의 요청 (family 는 `button` 하나) 은 배포 빌드 대조가 (§12.4), 파일 읽기 경로는 Phase 1 의 확인 (§11.5) 과 Publish 테스트가 본다                                                                                                                                                                                                                                                                                                                                                                                |

- 첫 번째 확인은 무효다 — `localhost:5174` 가 다른 세션 (다른 worktree) 의 dev 서버였다 (PASS 0 · FAIL 0 · BLOCKED). 5175 에 이 worktree 의 서버를 띄워 다시 했고, 시작할 때 `/src/publish/main.tsx` 의 import 경로로 worktree 를 확인했다.
- 범위 밖 관찰 (확인하지 않음): InlineAlert 를 처음 놓으면 Design 패널의 Variant 는 「Informative」 로 보이는데 그려진 것은 neutral 이다 (variant 를 한 번 고르면 맞는다). 이 Phase 가 건드린 경로가 아니다 — HEAD 와 대조하지 않았다.
- evaluator 가 보지 못한 것: 배포 빌드의 청크 요청 (§12.4 · §12.3 의 대조가 본다) · WebKit · Canvas ↔ Preview 픽셀 비교.

### 12.11 Phase 2 보강 (2026-12-25 — push 뒤)

Phase 3 의 사전 측정에서 둘이 나왔다 — push 된 Phase 2 (`8374a3497f`) 가 Builder · Preview 의 초기 번들을 키웠고, Publish 첫 로드에 RAC 의 목록 · overlay 컴포넌트가 남아 있었다. 둘 다 DOM 평면의 일이라 Phase 3 로 넘기지 않고 고쳤다. 고치고 나서 드러난 셋째 (family 가 같이 쓰는 RAC 가 잘게 쪼개져 전체 팔레트가 허용 폭을 넘음) 도 같이 닫았다.

**(1) Builder · Preview 의 초기 번들 회귀.** Phase 2 가 전체 설치 모듈 (`domFullInstall`) 을 두 진입 (`main.tsx` · `preview/index.tsx`) 에 정적으로 import 했다. 두 진입은 DOM runtime 을 `import()` 로 늦게 받는데, 전체 설치가 그것을 진입의 정적 closure 로 끌어왔다. Phase 2 는 Publish 만 재서 놓쳤다. 전체 설치 import 를 DOM runtime 을 늦게 받는 모듈 (`preview/catalog/catalogPreviewApp.ts` · `builder/catalogRuntime/domBinding.ts`) 로 옮겼다.

| 무엇 (gzip · 정적 closure)         | Phase 1 (`5c89c6a6d6`) | push 된 Phase 2   | 보강 뒤           |
| ---------------------------------- | ---------------------- | ----------------- | ----------------- |
| Builder 진입이 정적으로 닿는 JS    | 1,802,175 B (255 파일) | 1,916,179 B (380) | 1,669,239 B (263) |
| Preview 진입이 정적으로 닿는 JS    | 704,245 B (70 파일)    | 1,063,536 B (237) | 107,831 B (9)     |
| Preview 부팅 (진입 + 늦게 받는 앱) | 1,215,179 B (151 파일) | (재지 않음)       | 1,232,036 B (241) |

- Phase 1 보다 줄어든 것은 (2) 의 `sideEffects` 선언과 RAC 사슬 끊기가 Builder 빌드에도 듣기 때문이다. Preview 부팅은 Phase 1 보다 17 kB 많다 (등록부와 family 모듈 — 전체 설치다).
- Builder · Preview 의 번들에는 상한이 없다 (사용자 결정 2026-12-04) — 기록만 한다. 다만 Phase 가 뜻하지 않게 키운 것이라 되돌렸다.

**(2) 첫 로드의 RAC 사슬.** core 에 RAC 681 kB (압축 전) 가 남아 있었다. 사슬은 둘이었다 — `Toast.tsx` 의 쓰지 않는 재수출 `export { Button }` → 공용 `Button.tsx` → RAC 의 `SelectStateContext` (Select → ListBox · Popover · Dialog · Menu …) 와 `export { Slider }`, 그리고 `pickerSpinner.ts` 의 RAC root import (ComboBox · Select 의 state context).

- `packages/shared/package.json` 에 `sideEffects` 를 선언했다 (`domFullInstall.ts` 와 CSS 만 부수 효과) — 쓰지 않는 재수출이 번들에서 빠진다. shared 안의 bare import 가 그 둘뿐임을 전수 확인했다.
- picker 의 state context 둘을 parts 로 올렸다 (`RacSelectStateContext` · `RacComboBoxStateContext`). `pickerSpinner` 는 `catalogDomPart` 로, 공용 Button 은 새 조회 `catalogDomPartIfInstalled` 로 읽는다.
- Button binding 이 carousel · password 의 버튼을 parts 로 읽는다. ActionButton 이 Toolbar 를 끌지 않게 그룹 context 를 따로 뗐고 (`actionButtonGroupContext.ts`), password slot 이름도 뗐다 (`passwordVisibilitySlot.ts`).
- **`catalogDomPartIfInstalled(key)`** — family 가 설치되지 않았으면 `undefined` 다 (`catalogDomPart` 는 던진다). 다른 family 의 존재에 적응만 하는 자리에만 쓴다: 그 family 가 없으면 그 상황 자체가 없다 (picker 가 없는 문서의 Button 은 Select 안일 수 없다). 누락을 던지지 않으므로 G2 (범위 설치와 전체 설치의 markup 대조) 가 이 자리를 지킨다.
- 결과: `button` family 가 더하는 것은 6 파일 4,045 B 다 (Phase 2 는 9,451 B).

**(3) family 가 같이 쓰는 RAC 는 한 청크 (`publish-rac-shared`).** (2) 로 core 에서 나온 RAC 공용 모듈을 번들러가 「그 모듈을 쓰는 family 의 집합」 마다 청크로 냈다 — family 10 개 이상이 닿는 청크가 41 개이고 대부분 1 kB 가 안 되며 따로 압축된다. 전체 팔레트가 끝까지 받은 JS 가 1,477,032 B (182 파일 · 기준선의 +3.5 %) 로 허용 폭 +3 % 를 넘었고 폼 문서는 100 파일을 받았다 (949,509 B). RAC 패키지의 모듈 가운데 family 진입 16 개 (32 의 절반) 이상이 닿는 것을 한 청크로 묶었다 — 111 모듈 · 43,670 B, family 26 개가 닿는다 (`button` · `carousel` · `filterbar` · `resizable` · `schedule` · `toast` 는 닿지 않는다).

| 임계값 (닿는 진입 수) | 폼 문서             | 전체 family       | 묶음 크기 | family 하나만 쓰는 문서가 가장 많이 느는 폭 |
| --------------------- | ------------------- | ----------------- | --------- | ------------------------------------------- |
| 묶음 없음             | 945,054 B (98 파일) | 1,056,642 B (134) | —         | —                                           |
| 6                     | 924,926 B (55)      | 1,034,738 B (90)  | 62,137 B  | +61 kB (StepList · Disclosure)              |
| 10                    | 928,263 B (62)      | 1,039,256 B (98)  | 52,548 B  | +52 kB                                      |
| **16** (18 과 같다)   | 931,820 B (69)      | 1,042,879 B (105) | 43,670 B  | +43 kB (StepList · Disclosure · Chart)      |
| 22                    | 936,083 B (79)      | 1,047,236 B (115) | (안 봄)   | (안 봄)                                     |

- 값은 `chunk-graph.mjs` (family 진입의 정적 closure 를 직접 따라간다) 의 것이라 아래 표 (`adr209-bundle-closure.mjs` — 파일 이름으로 family 를 찾는다) 와 4 kB 안팎 다르다. 같은 스크립트 안의 비교다.
- 16 을 고른 이유: 절반 이상이 쓰는 모듈은 RAC family 를 하나라도 쓰는 문서가 거의 다 받는다. 낮추면 폼 · 전체가 더 줄지만, family 하나만 쓰는 문서가 통째로 받는 묶음이 커진다.
- 묶음 때문에 느는 문서 (family 하나만 쓸 때 · 묶기 전 대비): Chart · Disclosure · StepList +42 kB, Tabs +22 kB, Card · 내비게이션 · Tree +6 ~ 7 kB. family 19 개는 1 ~ 12 kB 준다 (작은 청크 수십 개가 한 번에 압축된다), 묶음에 닿지 않는 6 개는 그대로다. 어느 문서도 push 된 Phase 2 (그 모듈들이 core 에 있었다) 보다 많이 받지 않는다.
- 채택하지 않은 것: 작은 청크를 가까운 청크에 합치는 설정 (`entriesAware` + `entriesAwareMergeThreshold` 5 ~ 80 kB — family 밖의 코드가 섞여 단순 문서가 +4.5 ~ +250 kB) · `strictExecutionOrder` (core +24 kB · 폼 +42 kB — `includeDependenciesRecursively: false` 에 rolldown 이 권하는 설정이다. 실행 순서가 어긋난 청크는 관찰되지 않았다).

**크기와 시간 (보강 뒤).** 정적 closure (`adr209-bundle-closure.mjs` · gzip — 비율은 기준선 1,005,659 B 대비):

| 무엇                            | push 된 Phase 2        | 보강 뒤                                      |
| ------------------------------- | ---------------------- | -------------------------------------------- |
| 진입이 정적으로 닿는 JS         | 790,591 B (7 파일)     | 734,958 B (7 파일)                           |
| + 단순 문서의 family (`button`) | 800,042 B              | +4,045 B → **739,003 B** (13 파일 · −26.5 %) |
| + 폼 문서의 family 10 개        | 940,478 B              | +201,321 B → 936,279 B (73 파일 · −6.9 %)    |
| + family 32 개 전부             | 1,047,376 B (109 파일) | +312,380 B → 1,047,338 B (109 파일)          |

실제 요청 (§12.4 와 같은 조건 · Phase 1 빌드와 같은 시점에 번갈아 두 번씩):

| 표본        | 첫 화면 — Phase 1 | 첫 화면 — 보강 뒤 | 첫 화면 전 JS        | 끝까지 받은 JS                |
| ----------- | ----------------- | ----------------- | -------------------- | ----------------------------- |
| 단순        | 2,789 · 2,823 ms  | 2,433 · 2,477 ms  | 15 파일 749,582 B    | 같음                          |
| 폼          | 3,002 · 2,997 ms  | 2,935 · 2,923 ms  | 71 파일 942,399 B    | 같음                          |
| 전체 팔레트 | 4,570 · 4,744 ms  | 4,686 · 4,649 ms  | 106 파일 1,053,040 B | 153 파일 1,463,217 B (+2.5 %) |

- **단순 문서 ≤ 704 kB**: 739,003 B — **남은 폭 약 35 kB** (Phase 2 때 96 kB). 판정은 §12.4 대로 Phase 4 뒤다.
- **3 초**: 단순 2.43 ~ 2.48 초. 폼은 2.92 · 2.94 초로 여섯 회 모두 3 초 아래다 (2,886 ~ 2,960 ms). 여유가 0.06 초라 경계라는 판단은 그대로 둔다.
- **전체 팔레트**: 끝까지 받은 JS +2.5 % (허용 +3 %) · 첫 화면은 Phase 1 과 같은 수준. **허용 폭의 남은 여유는 6.6 kB 다** — Phase 3 · 4 가 받는 단위를 더 나누면 다시 닿는다. 나눌 때마다 이 값을 잰다.
- 첫 로드에 남은 RAC: `@internationalized/date` 의 달력 생성 약 29 kB · react-stately 의 color 21 kB (압축 전) — type 기능의 몫이다 (Phase 4).

**게이트와 확인.**

- `publishFirstLoad.build.test.ts` 에 셋 — 첫 로드에 RAC 의 목록 · overlay 컴포넌트 (ListBox · Menu · Select · ComboBox · Slider · Popover · Dialog · Toolbar) 가 없다 · Button 하나짜리 문서가 더 받는 모듈은 버튼의 것뿐이다 (다른 family 의 부품 · `publish-rac-shared` 가 섞이지 않는다) · 전체 family 가 더 받는 파일 수 (115 미만 — 지금 102, 묶음이 없으면 131).
- `publishBuild.static.test.ts` 에 셋 — 전체 설치 모듈은 진입이 아니라 DOM runtime 을 늦게 받는 모듈이 싣는다 · shared 의 `sideEffects` 선언 · shared 의 모듈을 부수 효과로만 import 하는 자리 (`import "…"`) 는 선언된 모듈뿐이다 (선언에 없으면 배포 빌드에서만 조용히 빠진다 — 테스트 실행기와 dev 서버는 모든 모듈을 돌린다). Publish 의 청크 묶음은 셋이다.
- 원복 RED 일곱 행이 모두 잡혔다 (바이트 복원 확인): 진입에 전체 설치를 되살림 · `sideEffects` 선언을 뺌 · `pickerSpinner` 를 RAC root import 로 · Button 이 `SelectStateContext` 를 정적으로 읽음 · button binding 이 carousel · password 를 정적으로 읽음 · `publish-rac-shared` 묶음을 뺌 · 선언에 없는 shared 모듈을 부수 효과로만 import 함.
- shared 의 import 시점 부수 효과를 전수로 봤다 — 최상위 호출문 · 대입 · 반복문은 모두 제 모듈의 표를 채우는 것이고 (`componentRulesTable.ts` 의 길이 식 · 파생 사본 등 — 모듈이 쓰이면 같이 돈다), 다른 모듈의 상태를 바꾸는 것은 `domFullInstall.ts` 하나다.
- 전체 테스트: shared 4,985 · Publish 113 · Builder 의 unit 프로젝트 12,991 건 통과 ((3) 의 묶음 설정 전 상태 — 그 뒤 바뀐 것은 빌드 설정과 그 게이트뿐이다). `pnpm test:publish-scope` · 세 패키지 type-check · `pnpm run codex:preflight` 13/13 통과.
- 브라우저 (배포 빌드 · Playwright — 실행자):
  - 배포 빌드의 Builder (Chrome 159) 에서 새 프로젝트에 13 종 (Text · Button · Table · Tabs · AlertDialog · InlineAlert · Menu · Slider · Form · Select · DatePicker · Checkbox · TextArea) 을 놓고 Compare 의 Preview 와 헤더의 Publish 를 열었다 — 둘 다 102 노드 · 같은 글자 · 버튼 7 · 입력 7, Publish 가 요청한 family 는 15 개다. `sideEffects` 선언과 전체 설치의 자리 이동은 배포 빌드의 tree-shaking 에만 닿아 dev 서버로는 보이지 않는다 — 그래서 배포 빌드로 봤다. console 의 404 둘은 하니스의 정적 서버가 SPA 경로 (`/dashboard`) 에 `404.html` 을 404 상태로 답한 것이다 (Builder 쪽은 주소로 확인, 자산 요청 실패 0).
  - Phase 1 빌드와 10 회씩 대조: Chrome 159 · WebKit 27.2 모두 표본 셋의 DOM 같음 (전체 팔레트는 간트 「오늘 선」 위치 값만 다르다) · 화면 캡처 320 장 차이 0 · 오류 0.
  - 조작: 누를 수 있는 요소 (단순 1 · 폼 4 · 전체 팔레트 95) 를 열고 닫는 동안 family 누락 0 · 오류 0 — Phase 2 와 같은 수다.
  - 요청 실패: WebKit 에서 core 청크가 한 번 실패하면 첫 로드는 빈 화면이고 새로고침에 열린다. Chrome 에서 family 청크 (`button`) · `publish-rac-shared` 청크가 한 번 실패하면 앱이 다시 요청해 첫 로드에 열린다. 계속 실패하는 family 는 전과 같이 오류 화면이다 (§12.6).
- 독립 확인 (evaluator) 은 다시 하지 않았다 — 사용자에게 보이는 동작은 바꾸지 않았고 (받는 양과 청크 구성만), Phase 2 의 확인 1 회는 이미 썼다. Phase 3 끝의 확인이 이 상태 위에서 돈다.
- 판독: Phase 2 의 판독 1 회 + 수리 검증 1 회는 이미 썼다 (§12.9). 이 보강의 변경은 다음 실행 범위 (Phase 3) 끝의 판독 범위에 넣는다.

## 13. Phase 3 기록 (2026-12-25)

### 13.1 사전 실측과 구현 설계 (실행자 — §3.5 의 구체화)

**상한** (`stub-sizes.mjs` — 자료 모듈을 빈 모듈로 바꾼 Publish 빌드의 첫 로드, gzip. 실행되지 않는 빌드다):

| 뺀 것                                       | 첫 로드 JS | 줄어드는 양 |
| ------------------------------------------- | ---------- | ----------- |
| (보강 뒤 기준)                              | 734,958 B  | —           |
| rule 표 (`componentRulesTable.ts`)          | 689,926 B  | 45.0 kB     |
| origin library (`reusableOriginLibrary.ts`) | 702,899 B  | 32.1 kB     |
| binding 색인 (`bindings/index.ts`)          | 709,381 B  | 25.6 kB     |

- 셋의 합은 약 103 kB 다 (§10.3 의 추정 79 kB 보다 크다 — origin 이 끄는 손 작성 원본 모듈과 표의 길이 식이 더해졌다).
- 첫 로드에서 그 자료를 정적으로 읽는 자리는 적다 (`importers.mjs`): rule 표는 `designSystem/spectrum2.ts` 하나, origin 은 `codeCatalogLibrary.ts` · `nestingRules.ts` 둘, binding 색인은 `componentCatalog.ts` · `domBinding.runtime.ts` · `delegatedDom.runtime.ts` · `domFamilyPlan.ts` 넷.

**구조** (이 Phase 에서 넣는 것 — 순서대로):

1. **이음매 둘** — 자료를 내주는 작은 모듈: `designSystem/defaultRuleTableSource.ts` (기본 표) · `document/originLibrarySource.ts` (원본 정의 · template). Builder · Preview · 테스트에서는 지금의 모듈을 그대로 내준다 (동작 변경 0 · 테스트 setup 변경 0). Publish 빌드만 이 두 모듈을 범위판 (`scope/scopedRuleTableSource.ts` · `scope/scopedOriginLibrarySource.ts` — 설치로 채워지는 표) 으로 바꿔 묶는다 (`apps/builder/vite.publishDefinitions.ts` 의 `publishDefinitionSeams` 플러그인 — 정적 게이트가 범위판이 전체판의 export 를 모두 내는지 본다). 등록부를 모든 진입 · 테스트 setup 에 설치하는 길 (§3.4 의 원안) 대신 이음매를 고른 이유: 표를 모듈 로드 때 읽는 상수가 17 묶음이고 (inventory B-2) 테스트 18,000 건이 그 순서에 기대어 있다.
2. **생성 단계** (`scope/buildDefinitionGroups.ts` — 빌드와 테스트가 같은 함수를 쓴다): 전체 library 에서 정의 자료를 만든다. 자료 = rule 행 (저장형 — §10.4 의 왕복, `ruleRowStoredForm.ts`) + 원본 정의 + 가공된 template (`selectionItemTemplates` 뒤). 받는 단위는 둘이다 — **공용 바탕** (정의 30 개 이상의 닫힘에 드는 것: Text · Icon · Label · Button … — 범위 문서가 한 덩어리로 받는다) 과 **정의마다의 자료** (그 정의의 닫힘에서 바탕을 뺀 것 — 문서가 직접 가리키는 정의의 것만 받는다). 닫힘은 정의 단위로 계산한다 (표가 정의마다의 간선을 싣고 실행 때 닫는다 — `closeLibraryScope` 와 같음을 생성기가 정의마다 확인한다). 표 (「정의 → 간선 · DOM family · 자료 크기」) 와 검증 목록 (token · binding id) 을 같이 낸다.
   - 단위를 고른 근거 (실측 · gzip): 문서의 닫힘이 정확히 쓰는 자료는 단순 4.9 kB · 폼 29.2 kB · 전체 팔레트 84.7 kB 다. **DOM family 단위 묶음**은 폼이 84 kB 를 받는다 (family 하나가 그 안의 컴포넌트 하나가 쓰는 것의 3 배를 든다) — 전체 모듈 (77 kB) 보다 많아 손해다. **묶음끼리 의존을 닫으면** 33 개 중 21 개가 한 덩어리로 엮여 단순 문서가 22 묶음 (95 kB) 을 받는다. **행 하나씩**은 합이 2.3 배다 (§10.4). 정의마다의 자료는 한 닫힘을 통째로 압축하고, 두 정의가 같이 쓰는 부품은 두 번 받아 한 번 설치한다.
   - 바탕의 임계값 (닫힘 수) 별 「바탕 + 받는 자료」: 10 → 단순 34.6 · 폼 38.7 kB / 20 → 22.0 · 42.0 / **30 → 12.3 · 48.6** / 40 → 8.4 · 55.6 / 60 → 7.7 · 61.3. 표는 8.9 kB · 검증 목록은 7.4 kB (실행 어휘 3.7 kB 는 싣지 않는다 — binding 이 전체인 동안 실행 때 만든다).
3. **Publish**: 파일 → 문서가 가리키는 정의 (표로 닫는다) → 바탕과 그 정의들의 자료 설치 → 범위 library (Phase 1 의 `codeCatalogLibraryInputs(theme, scoped)`) → 검증 → session. 자료는 빌드가 내는 JSON 파일이다 (코드가 아니다 — rule 표 파일은 그대로 둔다, ADR-912). dev 서버와 테스트는 전체 자료를 쓴다.
4. **전체 경로**: 받을 자료가 전체 모듈보다 크거나 (정의마다의 자료는 겹친다 — 전체 팔레트는 합이 533 kB 다) 파일에 디자인 시스템 set 이 있으면 지금의 모듈 (표 · origin 전체) 을 한 청크로 받는다 — 전체 팔레트의 허용 폭 (6.6 kB) 을 지키고, 저장형 set 의 전체 기준 검사 (§3.7) 를 그대로 둔다. set 이 있는 파일의 정의 평면은 이 Phase 에서 줄지 않는다 (§3.7 의 보류 조항).
5. **설치되지 않은 자료를 읽으면** 던진다 (조용한 `undefined` 금지 — 표의 그 type 자리에 던지는 getter 를 둔다). 첫 화면 전이면 복구 (가), 마운트된 화면이면 전체 자료를 받아 같은 session 을 다시 그리고 (판독 수리 — §13.6) 다음 로드를 전체 설치로 표시한다 (사용자 결정 4).
6. **binding 은 이 Phase 에서 가르지 않고 재서 정한다** — 상한이 25.6 kB 로 가장 작고, 로드 때 binding 전체에서 파생하는 상수가 11 묶음이다 (`componentCatalog` · `CAPABILITY_REGISTRY` …). rule 표 + origin 의 결과를 잰 뒤 판정한다.

### 13.2 진행 기록

- **이음매** (동작 변경 0): `designSystem/defaultRuleTableSource.ts` · `document/originLibrarySource.ts`. `spectrum2.ts` · `codeCatalogLibrary.ts` · `nestingRules.ts` 가 이음매로 읽는다. 저장형 rule 의 복원 (`restoreStoredRule`) 은 `designSystem/storedRule.ts` 로 옮겨 set 복원과 같이 쓴다.
- **Publish 쪽 몸체**: `scope/scopedRuleTableSource.ts` (설치로 채우는 표 — 선언됐지만 설치되지 않은 행은 읽을 때 `CatalogRuleNotInstalledError`) · `scope/scopedOriginLibrarySource.ts`.
- **G1** (`scope/__tests__/adr353RuleRows.test.ts` · `adr353DefinitionData.test.ts`): rule 행 187 개가 저장형 → JSON → 설치를 거쳐 원래 행과 같다 (값 · getter 여부 · 길이 식 · 기본 크기에서 읽는 키 — `undefined` 값 키 5 개는 표식으로 싣는다). 정의 411 개 단독과 조합 150 건에서, 바탕과 그 정의의 자료 (JSON) 만 설치한 그래프가 만든 library 가 전체 library 의 그 범위와 같다. 범위 위에 전체 자료를 설치하면 전체 library 다. 대조군: 자료에서 행 하나를 빼면 오류다.
- **빌드 단계** (`apps/builder/vite.publishDefinitions.ts`): Publish 빌드가 두 이음매를 Publish 쪽 몸체로 바꿔 묶고 (`publishDefinitionSeams`), 빌드 전에 전체 library 에서 자료를 만들어 (`scope/publishDefinitionData.ts` 를 module runner 로 실행) JSON 파일로 낸다 — `assets/definitions-<hash>/scope.json` (표 8.8 kB · 검증 목록 7.4 kB · 공용 바탕 10.8 kB = 27.3 kB gzip) 과 정의마다 `<번호>.json` (365 개). 앱에는 위치만 알린다 (`__COMPOSITION_DEFINITION_DATA__`). 전체 자료는 지금의 두 모듈을 그대로 실은 청크다 (`scope/wholeDefinitionData.ts` · 71.3 kB).
- **Publish 의 열기** (`apps/publish/src/definitionRequests.ts` · `definitionData.ts` · `openProject.ts` · `boot.ts`): 파일 → (set 이 있거나 가리키는 정의가 60 개를 넘으면 전체) → `scope.json` → 문서의 정의 닫힘 → 받을 자료가 전체 청크보다 크면 전체 → 바탕과 정의별 자료 설치 → 범위 library. 부팅 모듈이 같은 요청을 앱 청크와 나란히 시작하고 (주소당 요청 하나), 범위 문서의 DOM family 는 표의 정확한 답을 쓴다 — 힌트 표 (3.4 kB) 는 전체 경로의 문서만 받는다. `loadWithScope` 의 범위 계산은 비동기가 됐다.
- **누락** (`scopedRuleTableSource.ts` 의 알림 → `App.tsx`): 설치되지 않은 rule 행을 읽으면 그 탭의 다음 로드를 전체로 표시한다 (결정 4). 첫 화면 전이면 전체 자료를 설치하고 같은 파일을 처음부터 다시 연다 (결정 8 (가)).
- **청크 평가 순서 결함을 찾아 고쳤다** (`vite.publish.config.ts` `entryImportedFirst`): 진입 청크와 그것이 정적으로 읽는 차트 청크 (`authoring` · `selection` …) 는 서로를 import 한다. Chart family 청크는 `authoring` 을 진입보다 먼저 import 하고, 부팅 모듈은 family 를 진입이 실행되기 전에 import 한다 — family 쪽에서 먼저 평가가 시작되면 진입의 모듈 최상위 코드가 `authoring` 의 export 가 비어 있을 때 돈다 (`[...SERIES_CHART_TYPES]` → 「f is not iterable」 · 빈 화면). **push 된 Phase 2 빌드에도 같은 구조가 있다** (그때는 진입이 먼저 평가돼 드러나지 않았다 — 전체 팔레트 60 회 이상 실패 0). 부팅의 요청 시점이 달라진 이 Phase 의 빌드에서 Fast 4G · CPU 4 배로 매번 재현됐다. 수리: 진입을 import 하는 모든 청크 (145 개) 가 진입을 맨 먼저 import 한다 — 어느 쪽에서 들어와도 진입 쪽 순서로 평가된다. (rolldown 의 `strictExecutionOrder` 는 첫 로드 +24 kB — §12.11.)
- **첫 측정** (`dist-phase3c` · §12.4 의 조건 · 1 회 3 번 중앙값): 단순 2,123 ms · JS 679,486 B + 정의 자료 4 파일 28,819 B = 708,305 B (보강 뒤 2,433 ~ 2,477 ms · 749,582 B) / 폼 2,695 ms · 939,526 B (2,923 ~ 2,935 ms · 942,399 B) / 전체 팔레트 4,553 ms · 1,467,633 B (기준선의 +2.85 % — 허용 +3 %). 정적 closure 는 진입 664,859 B (보강 뒤 734,958 B). Phase 1 빌드와 대조 1 회 (Chrome): DOM 같음 · 캡처 차이 0.
- 그 뒤의 게이트 · 판독 · 최종 측정은 §13.3 부터다.

### 13.3 G1 · G2

| 대조                                                         | 입력                                                                                | 결과                                      |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ----------------------------------------- |
| rule 행: 저장형 → JSON → 설치 = 원래 행                      | 표의 187 행 (값 · getter 여부 · 길이 식 · 기본 크기에서 읽는 키), 두 번에 나눠 설치 | 차이 0 (`adr353RuleRows.test.ts`)         |
| 선언됐지만 설치되지 않은 행                                  | 읽기 · `Object.keys` · `in`                                                         | 읽으면 던진다 · 목록에는 없다             |
| 범위 자료로 만든 library = 전체 library 의 그 범위           | 정의 411 개 단독 + 무작위 조합 150 건 (바탕 + 정의별 자료, JSON 으로)               | 차이 0 (`adr353DefinitionData.test.ts`)   |
| 범위 위에 전체 자료를 설치                                   | 정의 하나의 범위 → 전체                                                             | 전체 library 와 같다 (키 순서 포함)       |
| **범위 자료만 설치한 탭의 markup = 전체 설치의 markup** (G2) | 정의 411 개 × prop 선택지 (`propChoices` · boolean)                                 | 차이 0 (`adr353DefinitionScope.test.tsx`) |
| 표본 문서를 앱의 열기 순서 (`openCatalogProject`) 로         | 단순 · 폼 (범위) · 전체 팔레트 (전체 자료 — 자료 파일 요청 0)                       | 새 전체 설치 그래프의 markup 과 같다      |
| 생성기의 닫힘 = `closeLibraryScope`                          | 정의 411 개 (정의 · template · 선언 행)                                             | 다르면 생성이 던진다 (빌드 실패)          |

- G2 가 찾은 것: **그리는 중에 다른 type 의 rule 행을 이름으로 읽는 자리** 일곱 — Calendar · RangeCalendar → CalendarGrid, SelectValue → Select, SwitchIndicator → Switch, ListBoxItem → ListBox, SideNavItem → SideNav, pending Button · ActionButton → ProgressCircle (prop 선택지까지 그려야 나왔다), Gantt · Table · EventCalendar → Badge. 정의를 만드는 중의 읽기 추적 (§11.3) 에는 잡히지 않는다. `scope/openedOrigins.ts` 에 선언했다 (그 코드 옆으로 옮기는 것은 Phase 4 — §11.7).
- 모듈 로드 때 표를 읽던 상수 하나를 함수로 바꿨다 (`ganttBadgeColors` — 설치 전에 읽힌다).
- 두 그래프를 견주는 테스트는 기준도 새 그래프다 — 한 그래프가 앞에서 그린 것이 뒤 그림에 남는다 (SideNavPanel 의 내용이 요소 id 로 기억된다).

### 13.4 G4 — 크기와 시간

**정적** (`adr209-bundle-closure.mjs` + 자료 파일 · gzip level 9 — 비율은 기준선 1,005,659 B 대비. Publish 가 받는 정의 자료는 JSON 이라 JS 와 따로 적고 합으로 판정한다):

| 무엇                                 | 보강 뒤 (§12.11)   | Phase 3                                                       |
| ------------------------------------ | ------------------ | ------------------------------------------------------------- |
| 진입이 정적으로 닿는 JS              | 734,958 B (7 파일) | 665,144 B (7 파일)                                            |
| 단순 문서 (JS + 정의 자료)           | 739,003 B          | JS 669,190 B + 자료 4 파일 30,835 B = **700,025 B (−30.4 %)** |
| 폼 문서                              | 936,279 B          | JS 868,589 B + 자료 9 파일 60,363 B = 928,952 B (−7.6 %)      |
| 전체 자료 청크 · 힌트 표 (전체 경로) | (진입 안)          | 71,296 B · 3,440 B                                            |

- `scope.json` 은 29,334 B 다 — 표 8,895 · 검증 목록 7,399 · 공용 바탕 12,672. 정의별 자료는 363 파일.

**실제 요청** (§12.4 와 같은 조건 · Phase 1 빌드와 같은 시점에 번갈아 두 번씩 · `dist-phase3e`):

| 표본        | 첫 화면 — Phase 1 | 첫 화면 — Phase 3 | 첫 화면 전 받은 것                           | 끝까지 받은 JS                 |
| ----------- | ----------------- | ----------------- | -------------------------------------------- | ------------------------------ |
| 단순        | 2,789 · 2,792 ms  | 2,147 · 2,136 ms  | JS 15 파일 679,765 B + 자료 4 파일 30,835 B  | 같음                           |
| 폼          | 2,970 · 2,970 ms  | 2,687 · 2,674 ms  | JS 73 파일 874,710 B + 자료 10 파일 62,041 B | 같음                           |
| 전체 팔레트 | 4,568 · 4,556 ms  | 4,577 · 4,564 ms  | JS 113 파일 1,057,761 B                      | 160 파일 1,467,970 B (+2.87 %) |

- **단순 문서 ≤ 704 kB (결정 1): 통과 — 700,030 B, 여유 3.9 kB.** (표의 값은 측정한 빌드 `dist-phase3e` 의 것이고, 수리 검증 뒤의 마지막 수정 — 오류 화면 중복 — 으로 진입이 5 B 늘었다: 665,149 B.) JS 만 세면 669,190 B 다. 자료를 JSON 으로 옮긴 것이 목표를 비켜 가지 않도록 합으로 판정했다.
- **3 초 (결정 2): 통과.** 단순 2.14 초, 폼 2.67 ~ 2.70 초 (여섯 회 2,672 ~ 2,696 ms) — 폼이 경계에서 벗어났다 (보강 뒤 2.92 ~ 2.94 초). 받은 양은 비슷한데 0.25 초 빠르다: 자료가 앱 청크와 나란히 오고, JSON 은 JS 보다 읽는 비용이 작다.
- **전체 팔레트: 통과 — 끝까지 받은 JS +2.87 % (허용 +3 %), 첫 화면은 Phase 1 과 같은 수준. 허용 폭의 여유는 1.8 kB 다.** 받는 단위를 더 나누는 Phase 4 는 이 여유로 들어오지 못할 수 있다 — 그때 사용자 결정 1 의 허용 폭을 다시 묻는다 (§13.8).

### 13.5 G5 · G6

- **G5** (`adr353DefinitionScope.test.tsx` · 배포 빌드): `scope.json` 을 받지 못하거나 정의별 자료 하나를 받지 못하면 전체 자료로 처음부터 다시 연다 (복구 단계 `scope` — 그 뒤 같은 탭의 다음 파일은 자료를 요청하지 않는다). 복구를 끄면 그 실패가 그대로 나온다. 받을 자료가 전체 청크보다 크면 표만 읽고 전체를 받는다. 설치되지 않은 행을 읽은 탭은 다음 로드가 전체다 (`sessionStorage`) — 마운트된 화면에서 읽었으면 전체 자료를 설치하고 같은 session 을 다시 그린다 (경로 · 값은 session 의 것이라 남고, Do 는 두 번 돌지 않는다), session 을 만드는 중이었으면 같은 파일을 다시 연다. 부분 표 위에서 디자인 시스템 set 을 읽으면 누락이다 (줄어든 표로 검사가 끝나지 않는다).
  - 배포 빌드 (Playwright · 한 번 실패시키기): `scope.json` (Chrome 159 · WebKit 27.2) · 정의별 자료 · 전체 자료 청크 — 모두 첫 로드에 열린다 (앱이 다시 요청한다). WebKit 에서 진입 청크가 한 번 실패해도 첫 로드에 열렸다 (family 청크가 진입을 먼저 import 해 다시 요청한다).
- **G6**: `publishFirstLoad.build.test.ts` 에 넷 — 진입 청크를 import 하는 청크 (145 개) 는 모두 그것을 맨 먼저 import 한다 · rule 표 · origin library · 이음매의 전체판 · 힌트 표는 첫 로드에 없고 생성기는 산출물에 없다 · 정의 자료는 한 폴더의 JSON 이다 · 전체 자료 청크의 크기가 앱이 견주는 값과 15 % 안이다. `publishBuild.static.test.ts` — Publish 빌드가 바꿔 묶는 이음매 둘의 범위판이 전체판의 export 를 모두 낸다. `adr345RuleReadGate` 가 이음매의 표 이름 (`DEFAULT_RULE_TABLE`) 도 센다.
  - eval · Function 생성자 · Worker · 글자가 아닌 동적 import 0 은 그대로다. 정의 자료의 주소는 빌드가 넣은 폴더 + 표의 번호다 (문서가 정하지 않는다). 문서 형식 · contract version · 거절 문구 변경 0.
  - `deploy.yml` 이 `assets/definitions-*/scope.json` 이 하나인지 본다. pre-push 의 경로에 `vite.publishDefinitions.ts` 를 더했다.
- 원복 RED 10 행 (판독 전) 이 모두 잡혔다: `undefined` 값 키를 버림 · getter 를 숫자로 저장 · 추적한 행을 자료에서 뺌 · 누락 행이 `undefined` 로 읽힘 · ListBox 행 선언을 뺌 · 표시된 탭이 여전히 범위 · 크기 비교를 뺌 · 복구가 전체 자료 없이 library 를 만듦 · 진입을 먼저 import 하지 않음 · 이음매를 바꿔 묶지 않음.
- 전체 테스트 (판독 수리 뒤): shared 4,992 · Publish 122 · Builder unit 12,782 + unit-forks 218 통과. 세 패키지 type-check 통과.

### 13.6 판독 (실행 범위 끝 1 회 + 수리 검증 1 회)

대상은 Phase 2 보강 (`db5a3ba0a6`) 과 Phase 3 의 미커밋 변경이다. **CRITICAL 2 · MEDIUM 1 · LOW 2 · 미확인 3** — 둘 다 Phase 3 의 것이고 판독이 `<App />` 을 범위 그래프에서 돌려 재현했다. Phase 2 보강에서는 문제를 찾지 못했다.

| 지적                                                                                                                                                                                       | 처리                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CRITICAL — 내장 디자인 시스템 (shadcn) 사이트가 S2 로 그려진다. 「set 이 있으면 전체」 판정이 문서의 `designSystem` entry 만 봤다 (내장 set 은 theme 가 이름으로 가리키고 파일이 동봉한다) | theme 의 `preset.designSystem` 이 기본이 아니거나 파일이 set 을 동봉하면 전체 자료 (`mayInstallScoped` — 부팅과 앱이 같은 판정). 배포 빌드: 버튼 radius 8 px (기본 9999 px) · 오류 0   |
| (같은 지적) 복구가 돌아도 그대로다 — set 검사가 표를 `Object.entries` 로 돌아 부분 표에서 조용히 줄어든 모양을 모듈에 남겼다 (`validate.ts` `shape` · `contrastPairs.ts` `defaultPairs`)   | 이음매에 표의 세대 (`defaultRuleTableEpoch`) 와 전체 표 요구 (`requireWholeDefaultRuleTable`) 를 뒀다. 두 memo 는 세대가 키이고, set 의 검사 · 복원은 전체 표가 아니면 누락으로 던진다 |
| CRITICAL — toast 가 하나라도 뜨면 페이지 전체가 오류 화면이다. toast 영역은 앱 셸이 그려 정의 닫힘에 없고 (`ToastRegion.lazy.tsx` 가 Toast 행을 읽는다), 실패한 Do 의 알림도 같은 길이다   | 앱 셸이 문서와 무관하게 읽는 행 (`CATALOG_SHELL_RULES` — Toast) 을 공용 바탕에 항상 넣는다. 게이트: 범위 탭에서 toast Do 를 누른다. 배포 빌드: toast 가 뜨고 페이지가 남는다           |
| MEDIUM — 실행 중 누락이 「그 UI 만」 이 아니라 페이지 전체를 내린다                                                                                                                        | 마운트된 화면의 누락은 전체 자료를 설치하고 같은 session 을 다시 그린다 (오류 화면 대신 잠깐의 로딩). §3.8 (다) 의 「그 UI 만 열리지 않는다」 보다 낫게 — 그 UI 가 다시 그려진다       |
| 미확인 — 밀려난 load 뒤의 다시 열기 · 전체 자료 요청 실패가 조용히 삼켜짐 · 첫 화면 전에 실행된 Do 의 이중 실행                                                                            | 설치 뒤 세대가 바뀌었으면 아무것도 하지 않는다 · 받지 못하면 오류를 표시한다 · 마운트된 화면은 파일을 다시 열지 않는다 (session 을 만드는 중의 누락만 다시 연다 — 그때는 화면이 없다)  |
| LOW — 표 조회에 own-key 확인이 없다 (`bindingId: "constructor"`) · 주석 셋이 실제와 다르다                                                                                                 | 고쳤다                                                                                                                                                                                 |

- 판독이 문제를 찾지 못한 곳: 다른 type 의 행을 이름으로 읽는 나머지 자리 (공용 바탕에 있거나 그 type 이 문서에 있다) · 표를 도는 `containerLayer.ts` · `resolveComponentRule.ts` (키에 범위가 든다) · 생성기의 닫힘 확인 · `entryImportedFirst` (못 찾은 모양은 빌드 오류) · 요청의 재시도와 rejection · `catalogDomPartIfInstalled` 세 곳 · `sideEffects` 선언.
- **수리 검증 (1 회)**: 앞선 지적 넷 모두 수리됨 — CRITICAL · HIGH · MEDIUM 0. 판독이 `<App />` 을 범위 그래프에서 다시 돌렸다: shadcn 사이트 (동봉 · 이름만 · 범위 파일을 먼저 연 뒤) 는 자료 요청 0 · 행 187 · set 복원 성공, toast 는 범위 탭에서 뜨고 바탕에서 Toast 행을 일부러 빼도 전체 자료를 받아 다시 그린다, 마운트된 화면의 누락은 파일을 다시 요청하지 않고 폼에 넣은 값 (글자 · 체크) 이 남는다, 행 여섯 (Button · Link · Text · Image · Icon · Label) 을 하나씩 뺀 load 는 모두 전체로 열린다, 전체 자료를 받지 못하면 오류가 보이고 파일을 다시 고르면 열린다. `requireWholeDefaultRuleTable` 는 전체판에서 no-op 이고 범위 탭에서 set 과 무관하게 부르는 경로는 없다.
  - LOW deferred: 다시 그리면 화면 쪽 임시 상태 (toast 큐 · DatePicker 의 입력 중 칸) 는 사라진다 — session 이 가진 값만 남는다 · load 중의 누락은 프로젝트 파일을 두 번 받는다 (`loadWithScope` 의 복구와 누락 처리가 같이 시작된다 — 결과는 맞다) · `sessionStorage` 를 못 쓰는 탭에서 복구 중 새 load 의 누락 (지금 UI 에는 그 순서가 없다). 복구 실패 때 오류 화면이 둘 나오던 것은 고쳤다.
  - 판독이 보지 못한 것: 배포 빌드 · 브라우저 (실행자의 대조가 본다) · 여러 정의를 조합한 문서에서만 읽히는 미선언 행 (생기면 위 복구를 탄다).
- HIGH 가 0 이라 실행자가 닫는다 (판독 1 + 수리 검증 1).
- 판독이 남긴 판별 조건: 범위 표에서 이름으로 읽으면 던지지만 `Object.keys` · `entries` 로 돌면 조용히 줄어든다 — 순회 결과를 모듈에 두는 memo 는 세대나 범위를 키로 가져야 한다.

### 13.7 설계와 달라진 것

- **받는 단위는 type 별 행 묶음이 아니라 「공용 바탕 + 정의마다의 자료」 다** (§3.5 · §3.9 의 구체화 — 근거는 §13.1 의 실측). 자료는 코드 청크가 아니라 JSON 파일이고 앱이 `fetch` 로 받는다 — 묶음 주소가 「빌드가 낸 닫힌 대응표」 에서만 나온다는 조건 (결정 9) 은 표의 번호로 지킨다.
- **등록부 설치 대신 이음매 둘을 Publish 빌드에서 바꿔 묶는다** (§3.4 의 원안과 다르다). Builder · Preview · 테스트는 한 줄도 바뀌지 않는다 — 표를 모듈 로드 때 읽는 상수 17 묶음과 테스트 18,000 건이 그 순서에 기대어 있다. 대가: Publish 의 표는 dev 서버에서는 전체다 (범위 경로는 배포 빌드와 두 그래프 테스트가 본다).
- **binding 은 가르지 않았다.** 상한 25.6 kB 이고 (§13.1), 로드 때 binding 전체에서 파생하는 상수가 11 묶음이다 (`componentCatalog` · `CAPABILITY_REGISTRY` …). rule 표 + origin 으로 단순 문서의 목표에 닿았다. 그래서 실행 어휘는 실행 때 만든다 (싣지 않는다 — 3.7 kB).
- **의존 표는 정의 단위 간선만 싣는다** (30.6 kB 의 표 전체가 아니라 8.9 kB — template 은 root 의 prefix 로 주인을 찾고 예외 41 개만 싣는다). 읽기 기록 (정의 → rule 행) 은 싣지 않는다 — 정의별 자료가 그 닫힘의 행을 이미 들고 있다.
- **디자인 시스템 set 이 있는 사이트의 정의 평면은 줄지 않는다** (§3.7 의 보류 조항). set 의 검사 · 최종 표가 S2 표 전체를 읽기 때문이다 — 전체 자료 청크를 받는다. V9 의 binding `source` 를 따로 싣는 일은 필요 없어졌다 (binding 이 전체다).
- **실행 중 누락은 「그 UI 만 열리지 않는다」 가 아니라 「전체 자료를 받아 같은 session 을 다시 그린다」 다** (§3.8 (다) 보다 낫게 — rule 행은 library 가 아니라 실행 자료라 session 을 바꾸지 않고 채울 수 있다). 다음 로드를 전체로 표시하는 것은 그대로다 (결정 4).
- **`nestingRules` 의 origin 전체 import** (§10.6) 는 이음매로 끊겼다 — 부품 host 표는 설치된 origin 에서 다시 파생한다 (세대가 키).
- **부팅 힌트 표** (Phase 2 의 `domFamilyHints`) 는 전체 경로의 문서만 받는다. 범위 문서의 DOM family 는 표의 정확한 답이다.

### 13.8 넘긴 것 · 판정

- **결정 7 (S2 기준 차이 보관) — 이 Phase 에서 적용하지 않는다.** §10.15 의 실측: 동봉 자료의 92 % 가 CSS 이고 토큰 · 규칙의 차이 보관이 줄일 수 있는 양은 사이트당 최대 7 ~ 8 kB 다. set 이 있는 사이트는 지금 전체 자료를 받으므로 차이 복원에는 S2 전체 표가 이미 있지만, 복원 코드는 모든 문서의 첫 로드에 실린다 — 「추가 비용을 포함해 전송량이 줄 때만」 (결정 7 의 G4 조건) 을 토큰 · 규칙만으로는 채우지 못한다. CSS 차이 (최대 117 kB) 는 CSS 분할 (사용자 결정 6) 과 같은 계약 (순서 · 원문) 이 필요해 그때 함께 판정한다.
- **binding 범위 설치 — Phase 4 와 함께 한다 (사용자 결정 2026-12-25 「Phase 4 와 함께」).** 상한 25.6 kB. Phase 4 가 type 기능을 등록부 뒤로 옮길 때 같은 모듈 (`componentCatalog` 의 파생 상수 11 묶음) 을 고친다 — Phase 3 은 rule 표 · origin 으로 닫는다.
- **전체 팔레트의 허용 폭** (결정 1 의 +3 %) — 여유 1.8 kB. Phase 4 가 받는 단위를 더 나누면 넘을 수 있다. 넘으면 그 평면을 전체로 두거나 (§4) 허용 폭을 사용자에게 다시 묻는다.
- **폼 문서의 과수신** — 정의별 자료는 닫힘이 겹치는 만큼 겹친다 (폼: 정확히 필요한 자료 29 kB · 받는 자료 60 kB). 묶음 단위 조정은 Phase 7 (§3.9).
- **코드로 만드는 원본** (Table · Gantt 의 메뉴 · 편집기 · 열 필터 — `ganttOrigins.ts` 등 약 12 kB) 과 type 별 part rule (`rulePartRules.ts` 14.7 kB · `manualBoxRules.ts` 6.0 kB) 은 진입에 남았다 — library 를 만드는 코드가 정적으로 읽는다. Phase 4 의 등록부 대상이다.
- 선언 (`openedOrigins.ts`) 을 그 코드 옆으로 옮기고 정적 검사를 거는 일 — Phase 4 (§11.7 그대로).
- `domFamilyHints` 의 생성 표는 그대로 둔다 (전체 경로가 쓴다).

### 13.9 실행 확인 (2026-12-25)

**구현자** — 배포 빌드 (`dist-phase3e` — 판독 수리 뒤), Playwright · Chrome 159 · WebKit 27.2:

| 무엇                                                              | 결과                                                                                                                                  |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 1 빌드와 렌더 대조 — 표본 셋 × 10 회 × 두 브라우저          | DOM 같음 (단순 7 · 폼 54 · 전체 팔레트 989 노드 — 전체 팔레트는 간트 「오늘 선」 위치 값만 다르다) · 화면 캡처 320 장 차이 0 · 오류 0 |
| 표본 문서의 조작 (누를 수 있는 요소를 열고 닫기)                  | 단순 1 · 폼 4 · 전체 팔레트 95 — family 누락 0 · 오류 0 (두 브라우저)                                                                 |
| 범위 탭의 toast (`sample-simple-toast.json`)                      | toast 가 뜨고 페이지가 남는다 · 요청은 `scope.json` + 정의별 자료 3                                                                   |
| 다른 디자인 시스템 (`sample-simple-shadcn.json`)                  | 버튼 radius 8 px (기본 9999 px) · 전체 자료 청크 + 힌트 표를 받고 `scope.json` 은 받지 않는다 · 오류 0                                |
| 요청을 한 번 실패시키기                                           | `scope.json` (두 브라우저) · 정의별 자료 · 전체 자료 청크 (Chrome) · 진입 청크 (WebKit) — 모두 첫 로드에 열린다                       |
| family 청크를 계속 막기 (폼 · 전체 팔레트의 `date`)               | Phase 2 와 같다 — 「프로젝트를 불러올 수 없습니다」 와 다시 시도 (빈 화면 아님)                                                       |
| 배포 빌드의 Builder → Compare 의 Preview · 헤더의 Publish (13 종) | 둘 다 102 노드 · 같은 글자 · Publish 가 요청한 family 21 개 (오류 셋은 하니스 서버의 SPA 경로 404 — §12.11 과 같다)                   |

**다른 에이전트 (evaluator)** — chrome-devtools-mcp, 배포 빌드의 Publish (`localhost:4370`) 와 이 worktree 의 dev 서버 (`localhost:5175`). 결론은 넘기지 않고 보여야 하는 것만 넘겼다:

- **배포 빌드 Publish — 12 항목 PASS · FAIL 0**: 폼 문서에 글자 입력 · Select 에서 Dog 선택 · 달력에서 날짜 선택 (`12/18/2026`) · Checkbox 해제 · 빈 Email 로 Save 하면 invalid, 요청은 `scope.json` + 정의별 자료 9 이고 전체 자료 청크는 없다. toast 표본은 toast 가 뜨고 본문이 남는다 (닫고 다시 누르면 다시 뜬다). shadcn 표본의 버튼은 8 px · 36 px, 단순 표본은 9999 px · 32 px 이고 요청이 반대다. 전체 팔레트는 끝까지 그려진다 (`data-catalog-id` 985 · 「is not iterable」 · 「not installed」 0). console 의 error 는 하니스 서버의 `favicon.ico` 404 하나.
- **dev Builder — 3 항목 PASS · 1 항목 미실행**: 새 프로젝트에 Button · TextField · Select · Calendar · Table 을 놓으면 Canvas 와 Compare 의 Preview 에 다섯이 보이고 console 오류 0, 프로젝트를 지웠다. **헤더에서 연 Publish 탭은 확인하지 못했다** (도구 호출 한도) — dev 서버의 Publish 는 전체 경로이고, 이 경로는 구현자의 배포 Builder 확인 (위 표의 마지막 행) 과 테스트 (`adr353DomInstall` · `adr353DefinitionScope` 의 전체 팔레트) 가 본다.
- 범위 밖 관찰 (evaluator): Canvas 의 Table 행 아래에 보라색 빗금 띠가 있고 Preview 에는 없다 — 이 변경과의 관계는 확인하지 않았다.
- 증거: run `20261225-045541-adr-353-phase-0-6-1-16-g0` 의 `artifacts/phase3/` (`compare-3e-*.json` · `g3-3e-*.json` · `extra-3e-*.json` · `fail-3e-*.json` · `smoke-3e.json` · `load-phase3e-*.json`) · `artifacts/evaluator-phase3/`.

**마지막 검사**: 판독 수리의 원복 RED 3 행 (set 사이트가 범위 경로 · 셸 행 없음 · 부분 표 위의 set) 이 모두 잡혔다 (바이트 복원 확인). `pnpm test:publish-scope` 통과 (shared scope 53 · Publish 122 · 빌드 게이트 32) · `pnpm run codex:preflight` 13/13 · `pnpm docs:stale-symbols` 0.

## 14. Phase 4 기록 (2026-12-25)

### 14.1 사전 실측

Phase 3 빌드 (`413380c06d`) 에 sourcemap 을 내고 단순 · 폼 표본을 Chrome precise coverage 로 열었다 (§10.3 과 같은 방법 — `coverage.mjs` · `phase4/untouched.mjs` · `phase4/split-probe.mjs`).

- **진입 (첫 로드) 모듈 858 개 중 482 개는 단순 · 폼 어느 쪽도 함수를 하나도 실행하지 않는다.** 폴더별 (단독 gzip · 압축 전 코드 기준이라 비율로 읽는다): `catalog/runtime` 88 모듈 · `collections` 46 · `catalog/bindings` 175 · `catalog/resolution` 10 · `interactions` 33 · `catalog/document` 27 · 아이콘 자료 1 · 달력 (`@internationalized`) 11 · 차트 계산 10.
- **그 모듈을 한 청크로 떼면** (진입이 여전히 정적으로 import — 크기만 본다):

| 뗀 것                                                      | 모듈 | 진입 (665,149 B 에서) |   뗀 청크 | 가르는 부대 비용 |
| ---------------------------------------------------------- | ---: | --------------------: | --------: | ---------------: |
| 실행하지 않은 모듈 전부                                    |  481 |  500,450 B (−164,699) | 172,664 B |          7,965 B |
| 데이터 (collections · 바인딩 계산 · 표 상태 · 시간축 · 열) |   65 |   595,686 B (−69,463) |  71,578 B |          2,115 B |
| `catalog/runtime` 의 것                                    |   88 |   617,748 B (−47,401) |  52,330 B |          4,929 B |
| binding                                                    |  175 |   651,150 B (−13,999) |  16,270 B |          2,271 B |
| `interactions`                                             |   33 |    658,241 B (−6,908) |   8,537 B |          1,629 B |

- 실행한 모듈이 그 모듈을 정적으로 import 하는 자리 (frontier) 는 415 모듈이다. importer 별: `bindings/index.ts` 169 · `catalogPreviewSession` 36 · `domBinding.runtime` 32 · `catalogTableController` 31 (session 이 무조건 만든다) · `componentInteractionSpecs` 29 · `resolver` 27 · `compositionRoot` 25 · `presence` 18 · `validation` 13 · `catalogPreviewInteractions` 13 · `graph` 10.
- **전체 팔레트의 허용 폭과 부딪힌다.** 지금 +2.87 % (여유 1.8 kB) 인데, 가르는 부대 비용 (청크 사이 import · export 목록 — 데이터만 2.1 kB · 전부 8.0 kB) 과 대리 모듈이 진입에 더해진다. 전체 팔레트 문서는 뗀 것을 모두 다시 받으므로 그만큼 늘어난다 — 어느 범위로 가르든 +3 % 를 넘는다. **사용자 결정 (2026-12-25): 허용 폭을 +4 % 로 넓히고 Phase 4 전체를 한다** (§8).

### 14.2 구현 — 데이터 엔진 · 규칙 실행 · 편집 unit

**설계와 달라진 것.** §3.5 의 「type 기능 · 데이터 엔진」 은 등록부에 기여를 등록하는 모양이었다. 데이터 쪽은 core 넷의 호출 자리가 700 곳이 넘어 (§10.13) 등록부로 옮기면 그만큼 고쳐야 한다. 대신 **Publish 빌드가 core 가 읽는 모듈만 대리 모듈로 바꾼다** — Builder · Preview · 테스트의 소스는 그대로다.

- `apps/builder/vite.publishFeatures.ts` — `coreImporters` 가 unit 의 모듈을 import 하면 생성한 대리 모듈 (함수는 `featureExport(모듈, 순번)`, 글자 상수 · 재수출은 그대로) 을 준다. unit 마다 설치 모듈 하나가 진짜 함수를 넣는다. 설치되지 않은 함수를 부르면 `CatalogFeatureNotInstalledError` (`scope/featureSlots.ts`).
- 대리 모듈은 함수 · 글자 상수만 싣는다. 객체 · class 를 읽는 core 가 있으면 그 모듈은 unit 에 들어가지 않는다 (값이 두 벌이 되면 `===` 가 갈린다). 상수 몇 개는 옆 파일로 옮겼다 (`comparisonKinds` 는 되돌렸다 — `tableColumnProps` · `viewQueryNone` · `ganttViewOnly` · `limitTargets`), `CollectionStore` 는 생성 함수를 더했다.
- **unit 과 모듈은 생성기가 정한다** (`apps/builder/scripts/publish-features-manifest.mjs` → `scope/generated/publishFeatures.json`, `pnpm generate:publish-features` · `--check` 는 pre-push): 경로 규칙 → 첫 로드에 있음 → core 가 읽는 이름이 모두 함수 · 글자 상수 (비교 `===` 에 쓰면 제외) → 대리 모듈 그래프에서 정의 411 개 × prop 선택지를 그려, 그 unit 을 설치하지 않는 문서에서 불리는 모듈 · 로드 때 불리는 모듈 제외.
- **따라가는 모듈 (`followers`)**: unit 모듈을 읽고 unit 안의 것만 import 하는 모듈 (`filterScopeSession`) 은 그 unit 의 청크에 들어가고 진입에서 빠진다 — 진입에 두면 설치 모듈과 feature 청크가 서로를 import 한다.
- **문서가 어느 unit 을 쓰나** (`scope/featureNeeds.ts`): `data` — 바인딩 · collection · 보기 · endpoint · 계산 필드 · 필드의 `validate` 규칙, 또는 table · gantt · schedule · filterbar family. `rules` — interaction, 또는 collection 의 업무 동작 (데이터 엔진과 함께). `edit` — 없음 (Publish 는 편집하지 않는다).
- **설치는 문서 검증 앞이다** (`openProject.ts` `prepare`) — 검증이 데이터 함수를 읽는다. 부팅 (`boot.ts`) 이 같은 요청을 먼저 보낸다.
- **누락 (결정 4 · 8 (나))**: rule 행과 같은 길 — 모든 unit 과 전체 자료를 받고, 마운트된 화면이면 실패한 채우기를 다시 한 뒤 다시 그린다 (`CatalogPreviewSession.retryFailedFills`).
- **청크**: unit 마다 셋 — unit 자신 · 다른 청크도 import 하는 것 (`-shared`) · 그중 데이터가 아닌 family 가 닿는 것과 그 닫힘 (`-base`, 4 kB). 서로를 import 하지 않는다 (`publishFirstLoad.build.test.ts` 가 순환을 본다).

**표 controller 는 필요할 때 만든다** (`catalogTableController` 는 class 라 대리 모듈로 실을 수 없다). core 는 생성 함수 `createCatalogTableController` 만 부르고, 그 함수가 설치됐을 때 (`featureReady` — `scope/featureSlots.ts`) session 이 controller 를 만든다. 필터 구독 · 되살리기 표시 (`restoreDue`) 는 session 이 가진다. Builder · Preview 는 함수가 늘 있어 전과 같이 생성자에서 만든다.

**binding 범위 설치** (사용자 결정 2026-12-25 「Phase 4 와 함께」). binding 은 함수가 없는 값 (201 종 · JSON 왕복이 같다) 이라 대리 모듈이 아니라 정의 자료의 길을 쓴다.

- 이음매 `bindings/primitiveBindingSource.ts` — Builder · Preview 는 전체 표 `primitiveBindingTable.ts`, Publish 빌드는 `scope/scopedBindingSource.ts` 로 바꾼다 (rule 표 · origin library 에 이은 세 번째 이음매).
- 정의 자료에 binding 이 함께 실린다 — 그 정의의 type 과 정의를 만들 때 읽는 등록 정보의 type. 공용 바탕의 것과 binding 을 선언한 type 이름 목록은 `scope.json` 에 있다. 선언됐는데 설치되지 않은 type 을 읽으면 `CatalogBindingNotInstalledError` — rule 행과 같은 누락 경로다.
- 실행 어휘 (`LibraryValidationLists`) 도 `scope.json` 에 싣는다. 이를 위해 capability 등록부를 binding 과 무관한 부분 (`CONCEPT_CAPABILITY_REGISTRY`) 과 type 마다 지연해 만드는 항목 (`capabilityEntryOf`) 으로 나눴다. 전체 등록부 `capabilityRegistryWhole.ts` 는 Builder · 테스트만 import 한다.
- `scope.json` 은 27.3 → 36.2 kB gzip, 전체 자료 청크는 97 kB (`WHOLE_DEFINITION_BYTES`).

**검증에서 잡힌 것** (앞의 검사가 지나친 순서대로):

| 잡은 검사              | 결함                                                                                                                                           | 고침                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 조작 sweep (복구 끔)   | unit 청크와 shared 청크의 순환 — 설치 배열이 초기화 전의 값 (`undefined`) 을 담아 Tree 펼치기에서 `n is not a function`                        | shared 를 import 닫힘으로 닫는다                     |
| 조작 sweep             | 핸들러만 읽는 함수 (Tree 펼치기 → `bindsHierarchy`)                                                                                            | 그 모듈은 진입에 남긴다 (`KEPT`)                     |
| 조작 sweep (WebKit 만) | unit 설치를 문서 검증 뒤에 기다렸다 — Chrome 은 부팅의 선요청이 먼저 도착해 가려졌다                                                           | 검증 앞으로 (`prepare`)                              |
| 누락 주입 (`<App />`)  | 실패한 페이지 채우기의 재시도가 아무것도 하지 않았다 — `fillShown` 은 `hasPendingFill` 로 먼저 돌아가는데 그 값은 실패한 root 를 세지 않는다   | 실패 root 를 직접 채운다                             |
| 생성기의 간헐 실패     | vitest 의 디스크 변환 캐시 (`node_modules/.vitest-cache`) 에 다른 manifest 의 대리 import 가 남았다 — 캐시 키는 파일 글이지 manifest 가 아니다 | features 설정에서 `fsModuleCache: false`             |
| 판독 전 코드 대조      | 추적이 못 보는 작성값 — 필드 `validate` · collection 의 업무 동작 · Menu 선택 (column chooser 판정) · `showWhen` · 상태 변수                   | 기능 감지 (`validate` · `action`) 또는 `KEPT`        |
| 복구 테스트            | controller 를 조건부로 만든 뒤, 첫 화면이 필터 구독으로 controller 를 불렀다                                                                   | 구독을 session 메서드로 (controller 가 생길 때 연결) |
| 청크 순환 게이트       | 설치 모듈과 data unit 청크의 순환                                                                                                              | `followers`                                          |
| 조작 sweep             | 데이터 없는 문서의 Menu 선택 · 펼침 값 저장이 controller 를 불렀다                                                                             | controller 가 있을 때만 (`tablesIfReady`)            |
| shared 전체 스위트     | code view 생성기가 binding 색인 파일을 글자로 읽었다 — 표를 옮기며 비었다                                                                      | 생성기가 `primitiveBindingTable.ts` 를 읽는다        |
| 판독                   | 바인딩 없는 정적 Select 의 값 모양 (`repeat`) 안 Meter · ProgressBar 가 `data` 없이 행의 한계값 함수를 불렀다                                  | `repeat` 노드를 감지해 `data` 를 설치                |

`KEPT` (unit 에 넣지 않는 것): `view/comparison` (`showWhen`) · `recordVariables` (상태 변수 · `{{ }}`) · `columnChooser` (Menu 선택) · `hierarchy` (Tree 펼치기).

**검증**: G2 — 정의 411 × 선택지를 「그 문서가 설치하는 unit 만」 으로 그린 markup = 전부 설치 (`adr353FeatureScope.test.tsx`), 표본 셋이 복구 없이 열린다. G5 — `adr353FeatureRecovery.test.tsx` (둘째 페이지 Gantt 를 채우는 중 누락 → 복구 · 파일 요청 1 회 · 복구를 끄면 드러남), binding 누락은 `adr353DefinitionScope.test.tsx`. `repeat` 값 모양은 정의를 단독으로 그려서는 닿지 않아 따로 고정했다 (수리 전 RED). 원복 RED 6 행 (family 조건 · `validate` · collection 업무 동작 감지, 재시도 경로, 검증 앞 설치, binding 누락 handler). 배포 빌드 조작 sweep (복구 끔 · Chrome 159 · WebKit 27.2 · origin/main 합친 빌드): 표본 넷 (단순 · 폼 · 데이터 없는 팔레트 100 종 · 팔레트 148 종) 을 누르기 · 입력 · 제출 · 이동 · 크기 바꾸기 · 차트 가리킴 (전체 팔레트 44 곳) — 누락 0 · 오류 0.

**G3 의 정적 검사** (§11.7 · §12.7 · §13.8 에서 넘긴 것): `scope/__tests__/adr353OpenedOrigins.static.test.ts` — catalog 의 runtime · resolution · rule 과 컴포넌트가 상수 id · 이름으로 library 를 읽는 자리 (`library.rules|templates|definitions.get` · 상수 `projectTemplate`) 는 `openedOrigins.ts` 의 선언 (또는 자기 type 의 rule) 에 있어야 한다. `Dialog` 의 Modal 선언과 `Gantt` 의 template 선언을 지우면 RED 다. 선언은 옮기지 않고 한 파일에 둔다. 이름으로 읽는 rule 표의 행은 G2 (범위 행만으로 그리기) 가 본다.

### 14.3 G4 — 크기와 시간

**합치기 전 (Phase 1 · 3 과 같은 base `413380c06d`)** — 최종 빌드를 Phase 1 · Phase 3 빌드와 번갈아 두 번 (Chrome 159 · Fast 4G · CPU 4 배 · HTTP/2 · cold · 3 회 중앙값, 1 분 부하 평균 1.4 ~ 2.3 — `measure-load.mjs`, `phase4/load-final-*.json`).

| 표본        | 첫 화면 Phase 1 → 3 → 4 (두 번)                | 수신 JS + 정의 자료 (첫 화면 전 / 끝까지) | 판정                                             |
| ----------- | ---------------------------------------------- | ----------------------------------------- | ------------------------------------------------ |
| 단순        | 2,880·2,799 → 2,145·2,139 → **2,017·2,009 ms** | 614,092 B                                 | 목표 ≤ 704 kB 통과 (기준 1,005,659 B 의 −38.9 %) |
| 폼          | 3,068·2,990 → 2,713·2,696 → **2,584·2,570 ms** | 856,997 B                                 | 3 초 안                                          |
| 전체 팔레트 | 4,610·4,555 → 4,604·4,575 → **4,600·4,606 ms** | 1,062,130 B / 1,472,818 B                 | +3.21 % (허용 +4 % = 1,484,059 B)                |

- 정적 closure: Publish 진입 559,572 B (Phase 3 665,149 B) · Builder 초기 1,669,777 B · Preview 진입 107,832 B (Phase 2 보강 값 대비 Builder +45 B · Preview 같음).
- Phase 1 빌드와 렌더 대조 (Chrome 159 · WebKit 27.2, 5 회씩 + Chrome 전체 팔레트 10 회): 화면 캡처 차이 0 (전체 팔레트 51 장 = 전 높이) · 오류 0 · DOM 같음. 대조에서 뺀 것: 빌드 · 로드마다 다른 id 와 asset 주소, 간트 「오늘 선」 위치, recharts 의 빈 `radiusAxis` 층 순서 (Phase 1 빌드 혼자서도 실행마다 두 순서가 나온다).

**origin/main 합친 뒤** (`da2a3e2790` — ADR-352 차트 · ADR-354, 표본은 contract 110). 크기는 §14.4 의 수리까지 든 최종 빌드, 시간은 수리 전 빌드 (수리는 로드 때 하는 일을 바꾸지 않는다).

| 표본        | 첫 화면  | 수신 JS + 정의 자료 (첫 화면 전 / 끝까지) | 판정                                        |
| ----------- | -------- | ----------------------------------------- | ------------------------------------------- |
| 단순        | 2,062 ms | 614,658 B                                 | 목표 ≤ 704 kB 통과                          |
| 폼          | 2,674 ms | 857,618 B                                 | 3 초 안                                     |
| 전체 팔레트 | 4,957 ms | 1,063,220 B / **1,481,695 B**             | +3.83 % — 허용 1,484,059 B 까지 **2,364 B** |

- 전체 팔레트가 합치기 전보다 약 8.9 kB 늘어난 것은 origin/main 의 차트 변경 (ADR-352) 이다. 여유가 2.3 kB 라 차트 · 팔레트에 코드가 더 늘면 결정 1 의 허용 폭을 넘는다 — 넘으면 다시 묻는다.
- 합친 뒤의 시간은 다른 세션이 함께 쓰는 기계에서 잰 1 회다 (1 분 부하 3.3). 전체 팔레트가 합치기 전 수치보다 느린 것은 빌드 차이가 아니다 — 같은 시점에 번갈아 두 번 재면 합치기 전 4,989 · 4,942 ms, 합친 뒤 4,921 · 4,936 ms (`phase4/load-ab-full-*.json`). G4 기준 (Phase 0 의 5,101 ms 에서 +5 %) 안이다.
- `presence.ts` 는 가르지 않는다 — §10.13 은 「목표에 못 미치는 만큼만」 가르기로 했고 단순 문서는 목표를 89 kB 여유로 통과했다.

### 14.4 판독 (실행 범위 끝 1 회 + 수리 검증 1 회)

reviewer — 막는 문제 (CRITICAL · HIGH) 0. MEDIUM 1 (위 표의 `repeat` — 실행으로 재현) · LOW 1 (`<App />` 의 실패 화면 조건에 `CatalogBindingNotInstalledError` 가 빠져 복구 중 오류 화면이 잠깐 보인다 — 실제로 binding 이 빠지는 문서는 찾지 못했다). 둘 다 고쳤고 수리 검증에서 HIGH 0 — 닫는다. LOW deferred: 렌더 중의 binding 누락을 직접 지나는 테스트가 없다.

### 14.5 독립 확인 (evaluator · 2026-12-25)

빌드된 Publish (`dist-phase4p`) 와 이 worktree 의 dev Builder — 완료 기준 6 개와 Builder 회귀 모두 PASS · FAIL 0 · BLOCKED 0. 범위: full 표본의 표에는 정렬 · 선택 설정이 없어 Builder 에서 만든 Employees 표를 export 해 같은 빌드로 확인했다. 차트 44 개 중 43 개가 가리킴에 반응하고 남은 1 개 (게이지) 는 이전 빌드와 대조하지 않았다. 청크를 500 으로 답한 상태의 데이터 표 정렬은 확인하지 않았다. CPU throttle 은 걸지 않았다. 증거는 run `artifacts/eval/p4/` (로컬).

### 14.6 마무리 검사와 결정 5 의 재료 (2026-12-25)

- 전체 테스트: Builder unit · unit-forks 13,091 통과 (실패 0) · shared 4,993 통과 + 부하 때 시간 초과 2 건 (`adr348SizeOmission` · `waterfallPlacement` 의 setup hook — 단독 15/15 통과). `pnpm run codex:preflight` 13/13 · `pnpm docs:stale-symbols` 0.
- 페이지 단위 (결정 5) 가 문서 단위보다 더 줄일 수 있는 상한 — **단일 문서 실측에서 뺀 값이고 여러 페이지 문서를 빌드로 잰 것은 아니다**: 첫 페이지가 단순 표본 (614,658 B) 일 때, 다른 페이지가 폼 표본이면 약 243 kB (857,618 B 의 28 %), 팔레트 148 종이면 약 867 kB (1,481,695 B 의 59 %). Height 를 작성하지 않은 페이지는 shell 이 될 수 있어 미룰 수 있고 (`fixedPageFrame`), Height 가 내용에 달린 작성값인 페이지는 부팅 때 받는다.

## 15. Phase 7 — 종결 (2026-12-26)

### 15.1 묶음 · 발견 단계

폼 표본의 요청 시점을 배포 설정 빌드에서 쟀다 (`waterfall-p7.mjs` — Fast 4G · CPU 4 배 · HTTP/2 · cold · 3 회).

- `publish-rac-shared` (§12.7 · §12.11) 는 0.84 초에 요청돼 1.2 초에 도착한다 — 첫 화면 (2.7 초) 의 병목이 아니다. 부팅에서 따로 요청하지 않는다.
- 테마 사다리 청크 (`ladderGenerate` 9 kB) 는 앱이 정의 자료를 설치한 뒤에야 찾아 2.15 초에 요청되고 2.35 초에 도착했다 (마지막 JS). 앱은 library 와 함께 늘 이 청크를 기다린다 — 부팅 모듈 (`boot.ts`) 이 문서 요청과 함께 요청한다.

| 표본        | 첫 화면 — 변경 전 | 변경 후 (번갈아 두 번 · 각 3 회 중앙값) |
| ----------- | ----------------- | --------------------------------------- |
| 폼          | 2,681 · 2,667 ms  | **2,457 · 2,507 ms**                    |
| 단순        | 2,041 · 2,062 ms  | **1,868 · 1,908 ms**                    |
| 전체 팔레트 | 5,027 · 4,946 ms  | 4,853 · 5,004 ms (측정 폭 안)           |

- 받는 양: 첫 로드 단순 614,685 B (+27) · 폼 857,672 B (+54) · 전체 팔레트 끝까지 1,481,708 B (+13, 허용 1,484,059 B 까지 2,351 B).
- 게이트: `publishFirstLoad.build.test.ts` 「부팅 청크가 테마 사다리를 앱과 나란히 요청한다」 — 요청을 빼면 RED.
- 그 청크의 첫 요청을 500 으로 답해도 Chrome · WebKit 모두 앱의 재요청으로 표본 셋이 열린다 (노드 7 · 54 · 989).
- 폼의 정의 자료 겹침 (§13.8) 은 조정하지 않았다 — 폼 문서는 3 초 안이다. 자료 요청의 시점은 따로 재지 않았다.

### 15.2 G5 통합

`adr353FeatureRecovery.test.tsx` 에 한 건을 더했다: 폼 표본에 입력 · 체크한 뒤 둘째 페이지에서 unit 누락 → 복구 → 첫 페이지로 돌아온다. 입력 값 · 체크 · 경로 · 파일 요청 수가 누락 없는 탭과 같다 (복구 조건을 뒤집으면 RED).

§7.2 의 표 정렬 · 제출: 표 (정렬 켠 열) · 입력 · `callEndpoint` 버튼이 있는 표본 (`fixtures/adr353/interactive.json` — Builder 하니스의 명령으로 만듦) 에서 정렬 · 입력 · 제출 1 회 뒤 설치되지 않은 함수를 부른다. 복구 뒤 정렬 · 행 순서 · 입력 값 · 보낸 요청 (method · 주소 · 본문) 이 누락 없는 탭과 같고, 다시 누르면 요청이 하나만 는다 (복구 조건을 뒤집으면 RED).

- 저장소에 바꾼 「미저장 변경」 은 Publish 에 없다 (편집 · 저장이 없다) — session 의 값이 대상이다.
- LOW deferred: 채우기 재시도가 API collection 의 조건 조회를 다시 보내는지는 주입하지 않았다. 코드상 `rememberRowQuery` 는 같은 조회를 두 번 걸지 않는다 (`known`).

### 15.3 배포 주소

Phase 4 를 push 한 뒤 (`a6a8df7474`) `https://rblood79.github.io/composition/publish/` 에서 Chrome · WebKit 으로 표본 셋을 열었다 (표본 파일은 하니스가 응답) — 노드 7 · 54 · 989, 오류 · 4xx 0, 단순 · 폼은 `scope.json`, 전체 팔레트는 전체 자료.

Phase 7 을 push 한 뒤 (`84238caeb0`) 같은 주소의 부팅 청크가 `ladderGenerate` 를 요청하는 새 빌드로 바뀐 것을 확인하고 다시 열었다 — Chrome · WebKit, 노드 7 · 54 · 989, 오류 · 4xx 0.

- WebKit 의 전체 팔레트는 네트워크가 조용해진 직후에 세면 927 이고 2 초 안에 989 가 된다 (로컬 · 배포 주소 8 회 모두). 부팅 변경이 없는 빌드는 4 회 중 3 회가 처음부터 989 였다.
- 페이지 열기부터 989 까지의 시간 (로컬 HTTP/2 · 속도 제한 없음 · 번갈아 9 회 중앙값): WebKit 1,744 → 1,773 ms (+29 ms, 9 쌍 중 8 쌍이 늦다), Chrome 1,104 → 1,102 ms (차이 없음). §15.1 의 첫 화면 수치는 Chrome 에서 잰 것이다.

### 15.4 그 밖

- DOM 전체 설치 setup hook 의 시간 한도를 60 초로 늘렸다 (`a6a8df7474` — 부하 때 10 초를 넘겨 pre-push 가 막았다).
- 새 컴포넌트의 Publish 선언 (원본 · rule 행 · unit 목록 · 기능 감지) 을 `component-design` skill 의 `registration.md` 4 번에 적었다.
- 화면 동작의 변경이 없어 (첫 화면 시각만) evaluator 는 다시 돌리지 않았다 — Phase 4 의 확인 (§14.5) 이 마지막이다.

### 15.5 마지막 검사 · 판독 종결

- `pnpm test:publish-scope` 통과 (shared scope 58 · Publish 123 · features 7 + 1 건너뜀 · Builder publish 34) · `pnpm run codex:preflight` 13/13. `gate:perf-ratchet` 은 돌리지 않았다 (기준선이 main 에서 이미 실패).
- Phase 7 판독 1 회: 막는 문제 0 · LOW 1 (§15.2 의 정렬 · 제출 시험이 다시 그리기 전의 상태를 읽어도 통과) → 누락 전의 입력 노드가 떨어질 때까지 기다리게 고쳤다. 수리 확인: 다시 그리기를 400 ms 늦추면 통과 · 없애면 RED (바이트 복원 확인). 실행자가 닫음.
