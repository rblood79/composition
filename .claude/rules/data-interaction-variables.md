---
description: 상태 변수 (프로젝트 · 페이지 · 요소 변수, `{{ }}` 템플릿, 경로 param, 런타임 값, 컴포넌트 입력 변수) 와 날짜 · 시각 값 읽기 계약 — data-interaction.md §5. 변수 모델 · 템플릿 · 변수 패널 파일 작업 시 적용
paths:
  - "packages/shared/src/state/*.ts*"
  - "packages/shared/src/codeView/*.ts*"
  - "packages/shared/src/codeView/[a-z]*/*.ts*"
  - "packages/shared/src/catalog/commands/variables.ts"
  - "packages/shared/src/catalog/document/types.ts"
  - "packages/shared/src/catalog/document/graph.ts"
  - "packages/shared/src/catalog/runtime/catalogPreview*"
  - "packages/shared/src/catalog/runtime/componentBoundaries.ts"
  - "packages/shared/src/catalog/runtime/inputVariable.ts"
  - "packages/shared/src/catalog/runtime/stateTemplate.ts"
  - "packages/shared/src/catalog/runtime/dateValueRead.ts"
  - "packages/shared/src/catalog/runtime/variable*.ts"
  - "packages/shared/src/catalog/runtime/valueBindings.ts"
  - "apps/builder/src/builder/catalogRuntime/data*.ts"
  - "apps/builder/src/builder/catalogRuntime/stateVariables.ts"
  - "apps/builder/src/builder/catalogRuntime/catalogData*.ts"
  - "apps/builder/src/builder/catalogRuntime/codeView*.ts"
  - "apps/builder/src/builder/catalogRuntime/operationNotice.ts"
  - "apps/builder/src/preview/catalog/*.ts*"
  - "apps/builder/src/builder/panels/datatable/components/Variable*"
  - "apps/builder/src/builder/panels/datatable/editors/Variable*"
  - "apps/builder/src/builder/panels/datatable/usage/*VariablesHost.ts"
  - "apps/builder/src/builder/components/variables/*.ts*"
  - "apps/builder/src/builder/stores/data.ts"
  - "apps/builder/src/builder/stores/utils/data*"
---

# 데이터 · 상태 변수 · Interaction 규칙 — 상태 변수

> [data-interaction.md](data-interaction.md) 에서 가른 §5 다 (절 번호 유지). §6 (쓰기 액션 · 규칙의 `!var`) 은 [data-interaction-rules.md](data-interaction-rules.md), 공통 규칙은 [state-management.md](state-management.md). 새 변수 · 템플릿 파일이 생기면 이 파일의 frontmatter 에 등재. Why: [rule-why/data-interaction.md](../skills/composition-patterns/reference/rule-why/data-interaction.md) §5.

## 5. 상태 변수 (ADR-214)

- **날짜 편집은 ISO 원본을 보존한다 (2026-11-02)**: 선택기용 날짜·시각은 저장 값이 아니라 투영이다. 변수 격자·State·데이터 격자·RowForm은 shared `dateValueFromNativeInput`으로 원본의 시간대·초·소수초와 편집 부분을 합쳐 기존 명령에 넘긴다. 무편집은 원문을 유지하며 DST의 없는 시각·offset 없는 중복 시각은 검증에서 거절한다.
- **날짜 · 시각 값은 문서가 저장하고 읽는 함수는 하나다 (ADR-309, 2026-11-12)**: 날짜 계열 6종 (DateField · TimeField · DatePicker · DateRangePicker · Calendar · RangeCalendar) 의 `value` 는 ISO 글자 (범위 `{start, end}` · Calendar 다중 선택은 날짜 목록) 이고, DOM · Canvas (입력 글자 · 달력 모델) · dispatcher 시작 상태가 `catalog/runtime/dateValueRead.ts` 하나를 읽는다 — 시작 값 = `value`, 없으면 `defaultValue` (실행 중 값은 키 유무 — 지운 `null` 은 시작 값으로 돌아가지 않는다), 날짜만 있는 값 + 시각 단위 = 자정, Calendar 는 선택 모드에 맞춰 읽고 RAC 의 변경을 ISO 목록으로 쓴다 (빈 목록은 RAC 에 `null`). Canvas DateInput 은 owner 의 값을 파생 값 `_dateValue` 로 받아 owner 편집 때 다시 그려진다 (날짜만 있는 값을 시각 단위 field 에 그대로 주면 RAC 가 렌더 중 예외를 던진다).
- **날짜 runtime 파서도 값 모양을 따른다 (2026-11-02)**: RAC DateValue prop은 `parseDateValue`의 date/dateTime/zoned 분기를 쓰고, time-only는 날짜 컴포넌트에 넘기지 않는다 (날짜 전용 `parseDate` 는 시각이 붙은 값에서 파싱 오류를 낸다). 두 bullet 의 Why: [reference/rac-s2-integrations.md](../skills/composition-patterns/reference/rac-s2-integrations.md) §13.

- **모델**: `VariableDef` (`packages/shared/src/state/`). 소유자별 저장 —
  - 프로젝트 = 문서의 `ProjectVariableEntry { kind:"projectVariable", name, valueType, defaultValue, persist }` (`ProjectEntry.projectVariableIds` — ADR-286). 편집은 store 의 `define_variable` op (`createVariable` / `updateVariable` / `deleteVariable`) → sink → 문서 명령, 읽기는 store 투영 · Canvas 는 `catalogProjectVariableDefs`
  - 페이지 · 요소 = 문서의 `StateVariableEntry { kind:"stateVariable", ownerId, name, valueType, defaultValue }` (`ProjectEntry.stateVariableIds`). 노드에 `state` 필드는 없다. 편집은 `stateVariables.ts` 의 record 명령 (UI: `CatalogStateSection.tsx`)
