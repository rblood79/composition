---
description: Styles · Properties 패널 입력 · 글자 편집 (slot 기본 내용 · 생성 props · partRules · 편집 상자 · scrub 미리보기) 계약 — state-management.md §3 · §7 에서 분리
paths:
  - "apps/builder/src/builder/catalogRuntime/*.ts*"
  - "packages/shared/src/catalog/commands/*.ts*"
  - "packages/shared/src/catalog/resolution/*.ts*"
  - "packages/shared/src/catalog/document/rulePart*.ts*"
  - "packages/shared/src/catalog/document/avatar*.ts*"
  - "packages/shared/src/catalog/document/collectionItems*.ts*"
  - "packages/shared/src/catalog/runtime/compositionRoot*.ts*"
---

# 상태 관리 규칙 — Styles · Properties 패널 입력 · 글자 편집

> [state-management.md](state-management.md) §3 · §7 에서 분리 (2026-12-15) — 편집 파이프라인 · 히스토리 · 구독은 원래 파일. Why: [rule-why/state-management.md](../skills/composition-patterns/reference/rule-why/state-management.md) §3 · §7.

## 3. 핵심 규칙 — 글자 편집 · Styles 미리보기

- 텍스트 편집 범위의 focus 이탈은 editor DOM뿐 아니라 Typography와 portal을 포함해 감시한다. document capture와 1회 커밋 guard로 처리한다.

- RichText 편집기의 로딩 화면은 원본 runs와 동일한 mark/token 해석을 사용하며 plain 입력을 받지 않는다. 대기 중 키는 Canvas 전역 단축키로 전파하지 않는다. 전역 capture 단축키도 `role="textbox"`와 내부 run을 입력 대상으로 판별해야 한다.

- **Styles scrub 미리보기 (ADR-298)**: `TokenUse`는 활성 테마 값으로 해석한 뒤 `previewRecord`에 전달한다. 취소·원점 복귀·capture 해제는 대기 RAF와 보유 preview를 끝내며 문서/History를 쓰지 않는다 (Why 2026-11-02: skill reference `style-panel.md` §6).

## 7. Styles · Properties 패널 입력

- 항목을 추가하는 원본은 자식 Slot 선언과 `GROUP_ITEM_TYPES` 또는 `COLLECTION_FAMILIES`를 함께 등록한다. 내부 묶음의 Slot 선택창은 `GROUP_ITEMS_WRAPPER`의 그룹 항목을 읽는다.

- RAC 항목의 `id`는 HTML ID와 별개로 보존하며, locale 기본 행간과 상태 부품의 시각은 공통 record 투영과 DOM 스타일에서 함께 소비한다.

- Avatar의 숫자·`lh` 크기는 별도 scalar 값 계약으로 검증하고, `lh` 기하는 실제 상속 font·line-height와 같은 갱신 의존성을 사용한다.

- partRules의 `via` 적용과 변경 전파는 같은 `CATALOG_PART_RULE_PASS_HOSTS`를 읽는다.

- **글자 편집 상자 = ProseMirror 입력 층 (ADR-299)**: 텍스트 선택 때 `textEditor/EditorField` chunk 를 미리 준비하고 편집 진입 때 lazy 로 연다 (로드 전 plain은 textarea, RichText는 서식을 보존한 read-only 화면), 매 입력은 `fromDoc` (정규형 run) → `previewRecord` (문서 쓰기 0), 커밋은 `setFields` 한 명령. 편집 범위 = 편집 상자 + Typography 절 (`[data-section-id="typography"]`) + 팝오버 — 그 안의 press · focus 는 편집을 끝내지 않고, 패널은 `textEditorHandle` (선택 구간 marks 읽기 · PM transaction 쓰기) 로만 편집기에 닿는다. 편집 밖 패널 쓰기는 노드 값 + run 의 그 축 지우기 (사용자 결정 3, `catalogStylesHost` `styleCommandOf`). Properties 의 글자 칸은 plain 을 보이고 거기서 쓰면 run 이 사라진다 (Decision 6).

- 구조 편집으로 template 부품이 owned node가 된 field의 Content 패널은 실제 부품 값을 읽고,
  부모의 의미 속성 편집·Reset과 부품 쓰기를 한 명령으로 적용한다. 부품 직접 편집과 Undo도 패널 구독 대상에 포함한다.

- 놓은 원본 instance 의 slot 기본 내용은 놓는 순간 소유 노드 (`fillSlot`) 다 — `insertNodes` · 컬렉션 "+" 가 `ownSlotContents` (`commands/materialize.ts`) 를 부른다. 선언된 slot 외에 항목을 담은 자리 (Menu) 와 중첩 원본 slot 의 항목 채움 (Select · ComboBox 의 ListBox) 도 같다. 연결된 목록은 `repeat` 표시가 붙은 소유 항목을 행마다 반복하고 나머지 항목은 고정 항목으로 그 자리에 둔다 (ADR-310 Phase 3 — [data-interaction-repeat.md](data-interaction-repeat.md) §6 「반복 표시」), `{prop}` 에 묶인 slot 만 템플릿 자리로 둔다. 한 주소의 override 는 하나라서 `fillSlot` 이 그 자리의 prop · style 쓰기 (`DescendantPatchFields`) 도 담는다 — patch 를 읽는 곳은 `descendantPatchOf` 로 읽는다. 조상 타입은 원본 이름이 아니라 루트 타입으로 읽는다 (`ancestorTypes`).

- 렌더 중 ref 를 갱신하지 않는다 — 렌더가 소비하는 입력·헤더 스냅샷은 state 또는 외부 구독으로 읽고, 최신 이벤트 콜백은 commit 에서 연결한다. 이전 consumer의 cleanup은 새 consumer를 끊지 않아야 한다.

- 새 노드의 생성 props (`catalogCreationProps`) 는 「자기 값 없이 보이는 값」 (`readDefinitionProp` — `readPropSource().inherited` 와 같은 계층, 문서 reader 로) 과 다를 때만 쓴다. 정의의 `defaults` 와 비교하지 않는다. library 만 읽으면 잠금 해제한 원본의 template (프로젝트 사본) 에서 `DANGLING_TEMPLATE` 이 난다 (`chartCreationOverrides.test.ts`).
- `PropertyUnitInput` 의 commit 조건 (선택 전환 보호 · `lastSavedValueRef`) 은 [style-ssot.md §5](style-ssot.md) 가 정본이다.
- Styles 값은 `catalogStylesHost.ts` 가 선택 record 의 typed field 를 읽어 `SelectedElement` 로 만든다 (옛 `buildSelectedElement` · `SyntheticComputedStyle` 은 없다). 편집은 `catalogSemanticPatchCommand` → `setFields` 한 step.
