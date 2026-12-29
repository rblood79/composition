## [Link · Status light · Badge 의 글자 자리와 줄 수, Carousel 의 「한 번에 보이는 슬라이드 수」] - 2026-12-29

### Fixed

- **폭이나 높이를 준 Link 의 글자가 Canvas 에서도 상자 가운데에 놓인다**
  - Status light · Badge · Keyboard · Kbd · Code · Field error 와 가로로 나란히 놓기 (`display: flex`) 를 준 Text 의 글자도 정렬 (Justify · Align) 을 따른다. 가장 긴 낱말보다 좁은 상자에서는 줄 수가 Preview 와 같다. Badge 의 상자보다 긴 낱말은 「…」로 줄인다
  - **Why**: 브라우저는 이런 상자의 글자를 그 상자 안의 항목 하나로 놓는다 (CSS flexbox §4 · §4.5 — 항목은 가장 긴 낱말보다 좁아지지 않는다). Canvas 는 상자 왼쪽 위부터 상자 폭으로 줄을 바꿨다
  - 위치: `packages/shared/src/catalog/runtime/compositionRoot.ts` (`flexWordsPlace`), `apps/builder/src/builder/catalogRuntime/ruleShapes.ts` (`placeFlexWords`), `packages/rendering/src/renderers/skiaPrimitives.ts`
- **Carousel 의 「한 번에 보이는 슬라이드 수」를 2 이상으로 바꾸면 그 수만큼 나란히 보인다**
  - 슬라이드에 직접 준 폭은 그대로 둔다
  - **Why**: 슬라이드의 기본 폭 (100%) 을 직접 준 폭으로 읽어 나눈 폭을 쓰지 않았다
  - 위치: `packages/shared/src/catalog/runtime/carouselLayout.ts`
