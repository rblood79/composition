# ADR-341 design breakdown — 데이터 필드 의미 정의

> 본문: [ADR-341](../completed/341-data-field-semantics-title-choice-format.md). 이 문서는 구현 상세다 — 소비자 목록 · 정의 · 저장형 · Phase · 검증. 줄 번호는 2026-12-12 HEAD `e0254b4ad8` 기준이고 Phase 0 에서 다시 맞춘다. 경로는 따로 적지 않으면 `packages/shared/src/` 기준이다.

## 1. 범위와 fork 점검

세 ADR 이 같은 날 함께 작성됐다 (사용자 요청 2026-12-12 — 분리의 confirm).

| ADR               | 맡는 것                                                                                                                              | 341 과의 관계                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| **341** (이 문서) | 제목 필드 · 선택지 · 숫자 형식과 단위 · 기본 집계와 집계 금지 · 코드형 글자 · 표시 범위, 그것을 읽는 소비자, OpenAPI `enum` → 선택지 | base                                              |
| 342               | 계층 표 합계 방식 · 부모 행의 후손 합계 · 자식 지연 조회 · 계층 표의 서버 총계 · 조회 형식 프리셋                                    | 응용 — 필드의 집계 규칙 · 단위를 읽기만 한다      |
| 343               | 역방향 관련 목록 · 조건 값의 경로 param 과 현재 항목 · 기간 있는 관계 · 관련 행 집계 필드 · 값 대비 한계 표시                        | 응용 — 등급 어휘 · 제목 필드 · 형식을 읽기만 한다 |

4 질문의 답은 본문 Status 절에 있다. 이 ADR 의 schema 는 `CatalogDataField` · `CollectionEntry` 의 속성이고, 342 (표 상태 · endpoint 선언) · 343 (collection 의 관계 · 파생 필드) 과 겹치는 키가 없다.

범위 밖 (세 ADR 공통): 가져오기 규칙 추론과 표 단위 동작 (본문 「후속 방향」), 로그인 · 역할 · 현재 사용자 · Publish 인증 값 주입 · 변경자 기록.

## 2. 외부 조사 요약 (2026-12-12)

웹 문서와 공개 저장소 소스를 읽은 조사 7 건 (일반 4 + 도메인 3) 의 결론이다. URL 은 조사 기록의 제품 · 문서 이름에서 옮겼고 이 문서를 쓰면서 다시 열어 보지 않았다 — Phase 0 에서 확인한다 (§8).

### 2.1 여러 제품이 같은 답을 낸 것

