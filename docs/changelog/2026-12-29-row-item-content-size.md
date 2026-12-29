## [좁은 줄의 Checkbox · Status light 글자와 늘어난 Tag group 이 Canvas 에서도 Preview 와 같다] - 2026-12-29

### Fixed

- **글자보다 좁은 가로 배치에 넣은 Checkbox · Switch · Radio · Status light 의 글자가 Canvas 에서도 줄을 바꾼다**
  - **Why**: 세로 배치 안의 항목 폭을 잴 때 「가장 좁은 폭」 대신 「가장 넓은 폭」이 올라왔고, Status light 는 글자 전체를 가장 좁은 폭으로 적었다. 여러 줄인 Status light 글자는 점의 가운데에 맞춘다
  - 위치: `packages/engine/src/tree.rs`, `packages/shared/src/catalog/runtime/compositionRoot.ts`, `packages/rendering/src/renderers/skiaPrimitives.ts`
- **옆의 더 높은 요소에 맞춰 늘어난 Tag group 의 줄이 Canvas 에서도 남는 높이를 나눠 갖는다**
  - **Why**: 높이가 정해지지 않은 가로 배치에서는 늘어난 항목의 내용을 그 높이로 다시 배치하지 않았다 (CSS flexbox §9.4). 같은 배치의 다른 요소에도 적용된다
  - 위치: `packages/engine/src/tree.rs`
