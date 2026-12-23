# Composition의 데이터 온톨로지 적용 점검

2026-12-14 · 기준 커밋 `389a5bb686` · ADR-341·342·343 및 공용 데이터 소비 경로 · 외부 1차 자료와 로컬 실행 대조

## 2026-12-24 재현 조건

[ADR-351](../../adr/completed/351-hierarchy-relation-kind-declared-on-collection.md) 이후 부모 열은 자기 테이블의 키를 참조하고, 계층 이름과 종류 및 자식 유무 필드는 [열의 계층 선언](../../../packages/shared/src/collections/hierarchy.ts)에 둔다. [재현 스크립트](data-ontology-2026-12/probe.mjs)는 이 선언을 확인한 뒤 바인딩에서 부모 열을 지정한다. 예전 스크립트는 표만 검증하고 행을 직접 읽어서, 문서에 저장할 수 없는 `fieldMap.hasChildren`과 선언 없는 부모 열도 통과했다.

`975e6a6612`의 코드로 두 스크립트를 실행했을 때 상위 결과 10개는 모두 같았다. 반면 [12월 14일 저장본](data-ontology-2026-12/output.json)과 비교하면 8개가 달랐다. 예를 들어 지연 조회한 하위 행 S의 잔여·등급·관련 건수는 저장본에서 모두 미정의였고, 재실행에서는 전체 조회와 같은 `15 · warn · 2`였다. `alignedMarch`는 저장본 이후에 추가한 대조군이다. 원래 JSON은 당시 결함의 증거로 유지한다.

이 비교는 합성 입력으로 공용 행 계산을 호출한다. Builder 문서 전체 로드, 브라우저와 실서버 검증은 포함하지 않았다. 아래 본문의 코드 줄 번호는 12월 14일의 기준 커밋에 대응한다. 후속 결정은 [ADR-347](../../adr/completed/347-reference-key-uniqueness-limit-unit-compatibility.md)의 단위·키 검증, [ADR-350](../../adr/completed/350-data-check-view-project-wide-violations-unverified.md)의 데이터 점검, [ADR-351](../../adr/completed/351-hierarchy-relation-kind-declared-on-collection.md)의 계층 선언에 있다.

## 2026-12-16 후속 점검

아래 본문과 [저장 출력](./data-ontology-2026-12/output.json)은 12월 14일 당시의 관측 기록이다. 12월 16일에 보완한 [재현 코드](./data-ontology-2026-12/probe.mjs)는 고정 단위 충돌로 검증이 중단되지 않도록 예상한 거절 코드만 수집하며, 목록과 집계의 기준일을 맞춘 경우도 비교한다.

- 혼합·누락 단위와 집계 금지는 합계를 비운다. 주의 기준 로딩 중에는 등급이 비고 기준 행을 받은 부분 응답은 주의로 판정한다. 전체·지연 조회는 원본만 주면 15·주의·2, 서버가 값을 주면 8·조치·9로 일치한다.
- 중복 키는 양쪽 부모에 귀속하지 않는다. kg과 L의 고정 단위 충돌은 작성 시 거절한다. API 응답에서 중복을 발견하지 못했다는 사실만으로 서버 전체의 유일성을 보장하지 않는다.
- 순환이 있는 두 입력 순서 모두 잎 합계가 비고 정상 대조군은 7이다. 연결한 보기는 계층을 구성할 행을 정한다. 표 필터는 그 계층을 보존하며 일치한 행만 더한다. 부모만 남긴 예의 85와 0은 이 범위 차이로 유지된다.
- 기본 기간 집계는 현재 기준이다. 3월 목록과 현재 집계는 1/0이며, 같은 3월 기준일을 지정하면 1/1이다. 상위 행의 날짜 필드를 기준으로 지정할 수도 있다. 화면에서 날짜를 선택하는 것만으로 다른 집계의 기준일을 바꾸지는 않는다.

## 결론

세 ADR로 업무 객체의 속성, 계층, 기간이 있는 관계, 파생 값을 기존 컬렉션 안에서 표현하고 읽을 수 있다. 가장 큰 위험은 사용자가 한 번 정의한 의미가 집계와 조회 방식에 따라 달라지는 것이다. 먼저 그 차이를 없애고, 다음으로 프로젝트 전역에서 같은 업무 개념과 동작을 다시 쓸 수 있게 하는 편이 효과적이다.

