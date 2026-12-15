---
description: catalog 컴포넌트별 부품 노드 · 소유 축 · 노드 트리 구현 사실 (ADR-251 이후) — D3 경계 판정 정본은 ssot-hierarchy.md, 이 파일은 catalog · catalogRuntime · Canvas catalog 작업 시 자동 로드되는 참조표
paths:
  - "packages/shared/src/catalog/bindings/*.ts*"
  - "packages/shared/src/catalog/rule/*.ts*"
  - "packages/shared/src/catalog/generated/**"
  - "packages/shared/src/catalog/nesting/*.ts*"
  - "packages/shared/src/catalog/runtime/*.ts*"
  - "packages/shared/src/catalog/resolution/*.ts*"
  - "packages/shared/src/catalog/document/*[Oo]rigin*.ts"
  - "packages/shared/src/catalog/document/*[Tt]emplate*.ts"
  - "packages/shared/src/catalog/document/*[Pp]art*.ts"
  - "packages/shared/src/catalog/document/generated/**"
  - "packages/shared/src/catalog/commands/*[Oo]rigin*.ts"
  - "packages/shared/src/catalog/commands/materialize.ts"
  - "packages/shared/src/catalog/commands/structure.ts"
  - "apps/builder/src/builder/catalogRuntime/*.ts*"
  - "apps/builder/src/builder/workspace/canvas/catalog/*.ts*"
---

- **열린 대화상자 부품 (ADR-332)**. Gantt·EventCalendar 편집기, 표 열·행 메뉴와 열 필터, 셀 편집기, FilterBar의 필드·조건은 Library template에 둔다. DOM 제어는 record의 값·이벤트·표시 여부를 전달하고 Canvas는 같은 원본에 현재 대상의 값을 투영한다. 반복 항목은 한 원본을 안정적인 행 키로 구분한다. Cascader의 하위 단계 컨테이너와 RAC context·드래그·가상화는 실행 구조로 유지한다.
- **원본 부품 판정은 되돌린 id로 한다**. record의 `sourceId`를 template id 글자와 직접 비교하지 않는다 — 잠금 해제한 원본의 record는 사본 id(`project:node:…`)를 갖는다. `catalogPartSource`·`catalogOwnedPartSource`로 되돌린 id를 비교한다. 필드 Label 부품의 DOM record에는 `ruleId`가 없으니 `bindingId`(`label`·`text`)로 고른다. 고정 부품(`fixedPart`)은 행 항목도(`catalogRowItemGroups`), Code 보기의 위치·slot 채움도(`codeViewRuntimePart`) 아니다. 루트 slot 채움에도 같은 판정을 적용한다.

# catalog 부품 노드 · 소유 축 참조표

> D1/D2/D3 경계와 대칭 원칙은 [ssot-hierarchy.md](ssot-hierarchy.md) §1 D3 가 정본이다. 아래는 그 원칙이 컴포넌트 가족별로 어떤 노드 트리 · 소유 축 · 심볼로 구현돼 있는지의 사실 — 바뀌면 여기만 고친다. 항목에서 뺀 이력 · 사건 기록 (Why) 은 [rule-why/catalog-subparts.md](../skills/composition-patterns/reference/rule-why/catalog-subparts.md), 상세는 [catalog-subparts-details.md](../skills/composition-patterns/reference/catalog-subparts-details.md).

- 금지: 자식 style 을 RAC 내부 sub-part 로 운반하는 custom prop 신설 (RSP 미규정 — D2 위반).

## 가족별 파일

가족별 절은 아래 파일로 옮겼다 (2026-12-15 — 절 이름 그대로). 그 가족의 runtime 파일과 여러 가족을 함께 그리는 공용 파일을 읽을 때 자동 로드된다. binding · rule 등 그 밖의 파일에서 아래 주제를 고칠 때는 해당 파일을 연다.

- [catalog-subparts-field.md](catalog-subparts-field.md) 「field 가족의 부품 노드」 — 편집 축 (글자 · style 소유자) · control `Group` · picker · 달력 · quiet · 라벨 행 · 도움말 · invalid 아이콘 · date field
- [catalog-subparts-overlay-collection.md](catalog-subparts-overlay-collection.md) 「오버레이 · 컬렉션 · 감싸개」 — 오버레이 본체 slot · 컬렉션 빈 상태 · 감싸개 frame · ActionBar · Image
- [catalog-subparts-title-text.md](catalog-subparts-title-text.md) 「제목 · 설명 · 글자」 — 바탕의 제목 · 설명 · Card · `bindingMaps` · Button 글자 · 필드 버튼 모서리 · Toast · 글자 소유
- [catalog-subparts-controls.md](catalog-subparts-controls.md) 「묶음 · indicator · 조작기 노드」 — 그룹 묶음 · toggle indicator · chevron · Color 조작기 · Slider · StepList · Rating · Table 열 트랙
