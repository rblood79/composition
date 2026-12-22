## [좁은 입력칸의 긴 글자가 Canvas 와 Preview 에서 말줄임으로 끝난다 — field input ellipsis] - 2026-12-22

### Fixed

- **TextField · NumberField · ComboBox · SearchField · ColorField 의 값 · 안내 글자가 상자보다 길면 한 줄에서 "…" 로 끝난다** — 폭 120 인 ComboBox 에서 Canvas 는 안내 글자를 두 줄로 그려 다음 요소를 덮었고 (옆 라벨이면 상자 밖으로 나갔고), Preview 는 글자 중간에서 잘렸다
  - **Why**: 한 줄 입력칸이 넘칠 때의 모양을 정한 값이 없었다. S2 는 모든 field `Input` 에 `truncate` 를 준다 — Input rule 의 `<input>` 블록에 `text-overflow: ellipsis` 를 두고 Canvas 도 같은 선언을 읽는다
  - TextArea 는 그대로 줄을 바꾸고, 같은 sheet 를 쓰는 상자 Group (`FieldBox`) 에는 닿지 않는다
  - 위치: `componentRulesTable.ts` Input `rootSelectors["&:is(input)"]` · `canvasBinding.ts` `inputTruncates` · `ruleShapes.ts` `catalogRuleNodeData`
- **아주 좁은 칸에서도 Canvas 의 말줄임 글자가 사라지지 않는다** — 첫 글자와 "…" 가 함께 들어가지 않는 폭이면 (폭 120 인 XL NumberField) Canvas 는 아무것도 그리지 않았다. Preview 처럼 첫 글자를 남기고 상자 끝에서 자른다. 말줄임하는 다른 글자 (버튼 · 표 칸) 에도 같다
  - **Why**: CSS 는 줄의 첫 글자를 말줄임표로 바꾸지 않고 자르는데 (CSS Overflow 3), SkParagraph 는 둘이 들어가지 않으면 글자를 하나도 남기지 않는다
  - 위치: `nodeRendererText.ts` `ellipsisDroppedAll` · `drawParagraphBox`
