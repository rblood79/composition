# ADR-353 breakdown — Publish 는 문서가 쓰는 것만 받는다

> 본문: [ADR-353](../353-publish-document-scoped-install.md). 코드 위치와 수치는 `576e90ae1a` 기준이다. 경로 약어 — `C/` = `packages/shared/src/catalog/`, `S/` = `packages/shared/src/`, `P/` = `apps/publish/src/`.

## 1. 통합 기록

사용자 결정 2026-12-25: 「1번 (정의를 문서가 쓰는 것만) 은 3번 (runtime 분해) ADR 에 합친다」. 통합은 결정 지점이므로 네 질문의 답을 남긴다.

| 질문               | 답                                                                                                                                                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| base / 응용        | 둘 다 같은 장치 (필요 집합 · 등록부) 위의 평면이다. 장치가 base, 평면 (정의 · DOM 구현 · type 기능 · 데이터 · CSS) 이 응용이다. 그래서 Phase 1 이 장치, Phase 2 이후가 평면이다                             |
| schema 직교성      | 문서 형식 · 저장 형식 · library contract 변경 0. 새 schema 는 빌드 산출물 (의존 표 · 묶음) 뿐이고 저장소 · 프로젝트 파일에 들어가지 않는다                                                                  |
| 선행 ADR 전제      | ADR-912 (rule 표 구조 불변) · ADR-345 (기본 library 와 set library 의 id 집합 일치) · ADR-332 (실행 중 대화상자는 원본 template 노드) · ADR-248 (Preview · Publish 는 같은 shared runtime) 을 뒤집지 않는다 |
| 판독에 미루지 않기 | 위 세 답을 이 표로 고정한 뒤 리뷰에 들어간다                                                                                                                                                                |

## 2. 현재 구조

### 2.1 Publish 부팅 순서

1. `P/main.tsx` → `App` 의 effect 가 `?project=` 를 읽고, 없으면 `/manifest.json` 을 `load` 한다. 파일 선택 · drop 도 같은 `load` 다.
2. **문서보다 먼저** `prepareDesignSystemLibrary()` 와 `loadThemeLadders()` (`P/App.tsx:219`).
3. 프로젝트 파일 읽기 (`P/catalogProject.ts`) → `readCatalogProjectContent` (`C/runtime/exchange.ts:144`) → `createCatalogGraph` (검증).
4. `createPublishedSession` (`P/catalogSession.ts`) → `session.receive(CATALOG_SNAPSHOT)`. receiver 가 `createCatalogGraph` 를 한 번 더 부른다 (`C/preview/receiver.ts:130`).
5. 저장형 set 이 있으면 `receiveDesignSystem` → 두 번째 library.
6. session 은 보이는 page 만 완성하고 나머지는 shell 로 둔다 (`stagedLoad.firstPage`, `C/runtime/catalogPreviewSession.ts:7657`). 다른 page 는 `navigate` (`:1164`) 때 채운다.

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

## 3. 설계

### 3.1 용어

- **필요 집합**: 문서가 쓰는 type 에서 출발해 의존 표를 따라 닫은 type 집합과 그것이 가리키는 묶음.
- **묶음**: 빌드가 낸 정적 파일. 자료 묶음 (rule 행 · origin template) 과 코드 묶음 (binding · DOM 구현 · type 기능 · 데이터 엔진) 이 있다.
- **등록부**: 설치된 것만 조회되는 표. 전체 설치 (Builder · Preview · 테스트) 와 범위 설치 (Publish) 가 같은 조회 함수를 쓴다.
- **의존 표**: 빌드가 만든 `type → 필요한 type · 묶음` 표. core 에 실린다.

### 3.2 새 부팅 순서 (Publish)

1. 진입이 프로젝트 파일 요청을 JS 와 나란히 시작한다.
2. core 가 파일을 JSON 으로 읽고 형식 · version · contract version 을 본다 (library 없이 가능한 검사).
3. entry 의 type 이름을 모아 의존 표로 필요 집합을 계산한다. 이름은 닫힌 대응표의 key 로만 쓴다. 표에 없는 이름은 건너뛴다 (검증이 뒤에서 거절한다).
4. 정의 묶음 (문서 전체) 과 첫 페이지의 코드 · CSS 묶음을 한꺼번에 요청해 설치한다.
5. library 생성 → `createCatalogGraph` (검증) → session → 첫 화면.
6. 첫 화면 뒤 한가할 때 나머지 페이지의 코드 묶음을 받는다. 이동 때 아직이면 받은 뒤 채운다.

