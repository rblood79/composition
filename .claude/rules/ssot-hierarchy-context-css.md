---
description: ssot-hierarchy-context.md §9 사례 — 생성 CSS (Publish layer 밖 선택자 · 생성기가 버린 rule 값 · archetype 중립 상자)
paths:
  - "docs/adr/**"
  - "packages/rendering/src/renderers/*.ts*"
  - "packages/rendering/scripts/**"
  - "packages/shared/src/catalog/generated/**"
  - "packages/shared/src/catalog/rule/**"
  - "packages/shared/src/catalog/resolvers/**"
  - "packages/shared/src/catalog/designSystem/**"
---

# SSOT 체인 — 사례: 생성 CSS (§9)

> [ssot-hierarchy-context.md](ssot-hierarchy-context.md) §9 에서 분리 (2026-12-15) — 원문 그대로.

## 9. 사례 — 생성 CSS

### D3 — 사고 기록 (Why 2026-11-05 · 11-13 · 11-27)

- **Why (2026-11-05)**: Publish의 layer 밖 `:focus-visible` 기본값이 catalog의 `data-focus-visible` 분기를 덮어 마우스 Menu hover에도 2px outline을 그렸다. 앱 기본 focus 규칙은 컴포넌트 상태 규칙보다 낮은 우선순위에 둔다.
- **Why (2026-11-13)**: 같은 기제가 margin 에서도 났다 — Publish 의 layer 밖 `* { margin: 0 }` 이 catalog margin (SideNav 행 `margin-top: 6px` · SideNavHeader `margin-bottom: 8px`) 을 지워 Publish 만 행이 붙었다 (`@layer preview-system` 으로 옮김). 그리고 CSS 생성기는 `emitContainerStyles` 에 줄이 없는 rule 값 (SideNav `min-width` · SideNavHeader `margin-bottom` · Token `white-space` …) 을 버렸고, size 블록의 `padding: 0px 0px` 가 rule 이 선언한 padding 한쪽 (SideNavHeader · Toast) 을 덮었다 — Canvas 는 둘 다 읽었다. 앱 reset 은 가장 낮은 layer 에, rule 값은 두 consumer 가 모두 쓴다 (`CSSGenerator.containerStyles.test.ts` 가 모든 rule 의 키를 검사).
- **Why (2026-11-27, ADR-321 Phase 5)**: 세 번째 — Publish 의 layer 밖 `img, picture, video, canvas, svg { display: block; max-width: 100% }` 가 Rating 별의 `display: none` (윤곽 · 채운 별 둘 중 하나를 숨기는 rule) 을 이겨 Publish 만 별 다섯이 모두 채워졌다 (`@layer preview-system` 으로 옮김). Publish `index.css` 에 layer 밖 선택자를 새로 두지 않는다.

### 생성 CSS archetype 미지정 = 중립 상자

**생성 CSS archetype 미지정 = 중립 상자 (ADR-223 Implemented 2026-09-18)**: catalog `structure.archetype: "default"` 의 생성 CSS base 는 `container` 와 같은 block · box-sizing · font-family 뿐이다 — Skia 가 읽지 않는 버튼 어법 (inline-flex · align/justify center · cursor · user-select · transition) 을 기본값으로 싣지 않는다. 정렬·크기 (geometry) 는 `structure.containerStyles` 로 두 consumer 가 같이 읽고, Canvas 저작 surface 에 대응이 없는 DOM interaction (cursor · user-select · transition) 은 `composition.rootSelectors["&"]` 가 catalog 정본이되 Canvas 는 소비하지 않는다 (Card · Tab). 신규 entry 는 archetype 또는 `composition.layout` 을 명시한다 (`archetypeDefaultCohort.static.test.ts` ratchet).
