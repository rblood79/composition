---
description: Style SSOT — catalog typed field 저장 모델 (shorthand 분해 · gap 축) · 체크리스트 · 금지 패턴 (ADR-909 → ADR-248 catalog runtime)
paths:
  - "apps/builder/src/builder/panels/styles/**"
  - "apps/builder/src/builder/panels/properties/**"
  - "apps/builder/src/builder/panels/design/**"
  - "apps/builder/src/builder/components/property/**"
  - "apps/builder/src/builder/catalogRuntime/styleFields.ts"
  - "apps/builder/src/builder/catalogRuntime/styleDirty.ts"
  - "apps/builder/src/builder/catalogRuntime/boxModel.ts"
  - "apps/builder/src/builder/catalogRuntime/editContract.ts"
  - "apps/builder/src/builder/catalogRuntime/effectiveStyle.ts"
  - "apps/builder/src/builder/catalogRuntime/drawnBoxModel.ts"
  - "apps/builder/src/builder/catalogRuntime/restoredWrites.ts"
  - "apps/builder/src/builder/catalogRuntime/panelTokens.ts"
  - "apps/builder/src/builder/catalogRuntime/canvasGesture.ts"
  - "packages/shared/src/catalog/runtime/domBinding.runtime.ts"
  - "packages/shared/src/catalog/runtime/boxModel.ts"
  - "packages/shared/src/catalog/runtime/rulePaint.ts"
  - "packages/shared/src/catalog/runtime/compositionRoot.ts"
  - "apps/builder/src/builder/workspace/canvas/layout/**"
---

# Style SSOT 정책 — typed field 저장 모델 ↔ Consumer 읽기 계약

> 항목에서 뺀 사건 · 실측 기록 (Why) 일부는 [rule-why/style-ssot.md](../skills/composition-patterns/reference/rule-why/style-ssot.md) 에 있다 — 같은 증상을 디버깅하거나 규칙을 바꿀 때 읽는다.

> **SSOT 체인 연계**: [ssot-hierarchy.md](ssot-hierarchy.md) **D3 (시각 스타일) 내부 경계 규칙**. 저장 모델과 consumer 사이의 계약을 정의한다.
>
> **공식 결정**: [ADR-909](../../docs/adr/completed/909-style-ssot-contract.md) (shorthand / longhand 공존 금지 원칙). 저장 위치는 ADR-248 Phase 4 (2026-10-03) 로 바뀌었다 — 옛 `inspectorActions.distributeShorthand` 가 Zustand `props.style` 에 longhand 를 쓰던 경로는 삭제됐다. 상태 파이프라인 전체: [state-management.md](state-management.md).

> **주제별 분할 (2026-12-15)** — 절 번호는 그대로다. 아래 절은 그 주제의 코드 파일을 읽을 때 자동 로드된다.
>
> - §2 쓰기 · 미리보기 경로 · §4 Dirty 판정 배열 → [style-ssot-panel-write.md](style-ssot-panel-write.md)
> - §3 읽기 계약 · §8 rendering primitive 내부 helper → [style-ssot-consumer-read.md](style-ssot-consumer-read.md)
> - §5 PropertyUnitInput commit 조건 → [style-ssot-unit-input.md](style-ssot-unit-input.md)

## 1. 저장 모델

Styles 패널의 CSS 키는 `NodeEntry` 의 **typed field** (`visual` · `layout` · `sizing`) 에 저장된다. 매핑의 유일한 정본은 `catalogRuntime/styleFields.ts` 의 `catalogStyleWrites` 다.