4번이 실패하면 전체 설치 모듈을 받아 5번부터 다시 한다 (복구 — 3.8).

### 3.3 의존 표의 출처

| 출처                         | 얻는 방법                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| library 안의 명시 참조       | 전체 library 를 만든 뒤 template → 정의 · 자식 template · part rule 자식을 따라간다 (`buildCatalogLibrary` 가 강제하는 그 닫힘) |
| 정의를 만드는 중의 암묵 읽기 | 빌드 때 rule 표 · binding · catalog 조회에 기록을 걸고 type 하나씩 정의를 만들어 읽은 type 을 모은다 (2.3 의 자리들)            |
| 실행 중에 만드는 UI          | 원본 template 은 첫 줄의 방법으로 잡힌다. RAC 직접 생성 (2.8 마지막 줄) 은 그 코드 모듈의 import 로 잡힌다                      |
| 실행 코드                    | type → 코드 묶음 대응 (DOM 구현 · type 기능 · 데이터 엔진 필요 여부) 을 등록 선언에서 생성                                      |

추적이 놓치는 읽기 (상수 직접 import 등) 는 G1 이 type 단독 · 무작위 조합 대조로 잡는다. 놓친 것이 나오면 그 읽기를 accessor 뒤로 옮긴다 — 표에 손으로 한 줄을 더하지 않는다.

### 3.4 등록부 계약

- `install(묶음)` — 여러 번 불러도 같다. 설치 순서가 결과를 바꾸지 않는다.
- 조회는 동기다. 설치되지 않은 것을 조회하면 실패를 알린다 (조용히 `undefined` 로 그리지 않는다). 복구가 켜져 있으면 3.8 로 간다.
- 기여 순서가 결과에 닿는 자리 (예: `compositionRoot.ts:2213` 의 spread 순서) 는 core 에 이름의 고정 순서 표를 두고 설치 순서와 무관하게 그 순서로 돈다.
- 전체 설치 모듈은 진입에서 import 하는 부수 효과 모듈이다 (`packages/rendering/src/icons/lucideIcons.ts` 와 같은 자리). `sideEffects` 선언에 올린다.
- 등록부마다 「전체 설치 = 지금 동작」 을 먼저 맞춘 뒤 범위를 좁힌다.

### 3.5 평면별 설계

**정의 (rule 행 · origin template · binding · part rule)**

- `activeComponentRulesTable()` · `getPrimitiveBinding` · origin template 조회가 등록부를 읽는다.
- rule 표 파일은 그대로 둔다. Publish 빌드의 생성 단계가 표를 평가한 결과 (뒤 대입 · 뒤처리까지 끝난 값) 에서 type 별 행 묶음을 낸다. 평가 결과가 JSON 으로 왕복되지 않는 값 (함수 등) 을 가진 행은 Phase 0 에서 찾아 그 행만 코드 모듈로 낸다.
- origin template 은 생성 파일 (`C/document/generated/reusableOriginLibrary.ts`) 이므로 생성기가 type 별 묶음을 함께 낸다.
- binding 은 이미 type 별 파일이다. `C/bindings/index.ts` 의 정적 표를 등록부 설치로 바꾼다.
- library 를 만드는 코드 (`codeCatalogLibraryInputs` 이하) 는 core 에 남고 설치된 type 만 돈다. `componentCatalog` · `CAPABILITY_REGISTRY` 는 설치된 binding 에서 파생한다 (모듈 로드 시점 파생 → 설치 뒤 파생).

**DOM 구현**

- 대응표 셋을 `type → loader` 로 바꾼다. namespace import 를 없애고 type 마다 `react-aria-components/<모듈>` 하위 경로를 받는다.
- 이미 `lazy` 인 자리는 그대로 두되, 그 묶음을 필요 집합에 올려 첫 화면 뒤 미리 받는다.

**type 기능**

- 확장 지점을 인벤토리로 고정한다 (Phase 0): resolve 때의 투영 · presence · 배치 파생 · session controller · 상호작용.
- 전용 모듈은 자기 확장 지점에 등록한다. core 는 직접 호출 대신 설치된 기여를 고정 순서로 돈다.
- session controller (표 · EventCalendar · resizable) 는 그 type 이 필요 집합에 있을 때만 만든다.

**데이터 엔진**

- 바인딩 · collection · 일정이 없는 문서는 엔진 묶음을 받지 않는다.
- 항상 필요한 가벼운 값 · 타입은 엔진과 다른 파일에 둔다 (차트 `metrics.ts` 를 가른 방식 — `b98f0ed0d6`).

