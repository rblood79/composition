# ADR-341 design breakdown — 데이터 필드 의미 정의

> 본문: [ADR-341](../341-data-field-semantics-title-choice-format.md). 이 문서는 구현 상세다 — 소비자 목록 · 정의 · 저장형 · Phase · 검증. 줄 번호는 2026-12-12 HEAD `e0254b4ad8` 기준이고 Phase 0 에서 다시 맞춘다. 경로는 따로 적지 않으면 `packages/shared/src/` 기준이다.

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

(Phase 를 실행하며 채운다 — 확인한 사실 · 구현에서 정한 것 · 규모.)