- **가시성 · 이름 충돌 · 사용처** (Builder): `catalogVisibleVariableEntries` · `catalogVariableNameConflict` · `catalogVariableUsageCount` (`stateVariables.ts`, `dataVariables.ts`). 사슬은 요소 → 조상 → 페이지 → 프로젝트, 이름은 사슬 안에서 고유 (프로젝트 변수는 모든 사슬의 끝 — 충돌 검사가 포함한다, ADR-288). 소유자 이동은 `catalogLegacyVariableMove` (`dataVariables.ts`).
- **이름 변경은 참조까지 한 step (ADR-288, 2026-10-28)**: 세 소유자 · 코드 보기 · data sink 가 shared 명령 `renameVariable` (`commands/variables.ts`) 하나를 지난다 — entry `name` 과 함께 그 변수를 **런타임이 해소하는** `{{ old }}` 를 재작성한다. 판정 모듈 `catalog/runtime/variableReferences.ts` 는 필드마다 런타임 규칙을 따른다: string prop (instance patch props 포함) = 노드 사슬 → 페이지 → 프로젝트 (`catalogRecordVariables`), `binding.key` = 페이지 → 프로젝트 (`catalogBindingKey`), endpoint 의 `baseUrl` · `path` · `queryParams[].value` · `headers[].value` · `bodyTemplate` = 프로젝트만 (Preview `endpointTemplateFor`). `\{{` · `env` 제외, `params` 는 변수로 해소될 때만. 사용처 세기 (`catalogVariableUsageCount` · `catalogVariableUsageCounter`) 가 같은 모듈을 읽는다. 거절: `VARIABLE_NAME_SHADOWS` (새 이름이 기존 `{{ 이름 }}` reader 를 가로챔) · `VARIABLE_NAME_CONFLICT` (보이는 범위에 이름 있음) — `operationNotice.ts` 가 안내. **타입 변경 규칙 하나** `variableDefaultForType` (`catalog/runtime/variableTypeChange.ts`, 사용자 결정 2026-10-28): 새 타입에 맞는 값은 변환해 두고 아니면 비움 — `setType` (페이지 · 요소) 과 `define_variable` 적용기 (프로젝트) 가 같이 쓴다. 변수 UI 는 `components/variables/VariableTable.tsx` 하나 (Data 패널 · Design State 절).
- **읽기 `{{ name }}`**: `resolveStateTemplate` (string prop 만, 깊이 6). **Canvas 는 기본값 env · Preview / publish 는 런타임 env** — 설계된 비대칭이라 `/cross-check` 에서 결함으로 판정하지 않는다. collection 행 템플릿은 `{{ }}` 먼저 → `{field}` 나중. 미해결 이름 · `{{ env.X }}` 는 원문, `\{{` 는 리터럴 (`hasStateTemplateSyntax`).
- **경로 param `{{ params.<이름> }}`**: Preview · publish 세션이 보이는 경로의 `:param` 값을 `CatalogStateSource.params` 로 준다 (`stateTemplate.ts` `CATALOG_PARAMS_ROOT`, 같은 이름 변수가 이김). 경로가 바뀌면 `refreshState({"params"})`. Canvas 는 원문 — 설계된 비대칭. 항목 · 행 · Link 의 `href` 는 `CatalogPreviewView` 의 RAC `RouterProvider` 가 세션 `navigateTo` 로 보낸다.
- **런타임 값**: `createRuntimeState` (shared) — Preview (`catalogPreviewSession.ts`) 와 publish 에만 있다. 값 키는 `VariableDef.id`, scope `project` / `page:${pageId}` (진입 리셋) / `element:${instanceKey}`. persist 는 project 만 (`composition:runtime-state:v1:${projectId}`). 값 변경은 세션이 `subscribe` 로 바뀐 변수를 받아 `refreshState(names)` 로 그 독자만 다시 해석한다 — 전체 revision 구독 금지.
- **쓰기 액션**: 문서에는 `InteractionEntry.actions[] { opcode:"setState" }`, 실행은 shared `dispatcher` → `DispatchDeps.writeState`.
- **컴포넌트 입력 변수 (ADR-294)**: `variable` property 의 변수 (`StateVariableEntry.input` — template 루트 소유) 는 값이 없다 — 그 원본을 품은 instance 가 넘긴 값 (리터럴 · `!var` 참조) 이고, 없으면 기본값. 읽는 곳 넷 (`{{ }}`·PropVar env · 보기 `!var` · 규칙 `!var` · 패널) 이 `runtime/inputVariable.ts` `resolveInputVariable` 하나를 지난다 (경계 = record 의 `componentBoundariesOf` 또는 해석 경로의 `instancePathBoundaries`). runtimeState 는 `derive` 로 읽고 쓰기를 `input-read-only` 로 거절, 문서는 Set state 를 `INPUT_VARIABLE_READ_ONLY` 로 거절. 부모 변수 쓰기는 `refreshState` 가 `inputVariableDependencies` 로 전이 폐쇄해 안쪽 독자까지 다시 읽는다 — 새 독자를 만들면 이 함수를 지나게 한다 (기본값을 직접 읽으면 instance 값이 빠진다).

`showWhen`·`presentWhen`·RAC render props 값과 상태 주체 주소는
[RAC 조립 계약](../skills/composition-patterns/rules/domain-rac-composition.md)을 따른다.
상태 변수 `{{ }}`와 구분하고 owner 변경 뒤 consumer 재평가·저장 주소 보존을 확인한다.