**CSS**

- 컴포넌트 CSS 를 코드 묶음과 함께 싣는다. cascade layer 순서 선언은 core CSS 맨 앞에 둔다.
- 저장형 set 의 생성 CSS (`C/designSystem/cssInputs.ts`) 는 설치된 type 만 낸다.

### 3.6 페이지 단위

- 정의는 문서 전체 — 문서 검증이 모든 entry 의 정의를 본다 (`graph.ts` `validateView`).
- 코드 · CSS 는 페이지별 필요 집합. 첫 페이지는 `openingPage()` 가 정한다.
- 이동 (`navigate` → `fillShown`) 은 대상 페이지의 묶음이 설치됐는지 확인하고, 아직이면 받은 뒤 채운다. 그동안 이전 페이지를 그대로 둔다.
- breakpoint 전환의 root 재생성은 같은 페이지의 필요 집합 안이다 (필요 집합은 breakpoint 와 무관하게 페이지의 모든 노드로 계산한다).

### 3.7 저장형 디자인 시스템 set

`receiveDesignSystem` 이 만드는 set library 는 기본 library 와 같은 필요 집합에서 만든다. set 의 표는 「설치된 S2 행 + set 이 바꾼 행 중 설치된 type 의 것」 이다 (`C/designSystem/hydrate.ts:192` 의 표 조립).

### 3.8 복구

- 대상: 묶음 요청 실패 · 검증의 `DANGLING_DEFINITION` 이 닫힘 누락에서 온 경우 · 실행 중 등록부 조회 실패.
- 동작: 전체 설치 모듈을 받아 library 를 다시 만들고 root 를 다시 만든다 (한 번). console 에 type · 묶음 · 원인을 남긴다.
- 문서가 정말 잘못된 경우 (모르는 type) 는 전체 설치에서도 같은 오류가 나므로 지금과 같은 문구로 거절된다.
- 테스트 · Gate 는 복구를 끄고 조회 실패를 그대로 실패로 본다.

### 3.9 묶음의 단위

loader 는 type 별이지만 파일은 번들러의 묶음 설정으로 뭉친다. 단위는 Phase 0 의 실측으로 정한다 — 전체 팔레트 문서의 요청 수와 단순 문서의 수신량을 함께 본다 (아이콘을 hash bucket 으로 나눴을 때 20 개짜리 사이트가 36 kB 를 받던 선례).

## 4. Phase

| Phase | 내용                                                                                                              | 동작 변경 | Gate              |
| ----- | ----------------------------------------------------------------------------------------------------------------- | --------- | ----------------- |
| 0     | 기준선 · 표본 문서 · 평면별 상한 · 인벤토리 (§6) · 목표 확정                                                      | 0         | G0                |
| 1     | 장치: 문서 먼저 읽기 · 필요 집합 계산기 · 의존 표 생성 · 등록부 계약 · 복구 경로. 범위 = 전체                     | 0         | G1 · G5 · G6      |
| 2     | DOM 구현: 대응표 셋을 loader 로 · namespace import 제거 · 페이지 단위 설치 · 미리 받기                            | Publish   | G2 · G3 · G4 · G6 |
| 3     | 정의: rule 행 · origin template · binding 범위 설치 · 설치 뒤 파생 · 저장형 set                                   | Publish   | G1 · G2 · G4 · G6 |
| 4     | type 기능 · 데이터 엔진: 확장 지점 등록 · controller 조건부 생성 · 엔진 묶음                                      | Publish   | G2 · G3 · G4 · G6 |
| 5     | CSS: 컴포넌트 CSS 를 묶음과 함께 · layer 순서 선언                                                                | Publish   | G2 · G4 · G6      |
| 6     | 종결: 묶음 단위 조정 · 복구 주입 검증 · 배포 주소 확인 · 문서 (새 컴포넌트를 만들 때의 선언 규칙) · Live Exercise | —         | G4 · G5           |

Phase 2 ~ 5 는 서로 독립으로 배포할 수 있다. 한 Phase 가 Gate 를 넘지 못하면 그 평면의 범위를 전체로 두고 다음으로 간다.

## 5. 파일 변경 예상 (추정 — Phase 0 에서 고친다)