[ADR-341의 원칙](../../adr/completed/341-data-field-semantics-title-choice-format.md#L141)을 유지했다. 폐쇄망에서 AI 없이 작동하고, [비개발자가 데이터 패널의 업무 용어로 설정](../../adr/completed/341-data-field-semantics-title-choice-format.md#L150)하며, 문서의 `CollectionEntry`와 `CatalogDataField`가 정의를 소유한다. 아래 표준은 비교 기준으로 사용했다. 특정 표준의 구현이나 인증을 평가한 결과는 아니다.

### 점검 요약

- **우선 수정** — 관련 행 합계가 단위와 집계 금지를 무시한다. 경고 기준을 읽지 못하면 정상으로 판정한다. 전체 조회와 지연 조회에서 같은 행의 파생 값과 서버 값 우선순위가 달라진다.
- **설계 보완** — 참조 키의 유일성, 단위 호환성, 계층 순환, 필터 적용 범위, 과거 기준일 조회에 대한 보완이 필요하다.
- **확장 방향** — 여러 컬렉션이 업무 용어와 속성을 공유하고, 관계의 제약과 객체별 동작을 한 번 정의해 재사용할 수 있도록 한다. 데이터 출처를 표시하고, 가져오기 단계에서 로컬 규칙으로 관계 후보를 제안한다.

## 현행 설계의 강점과 빈틈

| 대상                                                                                         | 현재 되는 일                                                                                                               | 다음에 보완할 점                                                                        |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [341 · 속성](../../../packages/shared/src/catalog/document/types.ts#L1894)                   | 표시 이름과 행 키 구분, 선택지의 저장값·라벨·순서·등급, 수량 단위, 집계 금지, 감사 열, 제목 필드                           | 같은 업무 개념이 다른 컬렉션에 나타날 때 정의를 공유하는 방법, 단위의 종류와 호환성     |
| [342 · 계층](../../../packages/shared/src/catalog/runtime/catalogTableController.ts#L492)    | 한 표의 여러 계층 전환, 잎·최상위·전체 합계, 지연 조회, 서버 합계와 단위 증명                                              | 계층의 업무적 의미와 유효성을 공유하는 방법, 필터와 조회 방식이 달라져도 같은 계산 결과 |
| [343 · 관계](../../adr/completed/343-relation-read-reverse-list-period-rollup-limit.md#L219) | 단일 참조와 역방향 목록, 중간 컬렉션을 통한 다대다 표현, 기간, 집계, 한계 등급, 파생 필드 순환 거절                        | 참조 유일성, 관계의 허용 개수, 기준일과 출처, 불완전한 데이터의 판정                    |
| [기존 실행과 저장](../../../packages/shared/src/catalog/document/types.ts#L1685)             | 화면 이벤트, API 호출, 행 추가·수정, [일괄 저장과 충돌 검사](../../../packages/shared/src/catalog/document/types.ts#L2125) | 특정 업무 객체의 허용 동작, 조건, 거절 이유, 결과를 여러 화면에서 공유하는 계약         |

## 먼저 고칠 세 가지

공용 `catalogBoundRows`에 합성 데이터를 넣어 재현했다. 제시한 입력은 `validateCatalogEntry`와 `derivedFieldProblem`을 통과했다. 아래 출력은 바인딩된 행의 값이다. 화면 렌더링 결과를 의미하지 않는다.

### 1. 관련 행을 집계할 때 단위와 금지 규칙이 사라진다

창고 W1에 입고 두 건을 연결했다. [공용 집계 판정](../../../packages/shared/src/collections/fieldMeaning.ts#L439)과 관련 행 합계를 같은 입력으로 비교했다.

| 입력                              | 공용 판정      | 관련 행 합계 |
| --------------------------------- | -------------- | ------------ |
| 2 kg + 3 kg                       | 허용           | 5            |
| 2 kg + 3 L                        | `mixedUnits`   | **5**        |
| 2 kg + 3, 두 번째 단위 공란       | `unknownUnits` | **5**        |
| 2 kg + 3 kg, 필드가 집계를 금지함 | `forbidden`    | **5**        |

[341 결정 1](../../adr/completed/341-data-field-semantics-title-choice-format.md#L214)과 [단위별 집계 규칙](../../adr/completed/341-data-field-semantics-title-choice-format.md#L272)은 이 세 제약을 우선한다. [일반 집계](../../../packages/shared/src/catalog/runtime/aggregateCell.ts#L44)는 이를 확인한다. [평가용 필드 변환](../../../packages/shared/src/collections/view/evaluate.ts#L185)이 단위·집계·역할을 전달하지 않고, [관련 행 집계](../../../packages/shared/src/collections/rollupCells.ts#L196)가 거절 판정을 거치지 않고 집계를 계산한다. [설정 패널](../../../apps/builder/src/builder/panels/datatable/grid/fieldLimit.ts#L140)과 [Code 보기 생성기](../../../packages/shared/src/codeView/generate.ts#L2708)도 함께 검토할 대상이다.

**권고** — 관계·기간·조건을 적용한 후 남은 행에 기존 집계 판정을 적용한다. 거절 시 숫자 대신 사유를 제공하며, 허용한 수량은 결과 단위까지 보존한다. 개수와 선택지 순서에 따른 최소·최대 등 기존 예외도 유지한다.

### 2. 아직 읽지 못한 주의 기준을 단계 미설정으로 해석한다

사용량 90, 상한 100, 별도 정책 표의 주의 기준 80을 사용했다. 전체 응답은 `warn`, 응답 완료 후 대상 없음은 `unknown`이었다. **로딩 중과 부분 응답은 모두 `normal`**이었다. 부분 응답에 기준 80인 행을 넣어도 같았다.

[세션은 조회가 완료되지 않았음을 표시](../../../packages/shared/src/catalog/runtime/catalogPreviewSession.ts#L3726)한다. [한계 읽기](../../../packages/shared/src/collections/limitCells.ts#L175)는 해당 경로를 `undefined`로 전달한다. [한계 판정](../../../packages/shared/src/collections/limitLevel.ts#L79)은 빈 주의·조치 단계가 설정되지 않은 것으로 처리한다. [343 결정 8](../../adr/completed/343-relation-read-reverse-list-period-rollup-limit.md#L308)이 정한 의도적 빈값과 미수신 상태가 이 지점에서 합쳐진다.

**권고** — 사용자가 단계를 지정하지 않았거나 전체 조회 결과가 의도적으로 공란인 경우는 현행을 유지한다. 지정한 참조가 미수신이면 로딩 또는 확인 불가로 전달하고, 등급·부모의 최고 등급·Meter가 같은 판단을 읽게 한다. 남아 있는 데이터로 독립적으로 확정할 수 있는 초과 판정은 별도 검증한다.

### 3. 전체 조회와 지연 조회의 파생 값이 다르다

창고 W와 하위 구역 S의 사용량을 85, 상한을 100, 주의 단계를 80%로 두었다. 포장 목록은 완전한 상태이며 W에 1건, S에 2건이 있다. 숫자 9와 조치 등급은 출처 우선순위를 구분하기 위해 일부러 다른 서버 값으로 넣었다.

| S에 주어진 응답          | 전체 조회의 잔여·등급·건수 | 지연 조회의 잔여·등급·건수 |
| ------------------------ | -------------------------- | -------------------------- |
| 원본 필드만 있음         | 15 · 주의 · 2              | **세 값 모두 미정의**      |
| 서버가 8 · 조치 · 9도 줌 | **15 · 주의** · 9          | **8 · 조치** · 9           |

두 경우 모두 부모 W는 15 · 주의 · 1로 일치했다. [342 결정](../../adr/completed/342-hierarchy-totals-lazy-children-spring-query-presets.md#L234)은 자식에도 파생 셀을 요구한다. [343의 기존 후속 기록](../../adr/design/343-relation-read-reverse-list-period-rollup-limit-breakdown.md#L577)에 이 미완료 사항이 남아 있다.

[기본 행](../../../packages/shared/src/catalog/runtime/dataBinding.ts#L552)은 집계·한계 파생을 계산한다. [지연 자식](../../../packages/shared/src/catalog/runtime/dataBinding.ts#L1924)은 [별도 도착 행 처리](../../../packages/shared/src/catalog/runtime/dataBinding.ts#L606)에서 참조와 수식만 거친다. [관련 행 집계](../../../packages/shared/src/collections/rollupCells.ts#L230)는 서버가 준 값을 유지하고 [한계 파생](../../../packages/shared/src/collections/limitCells.ts#L297)은 다시 계산한다.

**권고** — 전체·지연 행이 같은 계산 경로를 쓰게 하고, 파생 필드별 서버 값 우선 정책과 출처 표시를 일치시킨다. 미제공, 명시적 `null`, 숫자 0을 나눠 확인한다. 고정 행과 서버 그룹 행은 같은 처리 함수를 쓰므로 회귀 검증에 포함한다. 이 두 경우의 실제 출력은 미검증이다.

## 추가로 확인한 다섯 가지 설계 공백

현재 계약을 따르는 사례와 정책을 명확히 정해야 하는 사례가 섞여 있다. 모두 동일한 구현 오류로 분류하지 않았다.

| 주제                        | 관찰한 결과와 근거                                                                                                                                                                                                                                                                                                                                                                                                                                 | 권고와 검증 기준                                                                                                                                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **참조 대상 유일성**        | W1·W2의 ID는 다르고 `code=A`가 같다. 입고 2·3이 A를 참조하면 두 입고의 정방향 대상은 모두 W1, 역방향 합계는 W1=5, W2=5다. 누락 0, 기본 ID 중복 0, 코드 자체를 키로 검사하면 중복 1이다. [첫 행 우선은 기존 결정](../../adr/completed/338-reference-field-path-read.md#L185)이다. [선택기](../../../apps/builder/src/builder/panels/datatable/grid/ColumnEditorPopover.tsx#L1415)는 ID가 있는 모든 필드를 허용하고 `id` 또는 첫 열을 기본 선택한다. | **우선 보완**. 컬렉션의 선언 키를 기본 제안한다. 다른 키는 유일성 근거를 요구한다. 실제 중복이면 모호함으로 표시하고 단일 대상 귀속을 보류한다. 일부만 로드했을 때는 서버가 유일성을 보장하는지와 표본에서 중복이 없다는 사실을 구분한다. |
| **단위 호환성**             | 90 kg을 100 kg과 비교하면 정상·잔여 10이다. 상한 필드 단위를 100 L로 바꿔도 동일하다. [한계 필드 후보](../../../apps/builder/src/builder/panels/datatable/grid/fieldLimit.ts#L31)와 [판정](../../../packages/shared/src/collections/limitCells.ts#L186)은 이 두 수치의 단위 호환성을 확인하지 않는다.                                                                                                                                              | **우선 보완**. 고정된 상충 단위는 작성 시 거절한다. 행별 단위는 계산 시 검사한다. kg과 g도 변환 근거가 있어야 비교한다. 단위 환산 자체는 기존 서버 책임을 유지한다.                                                                       |
| **계층 순환**               | A의 부모 B, B의 부모 A, 각 값 2와 7. 입력 순서만 반대로 하면 잎 합계가 7에서 2로 변한다. 정상 A→B 대조군은 둘 다 7이다. [표시용 순환 해제](../../../packages/shared/src/collections/resolveCollectionItems.ts#L569)가 만든 구조를 [집계도 사용](../../../packages/shared/src/catalog/runtime/dataBinding.ts#L1711)한다.                                                                                                                            | 순환 경로를 노출하고 해당 구조에 의존하는 잎·최상위 합계 확정을 보류한다. 행을 계속 보여주는 [기존 정책](../../adr/completed/342-hierarchy-totals-lazy-children-spring-query-presets.md#L244)은 유지할 수 있다.                           |
| **필터가 정하는 계층 범위** | 부모 A=85, 자식 B=7에서 `id=A` 조건을 [바인딩 보기](../../../packages/shared/src/catalog/runtime/dataBinding.ts#L689)에 걸면 A만 보이고 잎 합계 85다. [Table 필터](../../../packages/shared/src/catalog/runtime/dataBinding.ts#L1666)에 걸면 A만 보이고 0이다. `id=B`의 잎 합계는 양쪽 7이다.                                                                                                                                                      | 바인딩 보기를 독립 집합으로 해석하는 경우 이 차이는 가능하다. [342의 원본 계층](../../adr/completed/342-hierarchy-totals-lazy-children-spring-query-presets.md#L192)이 컬렉션인지 보기 결과인지 명시하고, 로컬·서버의 판정을 대조한다.    |
| **시점 일관성**             | 1월 1일부터 7월 1일 전까지 유효한 계약을 12월 14일에 조회했다. 3월 1일을 선택한 목록은 1건, `rollup.period`는 현재 유효한 0건이다. 둘 다 3월 기준이면 1/1, 12월이면 0/0이다. [필드는 화면 변수와 독립](../../adr/completed/343-relation-read-reverse-list-period-rollup-limit.md#L268)이라는 의도된 제약이다.                                                                                                                                      | ‘현재 유효’와 ‘선택일 기준’을 표시한다. 과거 시점의 요약이 필요하면 조회 단위에서 목록과 요약의 기준일·시간대·종료일 포함 규칙을 함께 정한다.                                                                                             |

## 외부 기준을 적용한 개선 방향

### 1. 객체의 식별자와 속성의 의미를 분리해 공유한다

[Foundry 객체 식별](https://www.palantir.com/docs/foundry/functions/object-identifiers)은 객체 종류와 기본 키를 함께 다룬다. [PostgreSQL 참조 무결성](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK)은 참조 대상 키의 유일성을 요구한다. 이를 기준으로 Composition에서는 `컬렉션 ID + 안정적인 행 키`를 업무 객체 식별에 사용하고 제목·선택값·화면 순번은 따로 취급하는 것이 좋다. 기존 [행 키 대체 순서](../../../packages/shared/src/catalog/document/types.ts#L2093)는 단순 목록 표시 용도로 유지할 수 있다.

[산업 디지털 트윈 AAS의 semanticId](https://industrialdigitaltwin.io/aas-specifications/IDTA-01001/v3.1/spec-metamodel/common.html), [Foundry 공용 속성](https://www.palantir.com/docs/foundry/object-link-types/shared-property-overview), [공용 값 유형](https://www.palantir.com/docs/foundry/object-link-types/value-types-overview)은 같은 업무 개념을 여러 모델에서 식별하고 재사용하는 근거를 제공한다. [SKOS](https://www.w3.org/TR/skos-reference/#notations)에서는 코드와 사람이 읽는 이름을 구분한다. [QUDT](https://www.qudt.org/)는 측정량의 종류와 단위를 구분한다.

- 입고표의 `WEIGHT`와 재고표의 `mass_kg`가 모두 총중량이라면 같은 정의를 연결한다. 숫자형·kg가 같아도 순중량은 다른 정의로 둔다.
- 상태 코드는 코드 체계와 함께 식별한다. 서로 다른 시스템의 `A`가 자동으로 같은 상태가 되면 안 된다.
- 기존 데이터 패널에 ‘기존 정의 사용’과 ‘사용 중인 곳’을 제공한다. 공용 정의 변경 전 영향을 받는 표·필터·차트·동작을 보여 준다. 정의의 ID와 버전, 출처, 허용값과 단위는 공유하고 화면별 라벨·표시 형식만 재정의하도록 한다.

### 2. 관계가 뜻하는 업무 규칙을 명시하고 검사한다

[Foundry 관계 모델](https://www.palantir.com/docs/foundry/ontology/ontology-structural-guidance)은 날짜·역할 등이 붙는 관계를 독립된 객체로 표현한다. [Azure Digital Twins 모델](https://learn.microsoft.com/en-us/azure/digital-twins/concepts-models)은 관계의 대상 유형과 관계 자체의 속성을 구분한다. Azure 문서에도 관계 개수 제약의 미지원이 명시돼 있으므로 선언과 실제 검증을 별도로 확인해야 한다.

현재 중간 컬렉션 방식은 적합하다. 예를 들어 `상품 → 보관 이력 → 창고`에서 보관 이력에 수량과 기간을 둔다. 여기에 양 끝의 역할, 허용 개수, 필수 여부, 기간 중복 허용 여부를 선언할 수 있으면 된다. 하나의 상품이 여러 창고에 있을 수 있는 경우와 한 보관함의 상위 구역이 하나여야 하는 경우를 구분한다.

분류상의 상하 관계, 물리적인 포함 관계, 조직의 소속 관계는 서로 다른 의미다. 현재 [계층 후보](../../../packages/shared/src/catalog/runtime/catalogTableController.ts#L492)는 Table에 있고 [역방향 후보](../../../packages/shared/src/collections/relatedCollections.ts#L45)는 자기 컬렉션을 제외한다. 계층에 업무 이름과 관계 종류를 두고 Table과 Tree가 공유하게 하되, 화면이 고르는 합계 범위는 [342 결정](../../adr/completed/342-hierarchy-totals-lazy-children-spring-query-presets.md#L193)을 유지한다.

[W3C SHACL](https://www.w3.org/TR/shacl/#validation-report)의 검사 결과 구조를 참고해 ‘데이터 점검’에서 객체·필드·문제 값·사유·영향·수정 위치를 한 줄로 연결한다. 정상, 위반, 미확인을 나누고 중복·순환·단위 불일치는 표본에서도 발견할 수 있지만 전체 유일성이나 기간 중복 없음의 확정은 데이터 범위가 충분할 때만 한다.

### 3. 업무 동작을 한 번 정의하고 여러 화면에서 호출한다

[Foundry의 실행 조건](https://www.palantir.com/docs/foundry/action-types/submission-criteria)은 동작에 대상·입력·실행 가능 조건과 거절 이유를 연결한다. Composition의 [InteractionEntry](../../../packages/shared/src/catalog/document/types.ts#L1685)는 노드가 소유하고, [CollectionEntry](../../../packages/shared/src/catalog/document/types.ts#L2083)는 현재 조회·저장 설정까지 보유한다. [ADR-341의 후속 방향](../../adr/completed/341-data-field-semantics-title-choice-format.md#L339)이 이 차이를 이미 짚었다.

예를 들어 ‘출고 확정’에 대상 주문, 필수 입력, 허용 상태, 확인 문구, 실행할 API, 실패 이유, 갱신할 데이터를 정의한다. 행 메뉴, 여러 행을 선택한 ActionBar, 상세 페이지 버튼은 이 정의를 호출한다. 대상이 섞여 있을 때 일부만 가능한지, 일부 성공 후 무엇을 다시 읽을지 명확히 정한다. [OWASP 권고](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)에 따라 빌더가 사전 안내를 하고 서버가 요청마다 권한과 최신 상태를 확인한다. 화면의 비활성 표시와 서버의 최종 판정을 분리한다.

### 4. ‘이 값은 왜 이렇게 나왔는가’를 설명할 수 있게 한다

[GS1 EPCIS ObjectEvent](https://ref.gs1.org/epcis/ObjectEvent)는 업무 사건의 발생 시각과 저장소 기록 시각, 정정 정보를 분리한다. [W3C PROV-O](https://www.w3.org/TR/prov-o/)는 활동과 그 결과물, 출처의 연결을 표현한다. 현재 `periods`와 `role: audit`, [파생값 참고 표지](../../../packages/shared/src/catalog/document/types.ts#L1927)는 각각 유효기간, 감사 필드, 계산값 표시를 담당한다.

수량이나 등급 셀의 ‘계산 근거’에서 서버 제공값인지 로컬 계산인지, 대상 관계·사용한 단위·조회 기준일·완전성·제외 건수와 사유를 볼 수 있게 한다. 계산 식과 조회 메타데이터를 활용하고, 원본 이력과 변경 주체의 보증은 서버에 둔다. 조회 대상이 많을 때는 상세 근거를 요청 시점에 읽고, 접근 가능한 범위만 보여 준다.

### 5. 가져오기 제안과 자동 추론의 범위를 정한다

[OpenAPI enum 가져오기](../../../apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts#L203)는 이미 선택지 후보를 만든다. 다음 단계는 [341에서 미룬 규칙](../../adr/completed/341-data-field-semantics-title-choice-format.md#L336)을 데이터 점검과 연결하는 것이다. `WAREHOUSE_ID`는 대상 후보와 일치율·중복·누락을, `STATUS_CD`와 `STATUS_NM`은 값과 이름의 일관성을 먼저 보여 준다. 여러 후보가 나오면 작성자가 정하고, 확인 전에는 자료를 자동 연결하지 않는다. 폐쇄망에서 로컬 규칙만으로 가능하다.

[OWL 2의 추론](https://www.w3.org/TR/owl2-primer/)과 코드명 기반 후보 제안은 목적이 다르다. ‘창고의 상위 조직’이나 ‘현재 유효한 관계’처럼 명시한 관계에서 정해진 결과를 파생하는 범위부터 확장한다. 외부 온톨로지 교환이나 별도 공리 기반 추론이 실제 요구가 될 때 RDF·OWL 연동의 비용을 재평가하는 것이 합리적이다.

## 권장 순서와 통과 기준

1. **계산 신뢰성** — 단위 혼합·누락·집계 금지를 관련 행에도 적용하고, 참조가 미완료인 상태에서 정상 등급을 확정하지 않는다. 전체·지연 조회에서 값과 출처가 같아야 한다.
2. **업무 객체와 관계 검증** — 유일한 키, 허용 개수, 단위 호환성, 계층 순환, 조회 기준을 공통으로 점검한다. 원본 행 순서가 결과를 바꾸면 진단을 보여 준다.
3. **공유 정의와 재사용** — 동일 업무 용어를 두 컬렉션에 연결하고 정의를 바꿨을 때, 영향을 받는 표·차트·필터를 확인할 수 있어야 한다. 공용 관계의 의미와 화면별 합계 설정은 독립적으로 유지한다.
4. **업무 동작과 이력** — 동일한 주문과 상태에서 행 메뉴와 상세 버튼이 같은 허용 여부·거절 사유를 보여야 한다. 변경 도중 서버 상태가 바뀌면 거절 결과를 보여 주고 갱신한다. 필요한 범위에서 규칙 기반 가져오기를 추가한다.

위 순서는 조사 결과에 따른 제안이며, 적용 범위와 일정은 미정이다.

## 확인 범위와 재현

- `@composition/shared` 관련 Vitest 14개 파일 182건 통과, `@composition/builder` 관련 Vitest 13개 파일 97건 통과. 기존 테스트는 정상 경로와 일부 예외를 확인한다. [합성 입력과 실행 절차](./data-ontology-2026-12/probe.mjs)는 이후 보완했고 [최초 실행 출력](./data-ontology-2026-12/output.json)은 보존했다.
- 저장소 루트에서 아래 명령으로 합성 데이터를 다시 실행할 수 있다. 진단 스크립트는 관측값을 출력한다. 저장된 JSON은 기준 커밋에서 관찰한 결과로, 오류 사례도 포함한다.

```sh
pnpm -F @composition/rendering exec tsx "$PWD/docs/explanation/research/data-ontology-2026-12/probe.mjs"
```

- `child`와 `suppliedValues`의 행 배열은 순서대로 ID, 사용량, 잔여, 등급, 관련 건수다. `(undefined)`는 값이 없었다는 뜻이다. `whereOnlyParent`와 `whereOnlyChild`는 같은 조건을 넣은 위치만 다르다.
- 지연 조회와 부분 응답은 [실제 세션의 전달 형태](../../../packages/shared/src/catalog/runtime/catalogPreviewSession.ts#L5204)를 구성해 공용 함수에 넣었다. 실서버의 요청·응답, 실제 브라우저의 Builder·Preview·Publish 화면과 접근성, 대규모 성능은 검증하지 않았다. 기존 테스트의 모의 응답과 이번 합성 데이터 결과를 실서비스 결과로 해석하면 안 된다.

### 관련 테스트 실행 명령

저장소 루트에서 패키지별로 실행한다.

```sh
pnpm -F @composition/shared exec vitest run \
  adr341Aggregates.test.ts \
  adr341FieldMeaning.test.ts \
  adr341FieldMeaningContract.test.ts \
  adr342TreeAggregate.test.ts \
  adr342ServedTree.test.ts \
  adr342TreeBy.test.ts \
  adr343Rollup.test.ts \
  adr343Limit.test.ts \
  adr343LimitLevel.test.ts \
  adr343LimitElements.test.ts \
  adr343PeriodRun.test.ts \
  adr343Period.test.ts \
  adr343LimitDependencies.test.ts \
  adr343RowBatch.test.ts

pnpm -F @composition/builder exec vitest run \
  adr341EnumImport.test.ts \
  adr341CodeViewData.test.ts \
  adr341CodeViewOptions.test.tsx \
  adr342Baseline.test.tsx \
  adr342TreeServed.test.tsx \
  adr343Phase2Related.test.ts \
  adr343Phase3Period.test.ts \
  adr343Phase4Rollup.test.ts \
  adr343Phase5Panel.test.ts \
  adr343Phase5Elements.test.ts \
  adr343Phase5Marks.test.ts \
  adr343CodeView.test.tsx \
  adr343ReferenceMarkDom.test.tsx
```
