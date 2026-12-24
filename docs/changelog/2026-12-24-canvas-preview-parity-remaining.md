## [Canvas ≠ Preview 남은 차이 — ListBox 크기 · 인접 선택 · Table 머리글 · Gantt 작업 이름 · Image Fit content · 이미지 주소 · SVG 배치] - 2026-12-24

### Fixed

- **크기를 바꾼 ListBox 의 항목 아이콘**: ListBox 의 Size 를 바꾸면 Canvas 의 항목 아이콘 · 간격도 그 크기 값이 됩니다 (XS 14 · S 16 · L 20 · XL 22). 전에는 넣을 때의 크기 (M 18) 로 남아 항목 높이가 Preview 와 2 ~ 4px 달랐습니다. TagGroup 의 Size 를 바꿨을 때 Tag 글자 크기가 남던 것도 같이 고쳐졌습니다.
  - **Why**: Canvas 는 prop 이 바뀐 record 가 닿는 자식만 다시 해석하는데, 그 범위에 「상위 소유자의 rule 이 이 노드를 거쳐 (`via`) 그 prop (`viaProps`) 을 읽는 자식」 과 「layout frame 안의 부품」 이 빠져 있었습니다. Preview 는 노드 전체를 다시 해석해 드러나지 않았습니다.
  - 위치: `packages/shared/src/catalog/runtime/compositionRoot.ts` `partRuleChildren` (`viaPartRuleChildren` · `partRuleReach`)
- **맞닿은 선택 ListBoxItem**: 단독 ListBox 에서 이어진 선택 항목 사이의 모서리가 Canvas 에서도 직각이고, 사이에 밝은 선 (on-accent 30%) 이 그려집니다. 전에는 Canvas 가 항목마다 네 모서리를 둥글게 그리고 선을 그리지 않았습니다.
  - **Why**: 이 모양은 ListBox rule 의 형제 선택자 (`[data-selected] + [data-selected]`) 로만 선언돼 있었고, Canvas 의 항목은 이웃의 선택 상태를 받지 않았습니다.
  - 위치: `packages/shared/src/catalog/runtime/presence.ts` `catalogListItemEdges` · `packages/rendering/src/renderers/skiaPrimitives.ts` `listbox_item` · `packages/rendering/src/primitives/listBoxSelection.ts`
- **스크롤한 Table 의 머리글**: Canvas 에서 Table 안을 스크롤해도 머리글 행이 위에 고정됩니다. 전에는 행과 함께 올라가 사라졌습니다 (Preview 는 고정).
  - **Why**: 머리글의 `position: sticky` 가 수동 시트에만 있었습니다. Table 의 머리글 부품 값으로도 선언해 Canvas 의 sticky 배치가 읽습니다.
  - 위치: `packages/shared/src/catalog/document/manualBoxRules.ts` `Table`
- **Table 트리 칸 · Gantt 작업 이름**: 펼침 버튼이 있는 행과 없는 행의 이름이 같은 자리에서 시작하고, Canvas 와 Preview 의 자리 · 굵기가 같습니다. 전에는 Preview 에서 펼침 버튼 행의 이름이 2px 앞에서 시작했고, Canvas 는 이름과 펼침 표시를 1px 오른쪽에, 칸 글자를 더 굵게 (500) 그렸습니다.
  - **Why**: ① Preview 의 펼침 `<button>` 이 칸의 글꼴을 물려받지 않아 `1lh` 정사각이 18 이 아니라 16 이었습니다. ② Canvas 는 한 변에만 있는 테두리 (고정 열의 끝 선) 를 사방 테두리로 읽어 내용을 밀었습니다. ③ Cell rule 에 글자 굵기가 없어 Canvas 가 기본값 500 을 썼습니다 (S2 · Preview 는 400).
  - 칸의 글자 굵기는 S2 처럼 칸 자신의 값 (400) 입니다 — Table · Row 에 준 굵기를 칸이 물려받지 않습니다 (칸에 직접 준 굵기 · footer 행의 굵게는 그대로).
  - 위치: `packages/shared/src/components/styles/Table.css` `.table-tree-chevron` · `packages/shared/src/catalog/runtime/rulePaint.ts` (`borderSideWidths`) · `apps/builder/src/builder/workspace/canvas/skia/specShapeConverter.ts` · Cell rule `textWeight`
- **Image 의 Fit content**: Image 의 폭 · 높이가 사진 크기를 따릅니다 — 폭 Fit content 는 사진 비율 × 높이, 높이 Fit content 는 폭 ÷ 비율, Fit content 부모 안의 Image 는 사진 폭. 전에는 Canvas 가 폭 0 (또는 높이 0) 으로 그려 보이지 않았습니다. 사진이 없으면 (주소 없음 · 불러오는 중 · 실패) 내용 크기가 없습니다.
  - **Why**: 레이아웃 엔진에 Image 의 내용 크기가 전달되지 않았습니다. Canvas 가 디코드한 사진의 원본 크기를 record 에 싣고, 사진이 로드되면 그 Image 만 다시 배치합니다.
  - Preview · Publish: 사진이 없는 Image 의 `<img>` 는 자기 크기를 갖지 않습니다. 전에는 브라우저가 대체 글자 폭 (Chrome 은 깨진 그림 표시 16px 포함) 을 주어 Fit content Image 가 55px 안팎의 빈 상자로 보였습니다 — 이제 폭 0 입니다.
  - Image 의 넘침 자르기 (`overflow: hidden`) 는 DOM 에만 직접 쓰던 값에서 Image 의 상자 값으로 옮겼습니다.
  - 위치: `packages/shared/src/catalog/runtime/compositionRoot.ts` (`imageSize` · `refreshImageSizes` · `styleOf`) · `apps/builder/src/builder/catalogRuntime/imageSizes.ts` · `packages/shared/src/catalog/runtime/imageBox.components.tsx`
- **이미지 fill 주소의 따옴표 · 괄호 · 공백**: 주소에 `'` · `(` · `)` · 공백이 있어도 Preview 가 그립니다 (서명된 주소 · 따옴표를 쓴 SVG data URL). 전에는 CSS 값이 무효가 되어 Preview 에만 fill 이 없었습니다. Code 보기의 `background` 도 주소의 `"` 를 escape 하고 되읽을 때 풉니다. Canvas 가 `background-image: url("…")` 을 읽을 때도 닫는 따옴표까지를 주소로 읽습니다.
  - **Why**: `url(주소)` 를 따옴표 없이 만들었습니다.
  - 위치: `packages/shared/src/utils/cssUrl.ts` (`cssUrl` · `parseCssUrl`) · `fillAdapter.ts` · `codeView/files/styles.ts` · `buildBoxNodeData.ts`
- **늘인 상자 안의 SVG**: `preserveAspectRatio` 의 `slice` (상자를 덮고 넘치는 부분을 자름) 와 정렬 (`xMin` · `xMax` · `YMin` · `YMax`) 을 Canvas 가 Preview 와 같이 그립니다. 전에는 `slice` 는 늘여 그리고 정렬은 늘 가운데였습니다.
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/imageCache.ts` (`VectorAspect` · `vectorViewportMatrix`) · `fillToSkia.ts`
