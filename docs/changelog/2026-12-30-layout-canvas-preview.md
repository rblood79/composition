## [간격 · 정렬 · 좁은 폭 배치가 Canvas 와 Preview 에서 같음 — rule 배치 키 · 엔진 폭 0] - 2026-12-30

### Fixed

- **필드 라벨과 Progress bar · Meter · Slider 의 라벨이 정렬 · 높이를 바꾸면 Canvas 에서만 다른 자리에 있던 것**
  - **Why**: rule 의 `alignSelf` 가 Canvas 배치 목록에서 빠졌다.
  - 위치: `packages/shared/src/catalog/resolvers/resolveCatalogRuleCanvasBox.ts` · `document/ruleDefinition.ts`
- **작성한 `gap` 이 Meter · Progress bar · Slider · Rating 에 적용되지 않던 것**
- **좁은 폭의 Tree · Tag group · Calendar · Token field · Card, 차트의 안쪽 여백과 낮은 차트의 잘림**
- **엔진: 폭 0 을 「정해지지 않음」 으로 읽던 것, 줄어든 fit-content 상자의 안쪽, 끝 margin, 넘치는 grid 의 정렬, 높이가 내용만큼인 grid 안의 `height: 100%`**
  - 위치: `packages/engine/src/tree.rs`
- **Tag group 의 옆 라벨이 다른 필드와 같은 열을 쓴다**
