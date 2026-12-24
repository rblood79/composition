# ADR-353 breakdown — Publish 는 문서가 쓰는 것만 받는다

> 본문: [ADR-353](../353-publish-document-scoped-install.md). 코드 위치와 수치는 `576e90ae1a` 기준이다. 경로 약어 — `C/` = `packages/shared/src/catalog/`, `S/` = `packages/shared/src/`, `P/` = `apps/publish/src/`.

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

- 대응표 셋이 모두 정적이다: `INTERNAL_RENDERERS` (`C/runtime/domRegistry.runtime.ts:75`) · `CATALOG_RAC_COMPONENTS` (`C/runtime/domBinding.runtime.ts:5375` 부근) · `DELEGATED` (`C/runtime/delegatedDom.runtime.ts:2337`).
- `domBinding.runtime.ts:144` 가 `import * as RAC from "react-aria-components"` 다. `delegatedDom.runtime.ts` 는 RAC 하위 경로 약 25 개를 정적으로 import 한다.
- 이미 `lazy` 인 것: 간트 부품 (`domBinding.runtime.ts:583` 이하) · 열 필터 · 간트 편집기 · DnD · Virtualizer · EventCalendar · FilterBar (`delegatedDom.runtime.ts:1106` 이하) · SideNav (`sideNav.lazy`). 기다리는 동안 `null` 또는 기존 요소를 그린다.

### 2.6 컴포넌트 전용 로직 (등록부 없음)

| 파일 (줄 수)                       | 형태                                                                                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `compositionRoot.ts` (11,819)      | 전용 함수를 모든 record 에 직접 호출 (`:5610` navigationMenu · carousel · otp, `:2213` resizable · stepList · timeline · waterfall) · type 문자열 비교 · `TABLE_PART_TYPES` Set |
| `presence.ts` (7,056)              | timeline · cascader · stepList · resizable · sideNav 를 정적 import (`:29-86`)                                                                                                  |
| `resolver.ts` (6,887)              | gantt · carousel · filterBar · cascader · table 계열을 정적 import (`:13-35`)                                                                                                   |
| `catalogPreviewSession.ts` (8,298) | 표 controller 를 생성자에서 무조건 생성 (`:837`) · `ruleId === "Table"` (`:2526`) 등 분기 · eventCalendarSource · resizable · cascaderLevels 정적 import                        |

전용 모듈 (이름으로 가른 것, raw): `catalogTableController` 36 kB · `cascader` 12 · `tableColumns` 11 · `carousel.components` 9 · `imageCropper.components` 9 · `navigationMenu.components` 7 등 runtime 폴더 합 244 kB. 큰 core 파일 안에 섞인 몫은 Phase 0 에서 가른다.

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

### 2.9 로드 뒤의 구조 변화

Publish 문서는 로드 뒤 바뀌지 않는다 (편집 명령 · History · Autosave 모듈이 Publish 의 정적 import 그래프에 없다). 바뀌는 것은 보이는 page (hash 이동) 와 breakpoint (root 재생성) 뿐이다.

### 2.10 검증이 library 에서 읽는 것 (찾은 만큼 — 전수는 Phase 0)

| 검사                     | 읽는 것                                                                  | 위치                                                        |
| ------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------- |
| override 의 대상 정의    | `library.definitions` — 없으면 `DANGLING_DEFINITION`                     | `C/document/graph.ts:2148`                                  |
| 값의 token 참조          | `library.tokens` — 없으면 `DANGLING_TOKEN`                               | `graph.ts:2521-2526`                                        |
| 규칙의 When              | `library.execution.triggerIds` — 없으면 `UNKNOWN_TRIGGER_ID`             | `graph.ts:2222`                                             |
| project 정의의 binding   | `library.execution.bindingIds` — 없으면 `UNKNOWN_BINDING_ID`             | `graph.ts:2144`                                             |
| 저장형 디자인 시스템 set | S2 표 전체 (`DEFAULT_TABLE` · `ruleShape()`) — 검사가 표 조립보다 먼저다 | `C/designSystem/validate.ts:67` · `:131` · `hydrate.ts:158` |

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

| 출발점       | 읽는 것                                                                                                                                                                                       |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| library 참조 | 노드의 정의 · override 의 대상 정의 · 원본 template · project 정의 (사용자 컴포넌트) 의 `bindingId` · `ruleId`                                                                                |
| 기능 사용    | 노드 binding · collection · endpoint · 보기 · 계산 식 · 일정 · 규칙의 Do 종류 (안쪽 Do 포함 — `catalogActionsDeep`). 데이터 엔진 · 제출기처럼 type 과 무관한 실행 코드의 필요가 여기서 나온다 |

token 과 실행 어휘는 출발점이 아니다. 검증 목록이 전체라 (3.5) 따라갈 것이 없다.

의존 표의 출처:

| 출처                         | 얻는 방법                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| library 안의 명시 참조       | 전체 library 를 만든 뒤 template → 정의 · 자식 template · part rule 자식을 따라간다 (`buildCatalogLibrary` 가 강제하는 그 닫힘) |
| 정의를 만드는 중의 암묵 읽기 | 빌드 때 rule 표 · binding · catalog 조회에 기록을 걸고 type 하나씩 정의를 만들어 읽은 type 을 모은다 (2.3 의 자리들)            |
| 실행 중에 만드는 UI          | 원본 template 은 여는 코드가 등록할 때 선언한 목록에서 (3.4). RAC 직접 생성 (2.8 마지막 줄) 은 그 코드 모듈의 import 로 잡힌다  |
| 실행 코드                    | type → 코드 묶음, 기능 → 코드 묶음 대응 (DOM 구현 · type 기능 · 조회 엔진 · 제출기) 을 등록 선언에서 생성                       |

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

