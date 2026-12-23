## [Canvas ≠ Preview 차이 다섯 건 — Table 모서리 · ListBox 구분선 · Avatar 고리 · SVG · Image 폭] - 2026-12-24

### Fixed

- **Table 모서리**: 위쪽 두 모서리의 테두리가 Canvas 에서도 둥글게 이어집니다. Table 높이를 넘는 행도 Canvas 가 상자 안에서 자릅니다 (전에는 상자 밖에 그렸습니다).
  - **Why**: 넘침 선언 (`overflow: auto`) 이 수동 시트에만 있어 Canvas 가 읽지 못했고, 흰 머리글 상자가 둥근 테두리를 덮었습니다.
  - 행이 Table 높이를 넘으면 Canvas 는 다른 넘침 상자처럼 스크롤바를 그립니다. 잘려 보이지 않는 빈 footer 자리의 빗금 표시 (편집 표시) 는 그리지 않습니다 — 높이 없는 빈 slot 의 표시가 자르는 조상의 보이는 영역을 따릅니다.
  - 위치: `packages/shared/src/catalog/generated/componentRulesTable.ts` Table `containerStyles` · `apps/builder/src/builder/workspace/canvas/catalog/catalogChrome.ts` `catalogSlotMarks`
- **단독 ListBox 의 구분선**: Canvas 와 Preview 가 같은 자리에 그립니다 — 마지막을 뺀 각 항목 아래, 좌우 12 안쪽. 전에는 Canvas 가 항목 위쪽에, Preview 는 아이콘 있는 항목에서 왼쪽 끝부터 그렸습니다.
  - **Why**: Canvas 는 항목의 실제 상자 대신 rule 의 크기 값 (높이 0 · 폭 200) 으로 선 자리를 계산했고, Preview 의 `::after` 는 시작 위치가 없어 항목의 display (세로 묶음 · grid) 에 따라 달라졌습니다.
  - 위치: `packages/rendering/src/renderers/skiaPrimitives.ts` `listbox_item` · `apps/builder/src/builder/catalogRuntime/ruleShapes.ts` `BOX_SIZE_TYPES` · ListBox rule 의 `::after` (생성 `ListBox.css`)
- **배경 위 Avatar 의 고리** (`isOverBackground` — UserCard · AvatarGroup): Canvas 에서도 원 바깥에 그려집니다. 전에는 고리가 원 가장자리를 덮어 원이 1 ~ 2px 작게 보였습니다.
  - **Why**: Canvas 는 원의 선을 가장자리 안쪽에 그리는데 고리 반경을 선 두께의 절반만 키웠습니다.
  - 위치: `packages/rendering/src/renderers/skiaPrimitives.ts` `avatar`
- **SVG 이미지**: data URL · 파일 · 업로드 자산의 SVG 가 Canvas 에 그려집니다 (Image · 이미지 fill · 배경 이미지). 전에는 Preview 에만 그려지고 Canvas 에는 회색 자리만 남았습니다.
  - **Why**: bitmap 코덱 (`createImageBitmap` · CanvasKit) 은 SVG 를 받지 않습니다. 브라우저의 SVG 렌더러로 그린 뒤 (원본의 4배 — 긴 변 512 ~ 1024, 더 큰 원본은 그 크기 · 2048 이하) bitmap 으로 만들고, 배치가 읽는 원본 크기는 따로 기록합니다.
  - `viewBox` 가 있는 SVG 는 이미지 fill 의 stretch 에서도 비율을 지켜 가운데에 전체가 그려집니다 — 브라우저가 SVG 를 그 상자 안에 배치하는 방식과 같습니다.
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/imageCache.ts` `decodeVector` · `apps/builder/src/builder/panels/styles/utils/fillToSkia.ts`
- **Image 기본 폭**: 부모 폭 (100%) 입니다. 가로 배치나 시작 정렬 부모 안에서 Canvas 는 Image 를 그리지 않았고 Preview 는 대체 글자 폭 (약 55px) 으로 그렸습니다. 폭을 직접 준 Image 는 그대로입니다.
  - **Why**: 팔레트 기본값의 `width: 100%` 가 문서에도 rule 에도 닿지 않아, 자식을 늘이는 부모 (block · 세로 묶음) 에서만 폭이 있었습니다.
  - 위치: `packages/shared/src/catalog/document/manualBoxRules.ts` `Image`