| CSS 키 (편집 UI)                                                                        | 저장 field                                                                                                                                                                  |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `padding` (shorthand)                                                                   | `visual.paddingTop/Right/Bottom/Left` 로 **분해** (px 숫자)                                                                                                                 |
| `margin` (shorthand)                                                                    | `layout.marginTop/Right/Bottom/Left` 로 **분해** (CSS 텍스트)                                                                                                               |
| `gap`                                                                                   | `visual.gap` **단일 field** — 분해하지 않는다. Canvas 간격 핸들도 같은 field 를 쓴다                                                                                        |
| `rowGap` · `columnGap`                                                                  | `layout.rowGap` · `layout.columnGap` (별도 field)                                                                                                                           |
| `fontSize` · `borderWidth` · `border*Width` · `padding*` · `letterSpacing` · `zIndex` … | `visual` 의 px 숫자                                                                                                                                                         |
| `borderRadius` · `border*Radius`                                                        | `visual.radius` · `visual.radiusTopLeft` … (px 숫자)                                                                                                                        |
| `display` · `flex*` · `align*` · `justify*` · `grid*` · `position` · `verticalAlign`    | `layout` (CSS 텍스트)                                                                                                                                                       |
| `left` · `top` · `right` · `bottom`                                                     | `layout.insetLeft/Top/Right/Bottom` — 저작 absolute 의 위치도 같은 field (ADR-275, 노드 `placement` 삭제). Canvas 이동 · 정렬은 제약 (`positionConstraint.ts`) 을 지켜 쓴다 |
| `width` · `height` · `min*`                                                             | px 값이면 `sizing`, 그 밖의 길이 (`100%` · `fit-content` 등) 는 `visual`                                                                                                    |
| `maxWidth` · `maxHeight`                                                                | px 값이면 `sizing`, 그 밖은 `layout`                                                                                                                                        |
| `lineHeight`                                                                            | `visual.lineHeight` = **글자 크기 대비 비율**                                                                                                                               |

- shorthand 분해는 `padding` · `margin` 둘뿐이다. typed field 가 담을 수 없는 값은 `CatalogStyleValueError` 를 던지고, host 가 toast 로 보여 준다 (값을 버리거나 `props.style` 로 우회하지 않는다).
- **Why (ADR-909 원칙 유지)**: 같은 축을 shorthand 와 longhand 두 곳에 두면 consumer 마다 우선순위가 갈려 패널 편집이 무시된다. catalog 는 축마다 field 를 하나로 정하고 (`padding` → 4변, `gap` → `visual.gap`), 그 위에 덧쓰는 longhand (`rowGap` · `columnGap`) 의 우선순위를 consumer 쪽에서 한 번 정한다 (§3).

## 6. 신규 Consumer · 키 추가 체크리스트

- [ ] 새 CSS 키는 `styleFields.ts` 의 키 집합 (`VISUAL_NUMBER` · `LAYOUT_TEXT` · `RADIUS` · `INSET` …) 에 넣어 typed field 를 정한다. 담을 수 없는 값은 `CatalogStyleValueError`.
- [ ] 레이아웃에 영향을 주는 키면 [layout-engine.md](layout-engine.md) 「새 레이아웃 키를 추가할 때」 체크리스트 (`styleOf` · `PAINT_ONLY_VISUAL_KEYS`) 를 같이 본다.
- [ ] gap · padding · margin 읽기는 `catalogBoxModel` / `catalogStyleView` 경유 (직접 `visual.gap` 단독 읽기 금지 — longhand 덮어쓰기를 놓친다).
- [ ] Styles 섹션 dirty 키 목록에 longhand 전체 포함.
- [ ] PropertyUnitInput 류 input 의 숫자 commit 조건은 `lastSavedValueRef` 기준 단독 (§5).

## 7. 금지 패턴

- ❌ `visual.gap` 단독 읽기 (`layout.rowGap` / `columnGap` 덮어쓰기 누락)
- ❌ typed field 가 담지 못하는 값을 `props.style` 등 다른 축으로 우회 저장
- ❌ dirty 키 배열에 shorthand 만 포함 (longhand 편집 미감지)
- ❌ 미리보기에서 `workspace.execute` 호출 (드래그 한 번에 히스토리 수십 개) — `previewRecord` 를 쓴다
- ❌ PropertyUnitInput 숫자 commit 판정을 `value` prop 기반 diff 로 처리

## 관련 ADR

- [ADR-063](../../docs/adr/completed/063-ssot-chain-charter.md) — 3-domain 분할 charter
- [ADR-907](../../docs/adr/completed/907-collection-container-style-pipeline.md) — Collection container style pipeline (Layer B/C/D)
- [ADR-909](../../docs/adr/completed/909-style-ssot-contract.md) — shorthand / longhand 계약 원칙
- [ADR-222](../../docs/adr/completed/222-canvas-padding-gap-direct-manipulation.md) — Canvas 간격 직접 조작 · Gap 필드 주축 longhand
- [ADR-248](../../docs/adr/completed/248-unified-catalog-document.md) — catalog 문서 · typed field 저장 모델