- 대응표 셋을 `type → loader` 로 바꾼다. namespace import 를 없애고 type 마다 `react-aria-components/<모듈>` 하위 경로를 받는다.
- 이미 `lazy` 인 자리는 그대로 두되, 그 묶음을 필요 집합에 올려 첫 화면 뒤 미리 받는다.

**type 기능**

- 확장 지점을 인벤토리로 고정한다 (Phase 0): resolve 때의 투영 · presence · 배치 파생 · session controller · 상호작용.
- 전용 모듈은 자기 확장 지점에 등록한다. core는 문서에서 활성화한 기여를 고정 순서로 호출한다. 등록부 누락은 실패한 단계와 대상 root를 담아 호출자에게 전달한다 (§3.8).
- session controller (표 · EventCalendar · resizable) 는 그 type 이 필요 집합에 있을 때만 만든다.

**데이터 엔진**

- 받을지는 type 이 아니라 문서의 기능 사용으로 정한다 (3.3). collection · 바인딩 · 일정이 없어도 규칙의 `callEndpoint` 는 제출기를 쓴다 (`C/runtime/catalogPreviewSession.ts:285-300` · `S/collections/executeCollectionEndpoint.ts:608`). 제출기는 조회 엔진과 다른 묶음으로 두고 Do 종류에서 필요를 읽는다.
- 항상 필요한 가벼운 값 · 타입은 엔진과 다른 파일에 둔다 (차트 `metrics.ts` 를 가른 방식 — `b98f0ed0d6`).

**CSS**

- 기본은 지금처럼 진입의 한 장이다. 범위 묶음은 CSS 를 import 하지 않는다 — 번들러가 CSS 파일을 따로 내면 복구가 그것을 다시 받지 못한다 (2.12). 이미 `lazy` 인 묶음에 딸린 CSS 파일은 Phase 0 에서 목록으로 만들고 (§6 의 15), 범위 묶음과 전체 설치 모듈이 함께 쓰는 것이 있으면 진입 시트로 올린다 (G6).
- 분할은 선택 Phase 다 (3.11).

### 3.6 범위의 단위

- 정의와 실행 코드 모두 문서 전체다. 문서 검증이 모든 entry 의 정의를 보고 (`graph.ts` `validateView`), 부팅이 표시 페이지 밖의 페이지도 해석하기 때문이다 (2.1 의 6).
- 페이지 이동과 breakpoint 전환의 root 재생성은 이미 설치된 것만 쓴다. 기다림이 없고 이동의 뜻이 지금과 같다.
- 페이지 단위로 좁히는 선택 Phase 의 계약은 3.10.

### 3.7 저장형 디자인 시스템 set

- 파일에 set 이 있으면 S2 rule 행 전체를 받는다. 저장형 전체를 지금 순서 그대로 검사한다 — `validateDesignSystem` 의 기준 (`DEFAULT_TABLE` · `ruleShape()`) 은 S2 표 전체이고 (`C/designSystem/validate.ts:67` · `:131`), 검사가 표 조립보다 먼저다 (`hydrate.ts:158` → `:192`).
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

## 5. 파일 변경 예상 (추정 — Phase 0 에서 고친다)

| 영역                      | 파일                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 새로 만드는 것            | 등록부 (정의 · DOM · 기능) · 필요 집합 계산기 · 의존 표와 검증 목록 생성기 · rule 행 묶음 생성 단계 · 전체 설치 모듈 · 복구 · Gate 테스트 · 확인 스크립트 — 약 20 ~ 30                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 고치는 것                 | `P/App.tsx` · `P/catalogProject.ts` · `P/catalogSession.ts` · `C/designSystem/{library,active,hydrate}.ts` · `C/document/{codeCatalogLibrary,ruleDefinition,rulePartRules,manualBoxRules,originSpacing,libraryTokenScale,executionVocabulary}.ts` · `C/bindings/index.ts` · `C/componentCatalog.ts` · `C/runtime/{compositionRoot,presence,catalogPreviewSession,domBinding.runtime,domRegistry.runtime,delegatedDom.runtime,libraryVisual}.ts` · `C/resolution/resolver.ts` · origin 생성기 · `apps/builder/vite.publish.config.ts` · Builder · Preview 진입 · vitest setup · `.githooks/pre-push` · `deploy.yml` — 약 40 ~ 60 |
| 선택 Phase 에서 고치는 것 | 페이지 단위: `S/interactions/dispatcher.ts` · `C/runtime/catalogPreviewInteractions.ts` · `C/runtime/compositionRoot.ts` 의 부팅. CSS 분할: `C/runtime/designSystemCss.dom.ts` · `S/components/styles/index.css` 의 묶는 방식                                                                                                                                                                                                                                                                                                                                                                                                   |
| 손대지 않는 것            | `C/generated/componentRulesTable.ts` 의 구조 · 문서 형식 · `C/document/validation.ts` 와 `C/designSystem/validate.ts` 의 판정                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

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