| 결론                                                           | 제품 · 표준                                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 표마다 표시 필드 하나, 미지정이면 이름으로 추정                | react-admin `recordRepresentation` ([문서](https://marmelab.com/react-admin/Resource.html)) · Odoo `_rec_name` ([ORM 문서](https://www.odoo.com/documentation/17.0/developer/reference/backend/orm.html)) · Frappe `title_field` · ServiceNow display value · Dataverse primary name column · Palantir Foundry title key |
| 선택지 = 값 · 라벨 · 색 · 순서 · 비활성, 삭제 대신 비활성      | Dataverse Choice ([문서](https://learn.microsoft.com/power-apps/maker/data-platform/custom-picklists)) · Salesforce Picklist · Airtable Single select ([문서](https://support.airtable.com/docs/single-select-field)) · Twenty · Teable                                                                                  |
| 색보다 의미 등급                                               | SAP `UI.Criticality` — 0 중립 · 1 부정 · 2 주의 · 3 긍정 ([OData UI vocabulary](https://sap.github.io/odata-vocabularies/vocabularies/UI.html)) · Spectrum StatusLight semantic variant ([문서](https://react-spectrum.adobe.com/StatusLight)). Dataverse 는 선택지 색이 차트에만 닿아 불만이 있다                       |
| 필드 한 곳이 표 · 차트 · 필터의 기본값, 우선순위는 필드 → 요소 | Metabase 필드 설정 ([metadata editing](https://www.metabase.com/docs/latest/data-modeling/metadata-editing) · [formatting](https://www.metabase.com/docs/latest/data-modeling/formatting)) · Power BI default summarization · Foundry prominent / normal / hidden · Frappe `in_list_view` · `in_standard_filter`         |
| 별도 의미 층은 분석 도구의 방식                                | LookML ([문서](https://cloud.google.com/looker/docs/what-is-lookml)) · Cube ([문서](https://cube.dev/docs/product/data-modeling/overview)) · dbt MetricFlow ([문서](https://docs.getdbt.com/docs/build/about-metricflow))                                                                                                |
| 코드 표                                                        | 전자정부 프레임워크 공통코드 `COMTCCMMNDETAILCODE` (`CODE_ID` · `CODE` · `CODE_NM`) · ServiceNow `sys_choice`                                                                                                                                                                                                            |

### 2.2 규칙 기반 추론에서 읽은 값 (이 ADR 은 문턱만 참고 — 추론 자체는 후속)

- 선택지 후보 문턱: 고유값 ≤ 64 이고 행 수의 절반 이하 (NocoDB `parserHelpers.ts`) · distinct ≤ 30 (Metabase `category.clj`) · 목록이 1,000 을 넘으면 검색으로 (Metabase). 라이선스: NocoDB 는 OSI 가 아니다 — 코드를 복사하지 않고 규칙만 참고한다.
- 상태 색 단어표: Pending → amber · Rejected / Failed → red · Approved / Completed / Paid → green (Frappe `guess_style` — MIT).
- springdoc 은 enum 을 `enum` 배열로 내고 라벨은 기본으로 내지 않는다. `x-enum-descriptions` · `x-enum-varnames` 는 openapi-generator 의 규약이다 ([문서](https://openapi-generator.tech/docs/templating/)).
- 공공 표준 접미사: `_CD` 코드 · `_NM` 이름 · `_YN` 여부 · `_AMT` · `_CNT`.

### 2.3 도메인 조사 (산업 자산 · 정비 · 물류) 에서 이 ADR 에 닿는 것

- 식별자 (NSN 13 자리 · CAGE · ATA chapter · LCN · serial · 국방장비부호 8 자리) 는 전부 문자열이다 — 합계 · 천 단위 구분 · 앞자리 0 제거 금지.
- 한 표에 독립된 상태 축이 여럿이다 (IFS — operational status · condition · current position, SAP — 시스템 상태 + 사용자 상태). 라벨을 상위 등급에 대응시키는 제품이 있다 (Snipe-IT 네 등급). 색을 스키마에 둔 제품은 찾지 못했다.
- 미 국방부 supply condition code: A (사용 가능) · B / C / D (조건부) · E / F / G (사용 불가) · H (폐기), 꼬리표 색은 노랑 · 파랑 · 초록 · 빨강 · 갈색 — 「사용 가능 = 초록」 이라는 등급 색 관행과 다르다 → 선택지별 색 직접 지정이 필요하다.
- GS1 EPCIS CBV disposition 의 `reserved` 는 식별자 할당이지 재고 예약이 아니다 ([CBV](https://ref.gs1.org/cbv/)) → 코드 이름으로 등급을 정하면 틀린다. 제안에 그치고 확정은 사용자.
- 수량 = 값 + 단위 + 기본 단위 환산 값 (Odoo `product_uom_qty` / `product_qty` · ERPNext `qty` / `uom` / `conversion_factor` / `stock_qty` · Oracle 이중 단위). 합계는 같은 품목 · 같은 단위 안에서만 뜻이 있고 자릿수는 단위에 달린다. 환산과 기본 단위 합계는 서버 값이다.
- 숫자처럼 생긴 코드 · 연도가 기본 합계가 된다 (Power BI · Tableau 의 함정).

## 3. 소비자 목록 (Phase 0 에서 freeze)

「자리」 = 표시 (표시값을 읽는다) · 값 (저장값을 읽는다) · 계산 (필드 정의로 순위 · 집계 · 후보를 정한다) · 만들기 (노드를 만들 때 한 번 읽는다).

| #   | 소비자                               | 자리        | 지금                                           | 바뀌는 것                                                                                                                                                                                                                                                    | 위치                                                                                                                                                                                                    |
| --- | ------------------------------------ | ----------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Table 칸 글자                        | 표시        | 값만 분류 (`text` · `tags`), 숫자는 `String`   | 필드 표시값 (라벨 · 형식 · 단위 · 대상 제목)                                                                                                                                                                                                                 | `catalog/resolution/resolver.ts:1238-1243 · 4113-4125` · `collections/cellValue.ts:49-65`                                                                                                               |
| C2  | 묶음 행 머리 · 집계 칸               | 표시 · 계산 | 값 글자 + 행 수, 집계는 Column 작성값          | 머리 = 표시값, 집계 = Column → 필드 기본 → 없음, 집계 금지 · 단위 세 상태 판정 (`unitStateOf`), 묶음 순서 = 선택지 순서                                                                                                                                      | `catalog/resolution/resolver.ts:4116-4124` · `catalog/runtime/tableGroupRows.ts:54-55 · 126-129`                                                                                                        |
| C3  | 합계 행                              | 표시 · 계산 | Column 의 집계                                 | C2 와 같은 판정 함수                                                                                                                                                                                                                                         | `catalog/runtime/catalogTableController.ts:501-508` · `apps/builder/src/builder/catalogRuntime/tableTotals.ts`                                                                                          |
| C4  | 행 템플릿의 글자 prop                | 표시        | 허용표 11 prop 에 값 그대로                    | 글자 prop 6 = 표시값, 값 prop 5 = 저장값, `variant` 추가 (§5.2)                                                                                                                                                                                              | `catalog/resolution/resolver.ts:1213 · 4107 · 5222` · `collections/rowTemplateBindableProps.ts:17-32 · 87-122` · `collections/fieldTemplate.ts`                                                         |
| C5  | 옛 shared Table 의 칸                | 표시        | 값 분류                                        | 같은 표시값 (catalog Table 의 DOM 경로에서 쓰이는지 Phase 0 확인)                                                                                                                                                                                            | `components/Table.runtime.tsx:38-52`                                                                                                                                                                    |
| C6  | Chart — 범주 · 범례 · 축 · 툴팁 · 색 | 표시 · 계산 | 자기 `valueFormat` · `palette` · `colorBy`     | 범주 · 계열이 선택지면 순서 · 라벨 · 색, `valueFormat: auto` 는 필드 형식, `budgetAggregate` 가 비면 `fieldChartAggregateOf` (§5.5) — 대응 없음 (묶음이 일어날 때) · 금지 · `mixed` · `unknown` (격자 칸에서 행이 접힐 때) 이면 그 측정값을 그리지 않고 안내 | `catalog/bindings/Chart.binding.ts:1641-1653 · 1708 · 1958-1992` · `catalog/runtime/chartItems.ts` · `packages/rendering/src/chart/{presentation,authoring}.ts` · `families/fields.ts`                  |
| C7  | 일정 컴포넌트의 `color` 역할         | 표시        | 값 = Badge variant 이름 또는 CSS 색            | 선택지 필드면 선택지의 색 · 등급, 역할 피커가 숫자 선택지 필드도 낸다                                                                                                                                                                                        | `collections/dateAxisRoles.ts:40-43` · `catalog/rule/ganttBarColors.ts:5-32` · `catalog/rule/eventCalendarColors.ts:8-16`                                                                               |
| C8  | Data 격자 · 행 양식                  | 표시 · 값   | 참조 칸 = 첫 글자 필드, 나머지는 타입별 입력   | 참조 칸 = 대상 제목 필드, 선택지 = 고르기 입력, 코드형 = 글자 입력, 형식 표시                                                                                                                                                                                | `apps/builder/src/builder/panels/datatable/grid/DataGrid.runtime.ts:115-151` · `DataGrid.components.tsx:1872-1875` · `grid/cellValue.ts` · `FieldValueInput.tsx` · `RowForm.tsx`                        |
| C9  | 상세 페이지 제목 · Breadcrumbs       | 표시        | 페이지에 저장한 값 → 이름 추정                 | 페이지에 저장한 값 → 표의 제목 필드 → 이름 추정                                                                                                                                                                                                              | `catalog/document/pageRecord.ts:77-95 · 219-221` · `catalog/runtime/breadcrumbPageItems.ts` · `apps/builder/src/builder/panels/properties/catalog/CatalogPageMetaSection.tsx` · `codeView/files/app.ts` |
| C10 | 객체 칸 · 배열 원소                  | 표시        | `getItemLabel` 휴리스틱                        | 객체 · 배열 필드에 `titleField` 를 명시한 경우만 그 필드가 먼저 (`objectTitleFieldOf`), 아니면 `getItemLabel` 그대로 — `children` schema 만으로는 바꾸지 않는다                                                                                              | `collections/cellValue.ts:40-43 · 61-63` · `collections/resolveCollectionItems.ts:361-380`                                                                                                              |
| C11 | 역할 없는 항목 글자                  | 표시        | `getItemLabel`                                 | `titleField` 를 **명시한** 표만 그 필드가 먼저 (HC6)                                                                                                                                                                                                         | `collections/resolveCollectionItems.ts:469` · `collections/fieldTemplate.ts:298` · `collections/selectDisplayValue.ts:72` · `catalog/runtime/eventCalendarLocal.ts:270`                                 |
| C12 | 정렬 순위                            | 계산        | `type` 으로 number · date · boolean · 글자     | 선택지 = 선택지 순서 (`compareOptionOrder` — 없는 값은 끝), 코드형 = 글자                                                                                                                                                                                    | `collections/view/sortOrder.ts:67-135`                                                                                                                                                                  |
| C13 | 조건 종류 · 비교 목록                | 계산        | `type` → number · boolean · date · list · text | 선택지 종류 (기본 「다음 중 하나」), 코드형 (기본 「같음」 · 「시작 글자」)                                                                                                                                                                                  | `collections/view/comparison.ts:19-32`                                                                                                                                                                  |
| C14 | 열 필터 · 필터 바의 후보 값          | 계산        | 불러온 행에서 센다                             | 선택지 필드 = 선택지 목록 (순서 · 라벨 · 비활성), 수는 지금대로                                                                                                                                                                                              | `catalog/runtime/catalogTableController.ts:2022-2045 · 2383-2394`                                                                                                                                       |
| C15 | 필터 바의 필드 목록                  | 계산        | 모든 필드 − `hiddenFields`                     | 후보인 필드 − 숨긴 것 + 직접 켠 것                                                                                                                                                                                                                           | `catalog/runtime/filterBarFields.ts:24-62`                                                                                                                                                              |
| C16 | Column 기본값 (열 투영)              | 계산        | 작성값 · binding 기본                          | `align` · 집계 · 형식이 비면 필드에서                                                                                                                                                                                                                        | `catalog/resolution/tableColumns.ts:93-101` · `catalog/bindings/Column.binding.ts:66-76 · 192-211`                                                                                                      |
| C17 | 집계 평가                            | 계산        | `viewAggregateOf`                              | 호출 앞의 판정 (집계 금지 · 단위 세 상태). 선택지 필드의 최소 · 최대 · 범위는 `compareOptionOrder` 로 — 선택지에 없는 값은 빼고 그 수를 낸다                                                                                                                 | `collections/view/evaluate.ts:742-748`                                                                                                                                                                  |
| C18 | 편집 칸 입력기                       | 만들기      | Form + TextField                               | 필드가 입력 종류를 정한다 (Select · NumberField · TextField)                                                                                                                                                                                                 | `apps/builder/src/builder/catalogRuntime/tableEditableCell.ts:91-133`                                                                                                                                   |
| C19 | 붙여넣기 · 채우기 · 비우기           | 값          | 「Editable」 열의 데이터 칸                    | 코드형은 글자 그대로, 선택지는 `fieldOptionOfText` (값 → 라벨 순서) 로 값을 쓴다 — 두 해석이 갈리면 건너뛰고 `ambiguousOption` 으로 센다, 감사 열 · 비활성 값은 거절하고 센다                                                                                | `interactions/concepts/tableEditing.ts` · `catalog/runtime/catalogPreviewInteractions.ts` · `catalog/runtime/tableCellSelection.ts`                                                                     |
| C20 | 빠른 연결의 Table 열                 | 만들기      | 모든 필드 → 열                                 | 표시 범위에 따라 열 · 숨긴 열 · 없음, 상태 칸은 StatusLight                                                                                                                                                                                                  | `apps/builder/src/builder/panels/datatable/usage/catalogQuickConnectHost.ts:139-145` · `usage/presetQuickConnectRoles.ts`                                                                               |
| C21 | Table 「Detail row」 의 기본 내용    | 만들기      | 빈 칸 하나                                     | 「상세에만」 필드의 이름 · 값                                                                                                                                                                                                                                | `apps/builder/src/builder/catalogRuntime/tableDetail.ts`                                                                                                                                                |
| C22 | 필드 피커 · 열 선택 메뉴             | 표시        | schema 순서                                    | 숨김 필드는 접힌 묶음, 선택지 필드에 표식                                                                                                                                                                                                                    | `apps/builder/src/builder/panels/properties/hooks/useOwnerCollectionColumns.ts` · `apps/builder/src/builder/catalogRuntime/viewAuthoring.ts`                                                            |
| C23 | Code 보기                            | 값          | 필드 정의를 코드로                             | 새 속성의 코드 모양 · 표시값을 내는 코드                                                                                                                                                                                                                     | `codeView/generate.ts` · `apps/builder/src/builder/catalogRuntime/codeViewData.ts:109-166`                                                                                                              |
| C24 | AI 도구                              | 값          | 6 키                                           | 새 속성을 싣는다 (선택 기능)                                                                                                                                                                                                                                 | `apps/builder/src/services/ai/tools/getCollection.ts:64-75` · `tools/listCollections.ts` · `data/collectionReadModel.ts` · `data/tableSpec.ts:176-177`                                                  |
| C25 | 스키마 가져오기                      | 만들기      | `enum` 은 보고                                 | `enum` → 선택지 후보                                                                                                                                                                                                                                         | `apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts:422-443` · `utils/encodingChoices.ts`                                                                                           |

### 3a. 편집 경로 (새 속성이 지나야 하는 곳)

| #   | 경로                         | 위치                                                                                                     | 할 일                                                                                                                                                                           |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | 문서 타입                    | `catalog/document/types.ts:1837-1891` · `apps/builder/src/types/builder/data.types.ts:49-80`             | 속성 추가 (§4.1)                                                                                                                                                                |
| E2  | 편집 op (zod — 정본)         | `schemas/dataChange.ts:99-130 · 243-251`                                                                 | `DataFieldSchema` · patch (`null` = 지움) · `update_collection.patch.titleField` · 필드 patch 의 `titleField` (객체 · 배열 필드)                                                |
| E3  | 적용기 · inverse · diff      | `apps/builder/src/builder/stores/utils/dataChange.ts:672-790` · `dataChangeDiff.ts`                      | 속성 patch, 제목 필드 삭제 연동 (표의 `titleField` · 객체 · 배열 필드의 `titleField` 가 가리키는 하위 필드), 선택지 값 변경이 mock 행을 고침, 타입 변경이 맞지 않는 속성을 지움 |
| E4  | 문서 검증                    | `catalog/document/validation.ts:640-705 · 2644-2715`                                                     | 닫힌 키 목록 두 곳 + 속성별 검사 (§4.1)                                                                                                                                         |
| E5  | 정규화                       | `apps/builder/src/utils/data/normalizeCollection.ts`                                                     | 속성 보존                                                                                                                                                                       |
| E6  | 투영 (store · Preview)       | `apps/builder/src/builder/catalogRuntime/catalogDataStore.ts` · `catalog/runtime/catalogData.ts:101-105` | `titleField` 를 이름으로 싣는다 (필드 속성은 `schema` 와 함께 간다)                                                                                                             |
| E7  | Data 패널 편집기             | `apps/builder/src/builder/panels/datatable/grid/ColumnEditorPopover.tsx` · `utils/fieldTypes.ts:37-46`   | 「선택지」 타입 표시 · 선택지 편집 · 형식 · 단위 · 집계 · 역할 · 표시 범위 · 표의 제목 필드 · 객체 · 배열 필드의 제목 필드                                                      |
| E8  | 문서 명령                    | `catalog/commands/data.ts`                                                                               | 변경 없음 확인 (entry 전체를 쓴다)                                                                                                                                              |
| E9  | 프로젝트 내보내기 · 가져오기 | `apps/builder/src/builder/catalogRuntime/exchange.ts`                                                    | 속성 보존 확인                                                                                                                                                                  |
| E10 | Code 보기의 데이터 역편집    | `apps/builder/src/builder/catalogRuntime/codeViewData.ts:109-166`                                        | 새 속성의 코드 왕복                                                                                                                                                             |

### 3b. 지금 있는 정적 게이트 (새 게이트와 겹치지 않게)

- `collections/view/__tests__/oneEvaluator.static.test.ts` — 보기 평가기 하나. 집계 판정을 평가기 밖에 둘 때 이 게이트의 허용 목록을 본다.
- `collections/intake/__tests__/adr313Wiring.static.test.ts` — 행 진입 · 출구 목록. 선택지 값은 진입 변환을 바꾸지 않는다 (정규 값 그대로).
- `apps/builder/src/builder/catalogRuntime/__tests__/d2S2Alignment.static.test.ts` — binding 의 `accepts` 와 S2 타입. Column 의 형식 prop · 「Cell display」 가 `d2Provenance.ts` 에 들어가야 한다.
- ADR-338 의 `fieldReferenceOf` 직접 읽기 게이트 — 같은 모양의 게이트를 필드 의미 속성에 둔다 (§6 Phase 2).

## 4. 정의

### 4.1 속성

```ts
// CollectionEntry
titleField?: string; // 필드 id — 글자 · 숫자 · 계산 필드 (배열 · 객체 불가)

// CatalogDataField
options?: readonly FieldOption[]; // type: string · number (단일) · array (여러 값)
numberFormat?: NumberFormatValue; // type: number (계산 필드 포함) — catalog/document/numberFormatValue.ts
unit?: { text: string } | { fieldId: string }; // type: number
aggregate?: ViewAggregateFn | "none"; // 집계 11 종 중 하나 또는 금지
role?: "identifier" | "audit"; // identifier 는 string 만
visibility?: "list" | "detail" | "hidden"; // 없으면 list
filterable?: boolean; // 없으면 visibility · role 에서 파생
titleField?: string; // type: object · array (원소가 객체) — children 안의 필드 id. 없으면 getItemLabel 순서 그대로

interface FieldOption {
  value: string | number; // 필드 타입과 같은 JSON 타입, 필드 안에서 유일
  label?: string; // 없으면 value
  tone?: "neutral" | "informative" | "positive" | "notice" | "negative";
  color?: FieldOptionColor; // S2 Badge 의 이름 색 19
  inactive?: boolean;
}
```

검증 (문서 · op 둘 다 같은 함수):

| 속성              | 거절하는 것                                                                                                                                                                                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `titleField`      | schema 에 없는 id · 배열 · 객체 · 참조 · 「Page」 필드                                                                                                                                                                                                                                                                               |
| `options`         | 빈 배열 · 100 초과 · 중복 `value` · 필드 타입과 다른 `value` · 닫힌 집합 밖의 `tone` · `color` · `boolean` · `date` · `object` · `reference` · `page` 필드 · 한 선택지의 라벨이 다른 선택지의 값과 같음 (글자로 비교 — 값 `A` 라벨 「B」 + 값 `B`) · 활성 선택지 둘의 라벨이 같음 (라벨이 없으면 값이 라벨 — 비활성과의 겹침은 허용) |
| `numberFormat`    | 기존 `catalogNumberFormatFits` 가 거절하는 것 · 숫자가 아닌 필드 · `role: "identifier"` 와 함께                                                                                                                                                                                                                                      |
| `unit`            | 숫자가 아닌 필드 · `numberFormat.style: "unit"` 과 함께 · 없는 `fieldId` · 자기 자신 · 글자 (선택지 포함) 가 아닌 단위 필드                                                                                                                                                                                                          |
| `aggregate`       | 11 종 · `"none"` 밖의 값 · 숫자가 아닌 필드의 수 집계 (합 · 평균 · 중앙값 · 범위)                                                                                                                                                                                                                                                    |
| `role`            | `identifier` + 글자가 아닌 필드 · `identifier` + `options` (닫힌 값 집합은 식별자가 아니다) · `audit` + `required`                                                                                                                                                                                                                   |
| `visibility`      | key 필드의 `hidden` 은 허용한다 (key 는 값 자리에서만 쓰인다)                                                                                                                                                                                                                                                                        |
| 필드 `titleField` | `object` · `array` 가 아닌 필드 · `children` 이 없는 필드 · `children` 에 없는 id · 글자 · 숫자가 아닌 하위 필드                                                                                                                                                                                                                     |

타입을 바꾸면 맞지 않는 속성을 같은 명령에서 지운다 (`encoding` 의 선례 — `stores/utils/dataChange.ts:731-738`).

### 4.2 등급 · 색 → variant 대응

| 선택지              | Badge `variant`        | StatusLight `variant`                                                                                                                                                      | 표식 (막대 · 일정 · 차트 조각)                          |
| ------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `tone` 5            | 같은 이름              | 같은 이름                                                                                                                                                                  | Badge rule 의 그 variant 채움 토큰 (`ganttBadgeColors`) |
| `color` 중 14       | 같은 이름              | 같은 이름 (`celery` · `chartreuse` · `cyan` · `fuchsia` · `purple` · `magenta` · `indigo` · `seafoam` · `yellow` · `pink` · `turquoise` · `cinnamon` · `brown` · `silver`) | 같은 이름의 Badge 채움 토큰                             |
| `color` 중 나머지 5 | 같은 이름              | `gray` → `neutral` · `red` → `negative` · `orange` → `notice` · `green` → `positive` · `blue` → `informative`                                                              | 같은 이름의 Badge 채움 토큰                             |
| 둘 다 없음          | 그 노드의 기본 variant | 그 노드의 기본 variant                                                                                                                                                     | 그 컴포넌트의 기본 (palette · accent)                   |

`color` 가 있으면 `color`, 없으면 `tone` 을 읽는다. 대응표는 한 파일이고, 시험이 설치된 S2 의 타입 (`Badge.d.ts:18` · `StatusLight.d.ts:12`) 과 catalog rule 의 variant 목록 (`catalog/generated/componentRulesTable.ts:2470-3047 · 12942-13159`) 을 모두 대조한다. StatusLight 의 다섯 대응이 같은 색으로 보이는지는 Phase 3 에서 Canvas · Preview 로 본다 (§8 미확인 6).

### 4.3 읽기 함수 (이름은 계약이다 — 342 · 343 도 이것만 부른다)

모듈 하나 `collections/fieldMeaning.ts` (순수 함수 · 의존 0 · `collections` barrel 로 내보낸다).

| 함수                                          | 돌려주는 것                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `collectionTitleFieldOf(collection)`          | 제목 필드 (명시 → `title` → `name` → `label` → 첫 글자 필드) 또는 없음                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `fieldOptionsOf(field)`                       | 선택지 목록과 값 → 선택지 색인 (schema 당 한 번 — WeakMap)                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `fieldOptionOf(field, value)`                 | 그 값의 선택지 · 없으면 「없는 값」 표식                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `fieldOptionRankOf(field, value)`             | 선택지 순서의 자리 (없는 값은 끝) — 정렬 · 묶음 순서                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `compareOptionOrder(field, a, b)`             | 선택지 순서 비교 (첫 항목 = 최소). 정렬은 없는 값을 끝에, 집계 (최소 · 최대 · 범위) 는 없는 값을 빼고 그 수를 낸다 — ADR-343 의 rollup `max` · `min` 이 이것을 읽는다                                                                                                                                                                                                                                                                                                                                                                    |
| `fieldOptionOfText(field, text)`              | 글자 → 선택지: 값이 같은 선택지 → 라벨이 같은 선택지 (라벨이 같은 활성 · 비활성이 함께 있으면 활성 쪽). 하나 (또는 같은 선택지) 면 `{ option }`, 서로 다르면 `{ ambiguous }`, 없으면 `{ missing }` — 붙여넣기 · 채우기 · 글자 입력이 부른다                                                                                                                                                                                                                                                                                              |
| `fieldToneOf(field, value)`                   | `{ tone?, color? }` — 선택지에서, 선택지가 아닌 글자 필드면 값이 variant 이름일 때                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `fieldNumberFormatOf(field)`                  | 필드의 숫자 형식 · 단위 선언 (요소의 형식이 비었을 때 읽는 값)                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `fieldVariantOf(componentType, tone, color)`  | §4.2 의 대응 결과 또는 없음                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `fieldDisplayOf(field, value, env)`           | `{ kind, text, tone?, color? }` — `kind` = 글자 · 숫자 · 선택지 · 여러 선택지 · 코드형 · 참조 · 목록, `env` = locale · 같은 행 (단위 필드) · 대상 제목 읽기                                                                                                                                                                                                                                                                                                                                                                              |
| `fieldAggregateOf(field)`                     | 기본 집계 또는 없음                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `unitStateOf(field, source)`                  | 단위 필드 쌍인 수량의 단위 상태 `{ state: "single", unit } \| { state: "mixed" } \| { state: "unknown" }` (대상 아니면 없음). `source` = 그 행들 (로컬 — 수량이 있는 행만 본다: 비어 있지 않은 단위가 정확히 하나 + 단위가 빈 행 0 → `single`, 비어 있지 않은 단위 둘 이상 → `mixed`, 그 밖 `unknown`) · `unitStates` endpoint 의 동반 집계 `unitCount` · `unitMin` · `unitValues` + 같은 범위의 행 수 `unitRows:` (unitValues = 행 수일 때만 `single` — 로컬보다 엄격) · 총계 객체의 단위 필드 key 값 (빈 원소가 섞이면 `unknown`) (§7) |
| `fieldAggregateRefusal(field, fn, unitState)` | 없음 · `forbidden` (집계 금지 · 코드형) · `mixedUnits` · `unknownUnits` — `unitState` 는 `unitStateOf` 의 결과, C2 · C3 · C6 · C17 이 같이 부른다                                                                                                                                                                                                                                                                                                                                                                                        |
| `fieldChartAggregateOf(field)`                | Chart 묶음 집계로 옮긴 필드 기본 집계 (`sum` · `mean` · `median` · `min` · `max`) · `{ unsupported }` (그 밖) · `{ forbidden }` · 선언 없음 (§5.5)                                                                                                                                                                                                                                                                                                                                                                                       |
| `objectTitleFieldOf(field)`                   | 객체 · 배열 필드의 명시 제목 필드 (`titleField`) 또는 없음 — 추정하지 않는다                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `fieldAlignOf(field)`                         | `start` · `end`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `fieldEditorOf(field)`                        | `select` · `number` · `text` · 없음 (감사 열 · 계산 필드)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `fieldVisibilityOf(field, collection)`        | `{ visibility, filterable }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

`classifyTableCellDisplay` (값만 보는 분류) 는 `fieldDisplayOf` 의 「필드 정의 없음」 가지로 남는다 — 결과가 지금과 같다 (HC6).

### 4.4 표시 자리 · 값 자리 판정표

| 허용표 prop                                                         | 자리                                  |
| ------------------------------------------------------------------- | ------------------------------------- |
| `children` · `text` · `label` · `description` · `alt` · `textValue` | 표시                                  |
| `value` · `href` · `src` · `iconName` · `initials`                  | 값                                    |
| `variant` (새로)                                                    | 색 — `fieldToneOf` → `fieldVariantOf` |

표는 허용표와 같은 파일에 둔다 (`collections/rowTemplateBindableProps.ts`). 새 prop 을 허용표에 넣으면 자리를 정하지 않고는 컴파일되지 않게 한다 (`satisfies Record<RowTemplateBindablePropKey, …>`).

글자가 섞인 템플릿 (`"{qty} 개 남음"`) 의 토큰도 표시값이다. 값 자리의 토큰은 늘 저장값이다 — 표시 자리와 값 자리를 가르는 것은 prop 이지 토큰이 아니다.

## 5. 저장형

### 5.1 토큰

- 기존 `{#<필드 id>}` · `{key}` 는 그대로 저장한다. 표시 자리에서 읽으면 표시값, 값 자리에서 읽으면 저장값이다.
- 표시 자리에서 저장값이 필요하면 `{#<필드 id>.value}` (이름형 `{status.value}`). 선택지 · 참조 · 형식이 있는 숫자 필드에만 뜻이 있고, 자기 필드에 `<key>.value` 라는 key 가 있으면 자기 값이 이긴다 (ADR-338 의 충돌 규칙과 같다).
- 선택지의 라벨만 명시하려면 `{#<필드 id>.label}` — 값 자리 (`value`) 에 라벨을 넣고 싶을 때 쓴다.
- 이 두 접미사가 ADR-338 의 참조 경로 토큰 (`{#<참조 id>.<대상 필드>}`) 과 겹치는지 — 대상 표에 `value` · `label` 필드가 있는 참조 필드 — 를 Phase 0 에서 확인한다. 겹치면 참조 경로가 이긴다 (이미 저장된 토큰의 결과 유지).

### 5.2 `variant` 연결

- 저장: Badge · StatusLight 노드의 `variant` 에 필드 토큰 하나 (`{#<필드 id>}`). 문서 검증은 그 두 타입 (과 ADR-343 이 더하는 타입) 의 행 템플릿 자리에서만 받는다.
- 패널: Variant 칸이 「데이터에서: `<필드 이름>`」 을 보이고, 고정 값을 고르면 `set` 으로 덮는다. 「항목 필드」 에서 글자를 선택지 필드로 고르면 `children` 과 `variant` 를 한 명령으로 쓴다 (`apps/builder/src/builder/catalogRuntime/rowTemplate.ts`).
- Canvas 는 mock 행의 값으로 같은 함수를 지난다.

### 5.3 선택지 목록에 연결

- 저장: `DataBindingRef` 에 `options?: DataFieldId` (`catalog/document/types.ts:843-859`) — 「이 연결의 행은 그 필드의 선택지다」. `key` · `view` · `viewId` 와 함께 쓰지 않는다.
- 읽기: resolver 의 반복 행 사슬 (`catalog/resolution/resolver.ts:2103-2109` — 자기 연결 → Select 값 모양 → 하위 행 → owner 행 → 쪽 번호 → 열 선택) 의 「자기 연결」 가지가 선택지 행을 낸다. 행 = `{ value, label, tone, color }`, key = `value`. 활성 선택지만 나오고, 편집 중인 행의 지금 값이 비활성이면 그것도 나온다.
- 대상: Select · ComboBox · RadioGroup · ListBox · TagGroup · CheckboxGroup (`array` 선택지 필드). 닫힌 목록은 Phase 0 에서 연결을 받는 타입 표와 대조한다.

### 5.4 Column

- 형식: Column `formatOptions` (`number-format` — composition 확장, `d2Provenance.ts`). 비면 필드의 `numberFormat`.
- 「Cell display」: 저장하는 prop 이 아니라 명령이다 — 칸 템플릿의 노드를 바꾼다 (글자 = `{#id}` · StatusLight = StatusLight 노드 · Badge = Badge 노드). 지금 값은 칸 템플릿에서 읽는다 (`tableColumnEditable` 과 같은 방식).

### 5.5 Chart 의 묶음 집계 (사용자 결정 12)

- 사실 (HEAD `e0254b4ad8`): Chart 는 한 격자 칸 (측정값 × 범주 × 계열 — `packages/rendering/src/chart/series.ts:275-280` 의 `accumulate` 가 계열 × 범주마다 더하고, 칸의 원본 행은 `seriesCellRows` `series.ts:493-507`) 의 여러 행을 늘 합으로 접고 (`rowsAt` — `series.ts:84 · 351` — 은 범주 단위 목록이라 칸이 아니다. 예산 변환도 계열 축을 지킨다 — `budget.ts:433` `aggregateBuckets` 는 시리즈마다 범주들을, `budget.ts:668-674` `groupOthers` 는 「시리즈별 sum」 으로 묶는다), 범주가 넘칠 때 범주 값들을 묶는 방법이 `budgetAggregate` 다 (`packages/rendering/src/chart/families/category/cartesianLayers.ts:1-8 · 129-136` · `packages/rendering/src/chart/budget.ts:398-406 · 954`). 집합은 `sum` · `mean` · `max` · `min` (`packages/rendering/src/chart/types.ts:930` · `presentation.ts:376-381`), 밖의 값은 `budget.aggregate.invalid` (`presentation.ts:738-751`), 비우면 `sum`.
- 대응표 (`fieldChartAggregateOf`): `sum` · `mean` · `median` · `min` · `max` → 같은 이름. `count` · `uniqueCount` · `unique` · `extent` · `first` · `last` · `applied` → `unsupported` (범주마다 접은 값에 걸면 뜻이 달라진다 — `count` 는 행 수가 아니라 범주 수가 된다). `"none"` · 코드형 → `forbidden`. 필드 선언 없음 → 없음 (Chart 의 지금 기본 `sum` — HC6).
- 범위: 넘친 범주를 묶을 때 (`budgetOverflow` 의 묶음 · 극값 대체) 뿐이다. 한 격자 칸의 여러 행은 지금처럼 합이다 — 접기 방식은 바꾸지 않는다.
- 격자 칸 접기의 제약: 판정 단위는 범주가 아니라 실제 격자 칸 (측정값 × 범주 × 계열) 이다 — group 형태 = 값 필드 (`metric`) × 범주 × 색 필드 (`color`) 의 계열, columns 형태 = 값 필드 × 범주 (계열이 곧 값 필드), 레이어 = 레이어 값 필드 × 범주 (`cartesianLayers.ts:175-236` — 레이어는 색 필드로 나누지 않고 범주의 행 (`rowsAt`) 전체를 접는다), 산점도 = 행이 점이라 접기 없음 (`series.ts:244`). 칸 key 는 `buildSeriesGrid` 와 같은 읽기 하나 (범주 라벨 · 시간 축은 같은 시각이면 한 범주 · 계열 key 는 `readSeriesKey`) 이고 resolver 가 행을 넘기기 전에 모은다 (rendering 은 결과만 받는다 — 같은 읽기를 shared 에 두는 자리는 Phase 0 에서 정한다). 행이 둘 이상인 칸마다 `fieldAggregateRefusal(field, "sum", unitStateOf(field, 그 칸의 행))` 을 부르고, 거절 (집계 금지 · 코드형 · `mixed` · `unknown`) 인 칸이 하나라도 있으면 그 측정값 전체를 그리지 않고 안내한다 (사용자 결정 12 — 반대안은 그 칸만 비움). 반례 (G4): 집계 금지 숫자 필드 (형번) 를 측정값으로 · 같은 계열 두 행 (A, X, 10) · (A, X, 20) → 그리지 않음 + 안내, 다른 계열 한 행씩 (A, X, 10) · (A, Y, 20) → 그림, 범주마다 한 행 → 그림. 단위 1 kg · 2 EA 두 행이 한 칸 → 그리지 않음.
- 읽는 순서: Chart 에 작성한 `budgetAggregate` → 대응표 결과. 작성값이 없고 대응표가 `unsupported` 이면 묶음이 실제로 일어날 때만 그 측정값을 그리지 않고 안내를 낸다 (넘치지 않으면 지금처럼 그린다). `forbidden` 은 본문 Decision 6 의 집계 금지 그대로다. 작성값이 있어도 `forbidden` · 단위 `mixed` · `unknown` 은 묶음 · 격자 칸 접기가 일어나면 그리지 않는다 (제약 — 본문 Decision 1). resolver 가 작성 여부를 보고 결과 값만 rendering 에 넘긴다 — rendering 은 shared 를 읽지 않는다.
- 중앙값 추가가 닿는 곳: `ChartBudgetAggregate` 타입 · `CHART_BUDGET_AGGREGATES` · 검증 문구 (`presentation.ts:748`) · `statOf` (`budget.ts:398-406`) · 레이어의 `reduce` (`cartesianLayers.ts:129-136`) · Chart binding 의 `budgetAggregate` options (`catalog/bindings/Chart.binding.ts:1708-1719`) · 패널의 Aggregate 칸 (`apps/builder/src/builder/panels/properties/ChartBudgetControls.tsx:34 · 131 · 216` — 목록에 중앙값, 비어 있으면 `sum` 대신 「데이터에서: <필드 집계>」 를 보인다).
- D2 영향 없음: Chart 는 type 전체가 composition 확장 (`catalog/document/d2Provenance.ts:40-48` `CATALOG_D2_COMPOSITION_TYPES` — React Spectrum Charts 유래, S2 · RAC 대응 없음) 이고 `budgetAggregate` 는 `editorHidden` 이라 S2 대조 게이트 (`apps/builder/src/builder/catalogRuntime/__tests__/d2S2Alignment.static.test.ts:194-197`) 의 대상 행에서 빠진다. `d2Provenance.ts` 에 적을 것이 없다 — Phase 4 에서 이 판정을 다시 확인한다.

## 6. Phase

### Phase 0 — 목록 확정 · 기준선 (G0)

- §3 · §3a 를 코드와 다시 대조한다. 추가로 찾을 것: 필드 `type` 을 보고 분기하는 자리 전부 (`rg "\.type === \"(string|number)\""` 로 좁힌 뒤 읽는다), `getItemLabel` 호출부, schema 를 복사하는 길 (collection 복제 · 프리셋 · 프로젝트 가져오기).
- §8 의 미확인 9 건을 확정한다.
- 기준선: 선언 없는 표의 정렬 · 묶기 · 후보 값 p95 (10,000 행 — HC2 조건), 선언 없는 문서의 Canvas record · Preview DOM 스냅샷 (HC6 의 대조군 — 표 · 목록 · 차트 · 필터 바 · 상세 페이지가 있는 fixture).
- ADR-342 · 343 과 이름 대조 (§7).
- 문서 contract 번호는 Phase 1 에서 정한다 (같은 시기의 다른 ADR 과 `git fetch` 후 대조 — git-workflow §1).

### Phase 1 — schema · 편집 경로 · 읽기 모듈 (G1)

- 목표: 새 속성이 저장되고 편집 · undo · 저장 · 가져오기를 잃지 않고 지난다. 읽기 함수가 순수 함수로 선다. 화면은 아직 바뀌지 않는다.
- 바뀌는 파일: §3a E1 ~ E10, 새 파일 `collections/fieldMeaning.ts` · `collections/optionToneWords.ts` (등급 제안 단어표 — 영어 · 한국어, 닫힌 표) · 그 시험.
- Data 패널: 필드 편집기에 「선택지」 (값 · 라벨 · 등급 · 색 · 비활성 · 순서 끌기 · 「값에서 만들기」 — 지금 행의 고유값으로), 「Format」 · 「Unit」 · 「Default aggregate」 · 「Role」 · 「Show in」, 표 설정에 「Title field」 (비우면 「Auto: …」 — Page Settings 와 같은 어법), 객체 · 배열 필드 편집기에 「Title field」 (`children` 안의 글자 · 숫자 필드, 비우면 「Auto: 지금 순서」). 구조는 `Section` + `fieldset.properties-aria` 표준 (panel-structure 규칙).
- 상한 초과: 선택지 101 번째에서 거절 + 「참조 표로 만들기」 (collection 생성 + 필드를 참조로 바꾸는 한 `DataChange`).
- 검증: 속성마다 왕복 시험 (설정 → undo → redo → 저장 → 다시 열기 → 내보내기 · 가져오기), §4.1 의 거절 표 (라벨 · 값 겹침 반례 — 값 `A` 라벨 「B」 + 값 `B` 라벨 「완료」 · 활성 라벨 겹침 · 비활성과의 라벨 겹침은 통과하고 붙인 라벨이 활성 쪽 값으로 읽힘 · 객체 필드의 없는 `titleField`), 제목 필드 삭제 연동, 선택지 값 변경이 mock 행을 고침, 타입 변경이 속성을 지움. 선택지 편집기는 겹치는 라벨을 입력하는 자리에서 알린다.
- 원복 RED: zod patch 에서 한 속성을 빼면 왕복 시험이 실패 · 적용기의 딸린 값 처리를 빼면 실패.
- 사용자 결정 1 · 4 · 5 · 13 (선언 단계 거절).

### Phase 2 — 제목 필드 (G2 일부)

- 목표: 표의 이름이 어디서나 같다.
- 바뀌는 파일: `catalog/document/pageRecord.ts` (`autoTitleField` → `collectionTitleFieldOf`) · `apps/builder/src/builder/panels/datatable/grid/DataGrid.runtime.ts` (`referenceNameOf`) · `collections/cellValue.ts` (객체 칸 — 객체 필드의 `titleField` 를 명시한 경우만 `objectTitleFieldOf`, 아니면 `getItemLabel` 그대로) · `collections/resolveCollectionItems.ts` (명시한 표만) · 참조 칸의 표시 (`collections/referenceCells.ts` — 참조 필드 자체의 표시값이 대상 제목 셀을 읽는다) · 필터 후보의 참조 값 이름.
- 정적 게이트: 필드 의미 속성 (`titleField` · `options` · `numberFormat` · `unit` · `aggregate` · `role` · `visibility` · `filterable`) 을 `collections/fieldMeaning.ts` · 검증 · 편집기 밖에서 직접 읽으면 실패. ADR-342 · 343 의 코드도 같은 게이트 아래다.
- 검증: 세 추정 자리가 같은 답 (명시 · `title` · `name` · `label` · 첫 글자 필드 · 없음), 객체 칸 `{ title: "부품 A", label: "A-01" }` — `children` schema 만 있으면 「A-01」 (지금과 같음), `titleField` = `title` 이면 「부품 A」, ADR-339 의 단위 시험과 live 하니스 그대로, ADR-338 live (`adr338-live.mjs`) 의 격자 참조 칸 기대값만 새 규칙으로.
- live: 부품 표의 제목 필드를 「형번」 으로 바꾸면 Breadcrumbs · 탭 제목 · 격자의 참조 칸 · 필터 후보가 따라간다.
- 사용자 결정 2.

### Phase 3 — 선택지의 표시 · 행마다 색 (G2 · G3)

- 목표: 선택지 필드가 라벨 · 색으로 보이고 값 자리는 저장값이다.
- 바뀌는 파일: `catalog/resolution/resolver.ts` (행 값 바인딩 세 자리 — 표시 자리는 `fieldDisplayOf`, `variant` 는 `fieldVariantOf`, 칸 글자) · `collections/rowTemplateBindableProps.ts` (자리 표 · `variant`) · `collections/fieldTemplate.ts` (접미사 토큰) · `catalog/rule/ganttBarColors.ts` → 공용 표 (`catalog/rule/toneColors.ts`, Gantt · EventCalendar · Chart 가 같이 읽는다) · `collections/dateAxisRoles.ts` (역할 피커) · `catalog/runtime/chartItems.ts` 와 rendering 의 Chart 입력 (범주 순서 · 라벨 · 색을 값으로 넘긴다 — rendering 은 shared 를 읽지 않는다) · 문서 검증 (`variant` 토큰) · `apps/builder/src/builder/catalogRuntime/rowTemplate.ts` (한 명령으로 잇기) · Design 패널의 Variant 칸.
- 「선택지에 없는 값」 수: `CatalogBoundRows` 에 참조의 「대상 없음」 수 (`missingTargets`) 와 같은 방식으로 싣고 패널 · Publish 점검이 읽는다.
- 검증: 값 자리 판정 (G3 — 편집 · 저장 · `callEndpoint` body · 보기 조건 요청 · `!item`), variant 대응 (§4.2 전부 × 두 컴포넌트), 선택지에 없는 값 · 비활성 값, 색과 글자의 필드가 다른 Badge, 고정 variant 로 덮기와 되돌리기.
- 원복 RED: 자리 표에서 `value` 를 표시로 바꾸면 G3 실패 · 대응표의 한 줄을 지우면 S2 대조 실패.
- live: GridList 의 Badge · Table 의 StatusLight · Gantt 막대 · Chart 범주가 같은 선택지의 같은 색 (Canvas · Preview · Publish).
- 사용자 결정 3 · 8.

### Phase 4 — 숫자 형식 · 단위 · 집계 · 코드형 (G4 일부)

- 목표: 형식과 집계 규칙이 필드에서 온다. 틀린 수가 나오지 않는다.
- 바뀌는 파일: `catalog/resolution/resolver.ts` (칸 · 템플릿의 숫자 표시값) · `catalog/runtime/tableGroupRows.ts` · `catalog/runtime/catalogTableController.ts` (집계 목록 · 합계 행 — `fieldAggregateRefusal`) · `catalog/resolution/tableColumns.ts` (열 기본값) · `catalog/bindings/Column.binding.ts` (형식 prop) · `catalog/document/d2Provenance.ts` · `catalog/bindings/Chart.binding.ts` 와 Chart 입력 (`valueFormat: auto` · `budgetAggregate` 기본) · LabeledValue · NumberField · Meter · ProgressBar · Slider 의 형식 기본 (값이 필드 토큰 하나일 때 — resolver) · Design 패널 (Column 「Group aggregate」 의 선택지가 필드 제약을 따른다).
- 단위: 같은 행의 단위 필드를 읽어 붙인다. 묶음 · 합계는 `unitStateOf` 가 상태를 준다 — `single` = 값 + 단위 (수량이 있는 행들의 비어 있지 않은 단위가 정확히 하나 + 그중 단위가 빈 행 0 — 수량이 빈 행의 단위는 보지 않는다), `mixed` = 「단위 섞임」 (수량이 있는 행들의 비어 있지 않은 단위 둘 이상 — 빈 행이 있어도), `unknown` = 「단위 확인 불가」 (그 밖 — 수 없음). 대상은 `unit: { fieldId }` 인 수량만이다.
- 서버 집계 (ADR-315 의 서버 묶음 · 합계 · ADR-342 의 계층 합계): 서버의 수는 그대로 쓰고 다시 계산하지 않는다. 단위 상태는 `unitStates` 선언 endpoint 의 동반 집계 (단위 `uniqueCount` · `min` · `valueCount` + 같은 범위의 행 수 `unitRows:`) 또는 총계 객체의 단위 필드 key 값으로 판정한다. `extendedAggregates` 만 있는 endpoint 는 동반 집계를 쓰지 않는다. `unitStates` 가 없으면 상한 안은 전량 로드 → 로컬 (`unitNoAggregates`), 넘으면 그 열만 `unknown` 이다. 총계 객체로 판정되는 열은 전량 로드로 바꾸지 않는다 (§7).
- Chart: §5.5 — 대응표 · 중앙값 추가 · 그리지 않는 경우의 안내 · 패널의 Aggregate 칸.
- 검증: 집계가 나오는 네 자리의 같은 판정 (정적), 단위 세 상태 (로컬 1 kg + 2 kg → `single` 「3 kg」 · 1 kg + 2 EA → `mixed` · 1 kg + 2 EA + 단위가 빈 3 → `mixed` · 1 kg + 2 kg + 단위가 빈 3 → `unknown` · 서버 `{ qty: 3 }` 단위 없음 → `unknown` · 수량 1 · 2 의 단위가 모두 `null` → 서버 `uniqueCount` 1 · `min` `null` 이어도 `unknown` · 단위 `["kg", null]` → unitValues 1 ≠ 행 수 2 → `unknown` · (1, kg) · (수량 빔, kg) · (2, 단위 빔) → 서버 unitValues 2 ≠ 행 수 3 → `unknown` · 로컬도 `unknown` · unitCount 1 · unitMin `kg` · unitValues 2 = 행 수 2 → `single` · 총계 객체의 단위 key `["kg", "EA"]` → `mixed` · `[null]` → `unknown` · `{ weight: 1200, unit: "kg" }` + 행 10,000 초과 → 전량 로드 없이 「1,200 kg」), Chart (격자 칸: 집계 금지 측정값의 같은 계열 두 행 (A, X, 10) · (A, X, 20) → 그리지 않고 안내 · 다른 계열 한 행씩 (A, X, 10) · (A, Y, 20) → 그림 · 필드 기본 집계 중앙값 + Chart 집계 미작성 → 중앙값 묶음 · `budget.aggregate.invalid` 0 · 필드 기본 개수 + 미작성 + 범주가 넘치는 크기 → 그리지 않고 안내 · 넘치지 않으면 그대로 그림 · 필드 선언 없는 Chart 는 합 — `packages/rendering/src/chart/__tests__/adr211Overflow.test.ts` 그대로), 선택지 필드의 최소 · 최대 = 선택지 순서 (첫 항목 최소 · 없는 값 제외와 그 수), 일련번호 (앞자리 0 · 13 자리) 가 칸 · 정렬 · 묶기 · 붙여넣기에서 글자, 요소 형식이 필드 형식을 이기고 지우면 돌아옴, 선언 없는 숫자 필드의 결과 불변 (HC6).
- 원복 RED: 판정 호출을 한 자리에서 빼면 실패 · `unitStateOf` 의 `unknown` 가지를 `single` 로 바꾸면 서버 `{ qty: 3 }` 반례가 실패 · unitMin 비어 있음 검사를 빼면 단위 모두 `null` 반례가 실패 · unitValues = 행 수 검사를 빼면 `["kg", null]` 반례 · (1, kg) · (수량 빔, kg) · (2, 단위 빔) 반례가 실패 · 총계 배열의 빈 원소 검사를 빼면 `[null]` 반례가 실패 · 칸 key 에서 계열을 빼 범주로 되돌리면 (A, X, 10) · (A, Y, 20) 반례가 실패 · 대응표에서 `median` 을 빼면 Chart 반례가 실패.
- 사용자 결정 7 · 12 · 14.

### Phase 5 — Table 읽기 · 표시 범위 (G4)

- 목표: 표를 놓으면 필드 정의대로 열 · 필터 · 편집 입력이 선다.
- 바뀌는 파일: `collections/view/sortOrder.ts` (선택지 순위) · `collections/view/comparison.ts` (선택지 · 코드형 종류) · `catalog/runtime/catalogTableController.ts` (후보 값) · `catalog/runtime/filterBarFields.ts` (필터 후보) · `apps/builder/src/builder/catalogRuntime/tableEditableCell.ts` 와 shared `setTableColumnEditable` (입력기 종류) · 새 명령 「Cell display」 (`catalog/commands/collections.ts`) · `catalog/document/types.ts` (`DataBindingRef.options`) · resolver 의 반복 행 사슬 · `apps/builder/src/builder/panels/datatable/usage/catalogQuickConnectHost.ts` (표시 범위 · 상태 칸) · `apps/builder/src/builder/catalogRuntime/tableDetail.ts` · 편집 격자의 쓰기 (`interactions/concepts/tableEditing.ts` — 코드형 · 선택지 · 감사 열).
- 필터 바의 「직접 켠 필드」 저장 모양은 Phase 0 의 확인 (§8 미확인 5) 에 따른다.
- 성능: G4 의 측정 (HC2). 선택지 순위는 값 → 순서 색인 한 번이고 지금의 열 순위 캐시 (`sortOrder.ts:137-153`) 에 그대로 들어간다.
- 검증: 선택지 순서 정렬 (없는 값 · 빈 값의 자리), 묶음 순서, 서버가 쪽을 나누는 표의 후보 값 = 선택지 전부, 편집 칸 Select 의 항목 (비활성 제외 · 지금 값 포함), 붙여넣기의 라벨 → 값 (`fieldOptionOfText` — 값 우선 → 라벨, 검증 전 선택지 목록 값 `A` 라벨 「B」 + 값 `B` 라벨 「완료」 에 「B」 → 그 칸 건너뜀 · 건너뛴 사유 `ambiguousOption` 이 `CatalogTableCellsWriteSkip` (`catalog/runtime/catalogTableController.ts:121-122`) 에 더해져 결과 알림에 나옴, 「완료」 → `B`), 표시 범위별 열, 선언 없는 표의 결과 불변.
- live: 빠른 연결로 부품 표를 놓으면 감사 열이 숨은 열로, 상태 열이 StatusLight 로, 필터 바 후보에 숨김 필드가 없다. 편집 칸에서 상태를 고른다.
- 붙여넣기 쓰기 자리: 칸 범위의 `paste` 는 글자를 칸마다 나눠 쓰기 요청으로 넘기고 (`catalog/runtime/tableCellSelection.ts:684-720`), 칸 쓰기 `editTableCells` (`catalog/runtime/catalogTableController.ts:1420-1460` — 「Editable」 열 · 데이터 행을 걸러 `skip` 으로 센 뒤 세션 `updateMany` 로 넘긴다) 가 받는다. 선택지 해석 (`fieldOptionOfText`) 은 `updateMany` 앞의 그 거르기 자리에 들어가고, 건너뛴 칸은 같은 `skip("ambiguousOption")` 으로 센다. 글자 → 값의 나머지 변환은 지금처럼 세션의 행 진입 변환이다 (Phase 0 에서 `updateMany` 안의 변환 자리를 확인한다).
- 사용자 결정 6 · 10 · 11 · 13 (붙여넣기 건너뜀).

### Phase 6 — 가져오기 · AI 도구 · live 종결 (G5)

- 바뀌는 파일: `apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts` (`enum` → 선택지 후보 · `x-enum-descriptions` · `x-enum-varnames`) · `utils/encodingChoices.ts` (후보 모양) · 미리보기 열 표 · `apps/builder/src/services/ai/tools/getCollection.ts` · `tools/listCollections.ts` · `data/collectionReadModel.ts` · `data/tableSpec.ts` · Code 보기 (`codeView/generate.ts` — 선택지 · 형식의 코드 모양, ADR-296 의 어휘 규칙과 대조).
- 검증: OpenAPI 3.0 · 3.1 fixture (글자 enum · 숫자 enum · `Y` / `N` · 100 초과 · nullable enum), 가져오기 보고에서 enum 줄이 빠지고 선택지로 들어감, AI 도구 응답 스냅샷, AI 를 끈 상태에서 Phase 1 ~ 5 의 기능 전부 (HC1).
- live (G5): 본문 Gate 표의 시나리오. 하니스 `apps/builder/scripts/adr341-live.mjs` (전역 `__COMPOSITION_CATALOG__` — 대역 없는 store 접근 금지).
- 문서: CHANGELOG · `.claude/rules/data-interaction.md` §4 에 「필드 의미 정의」 한 항목 · `reference/collection-store.md`.
- 사용자 결정 9.

## 7. ADR-342 · 343 과의 계약

341 이 주는 것 (두 ADR 은 이 함수만 부른다 — 필드 속성을 직접 읽지 않는다):

- 342: `fieldAggregateOf` · `unitStateOf` · `fieldAggregateRefusal` (계층 합계 · 부모 행의 후손 합계에도 같은 금지 · 단위 세 상태), `fieldDisplayOf` (합계 칸의 형식).
- 343: `collectionTitleFieldOf` (관련 목록의 행 이름), `fieldToneOf` · `fieldVariantOf` (한계 등급 → Meter 의 variant — 대상 타입을 §4.2 표에 더한다. ProgressBar 는 S2 에 `variant` 가 없어 대상이 아니다. `tone` 5 값은 S2 Meter 의 variant 넷을 포함한다), `compareOptionOrder` (rollup 의 `max` · `min` — 입력이 `limitPart.level` 같은 선택지 필드일 때, 「가장 급한 등급」 = `max`), `fieldNumberFormatOf` · `fieldVisibilityOf` · `fieldDisplayOf`.
- 요소의 파생 값을 채우는 자리는 하나다 — resolver 의 행 값 바인딩 (§3 C4) 과 허용표의 `variant` (§5.2). 343 의 Meter · ProgressBar 도 그 자리에 대상 타입으로 들어온다. override 순서는 본문 Decision 1 하나다.
- `fieldAggregateRefusal` 의 사유는 닫힌 합집합이다 (`forbidden` · `mixedUnits` · `unknownUnits`). 343 이 「관계를 건넌 값」 사유를 더하려면 이 함수의 사유에 더한다 — 판정 함수를 따로 만들지 않는다.

341 이 요구하는 것:

- **342**: 단위 필드 쌍 (`unit: { fieldId }`) 인 수량의 서버 집계 — 기존 `extendedAggregates` 선언으로는 서버가 빈 단위를 세는지 알 수 없어 쓰지 않는다. 새 선언 `unitStates: true` (endpoint `querySerialization`) 가 있는 endpoint 에만 group query body 에 수량의 집계 옆에 동반 집계를 싣는다 — 단위 필드의 `uniqueCount` (비어 있지 않은 값의 고유 수) · `min` · `valueCount` (대조할 행 수는 같은 범위 (`tree`) 의 행 수 (ADR-342 의 `unitRows:` — 범위 없는 묶음 행 수 `count` 는 `all` 일 때만 같다). `valueCount` = 비어 있지 않은 값의 수, SQL `COUNT(col)` — 342 가 집계 어휘와 `viewAggregateOf` 에 더한다. 동반 집계 전용이라 341 의 필드 기본 집계 · Chart 대응표의 선택지가 아니다). `as` 이름은 `unitCount:<열 key>` · `unitMin:<열 key>` · `unitValues:<열 key>` 이고 응답의 세 값과 `count` 를 `unitStateOf` 에 넘긴다 (unitCount ≥ 2 → `mixed` · unitCount 1 이고 unitMin 이 비어 있지 않고 unitValues = 같은 범위의 행 수 → `single`, 단위 = unitMin · 그 밖 → `unknown`). 서버 식은 로컬보다 엄격하다 — 수량도 단위도 빈 행 · 수량이 빈 행의 다른 단위도 세므로 로컬이 `single` 인 묶음이 서버에서 `unknown` · `mixed` 일 수 있다 (수를 숨기는 쪽으로만 달라진다). `unitStates` 가 없는 endpoint 는 상한 안이면 전량 로드 → 로컬 (`unitNoAggregates`), 넘으면 서버 실행 + 그 열만 `unknown` (342 HC1 의 예외). `responseMapping.totalsPath` 의 총계 객체는 별개 길 — `unitStates` 와 무관하게 수량 key 옆의 단위 필드 key 값을 읽는다 (서로 다른 비어 있지 않은 글자 2 개 이상 배열 → `mixed`, 비어 있지 않은 글자 · 그런 글자 1 개 배열 → `single`, 없음 · `null` · 빈 글자 · 빈 배열 · 빈 원소가 섞인 배열 → `unknown`). 총계가 이 길로 판정되면 판정표가 그 열 때문에 전량 로드로 바꾸지 않는다. 이름 · 요청 형식은 342 소유이고 여기서는 인용한다. 341 은 규칙 · 상태 · 표시를, 342 는 요청에 싣는 방법과 응답에서 읽는 자리를 적는다. 고정 단위 · 단위 없는 수량은 대상이 아니다. 서버가 정렬하는 표에서 선택지 필드의 순서는 서버 순서다 — 선택지 순서를 요청에 싣는 인자가 필요하면 342 의 조회 형식이 정한다. 서버가 주는 후보 값 (facets) 은 값만 주면 되고 라벨 · 순서는 341 의 선택지가 붙인다.
- **343**: 파생 필드 (`rollup`) 는 대상 필드의 형식 · 단위 · 선택지를 물려받는 규칙을 선언한다 (최소 · 최대 · 최신 = 물려받음, 개수 = 정수, 합 = 대상의 집계 금지 · 단위 판정을 따름). 선택지 필드의 최소 · 최대는 `compareOptionOrder` 로 판정하고 선택지에 없는 값은 빼고 사유를 보인다. 한계 표시의 등급 값은 `tone` 5 값이다. 기간 필드 쌍의 표시 범위는 일반 필드와 같다.
- 두 ADR 이 「선택지 타입 `choice`」 로 적었다면 「선택지 필드 (`options` 가 있는 글자 · 숫자 필드)」 로 읽는다 — 판정은 `fieldOptionsOf(field)` 다.

## 8. 사용자 결정과 미확인

사용자 결정 14 건은 본문에 있다. Phase 별로: Phase 1 = 1 · 4 · 5 · 13, Phase 2 = 2, Phase 3 = 3 · 8, Phase 4 = 7 · 12 · 14, Phase 5 = 6 · 10 · 11 · 13, Phase 6 = 9.

미확인 (Phase 0 에서 확정 — 2026-12-12 작성 때 읽지 않았거나 실행하지 않은 것):

1. Chart 가 범주 · 계열의 라벨과 색, 숫자 형식을 shared 에서 rendering 으로 넘기는 정확한 자리 (`catalog/runtime/chartItems.ts` · `packages/rendering/src/chart/*`).
2. `components/Table.runtime.tsx` 의 `renderTableCellValue` 가 catalog Table 의 DOM 경로에서 쓰이는지 (옛 shared 컴포넌트 안쪽 경로일 수 있다).
3. 노드를 담은 Cell (StatusLight · 편집 칸) 이 묶음 행 · 합계 행 · 상세 행에서 어떻게 그려지는지 — 묶음 머리의 「값 (행 수)」 글자가 칸의 노드와 어떻게 만나는지.
4. schema 를 복사하는 길 (collection 복제 · 프리셋 · 프로젝트 가져오기 · AI 표 생성) 이 필드 객체를 통째로 옮기는지, 키를 골라 옮기는지.
5. 필터 바의 `fieldOrder` 가 「직접 켠 필드」 의 표시로 쓸 수 있는지 (순서 바꾸기가 모든 필드를 적는다면 `shownFields` 를 더한다 — ADR-320 의 확장).
6. StatusLight 의 다섯 대응 (`red` → `negative` …) 이 Badge 의 그 이름 색과 같은 색상으로 보이는지 (토큰이 다르다 — `{color.negative-visual}` 과 `{color.red}`).
7. 접미사 토큰 `.value` · `.label` 과 ADR-338 참조 경로 토큰의 충돌 범위, Code 보기의 토큰 내보내기.
8. Select 의 시작 값 (`value` — `catalog/bindings/Select.binding.ts:35`) 이 편집 칸 Form 에서 필드 토큰으로 채워지는 길이 TextField 와 같은지.
9. §2 의 URL 과 제품 사실 (다시 열어 보지 않았다) · 미 국방부 supply condition code 의 꼬리표 색 대응 (공개 요약 기준).

## 9. 성능 — G4 가 넘을 때

- 선택지 순위: 값 → 순서 색인은 필드당 한 번 만든다. 행마다 색인 조회 한 번이고 글자 collator 비교보다 싸다. 넘으면 열 순위 캐시의 키에 선택지 목록의 동일성을 더한다.
- 숫자 형식: `Intl.NumberFormat` 인스턴스는 (locale · 형식) 당 하나를 재사용한다. 그리는 행에만 든다 (가상 표의 창 · 표시 창 100).
- 단위 섞임 판정: 묶음마다 단위 집합을 한 번 센다 (묶음 집계와 같은 순회).
- 표시값을 행 사본에 미리 쓰는 방식 (ADR-338 의 참조 셀) 은 쓰지 않는다 — 10,000 행 × 필드 수의 형식 계산이 그리지 않는 행에도 든다.

## 10. 기록

### Phase 0 — 닫힘 2026-12-13 (G0, HEAD `306b243529`)

조사: Explore 3 (C1 ~ C13 · C14 ~ C25 · E1 ~ E10 + 미확인) + 메인 재확인. `e0254b4ad8` 이후 커밋 12 개는 §3 · §3a 가 인용한 파일을 하나도 바꾸지 않았다 — 줄 번호 차이는 breakdown 범위가 느슨했던 것이다. 아래 정정이 §3 · §3a 표의 위치보다 이긴다.

**사용자 결정 (Phase 1 분, 2026-12-13 AskUserQuestion — 모두 권장안)**: 1 = `options` 속성 · 4 = 상한 100 · 5 = S2 이름 색 19 · 13 = 선언 때 거절 (+ 남는 경로의 붙여넣기 건너뜀).

**기준선 (변경 전 — 대조군)**

- HC2 · G4: `packages/shared/src/collections/view/__tests__/adr341FieldMeaning.bench.test.ts` (`ADR341_BENCH=1`, ADR-284 G4 조건 — Apple M4 Pro · node 24.22.1 · warm-up 10 · 100 회 · `runViewQueries` 직접). 10,000 행 · 상태 열 8 코드 + 선택지 밖 값 1/9 · 섞인 순서. 선언 없음 (control) p95 — 정렬 4.34 · 4.49 · 4.39 ms, 묶기 + count (후보 값과 같은 호출) 1.46 · 1.39 · 1.39 ms (3 회). Phase 5 가 같은 파일에 `choice` 팔을 더한다.
- HC6: `pnpm gate:g3-ratchet` — 실행 622 · 실패 106 · 기준선 104 · 새 실패 2 (`adr295PaletteSymmetry` FilterBar@L — 기존 불안정, `adr335DomCompare` gantt). 이 둘은 이 ADR 의 변경 전 상태다. 이후 Phase 의 HC6 판정은 이 보고 (`.agent/runs/20261213-adr341/phase0-g3-report.json`, 로컬) 와 대조한다.

**§3 소비자 정정 (규모 25 → 28 행 · 위치 약 2 배 — 행 기준 1.12 배, breakdown 재작성 없이 이 목록으로)**

- C5 제외: `renderTableCellValue` 는 옛 shared `Table.components.tsx:377 · 428 · 499` 에서만 부르고 production import 0. catalog Table 의 칸 글자는 resolver `tableCellText` 하나.
- C1 보강: `resolver.ts:4142-4150` (Gantt 열의 `dateAxis` 값). 분류는 Cell `children` 이 정확히 `{f}` 일 때만 — 편집 열의 Text `{f}` 는 `bindRowValue` 를 지난다 (C4 쪽).
- C2 · C3 · C17 보강: 집계 fn 을 고르는 자리 `catalog/runtime/tableRowSlices.ts:218-225` · `catalogTableController.ts:579-582 · 610`, 합계 계산 `catalog/runtime/dataBinding.ts:980-1002` `catalogRowTotals` · `resolver.ts:971-979` · `5994-6007`, 평가기 안 `evaluate.ts:815-830` `aggregateOf`. 묶음 순서는 처음 나온 순서 (`tableGroupRows.ts:114-121`).
- C4 보강: `{f|number}` · `{f|date}` 필터가 en-US 고정 형식 (`collections/fieldTemplate.ts:102-140 · 361-385`) — 표시 자리 형식과 같은 자리. 허용표를 읽는 곳 `codeView/generate.ts:4177` · `apps/builder/src/builder/catalogRuntime/rowTemplate.ts:264-274`. `interpolateRowTemplateTree` 는 호출 0.
- C6 정정: shared → rendering 경계는 `computeChartScene(props, rows)` (`packages/rendering/src/chart/computeChartScene.ts:544`) 하나이고 행은 날값 (`resolver.ts:5259-5270` · `4294-4302`). 범주 라벨 `series.ts:118-125` `toLabel`, 숫자 형식은 Chart 자기 `valueFormat*` 뿐, 값→색은 `seriesConfig.colorToken` 뿐. rendering 은 shared 를 읽지 않으므로 선택지 순서 · 라벨 · 색 · 필드 형식은 resolver 가 Chart props (`seriesConfig` · 형식 · 범주 순서) 로 바꿔 넘긴다. `chartItems.ts` 는 `!item` 경로라 대상이 아니다.
- C7 정정: Timeline 의 `color` 역할은 `status` 3 값 (`resolver.ts:1185`) — 「Badge 이름 · CSS 색」 규칙은 Gantt · EventCalendar 만. Canvas 소비 `eventCalendarShapes.ts:141 · 213 · 312` · `tableTimelineShapes.ts:297`.
- C8 · C9 · C11 보강 (「첫 글자 필드 = 이름」 · `values.label` 가상 필드): `FieldValueInput.tsx:350-352` · `codeView/generate.ts:1292 · 4041` · `catalog/runtime/ganttTaskCreation.ts:154` · `CatalogPageItemSection.tsx:38` · `catalog/commands/project.ts:142 · 286` · `resolver.ts:1148 · 1176 · 1205` · `resolution/tableTimelineSource.ts:85`. Phase 2 가 표를 아는 자리는 `collectionTitleFieldOf` 로, `values.label` 은 `titleField` 를 명시한 표만 (HC6).
- C12 보강 (새 행 C26): Data 격자 자체 정렬 `apps/builder/src/builder/panels/datatable/grid/gridSort.ts:28-52`. 그 밖 `resolver.ts:4681` (`type` 없이 값 모양 추정) · `evaluate.ts:704-712` `cellCompare` (최소 · 최대 — `compareOptionOrder` 자리) · `tableSort.ts:182` (연결 없는 표 — 대상 아님).
- C14 보강 (새 행 C27 · C28): Canvas 필터 대화상자 표본 `catalog/resolution/dialogSample.ts:173-334` · 패널 고유 값 `viewAuthoring.ts:459-480` `catalogFieldValues`. 서버 facet `collections/view/serialize.ts:117-139 · 628-650` 은 값만 — 라벨 · 순서는 341 이 붙인다.
- C16 정정: 투영은 `tableColumns.ts` `catalogProjectTableColumns` 477-503 (집계 500-502). `align` 을 칸에서 읽는 자리는 확인하지 못했다 — Phase 4 에서 열 기본값을 넣을 때 정한다.
- C19 정정: `editTableCells` 1420-1468 (거르기 1440-1446) → 세션 `updateMany` 1984-2040 → `itemFields` 1511-1546 (`normalizeRows([next], schema, "text")` 1533). `CatalogTableCellsWriteSkip` (121-122) = `CatalogItemsWriteSkip` (`catalogPreviewSession.ts:323-326`) + `notEditable` · `notDataRow`. 같은 진입 `ganttTaskCreation.ts:79` · `scheduleEditing.ts:185`. 칸 하나 저장 `editTableRow` 1397-1411 은 묶음 · 상세 key 를 막지 않는다 (기존 — 이 ADR 범위 밖, 기록만).
- C22 정정: 열 선택 메뉴는 Table 열 순서 (`resolver.ts:2209-2223` `chooserRows`). `catalogViewFields` (`viewAuthoring.ts:330-387`) 는 키를 골라 담는다 (id · key · type · formula · encoding) — 새 속성을 읽으려면 넣어야 한다. 호출부 11.
- C23 정정: 필드 정의 코드는 `codeView/files/definitions.ts:120-134` `fieldCode` (spread, id 제외) · 역편집 `codeViewData.ts:108-183` (`...rest`). 표 단위 `settings` (163-175) 와 entry (159-170) 는 키를 골라 담아 `titleField` 가 빠진다.
- C24 보강: `explainRequestFailure.ts:151` · `pasteProposal.ts:119` · `dataChangeSummary.ts:173` (같은 종류 — Phase 6 에서 판정).
- C25: 그대로.
- 필드 `type` 직접 분기 66 곳 + `viewFieldKind` 호출 27 곳 (정렬 · 비교 12 · 편집기 30 · 표시 · 제목 11 · 가져오기 · 검증 8 · AI 5). 선택지는 타입을 바꾸지 않아 (사용자 결정 1) 대부분 그대로이고, 바뀌는 곳은 위 C 행이다.

**§3a 편집 경로 정정 (10 → 14)**

- E1 보강: `schemas/dataChange.ts:84-97` `DataFieldShape` (`formula` 도 없음) · `collections/resolveCollectionItems.ts:133-161` `CollectionDataSource` · 컴파일 게이트 `codeView/fieldCoverage.ts` `COLLECTION_COVERAGE` (1060 ~) · `DATA_FIELD_COVERAGE` (1115-1165 — 새 키는 표에 적어야 컴파일된다).
- E2: `z.object` 는 모르는 키를 지운다 — zod 를 지나는 길은 AI (`dataProposalDispatcher.ts:51 · 104-107 · 136-143`) 뿐이라 지금 AI 가 제안하는 data op 는 새 속성을 잃는다. 패널의 `applyDataChange` 는 parse 하지 않는다. 새 속성은 `DataFieldSchema` · `DataFieldPatchSchema` · `update_collection.patch` 에 명시한다 (`formula` 누락은 기존 — 범위 밖, 기록만).
- E3: `applyFieldPatch` · `inverseFieldPatch` (139-166) 는 범용 (자동) · `update_collection` (672-702) 은 키마다 명시 · 타입 변경 정리는 `encoding` 자리 (733-738) · key 필드 삭제 연동 (770-797). `requireFieldIndex` 는 최상위만 — 객체 · 배열 필드의 하위 필드 삭제는 `update_field` 의 `children` 통째 patch 라 `titleField` 연동은 거기에 건다.
- E3 diff: `PATCHABLE_FIELD_KEYS` (`dataChangeDiff.ts:32-39`) 닫힌 목록 · `collectionUpdateToOps` (186-250) 는 `keyField` 를 diff 하지 않는다 — 새 속성은 명시.
- E4: 닫힌 키 목록 `validation.ts:648-662` (필드, 재귀) · `2651-2665` (collection), `keyField` 검사 2692-2699. 프로젝트 가져오기는 이 목록에서 거절된다 (빠지지 않는다).
- E5 · E8 · E9: 자동 (spread · entry 전체 · JSON 전체).
- E6 보강: collection 키는 세 곳 명시 — `catalogDataStore.ts:76-98` `toCollectionEntry` · **`catalogDataRead.ts:72-109` `fromCollectionEntry`** (표에 없던 길) · `catalog/runtime/catalogData.ts:79-109`.
- E10 보강: `apps/builder/src/builder/catalogRuntime/codeView.ts:74-80` 은 id · key · type · reference · formula 만 고른다. 역편집이 **하위 필드의 id 를 잃는다** (최상위만 되살림 126-157) → 객체 · 배열 필드의 `titleField` (하위 id) 가 왕복에서 dangling. Phase 1 은 하위 id 를 key 로 다시 맞추고 G1 왕복에 이 경우를 넣는다.
- 새 경로 E11 schema 를 복사하는 길: 프리셋 `presets/types.ts:175-183` (spread — 단 `col()` `presets/catalog/column.ts:24-35` 는 key · type · format · required 만 만든다) · 빠른 연결 (`{...field, id}` — 통째) · 스키마 가져오기 `columnsToSchema` (`columnDetector.ts:254-265` — 골라 옮김, Phase 6 이 `options` 를 싣는다) · AI 표 생성 `tableSpecToSchema` (`tableSpec.ts:543-551` — 골라 옮김). collection 복제 길은 없다. 미확인으로 남긴 것: `saveApiAsTable.ts` · `pasteRows.ts` · `withKeyField` (Phase 1 에서 읽는다).

**§8 미확인 확정**

1. Chart 경계 — 위 C6 정정.
2. `renderTableCellValue` — catalog 경로 아님 (C5 제외).
3. 노드를 담은 칸: 묶음 행 record 의 `values` 는 묶은 열 · 집계 열만, 「값 (행 수)」 는 Cell `children` 이 정확히 `{f}` 일 때만. 노드 칸 (StatusLight · 편집 칸) 은 `bindRowValue` 로 — 묶은 열은 행 수 없는 날값, 나머지는 `""`. 상세 행은 `row.values` 그대로 (`resolver.ts:918-926`), 합계 행은 `{key}` Cell 의 `tableCellText(totals[key])`. → Phase 3 · 5: 선택지 칸의 StatusLight 는 묶음 행에서 묶은 열의 라벨 · 색을, 나머지 열은 빈 칸을 보인다 (지금과 같은 규칙). 편집 칸은 행 종류를 보지 않는다 (기존).
4. schema 복사 — E11.
5. 필터 바 `fieldOrder` (`FilterBar.binding.ts:33-44` — `string-array`, `CatalogFilterBarSection.tsx:57-67` 이 순서를 바꿀 때 모든 필드를 적는다) 는 「직접 켠 필드」 를 나타낼 수 없다 → Phase 5 에 새 prop `shownFields` (ADR-320 의 확장, composition 확장 — `d2Provenance.ts`).
6. StatusLight 의 다섯 대응은 **같은 색상 계열이지만 같은 색이 아니다** — StatusLight `negative` 는 `{color.negative-visual}` (#f03823), Badge `red` 는 `{color.red}` (#d73220) — notice/orange #d45b00 · #fc7d00, positive/green #079355 · #05834e, informative/blue #4b75ff · #3b63fb, neutral/gray light 같음 · dark 다름 (`componentRulesTable.ts:12988-13036 · 2648-2768`, 기본 preset `spectrumThemeColors.ts`). Decision 5 의 「같은 색상의 semantic variant」 는 색상 (hue) 기준이고 같은 선택지가 Badge 와 StatusLight 에서 명도가 조금 다르게 보인다. Phase 3 live 에서 두 컴포넌트를 나란히 보고, 같은 색이어야 하면 그때 사용자에게 묻는다 (StatusLight 에 이름 색 다섯을 더하는 것은 S2 값 집합 밖 — HC5).
7. 접미사 토큰: 저장형 참조 경로는 `.#` 로 잇는다 (`fieldIdIndex.ts:29` · `fieldTemplate.ts:59-60`) — `{#id.value}` 는 ADR-338 의 `{#ref.#target}` 과 겹치지 않는다. `{#id.value}` 는 이미 「id + 경로」 로 읽히고 (`splitFieldIdRef` 63-78 · `resolveFieldPathValue` 318-340 — 평면 key `<key>.value` → `record[key].value`), 선택지 필드는 글자 · 숫자라 하위 경로가 없어 겹칠 객체가 없다 → 선택지 · 형식 필드에서만 접미사 뜻을 준다. 이름형 저장은 schema key 가 이긴다 (`fieldTemplateStorage.ts:71-76`). Code 보기 `rowFieldCode` (`generate.ts:4458-4485`) 는 `.label` 을 `row?.status?.label` 로 내므로 Phase 3 에 특례가 필요하다.
8. 편집 칸 Select: 시작 값을 채우는 길은 TextField 와 같다 (`value` 는 허용표 키 — resolver 가 타입을 보지 않는다). 남는 것은 항목 — Phase 5 는 §5.3 의 선택지 연결 (`DataBindingRef.options`) 을 편집 칸의 Select 에도 쓴다 (사본 항목을 만들지 않는다). 숫자 선택지는 key 글자 → `normalizeRows(…, "text")` 로 되돌린다.
9. §2 의 URL · 제품 사실은 다시 열지 않았다 — 코드 · Gate 가 기대는 사실이 아니라 LOW deferred.

**contract**: 지금 `LIBRARY_CONTRACT_VERSION = 102` (`catalog/document/types.ts:272`). Phase 1 이 `git fetch` 후 103 으로 올린다.

**ADR-342 · 343 이름 대조**: 두 문서가 이름으로 부르는 341 함수는 `unitStateOf` (342) · `compareOptionOrder` (343) 둘이고 §4.3 과 같다. 「선택지 타입 `choice`」 표기는 없다. 나머지는 「341 의 함수」 로 적어 충돌 없음.

**Phase 1 착수 조건**: 결정 1 · 4 · 5 · 13 확정. `fieldMeaning.ts` 의 다른 Phase 결정 함수 (`collectionTitleFieldOf` — 결정 2, 없는 선택지 표시 — 8, `unitStateOf` · `fieldAggregateRefusal` — 7 · 14, `fieldChartAggregateOf` — 12) 는 그 Phase 에서 묻고 쓴다.

### Phase 1 — 닫힘 2026-12-13 (G1, contract 103)

**바뀐 것** (화면에 보이는 것은 Data 패널의 필드 편집기뿐 — 소비자는 Phase 2 부터)

- 문서 schema: `CatalogDataField` 에 `options` · `numberFormat` · `unit` · `aggregate` · `role` · `visibility` · `filterable` · `titleField`, `CollectionEntry.titleField` (`catalog/document/types.ts`). `LIBRARY_CONTRACT_VERSION` 102 → 103 (테스트 fixture 의 고정 102 36 파일 · `adr332TableSlots` 의 리터럴 1).
- 닫힌 집합 · 검사 한 곳 `catalog/document/fieldMeaningValues.ts` (`fieldMeaningProblem` · `fieldOptionsAmbiguity` · `FIELD_OPTION_LIMIT` 100 · 등급 5 · 이름 색 19 · 집계 11 + none). 문서 검증 (`validation.ts`) 의 닫힌 키 목록 두 곳 + 표의 `titleField` 검사가 그것을 부른다 — op 쓰기도 같은 문서 검증을 지난다.
- 편집 op (`schemas/dataChange.ts`): `DataFieldSchema` · patch · `create_collection` · `update_collection.patch` 에 새 키, `update_field.renameOptionValues` (선택지 값 변경 → mock 행을 같은 명령에서). AI 경로의 zod 가 이제 새 키를 지우지 않는다.
- 적용기 (`stores/utils/dataChange.ts`): 표의 `titleField` 설정 · 해제 · 생성 · 삭제 inverse, 제목 필드 삭제 → `titleField` 지움, 단위 필드 삭제 · 글자가 아니게 바꿈 → 읽는 필드의 `unit` 지움 (breakdown 에 없던 딸린 값 — 검증이 거절하던 삭제를 막지 않으려고), 객체 필드의 하위 필드를 지우면 그 `titleField` 지움, 타입 변경은 새 타입이 받지 않는 속성을 `fieldMeaningProblem` 로 판정해 지움, 이름이 될 수 없는 타입으로 바꾸면 표의 `titleField` 지움, `renameOptionValues` (여러 값 원소 포함 · API 행은 그대로). 모두 inverse 가 되살린다. diff (`dataChangeDiff.ts`) 가 새 키 · `titleField` 를 낸다.
- 투영 세 곳 (`catalogDataStore.ts` · `catalogDataRead.ts` · `catalog/runtime/catalogData.ts`) 의 `titleField`, 타입 (`data.types.ts` · `CollectionDataSource`).
- Code 보기: `fieldCode` 가 키 순서를 지킨다 (전에는 `formula` · `children` 을 끝으로 옮겼다 — 고치지 않은 파일의 Apply 가 같은 entry 가 되도록), 단위 필드 · 객체의 제목 필드는 key 로 보이고 (`unit: {field: 'uom'}` · `titleField: 'name'`), `settings.titleField` (key). 역편집이 key → id 로 되돌리고 하위 필드 id 를 key 로 지킨다 (Phase 0 발견 — 하위 id 를 잃던 것). coverage 표 9 칸 (snapshot 239 → 248).
- 읽기 모듈 `collections/fieldMeaning.ts` (Phase 1 분): `fieldOptionsOf` · `fieldOptionOf` · `fieldOptionRankOf` · `compareOptionOrder` · `fieldOptionsCompared` (최소 · 최대에서 뺄 값과 그 수) · `fieldOptionOfText` · `fieldOptionsForInput` · `fieldVariantOf` (§4.2 — 설치된 S2 타입과 대조) · `fieldNumberFormatOf` · `fieldAggregateOf` · `objectTitleFieldOf` · `fieldAlignOf` · `fieldEditorOf` · `fieldVisibilityOf`. 등급 제안 `collections/optionToneWords.ts` (`suggestOptionTone` — 영어 · 한국어 닫힌 표). 다른 Phase 의 결정이 정하는 함수 (`collectionTitleFieldOf` — 2 · `fieldDisplayOf` · `fieldToneOf` — 3 · 8 · `unitStateOf` · `fieldAggregateRefusal` — 7 · 14 · `fieldChartAggregateOf` — 12) 는 그 Phase 에서.
- Data 패널 (`grid/FieldMeaningSections.tsx` + `ColumnEditorPopover.tsx`): 타입 목록에 「Choice」 (사용자 결정 1 — 고르면 행 값에서 선택지를 만든다, 100 을 넘으면 거절 + 안내, 다른 타입을 고르면 선택지를 지운다), 선택지 절 (값 · 라벨 · 등급 (제안 표시) · 색 · ⋮ 위로 · 아래로 · 비활성 · 제거 · 「선택지 추가」 · 「참조 표로 만들기」 — collection 생성 + 참조 필드로 바꾸기 한 DataChange), 「형식 · 집계」 절 (숫자 형식 — 기존 `NumberFormatField` · 단위 (없음 · 고정 글자 · 같은 행의 글자 필드) · 기본 집계), 규칙 절 (표의 「제목 필드」 스위치 · 객체 필드의 제목 필드 · 역할 · 보이는 곳 · 필터 후보). 겹치는 라벨은 쓰지 않고 그 자리에서 알린다 (사용자 결정 13). 격자 머리의 타입 이름 · 그림도 「Choice」.

**구현에서 정한 것**: 표의 제목 필드는 Phase 1 에서 필드마다 스위치 (key 필드와 같은 자리) — 「Auto: …」 표시는 추정 규칙 (사용자 결정 2) 이 서는 Phase 2 에 더한다. 「값에서 만들기」 는 타입 목록의 「Choice」 를 고르는 순간이다 (따로 버튼을 두지 않았다). 단위 필드 삭제 연동은 breakdown 밖의 딸린 값이다 (위).

**검증**

- 단위: shared `adr341FieldMeaningContract` 10 (거절 표 전부 · 왕복 — 설정 · undo · redo · 내보내기 · 가져오기) · `collections/__tests__/adr341FieldMeaning` 8 (선택지 순서 · 최소 · 최대 · 붙여넣기 해석 반례 · S2 variant 대조) · builder `stores/utils/adr341FieldMeaning` 9 (적용기 왕복 · 딸린 값 · zod · diff) · `adr341CodeViewData` 3 · `grid/adr341FieldMeaningEditor` 6 · 기존 `ColumnEditorPopover` 18 (절 · 타입 목록 기대값 갱신).
- 원복 RED 8 / 8 (`.agent/runs/20261213-adr341/phase1-red.txt`, 바이트 복원 확인): zod patch `options` · field `role`, 적용기 제목 삭제 연동 · 단위 필드 연동 · 선택지 값 변경, 검증의 겹침 · 닫힌 키, Code 보기 단위 되돌림. 첫 실행에서 zod patch `options` 가 GREEN 이라 (patch 키를 parse 하지 않았다) 8 키 전부를 parse 하는 시험으로 보강.
- 인접: shared codeView · document · commands · schemas · collections 1,152 (coverage snapshot 갱신 1) · builder stores · catalogRuntime · datatable · ai 5,866 — 실패 중 내 것 1 (contract 리터럴, 고침). 나머지는 이 변경 밖: `collectionResolve.static` (`pageRecord.ts:73 · 83` — HEAD 의 ADR-339 커밋, Phase 2 가 그 자리를 바꾼다) · `adr319PreviewCost` snapshot · `componentRulesTable.static` (둘 다 HEAD Card 커밋 `a0d1996f3f` — Card Content gap 8px · 여백) · `adr336ScheduleBaseline` (gantt-nav Toolbar 의 `flexWrap` — 원인 미확인, 이 변경은 template 을 건드리지 않는다) · `s2C1EnumValues` (다른 세션의 설치로 node_modules 경로가 사라짐) · G3 `propAxisCanvasDom` Table 2 (Phase 0 기준선 보고에 이미 있음). scoped `agent:work verify --no-live` (typecheck builder · shared · registration · G3 ratchet) · 전체 `codex:preflight` 통과.
- 판독 (reviewer, 1 회): HIGH 1 — 선택지 값 변경의 undo 가 이미 새 값이던 행까지 되돌림 (inverse 가 값 치환을 뒤집었다) → 적용기가 바뀐 행과 이전 값을 기록하고 inverse 는 그 행에만 `set_cell`. MEDIUM 2 — Code 보기에서 같은 편집에 더한 필드를 단위 · 표의 제목으로 가리키면 Apply 거절 (새 top 필드에 id 가 없었다) → 가리켜진 새 필드에 id · 「참조 표로 만들기」 제안이 다른 타입을 골라도 남음 → 타입을 바꾸면 지움. 가벼운 2 — 거절된 선택지 입력이 칸에 남음 (다시 마운트) · 「Choice」 를 떠나도 배열 필드에 선택지가 남음 / 코드형 필드에서 「Choice」 (문서가 거절할 patch) → `options: null` · `role: null` 을 같이 보냄. 그 밖 판독 전 자체 점검에서 고친 것: 「Choice」 는 글자 · 숫자 · 배열 필드에만 (boolean 등에서 `previewTypeChange` 를 건너뛰던 길), 상한 초과 때 「참조 표로 만들기」 를 바로 제안 (모든 고유 값), 배열 선택지 필드에는 참조 표 버튼을 내지 않음 (평가기가 배열 참조를 읽지 못한다), Code 보기 역편집도 키 순서를 지킴 (계산 필드 + 의미 속성의 Apply 가 헛 명령을 내던 것), 선택지 행을 `.section-content` 직계 `.fieldset-row` 로. 수리 원복 RED 4 / 4 (`phase1-red-fix.txt` — 처음 하나가 GREEN 이었다: 타입 변경 대화상자가 패널을 숨겨 시험이 비었고, 숨은 요소까지 찾도록 고침).
- 수리 검증 (reviewer, 1 회 — 판독 상한): merge 를 막는 문제 0 → Phase 1 닫힘 (실행자 선언). LOW deferred: (가) 상한 안내 문구가 다른 타입을 골라도 남음 — 한 줄이라 같이 고침, (나) 글자 선택지의 값을 빈 글자로 지우면 입력칸이 빈 채로 남을 수 있음 (미확인 가설), (다) 문서가 쓰기를 거절하면 친 글자가 남음 (문서 · store 는 그대로). 판독이 확인한 사실: 앱의 undo 는 문서 step 의 entry 를 되돌리고 DataOp inverse 는 History 라벨에만 쓰인다 — inverse 순서 지적은 왕복 불변식 시험의 문제다.
- live (Playwright — chrome-devtools-mcp 연결 실패, dev 5173 · 새 프로젝트): 표를 만들고 Data 패널에서 status 를 「Choice」 로 → 선택지 `A` · `F` 가 행에서 생김 → 라벨 · 등급 (Positive) → 값 `A` → `AVL` 이면 mock 행 셋이 `AVL` · `F` · `AVL` → 두 번째 라벨을 `AVL` 로 치면 안내 문구 + 문서 무변경 → 「사용 불가」 에 등급 제안 「Negative」 → 표의 제목 필드 켬 · ⌘Z · ⇧⌘Z → qty 단위 = uom 필드 · 기본 집계 Sum → 새로고침 뒤 문서 entry 그대로 → 격자 머리 「Type: Choice」 · page error 0.

### Phase 2 — 닫힘 2026-12-13 (G2 일부 — 제목 필드)

사용자 결정 2 · 3 · 8 확정 (2026-12-13 AskUserQuestion — 모두 권장안: `title` → `name` → `label` · 글자 자리는 표시값 · 없는 값은 그대로 · 중립 + 수 알림). 결정 2 는 ADR-338 사용자 결정 4 (격자의 참조 칸 = 대상의 첫 글자 필드) 를 바꾼다 — 질문에 그 변경을 적었다.

**바뀐 것**

- `collectionTitleFieldOf` (`collections/fieldMeaning.ts`): 선언한 `titleField` → key `title` · `name` · `label` → key 필드 (`exclude` — 표의 key 필드 또는 참조가 맞추는 key) 가 아니고 format · 선택지 · 코드형이 없는 첫 글자 필드 → 없음. 이름 찾기는 `resolveField`.
- 표를 아는 자리 셋이 이 함수를 지난다: 상세 페이지 제목 · Breadcrumbs (`catalog/document/pageRecord.ts` `autoTitleField` — 페이지에 저장한 값이 여전히 먼저), Data 격자의 참조 칸 (`DataGrid.runtime.ts` `referenceNameOf`), 참조 고르기 입력의 힌트 (`FieldValueInput.tsx`). `pageRecord.ts` 의 key 직접 찾기 두 곳이 없어져 HEAD 에서 실패하던 `collectionResolve.static` ③ 이 통과한다.
- 표를 모르는 값은 선언만 읽는다 (HC6): 객체 · 배열 칸 `classifyTableCellDisplay(value, field?)` — 필드가 `titleField` 를 선언했을 때만 그 하위 값, 역할 없는 항목 글자 — `resolveFieldRoles(…, titleField)` 가 선언한 제목을 `label` 역할로 싣고 `toItemProjectionRow` 가 먼저 읽는다 (행의 `values.label` 을 읽는 EventCalendar · Timeline · 그룹 항목 · 일정 표가 따라온다). Code 보기의 목록 이름 (`generate.ts` `rowFrame`) 도 선언한 제목을 읽는다 (`CodeViewCollection.titleField`).
- 정적 게이트 `collections/__tests__/adr341OneMeaning.static.test.ts`: 필드 의미 속성 8 을 직접 읽는 파일 = 읽기 모듈 · 검사 · 편집기 · 운반 경로 15 + 다른 뜻의 같은 이름 9 (속성 패널의 `field.options` · 필터의 상대 날짜 단위). Data 격자 머리 · 타입 그림은 `fieldOptionsOf` 로.
- Data 패널: 표가 제목 필드를 선언하지 않았으면 추정이 고른 필드의 스위치가 「Title field · Auto」.

**구현에서 정한 것 (사후 보고)**: 객체 칸의 resolver 연결 (`tableCellText` 에 필드 정의를 넘기기) 은 Phase 3 의 칸 표시값 (C1) 과 같은 자리라 그때 같이 한다 — 이번에는 함수 인자까지. 참조 필드 자체의 표시값 (`{team}` 이 대상 제목) 은 결정 3 의 표시값이라 Phase 3, 필터 후보의 참조 값 이름은 후보 값 라벨 (선택지 라벨과 같은 자리) 이라 Phase 5 로 옮겼다. Phase 0 의 「`values.label` 을 읽는 곳」 은 `getItemLabel` 결과가 아니라 행 템플릿 값의 `label` (투영 행의 라벨) 이었다 — 위의 역할로 같이 바뀐다.

**검증**

- 단위: builder `catalogRuntime/__tests__/adr341TitleField` 5 (추정 순서 · 상세 페이지 제목의 선언 우선 · 격자 참조 칸 (전: `slug` → 지금: `name`, 선언하면 그 필드) · 객체 칸 `{ title: "부품 A", label: "A-01" }` 이 `children` 만이면 「A-01」 · 선언하면 「부품 A」 · 항목 글자), shared 게이트 1. 기존 ADR-339 · 338 시험과 builder catalogRuntime · preview · datatable 7,161 · shared collections · codeView · document · runtime 1,548 — 실패는 Phase 1 과 같은 기존 셋 (`adr319PreviewCost` · `s2C1EnumValues` · `adr336ScheduleBaseline`). ADR-338 live 하니스의 표본 (`code` + `name`) 은 새 규칙에서도 같은 답이라 고칠 것이 없다.
- 원복 RED 5 / 5 (`phase2-red.txt`): 격자 참조 칸을 첫 글자 필드로 · 선언 무시 · 객체 칸 제목 무시 · 항목 label 역할 무시 · 추정이 선택지 필드를 건너뛰지 않음.
- live (Playwright, dev 5173): teams (`code` key · `slug` · `name`) 와 members (`team` 참조) — 격자의 참조 칸이 「Alpha」 · 「Beta」 (추정 = `name`, 전에는 첫 글자 필드 `slug`) → `name` 필드 편집기 스위치가 「Title field · Auto」 → `slug` 를 제목 필드로 켜면 참조 칸이 「alpha-slug」 · 「beta-slug」 · 문서 `titleField` = `t-slug`. 새로고침 뒤 page error 0 (HMR 의 createRoot 경고만).

**Phase 2 판독 (reviewer 1 회)**: MEDIUM 1 — 객체 칸의 `titleField` 가 production (resolver · 옛 shared Table) 에 닿지 않음 (함수만 시험했다). 수리: Phase 3 의 칸 글자 연결 (`tableCellText(value, row, key)` 가 행의 표시 계획에서 필드를 찾는다) 로 닿게 하고, 객체 필드의 `titleField` 만 선언한 표도 계획이 서도록 `fieldHasDisplay` 에 넣었다. LOW: 게이트가 호출식 receiver (`)?.titleField`) 를 놓침 → 정규식 · 목록에 추가, 참조 고르기 힌트의 변경이 HC6 예외 문구에 없었음 (문서 drift — Phase 3 의 HC6 문구 갱신에 포함), 옛 shared 경로 (`useResolvedCollectionItems` · `ListBox` · `GridList`) 는 `titleField` 를 넘기지 않음 (production import 0 경로 — 그대로). HC6 회귀 · 숫자 제목 필드 · `label` 역할 병합은 문제 없음 판정.

### Phase 3 — 닫힘 2026-12-13 (G2 · G3 — 선택지의 표시 · 행마다 색)

**바뀐 것**

- 읽기 모듈: `fieldDisplayOf` (선택지 = 라벨 · 등급 · 색, 선택지에 없는 값 = 그대로 · 중립 · `missing`, 여러 값 = 라벨들 쉼표, 숫자 = 필드 형식 + 단위 (고정 글자 · 같은 행의 단위 필드 — 선택지면 그 라벨), 코드형 = 그대로, 참조 = 대상 행 제목), `fieldToneOf` (행 값 → 등급 · 색, 선택지가 아닌 글자 필드는 값이 variant 이름일 때), `fieldHasDisplay`. 숫자 표시의 locale 은 `FIELD_DISPLAY_LOCALE` = `en-US` 하나 (Canvas · DOM 같은 글자 — 사이트 언어별 형식은 번역 주제).
- 표시 계획 `collections/rowDisplay.ts` (새): collection 의 계획 (schema 당 한 번 — 의미가 있는 필드 · 참조 필드의 대상 제목 칸 `<ref>.<제목 key>`), `catalogBoundRows` 가 내는 행 (자식 행 포함) 의 `values` 객체를 WeakMap 으로 표시 — Canvas · Preview · Publish 가 같은 읽기를 지난다 (HC3). 행의 표시값은 그 행을 읽을 때 한 번 (그리는 행만 — HC2).
- resolver: 허용표 prop 의 자리 표 `ROW_TEMPLATE_PROP_PLACES` (`children` · `text` · `label` · `description` · `alt` · `textValue` = 표시, `value` · `href` · `src` · `iconName` · `initials` = 값 — `satisfies` 로 새 prop 은 자리를 정해야 컴파일), `bindRowValue(value, row, place)` — 표시 자리는 표시값, 값 자리는 저장값 (HC4). `{필드.value}` = 표시 자리의 저장값, `{필드.label}` = 값 자리의 라벨 (자기 필드에 그 이름이 있으면 자기 값). Table 칸 글자 `tableCellText(value, row, key)` 가 표시값 (객체 칸의 선언한 제목 포함 — Phase 2 판독 수리).
- 행마다 색 (V3): Badge · StatusLight 의 `variant` 에 필드 토큰 하나 (`{status}` · `{#f-status}`) 를 문서가 받고 (`graph.ts` `ROW_VARIANT_TYPES` · `ROW_VARIANT_TOKEN`), resolver `bindRowVariant` 가 `fieldToneOf` → `fieldVariantOf` (StatusLight 의 이름 색 다섯은 등급으로). 색 · 등급이 없는 선택지 · 토큰이 가리키는 값이 없으면 노드 원본의 variant. 패널: Variant 칸이 토큰이면 「From data: 필드」, 고정 값을 고르면 연결이 끊긴다 · 「항목 필드」 에서 Badge · StatusLight 글자를 선택지 필드 토큰으로 고르면 같은 명령이 `variant` 도 잇는다 (`catalogCardFieldCommand` — 표의 schema 를 받는다).
- 일정 컴포넌트의 `color` 역할: 선택지 필드면 행 값 → 선택지의 색 · 등급 → Badge variant 이름 (`withDateAxisValues` 의 역할 값 변환 — Gantt · EventCalendar 의 막대 · 일정 색이 Badge rule 칠 토큰), 역할 고르기가 선택지 필드를 타입과 무관하게 낸다 (`dateAxisRoleAccepts(…, choices)`).
- 사용자 결정 8 — 선택지에 없는 값 수: `CatalogBoundRows.missingOptions` (바인딩이 읽는 모든 행) · `catalogMissingTargets(…).options` → Binding 패널 안내 「선택지에 없는 값 N 개 — 값 그대로 보입니다」.
- Code 보기: `{필드.value}` · `{필드.label}` (객체 · 배열 아닌 필드) 는 경로가 아니라 저장값 읽기 (`row?.status`) — 선택지 · 형식의 코드 모양은 Phase 6.

**사용자 결정 3 과 HC6 (사후 보고)**: 결정 3 의 권장안 (사용자 고름) 이 「참조 = 대상 제목」 이라 선언 없는 문서의 참조 필드 `{참조}` 도 글자 자리에서 대상 제목을 보인다 — HC6 본문 예외에 적고, ADR-338 `adr338ServerRows` 의 기대값 (Table 칸 `{type}` = 「A」 → 「Alpha」) 을 고쳤다. 반대안 설명에 「지금 문서의 결과가 하나도 바뀌지 않지만」 을 적어 물었다.

**옮긴 것**: Chart 의 범주 · 계열 선택지 (라벨 · 순서 · 색) 는 Phase 4 의 Chart 작업 (묶음 집계 · 격자 칸 제약) 과 같은 입력 경로 (`computeChartScene` props) 라 그때 한다. 묶음 행 머리 · 합계 행의 표시값도 Phase 4 (C2 · C3). 필터 후보의 참조 이름 · 선택지 라벨은 Phase 5.

**검증**

- 단위: builder `adr341ShownValues` 7 (Canvas record — `children` = 「사용 가능 · 1,234.6 kg」 · `{status.value}` = `A` · 코드형 그대로 · `href` = 저장값 · Badge `positive` / `red` · StatusLight `positive` / `negative` · 없는 값 `X` = 그대로 · 중립 · 선언 없는 표 = 지금과 같음 · 라벨 수정 따라감 · 일정 `color` 역할 = Badge variant · 없는 값 수 1 · 「항목 필드」 자동 연결 (선택지 아닌 필드 · 섞인 글자 · Text 는 안 함)), shared `adr341FieldMeaning` 9 (`fieldDisplayOf` · `fieldToneOf` 포함).
- 원복 RED 6 / 6 (`phase3-red.txt`): `href` 를 표시 자리로 · variant 연결 제거 · 행 표시 등록 제거 · 없는 값의 중립 제거 (처음 GREEN — `fieldDisplayOf` 의 등급을 판정하는 시험이 없어 보강) · 일정 색 역할 원값 · 항목 필드 자동 연결 제거.
- 회귀: builder `src/builder` · `src/preview` 11,124 · shared `src` 4,043 — 이 Phase 의 것 2 (ADR-338 기대값 두 파일 — 위 결정 3 · `catalogMissingTargets` 반환 모양) 고침. 남은 실패는 이 변경 밖: `adr319PreviewCost` · `s2C1EnumValues` · `componentRulesTable.static` · `adr336ScheduleBaseline` (Phase 1 과 같음) · `actionIcons.static` (`fieldEditor.ts` `ArrowUpToLine` — HEAD `6be070c6cb`) · `panelStepReading.static` (`CatalogAccessibilitySection.tsx` — 다른 세션 미커밋) · `rangeCalendarSelection.static` (다른 세션 영역).
- live (Playwright, dev 5173 · 같은 프로젝트): key 바인딩 frame 안 Text · Badge · StatusLight — Canvas record = Text 「사용 불가 · 1.5 kg」 (단위 필드) · Badge · StatusLight 글자 = 라벨, 색 없는 선택지는 원본 variant → 선택지 `F` 에 색 `red` → Canvas Badge `red` · StatusLight `negative`, 「Preview」 가 연 Publish 탭의 DOM `data-variant` 도 `red` · `negative` · 글자 같음, runtime error 0. 두 빨강 (Badge `{color.red}` · StatusLight `{color.negative-visual}`) 은 화면에서 같은 빨강 계열로 읽힌다 — §8 미확인 6 은 따로 장치 없이 닫음 (스크린샷 `.agent/runs/20261213-adr341/phase3-publish.png`). live 노드는 삭제 명령으로 정리.

**Phase 3 판독 (reviewer 1 회 + 수리 검증 1 회)**: HIGH 1 — 일정 `color` 역할 값을 Badge variant 이름으로 바꾸면 Timeline 의 상태 열 (같은 `dateAxis.color` 를 막대 색 · 상태 글자로 같이 읽음) 이 variant 이름을 글자로 보였다. 수리: `dateAxis.color` 는 저장값 그대로 두고 행에 `scheduleColor` (선택지 → Badge variant) 를 따로 실어 막대 · 일정 색만 그것을 읽는다 (`applyCalendarRow` · `tableTimelineSource` · 표본 일정 `eventCalendarLocal` 의 `scheduleColorOf`). MEDIUM 1 — 표시 계획 캐시가 schema 만 보고 참조 대상 표 (대상 제목 필드 · schema) 바뀜을 놓쳤다 → 캐시가 대상의 schema 와 제목 key 를 같이 비교. 원복 RED 2 / 2 (`phase3-red-fix.txt` — Timeline 상태 글자 · 대상 제목 변경 뒤 표시). 수리 검증에서 게이트 `adr341OneMeaning` 이 캐시 비교의 `target?.titleField` 직접 읽기를 막아 읽기 함수 (`collectionTitleFieldOf`) 의 key 로 바꿨다 — HIGH 0, 닫힘. LOW 1 — 표본 일정의 서명이 색 필드의 선택지를 키로 갖지 않아 선택지 색만 고치면 다시 읽지 않던 것은 서명에 선택지 목록을 넣어 같이 고쳤다 (한 줄). 회귀: shared `src/collections` · `src/catalog/runtime` 984 (실패 1 = `adr336ScheduleBaseline`, HEAD 에서도 실패) · builder adr341 · `panels/datatable` · `preview` 501 통과.

### Phase 4 — 닫힘 2026-12-13 (G4 일부 — 숫자 형식 · 단위 · 집계 · Chart)

**바뀐 것**

- 읽기 모듈 `collections/fieldMeaning.ts` (사용자 결정 7 · 12 · 14): `unitFieldOf` · `unitStateOf` (로컬 — 수량이 있는 행들의 비어 있지 않은 단위가 정확히 하나이고 빈 단위 행 0 → `single`, 둘 이상 → `mixed`, 그 밖 `unknown`) · `unitStateFromServer` (동반 집계 `unitCount` · `unitMin` · `unitValues` + 같은 범위의 행 수 — `unitValues` = 행 수일 때만 `single`) · `unitStateFromTotals` (총계 객체의 단위 key — 빈 원소 `unknown`) · `fieldAggregateRefusal` (`forbidden` · `mixedUnits` · `unknownUnits` — 수를 접는 여섯 (합 · 평균 · 중앙값 · 최소 · 최대 · 범위) 만, 선택지 필드의 최소 · 최대는 순서로 허용) · `fieldAggregateDisplay` (거절 문구 · 필드 형식 + 단위) · `fieldOrderedAggregate` (선택지 순서의 최소 · 최대, 없는 값은 빼고 수를 낸다) · `fieldChartAggregateOf` · `chartFieldRuleOf`.
- 묶음 행 · 합계 행 (C2 · C3 · C16 · C17): `catalog/runtime/aggregateCell.ts` 가 집계값에 필드 의미를 입힌다 — 로컬 (`tableGroupRows` · `catalogRowTotals`) · 서버 묶음 행 (`catalogServedAggregateValue` — 단위 동반 집계가 없으면 `unknown`) · 서버 총계 객체. Column 의 「Group aggregate」 가 비면 필드의 기본 집계를 읽는다 (`catalogTableStateRowSlices` — 작성한 Column 값 · `none` 이 이긴다, 필드의 금지는 작성값도 풀지 못한다). 선언 없는 표는 평가기 값 그대로 (`rows.fields` 는 의미가 선언된 schema 에만 실린다).
- Chart (C6 · 사용자 결정 12): 중앙값을 묶음 집계에 추가 (`ChartBudgetAggregate` · `CHART_BUDGET_AGGREGATES` · `statOf` · 레이어 `reduce` · 패널 · i18n). resolver 가 측정값 필드의 규칙을 `dataFieldRules` (JSON 글자 목록 — 금지 · 단위 필드 key · 예산이 못 받는 기본) 로 싣고 `resolveChartModel` 한 곳 (`chart/fieldRules.ts`) 이 격자 칸 (측정값 × 범주 × 계열, `seriesCellRows` 로 칸의 행) 에서 행이 둘 이상 접힐 때 금지 · 단위 `mixed` · `unknown` 이면 설정 오류 (`measure.aggregate.forbidden` · `measure.unit.mixed` · `measure.unit.unknown`) 로 그리지 않는다. 필드 기본 집계가 합 · 평균 · 중앙값 · 최소 · 최대면 Chart 가 `budgetAggregate` 를 안 썼을 때 그것을 쓰고, 개수 등 그 밖은 예산이 실제로 범주를 접을 때만 `measure.aggregate.unsupported` 로 거절한다. Canvas · DOM 이 같은 모델 함수를 지난다.
- 요소의 형식 (C4): 값이 필드 토큰 하나인 NumberField · LabeledValue 의 `formatOptions` 가 비면 필드의 `numberFormat` (`bindRowFormat`), 요소의 것이 override. Meter · ProgressBar · Slider 는 `value` 가 number 라 필드 토큰을 쓸 수 없어 대상이 아니다.

**구현에서 정한 것 (사후 보고)**: 거절 안내는 Chart 의 기존 설정 오류 화면 (「Check chart settings」) 과 진단 문구를 쓴다 — 패널의 「데이터에서: <필드 집계>」 표기 · 전용 안내 문구는 그리지 않는다 (번역은 별도 주제). 필드의 `align` 기본 (숫자 오른쪽) 은 빠른 연결 (Phase 5) 이 열을 만들 때 쓴다 — 지금 있는 Column 에 소급하지 않는다 (HC6). 선택지 필드의 최소 · 최대가 빼는 「없는 값」 수의 표시는 하지 않았다 (값만 보인다).

**검증**

- 단위: shared `adr341Aggregates` 9 (단위 세 상태 로컬 · 서버 · 총계 반례 · 거절 · 표시 · 선택지 최소 · 최대 · Chart 대응 · 묶음 행 로컬 · 서버), rendering `adr341FieldRules` 9 (금지 · 같은 칸 두 행 거절 · 다른 칸 한 행씩 그림 · 선언 없음 불변 · 단위 · 예산), builder `adr341AggregateCells` 3 (Canvas 묶음 행 「3.3 kg」 · 「Mixed units」 · 금지 · 합계 행) · `adr341ShownValues` 에 요소 형식 1.
- 원복 RED 7 / 7 → 판독 수리 뒤 10 / 10 (`phase4-red.txt` — 거절 전부 `undefined` · 단위 `unknown` → `single` · 필드 기본 집계 미적용 · Chart 칸 접기 검사 제거 · 예산 검사 제거 · 단위 섞임 검사 제거 · 요소 형식 미적용), 바이트 복원 확인. 처음 RED 하나는 방어가 둘이라 GREEN (거절을 평가기 쪽만 끔) — 거절 함수 전체로 바꿔 강화.
- 회귀: shared `src` 4,148 중 이 변경 밖 실패만 (`componentRulesTable.static` · `adr344HelperDefinitions` · `adr336ScheduleBaseline` · `rangeCalendarSelection.static`), rendering `chart` 2,410 통과 (`adr211Overflow` 의 「잘못된 집계」 예시를 중앙값에서 `variance` 로), builder `catalogRuntime` · `panels` · `stores` · `preview` 9,078 중 이 변경 밖 실패만 (`adr319PreviewCost` · `s2C1EnumValues` · `panelStepReading.static`). 타입 검사 · `codex:preflight` 통과. HC2 대조군 (선언 없는 10,000 행) p95 정렬 4.69 · 묶기 1.45 ms (기준선 4.49 · 1.46 — 정렬 · 묶기 코드를 건드리지 않아 대조군 잡음 안).
- live (Playwright, dev 5173 · ADR341 live 프로젝트): 단위 짝 수량 표를 Type 으로 묶으면 Canvas 묶음 행 = B 「3.3 kg」 · A 「Mixed units」, Preview DOM 도 같은 글자. Chart (금지 필드 · 같은 칸 두 행) 는 Preview 에 「Check chart settings」, 한 행을 다른 계열로 옮기면 막대를 그린다. 실행 오류 0. live 노드 · collection 은 삭제 명령으로 정리.

**Phase 4 판독 (reviewer 1 회 + 수리 검증 1 회)**: HIGH 1 — 표 상태 (정렬 · 검색 · 열 필터 · 메뉴 묶기) 가 있는 표에서 resolver 가 `fields` 를 행이 읽히기 전의 `rowSet` 에서 읽어 늘 비었다: 필드의 기본 집계 · 금지 · 단위 판정이 전부 빠지고 맨 합이 나왔다 (Preview 의 표 상태 경로 — 로컬 묶음 행 · 합계 행 · 서버 묶음 행 · 서버 총계 넷). 수리: 문서의 collection schema 에서 직접 읽는다 (`bindingFields`), 상태 있는 표 반례 2건 추가. MEDIUM 3 — (a) 작성한 Column 「None」 이 세션 쪽 `tableColumns` 에서 지워져 필드 기본 집계가 요청에 실렸다 → 「None」 을 유지하고 소비자가 거른다, (b) Chart 예산 접기가 금지 측정값도 접었다 → 예산이 범주를 접을 때 (집계 · 기타 · 창 집계) 금지는 Chart 의 Aggregate 작성과 무관하게 거절, (c) Chart 레이어 값 필드에 규칙이 안 실렸다 → resolver 가 레이어 `value` 도 싣고 범주별 행을 같은 검사로. 원복 RED 10 / 10 (`phase4-red.txt` — 새 3행: 상태 경로 schema 미적용 · 예산 금지 검사 제거 · 레이어 검사 제거), 바이트 복원 확인. 수리 검증 HIGH 0 · 닫힘. LOW deferred: 「기타」 묶음 (늘 합) 에서도 대응 없는 기본 집계를 거절해 Aggregate 선택 안내가 한 번 더 나옴 · 레이어 필드의 기본 집계가 Chart 예산 집계를 고를 수 있음 (첫 측정값이 계열이면 계열이 먼저) · 레이어 `value` 가 `#id` 참조일 때 규칙 해석은 `metric` 과 같은 방식 (확인 안 함) · 서버가 묶는 단위 짝 수량은 `unitStates` 요청 모양이 ADR-342 소유라 아직 싣지 않아 늘 「Unit unknown」 (수를 숨기는 쪽, 상한 안 전량 로드 → 로컬 판정도 ADR-342 와 함께) · 선택지 최소 · 최대의 「없는 값」 수 표시.

### Phase 5 — 닫힘 2026-12-13 (G4 — Table 읽기 · 표시 범위)

**바뀐 것** (사용자 결정 6 · 10 · 11 · 13 = 권장안)

- 선택지 정렬 (C12): `fieldOptionSortOf` 가 값 → 선택지 순위 (없는 값은 선택지 뒤 · 빈 값은 `NaN` — 정렬의 「빈 값」 자리) 와 순서 이름 (`key` — 선택지 값 목록) 을 준다. `ViewSortKey.order` 를 `viewSortOrder` 가 읽고 (`ranksOf` — 키 순서가 바뀌면 캐시된 순위를 다시 쓰지 않는다), 보기의 정렬 (`viewRowsOrder` — `viewRunSchema` 가 필드의 `order` 를 싣는다) 과 표 상태의 정렬 (`sortedRowOrder` — signature 에 순서 이름) 이 같이 쓴다. 묶음 순서 (C2): `CatalogRowGroups.orders` — 선택지 필드로 묶으면 묶음이 선택지 순서, 선택지에 없는 값 · 빈 값은 뒤.
- 후보 값 (C14): 선택지 필드의 열 필터 · 필터 바 후보 = 선택지 전부 (순서 · 라벨 · 비활성 표식, 불러온 행에 없는 선택지는 수 0, 선택지에 없는 저장값은 뒤에 그대로) — `CatalogTableFacet.ordered` 면 대화상자가 지역 정렬을 하지 않고 라벨로 보인다 · 검색한다. 선택지 필드는 서버 후보 (`server`) 를 묻지 않는다 (선택지가 후보의 전부).
- 필터 바 (C15 · 사용자 결정 11): 기본 목록 = 필터 후보 (숨김 · 감사 필드가 빠진다), 작성자가 켠 필드는 새 prop `shownFields` (ADR-320 의 확장 — 후보가 아닌 필드를 켠 것만 적는다), 끈 후보는 `hiddenFields`. 선언 없는 표는 모든 필드 그대로 (HC6). 패널 체크박스가 두 목록을 나눠 쓴다.
- 붙여넣기 · 편집 쓰기 (C19 · 사용자 결정 13): `editTableCells` 가 필드를 읽는다 — 선택지 필드는 붙인 글자를 값 → 라벨 순서로 선택지로 (`fieldOptionOfText`), 두 선택지를 가리키면 `ambiguousOption` · 없으면 `notAChoice` · 비활성이면 `inactiveOption` 으로 건너뛰고 센다, 감사 · 계산 열은 `notEditable`.
- `DataBindingRef.options` (§5.3): 「이 연결의 행은 그 필드의 선택지」 — 문서 검증 (`data:field:` id · `key` · `view` · `viewId` 와 함께 쓰지 않는다 — `OPTIONS_WITH_KEY_OR_VIEW`), `catalogBoundRows` 가 활성 선택지를 `{ value, label, tone, color }` 행 (key = value) 으로 만들어 같은 행 파이프라인에 태운다, 값 ↔ ref 변환 · 코드 보기 coverage 한 줄, Binding 패널의 「행 = 선택지 필드」 (Select · ComboBox · RadioGroup · CheckboxGroup · ListBox · TagGroup).
- 편집 칸 입력기 (C18): `catalogColumnEditorOf` — 선택지 필드 (단일 값) = Select (`binding.options` 로 선택지에 연결, 한 명령), 숫자 = NumberField, 나머지 = TextField (`tableColumnSource` — 열이 보이는 collection · 필드).
- 「Cell display」 (§5.4): 새 명령 `setTableColumnDisplay` · 읽기 `tableColumnDisplay` — 열의 칸 = 글자 · StatusLight · Badge (노드의 글자 · `variant` = 필드 토큰), Column 의 Property 탭 「칸 표시」 선택 (편집 가능 열 · 섞인 칸에는 안 낸다).
- 빠른 연결 (C20) · 상세 행 (C21): 필드의 표시 범위가 열을 정한다 — 숨김 = 열 없음, 상세에만 · 감사 = 숨은 열 (`TableColumnSpec.hidden` → `defaultHidden`, 사용자 결정 10), 등급 · 색이 있는 선택지 = StatusLight 칸 (`TableColumnSpec.display`, 사용자 결정 6). 새 상세 행의 칸은 상세에만 필드를 「라벨: {key}」 로 가진다.

**구현에서 정한 것 (사후 보고)**: 조건 종류 (`viewFieldKind` — 선택지 · 코드형의 기본 비교) 는 닫힌 종류 어휘에 걸린 패널 사용처가 30 곳 가까이라 바꾸지 않았다 — 선택지 필드의 후보 목록이 같은 일을 하고 (「다음 중 하나」 는 이미 글자 종류의 비교다), 기본 비교를 바꾸는 일은 Phase 6 의 Code 보기 · AI 와 같이 본다. 필드 피커 · 열 선택 메뉴의 숨김 필드 접힘 (C22) 은 하지 않았다 (표시만 — 동작 영향 0). 선택지 필드 선택 배열 (`array`) 의 편집 칸은 TextField 그대로.

**검증**

- 단위: shared `adr341Choices` 10 (선택지 정렬 오름 · 내림 · 순서 키 · 선언 없음 · options 행 · 선택지 없는 필드 · 묶음 순서 · 필터 바 기본), builder `adr341AggregateCells` 12 (편집 칸 입력기 셋 · Cell display 왕복 · 빠른 연결 열 · 상세 행 글자 포함), preview `adr341ChoicePaste` 2 (붙여넣기 · 후보 값).
- 원복 RED 9 / 9 (`phase5-red.txt` — 선택지 순위 무시 · options 연결 끔 · 묶음 순서 끔 · 필터 바 기본 전부 · 비활성 허용 · 후보 정렬 표식 제거 · 숫자 입력기 끔 · 상세 글자 끔 · 숨은 열 끔), 바이트 복원 확인.
- 성능 (HC2 · `phase5-bench.md`): 10,000 행 정렬 p95 control 4.56 · choice 4.60 ms, 묶기 1.42 · 1.43 ms — 선택지 팔이 대조군보다 +0.04 ms (한 프레임 16 ms 안).
- 회귀: shared `src` 4,159 중 이 변경 밖 실패만 (`componentRulesTable.static` · `adr344HelperDefinitions` · `adr336ScheduleBaseline` · `rangeCalendarSelection.static`), rendering `chart` 2,412 통과, 타입 검사 · `codex:preflight` 통과 (포맷 대상 하나가 다른 세션 파일이라 같이 정리).
- live (Playwright, dev 5173): 선택지 필드 표 (Working · Open · Done = B · A · C) 를 Preview 에서 「Status」 머리글로 정렬하면 오름차순 = Working · Open · Open · Done (글자순이면 Done · Open · Working), 내림차순은 반대, 같은 필드에 `options` 로 연결한 Select 의 항목 = Working · Open · Done. 실행 오류 0, live 노드는 삭제 명령으로 정리.

**Phase 5 판독 (reviewer 1 회 + 수리 검증 1 회)**: HIGH 0. MEDIUM 3 수리 — (a) 정렬로 이미 선택지 순서 + 방향이 정해진 묶은 열을 묶음 순서가 다시 오름차순으로 정렬했다 → 묶은 열에 정렬 항목이 있으면 `orders` 를 싣지 않는다, (b) 편집 칸 Select 의 항목에 지금 값인 비활성 선택지가 빠졌다 (사용자 결정 8 「지금 값이 비활성이면 그것도」) → 선택지 연결의 행에 비활성도 두고 `disabledKeys` 로 막는다 (지금 값은 라벨로 보이고 새로 고를 수는 없다), (c) 필터 바 토글이 한쪽 목록만 써 예전 문서의 `hiddenFields` 와 부딪쳤다 → 저장된 두 목록을 그대로 읽어 그 필드 하나만 고치고 한 `setFields` 로 쓴다. 수리 검증에서 HIGH 1 — (b) 의 수리가 RadioGroup · CheckboxGroup 에서 비활성 선택지를 새로 고를 수 있게 했다 (두 종류는 `disabledKeys` 대상이 아니다) → 선택지 연결 (`options`) 은 `disabledKeys` 를 받는 목록 (`CATALOG_DATA_DISABLED_TYPES`) 에만 둘 수 있게 문서 검증 (`OPTIONS_TYPE_UNSUPPORTED`) 과 패널 (Select · ComboBox · ListBox · TagGroup) 이 막는다, 시험 2건 · 원복 RED 확인. 닫힘 (수리 HIGH 는 시험 + RED 로 닫고 다시 판독하지 않는다 — 수리 검증 1회 상한). 원복 RED 11 / 11 (`phase5-red.txt` — 새 2행: 정렬 위 묶음 순서 · 비활성 막지 않음) + 종류 검사 1. LOW deferred: 선택지 연결 행 배열이 호출마다 새로 만들어져 행 배열 기준 캐시가 맞지 않음 (선택지 100 개 이하) · 세션 서버 보기 묶기가 `options` 바인딩을 「보기 없는 바인딩」 으로 셀 수 있음 (미확인) · Cell display 의 칸 글자에 토큰이 둘 이상이면 `variant` 가 풀리지 않음 · 채우기 손잡이가 비활성 값을 건너뛸 때 알림이 수로만 나옴 · `pagesDefaultView` 는 `options` 를 보지 않음 · 계산 필드 쓰기 거절 사유 이름이 `computed` → `notEditable` (결과 같음).

### Phase 6 — 닫힘 2026-12-13 (G5 — 가져오기 · AI 도구 · Code 보기 · live 종결)

**바뀐 것** (사용자 결정 9 = 권장안)

- OpenAPI `enum` (`schemaImport.ts` `enumOptions`): 최종 `type` 이 string · number 인 속성의 값 목록이 선택지 후보가 된다 — 값은 문서 순서 (중복은 첫 번째만 · `null` 은 값이 아니다), 라벨은 `x-enum-descriptions` → `x-enum-varnames` (값과 같으면 두지 않고, 다른 선택지의 값이거나 다른 활성 선택지의 라벨과 겹치면 겹친 선택지의 라벨만 뺀다 — 결정 13), 등급은 `suggestOptionTone` 의 제안. 열의 `options` (기본 선택) 와 후보 (`ColumnChoice.options` — 「일반 글자」 를 고르면 빠진다) 둘 다에 실려 미리보기 열 표 (`ColumnIntakeTable`) 가 「String · Choices (3)」 으로 보이고, `columnsToSchema` 가 저장 필드에 싣는다 (하위 필드는 `childFields`). 값 둘의 `Y` / `N` 은 참 · 거짓 후보가 먼저고 선택지는 그다음 후보 (기본 선택 아님). 선택지로 못 만드는 `enum` (100 초과 · 값 종류가 섞임 · 비어 있음 · 날짜 형식) 은 지금처럼 보고. 범위 · `pattern` · 길이는 보고만.
- AI 도구: `fieldMeaningOf` (`fieldMeaning.ts` — 선언한 의미 키만 그대로, 없으면 `{}`) 를 `get_collection` 의 필드에 펼치고 표의 제목 필드 (`collectionTitleFieldOf`) 를 싣는다 (선택지는 상한 100 이 응답 상한). 표 생성 spec (`tableSpec.ts`) 이 `options` (값 · 라벨 · 등급 — 값 타입 · 중복 · 라벨 겹침을 문서 검증의 함수로) · `numberFormat` (`catalogNumberFormatFits`) · `role: "identifier"` 를 선택 항목으로 받고, 선택지가 있는 필드의 샘플 행은 그 값에서 고른다 (숫자는 숫자로) — 생성기가 곧 검증기. AI 의 쓰기 길 (`propose_data_change`) 은 Phase 1 의 zod 가 이미 받는다.
- Code 보기: 필드 정의는 `fields` 목록에 그대로 나가고 (Phase 1), 선택지에 연결한 목록 (`binding.options`) 은 그 필드의 선택지를 `[{value, label, tone, color, inactive}, …]` 배열 리터럴로 쓰고 `item.value` 가 키 · `item.label` 이 이름, 비활성은 `isDisabled={item.inactive}`.
- HC1: 정의를 읽고 쓰고 보이는 쪽 열 파일이 AI 서비스를 import 하지 않는다 (정적 게이트 `adr341NoAi.static`). 게이트 `adr341OneMeaning.static` 의 저장값 목록에 `tableSpec.ts` 를 더했다 (새 테이블의 값을 쓰는 파일).
- 규칙 문서: `data-interaction.md` §4 한 항목 (크기 상한에 맞춰 Pages 항목의 상세를 reference 로 옮김) · `collection-store.md` 「필드 의미 정의」 · 로컬 메모리.

**검증**

- 단위: builder `adr341EnumImport` 17 (3.0 · 3.1 — 글자 · 숫자 · `Y` / `N` · null · 라벨 · 겹침 · 100 / 101 · 섞인 값 · 날짜 형식 열과 하위 필드 · 범위 · pattern 보고), `adr341AiMeaning` 15 (get_collection 의 정의 · 선언 없는 키 0 · 100 선택지 · spec 의 샘플 행 · 스키마 변환이 문서 검증을 통과 · 거절 10), preview `adr341CodeViewOptions` 1, shared `adr341NoAi.static` 10, 기존 `schemaImport` 두 기대값 (참 · 거짓 후보 뒤에 선택지 후보).
- 원복 RED 15 / 15 (`phase6-red.txt` — 선택지 기본 선택 끔 · 100 초과도 선택지 · 겹치는 라벨 유지 · varnames 우선 · 저장에서 options 누락 · 후보 선택이 안 먹음 · get_collection 정의 누락 · 읽기 함수가 선택지 누락 · spec 샘플이 선택지 무시 · 숫자 선택지를 글자로 · Code 보기 선택지 행 끔 · 비활성 항목 활성 · 날짜 형식 `enum` 이 선택지 · spec `numberFormat` 이 문서보다 넓음 · 라벨을 전부 지움), 바이트 복원 확인.
- 회귀: builder `src/builder` · `src/services` · `src/preview` 11,574 중 이 변경 밖 실패 4 (`adr319PreviewCost` · `s2C1EnumValues` · `actionIcons.static` · `panelStepReading.static`), shared `collections` · `codeView` 통과, 타입 검사 · `codex:preflight` · `docs:stale-symbols` 통과. 어휘 게이트 (`sharedActionVocabulary.static`) 가 Phase 5 의 「칸 표시」 글자 (「글자」 — 다른 곳은 「텍스트」) 를 잡아 「텍스트」 로 고쳤다.
- live: 본문 「Live Exercise」 (가져오기 미리보기 · 저장된 선택지 · Table · GridList 의 Canvas · Preview 라벨 · 라벨 · 순서 수정 전파 · 요소 형식 override 와 지움 · 실행 오류 0).

**Phase 6 판독 (reviewer 1 회 + 수리 검증 1 회)**: HIGH 1 수리 — 날짜 형식 (`format: date` · `date-time` · `time`) 의 글자 `enum` 에 선택지가 붙어 문서 검증 (`FIELD_OPTIONS_TYPE_MISMATCH`) 이 표 생성 전체를 거절 (하위 필드는 미리보기에 고를 칸이 없다) → 최종 `type` 이 string 일 때만 선택지 후보 · `Y` / `N` 후보 (보고 유지). MEDIUM 1 수리 — AI spec 의 `numberFormat` 이 문서 검증보다 넓어 통과한 spec 이 저장에서 거절 → `superRefine` 이 같은 판정 함수 호출. LOW 수리 — 겹치는 라벨 하나가 모든 라벨을 지웠다 → 겹친 선택지만. 수리 검증: HIGH 0 · MEDIUM 0 (OpenAPI 3.0 · 3.1 의 type 배열 · nested · array items 30 입력을 문서 검증에 통과시켜 거절 0). 수리 검증 중에 원복 RED 를 돌려 판독 중인 파일이 잠깐 바뀌었으나 결과는 수리 후 파일 기준이다 (RED 스크립트는 바이트 복원).

**LOW deferred (production 재현 없음)**: email · url format 과 선택지의 동시 선언이 경로마다 다르다 (문서 검증은 허용 · AI spec 은 금지 · 미리보기는 후보를 다시 고르면 format 이 빠진다). 선택지의 「누락 값 수」 표시 · 조건 종류 (선택지 · 코드형의 기본 비교) · 필드 피커의 숨김 필드 접힘 (C22) · 서버가 묶은 집계의 `unitStates` 요청 모양 (ADR-342) · Chart 의 거절 전용 안내 문구. G5 의 「한 화면에 다섯 곳 동시 대조」 는 Phase 별 live 로 나눠 본 것으로 갈음했다 (본문 Live Exercise 의 「확인하지 못한 것」).
