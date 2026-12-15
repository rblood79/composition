---
description: ssot-hierarchy-context.md §9 사례 — RAC Group ↔ canonical frame (frame 의 HTML 요소) · Select 다중 선택
paths:
  - "docs/adr/**"
  - "packages/shared/src/catalog/document/**"
  - "packages/shared/src/catalog/runtime/**"
  - "packages/shared/src/catalog/bindings/**"
  - "packages/shared/src/catalog/commands/**"
---

# SSOT 체인 — 사례: RAC Group ↔ frame · Select (§9)

> [ssot-hierarchy-context.md](ssot-hierarchy-context.md) §9 에서 분리 (2026-12-15) — 원문 그대로.

## 9. 사례 — RAC

### D1 ↔ D3 분리 사례 — RAC Group ↔ canonical frame

**D1 ↔ D3 분리 사례 — RAC `Group` ↔ canonical `frame` (ADR-130 Implemented 2026-05-13)**:

- RAC `Group` = D1 ARIA semantic (`role: "group"`, `aria-label`) — catalog Group definition/primitive binding
- canonical `frame` = D3 layout container — catalog frame definition (skipCSSGeneration:true, ARIA role 없음)
- 진입점 단일화: builder palette / multi-select grouping / pencil import 모두 `type: "frame"`. RAC ARIA Group 으로 layout 의도 흡수 금지 (D1 침범)
- ADR-130 당시의 canonical schema `FrameNode` (`clip`/`placeholder` 1차 필드) 타입은 지금 코드에 없다 — frame 은 catalog 문서의 `frame` 정의 노드다. `frame` 을 Group 의 alias 로 두는 패턴 금지 — ARIA role emit 으로 D1 침범 (옛 `BASE_TAG_SPEC_MAP` 은 ADR-248 에서 삭제)
- **frame 의 HTML 요소 = `elementType` (사용자 결정 2026-11-24)**: frame 은 `div` · `main` · `section` · `header` · `footer` · `nav` · `article` · `aside` 중 하나로 그려진다 (`catalog/document/frameElementType.ts` — Design 패널 「HTML tag」, D2 는 composition 확장). 바뀌는 것은 DOM 요소뿐이다 — role 은 쓰지 않고 Canvas 는 읽지 않는다. Layers 행 이름은 사용자 이름 → 태그 (`div` 아닐 때) → 「Frame」, 그룹 명령이 만든 frame 은 노드 이름 「Group」 (태그 목록에 group 을 넣지 않는다 — HTML 요소가 아니고 `role="group"` 은 RAC Group 의 것). 태그별 컴포넌트를 새로 만들지 않는다 (옛 Section 은 `div` 였다). **페이지의 main**: 레이아웃 없는 페이지의 본문은 `<main>` 이고, 본문 안 `main` frame 이 있으면 본문이 `div` 로 물러난다 (`runtime/pageMain.components.tsx` — DOM 층에서만 정한다, 그려진 `main` frame 이 context 로 본문에 알린다). 레이아웃 페이지의 content 자리는 ADR-304.

### Select 다중 선택 Why (2026-11-05)

- **Why (2026-11-05, Select 다중 선택)**: RAC SelectValue의 기본값은 선택 항목 자식을 나열하므로 목록 label의 `width: 100%`까지 복제되어 간격이 벌어졌다. D1 선택 상태는 RAC에 두고, D2 S2의 2개 이상 선택 개수 표시와 단일 check / 다중 checkbox 계약은 catalog binding에서 두 소비자가 공유한다.