| 영역           | 파일                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 새로 만드는 것 | 등록부 (정의 · DOM · 기능) · 필요 집합 계산기 · 의존 표 생성기 · rule 행 묶음 생성 단계 · 전체 설치 모듈 · 복구 · Gate 테스트 · 확인 스크립트 — 약 20 ~ 30                                                                                                                                                                                                                                                                                                                                                                                                        |
| 고치는 것      | `P/App.tsx` · `P/catalogProject.ts` · `C/designSystem/{library,active,hydrate}.ts` · `C/document/{codeCatalogLibrary,ruleDefinition,rulePartRules,manualBoxRules,originSpacing}.ts` · `C/bindings/index.ts` · `C/componentCatalog.ts` · `C/runtime/{compositionRoot,presence,catalogPreviewSession,domBinding.runtime,domRegistry.runtime,delegatedDom.runtime,libraryVisual}.ts` · `C/resolution/resolver.ts` · origin 생성기 · `apps/builder/vite.publish.config.ts` · Builder · Preview 진입 · vitest setup · `.githooks/pre-push` · `deploy.yml` — 약 40 ~ 60 |
| 손대지 않는 것 | `C/generated/componentRulesTable.ts` 의 구조 · 문서 형식 · `C/document/validation.ts` 의 판정                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## 6. Phase 0 조사 항목

1. 표본 문서 셋을 고정한다 — 단순 (글 · 그림 · 버튼 · 링크 한 장) · 폼 (입력 · 선택 · 날짜 · 제출) · 전체 팔레트 (`.agent/runs/20261225-publish-parts/ab/project.json` 계열). 단순 · 폼은 Builder 에서 조립한다.
2. 기준선: 표본 셋의 첫 화면까지 수신 JS · CSS (gzip) · 요청 수 · 첫 화면 시각 (사용자 결정 2 의 조건).
3. 평면별 상한: 동적 import 를 external 로 돌린 가상 빌드 · 모듈 stub 으로 단순 문서가 실제로 쓰는 몫을 잰다 (`.agent/runs/20261225-publish-parts/inspect.mjs` 의 `EXT` · `STUB`).
4. 평가된 rule 표가 JSON 으로 왕복되는지 (함수 · 공유 참조) — 행별로.
5. 암묵 읽기의 전수: 조회에 기록을 걸고 type 하나씩 정의를 만들어 2.3 의 표를 완성한다. accessor 를 거치지 않는 읽기를 찾는다.
6. 확장 지점 인벤토리: `compositionRoot` · `presence` · `resolver` · `catalogPreviewSession` 의 전용 호출 자리 전수와 순서 의존.
7. RAC 대응표 인벤토리: type → RAC 모듈 · 위임 렌더러 · 내부 렌더러.
8. 실행 중에 만드는 UI 인벤토리 (2.8) 의 전수와 각 항목을 여는 시나리오.
9. library 생성 시간 (전체 · 범위) 과 검증을 두 번 하는 비용 (`exchange.ts` · `receiver.ts:130`).
10. 목표 수치와 허용 폭을 정해 사용자 결정 1 · 2 로 올린다.

## 7. 검증 매핑

| Gate | 수단                                                                                                                                             | 집행                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| G0   | breakdown 의 기준선 · 인벤토리 절                                                                                                                | Phase 0 종결 기록 + 사용자 확정           |
| G1   | vitest: type 전부 · 무작위 조합 1,000 (fast-check) · 저장형 set 의 library 대조. 범위 = 전체의 revision 고정값                                   | pre-push (Publish 경로)                   |
| G2   | type 단독 문서 전부의 resolved tree · 생성 CSS 대조 (vitest) + 표본 셋의 화면 단위 픽셀 대조 10 회 (Playwright, Chrome · WebKit, 배포 설정 빌드) | vitest 는 pre-push · 픽셀은 Phase 종결 때 |
| G3   | 인벤토리 시나리오를 type 단독 문서에서 실행하는 Playwright 스크립트 — 조회 실패 · 복구 실행 수                                                   | Phase 종결 때                             |
| G4   | `adr209-bundle-closure.mjs` + 표본 문서를 연 실제 요청 목록 · 첫 화면 시각                                                                       | Phase 종결 때 · `deploy.yml` 은 값 기록   |
| G5   | 요청 실패 · 의존 표 한 줄 제거를 주입하는 테스트 (복구 켬 · 끔)                                                                                  | vitest pre-push + Phase 6 브라우저 확인   |
| G6   | 기존 스위트 · 잘못된 파일 거절 문구 대조 · 동적 import 인자 정적 검사 · 산출물 검사 (`publishFirstLoad.build.test.ts` 확장)                      | pre-push · `deploy.yml`                   |

## 8. 열린 사용자 결정

본문 「사용자 결정 6건」 과 같다. 확정되면 이 절에 날짜와 원문을 적는다.
