---
description: catalog-subparts.md 「제목 · 설명 · 글자」 — 바탕의 제목 · 설명 · bindingMaps · Button 글자 · Toast · 글자 소유
paths:
  - "packages/shared/src/catalog/**/generated/**"
  - "packages/shared/src/catalog/document/*[Pp]art*.ts"
  - "packages/shared/src/catalog/resolution/resolver.ts"
  - "packages/shared/src/catalog/runtime/presence.ts"
  - "packages/shared/src/catalog/runtime/compositionRoot.ts"
  - "packages/shared/src/catalog/runtime/domBinding*.ts*"
  - "packages/shared/src/catalog/runtime/delegatedDom*.ts*"
  - "apps/builder/src/builder/catalogRuntime/canvasBinding.ts"
  - "apps/builder/src/builder/catalogRuntime/ruleShapes.ts"
  - "packages/shared/src/catalog/resolution/positions.ts"
  - "packages/shared/src/catalog/document/*[Tt]emplate*.ts"
  - "packages/shared/src/catalog/runtime/toast*.ts"
  - "apps/builder/src/builder/catalogRuntime/textBinding.ts"
---

# 제목 · 설명 · 글자

> [catalog-subparts.md](catalog-subparts.md) 에서 분리한 절 (2026-12-15) — 머리말 · Why · 상세 링크는 원래 파일.

- **바탕의 제목 · 설명 (ADR-254)**: Dialog · Popover · InlineAlert 의 제목은 Heading 원본의 instance 다 (AI 가 넣는 Heading 도). 설명은 Popover 만 Description 원본의 instance 이고, Dialog · InlineAlert 는 S2 `Content` 안 Text, Tooltip 은 region frame 안 Text 다. 컨테이너 rule 은 그 모양을 선언하지 않는다 (InlineAlert 는 size 를 그대로 전달). field 밖 설명 글자 (Description · Text) 의 크기 (template `size` · `CATALOG_SIZE_PROPAGATION` 의 owner 별 표) 는 S2 의 글자 단계 (Tooltip `ui-sm` · IllustratedMessage `body-xs/sm` · InlineAlert `body-sm` · Dialog `body`) 와 대조해 둔다 — Description 사다리 (field 도움말 S2 `controlFont`) 를 바꾸면 field 밖 instance 도 같이 본다. Dialog 제목은 RAC `Heading slot="title"` 로 Dialog 의 이름이다 — `aria-label` 폴백은 제목이 없을 때만 binding 이 넘긴다.
  - **Card 는 예외 (ADR-256 Phase 10, 사용자 결정 「S2 그대로」)**: `Card > CardPreview + Content (Text[slot=title] + Text[slot=description] + 자유 내용) + Footer`, title · description prop 이 없다 — 글자는 Text 노드의 것, 모양은 Card 가 주는 S2 `TextContext` slot 이라 Card rule 의 `[slot]` 선택자 (`staticSelectors` · `sizeSelectors`) 가 정본. Content · Footer 는 S2 범용 type (Card · InlineAlert 공용) 이고 배치는 부모 rule 이 준다. 바탕 원본 (공용 컨테이너) 은 두지 않는다.
- **원본이 prop 으로 고르는 값 · 자리 (사용자 결정 2026-11-23)**: S2 컴포넌트가 자기 prop 으로 부품의 값이나 존재를 정하면 (AlertDialog `variant` → 주 버튼 variant · 제목 glyph, `cancelLabel` 이 있을 때만 취소 버튼) 원본 정의의 `bindingMaps` (`{key}` = 다른 prop 값이 고르는 값) 와 template 노드의 `presentWith` (그 prop 이 비면 자리 없음) 로 적는다 — 컴포넌트별 파생 prop 을 만들지 않는다. 읽는 곳 다섯을 같이 바꾼다: resolver `templateBindings` · 자리 생략, Layers 위치 (`positions.ts` `presentWithGiven`), library build · unlock 사본 검증 (`library.ts` · `graph.ts` `forkOriginAccepts`), 증분 계획 (`compositionRoot.ts` `writesPresentWith` — 그 prop 쓰기는 값 갱신이 아니라 구조 변경).
- **Button · ToggleButton 의 글자 · 글리프 (ADR-276)**: 팔레트 Button · ToggleButton origin 은 `Button > Icon{icon} + Text{label}` — 글자는 instance 의 `label` prop 이 Text 자식에 묶이고 (`presentWhen: "nonEmptyText"` — `label: ""` 이면 노드 없음 = icon-only + `aria-label`), 글리프는 `icon` prop (기본값 없음 — 비우면 채워지지 않은 `{icon}` 이 숨는다). Button 자체 `children` 문자열 · 자식 노드 명령 (`setIcon` · `clearIcon`) · IconButton origin 은 없다 (S2 에 없음). 중첩 Button 자리 (NumberField 증감 · Select trigger · ButtonGroup · Pagination · trigger …) 도 같은 template 을 받아 자기 글자를 `label` 로 적는다 (글자 없는 자리는 `label: ""`). FieldButton 은 `icon` 을 Button 의 Icon 자리에 묶는다.
  - Text 자식의 크기 · 색은 Button rule 의 child part rule (`buttonChildScaleRules` · 색 상속) — ToggleButton 도 같다 (`catalogToggleButtonGlyphOwner` 가 Text 도 소유). DOM 의 ToggleButton Icon · 글자 Text 는 작성 색이 없으면 inline `color: inherit` — 휴지 색을 inline 으로 박지 않는다 (RAC `[data-selected]` 가 버튼 색만 바꾼다). Button · ToggleButton 은 `CATALOG_TEXT_STYLE_CONTAINERS` — typography (letterSpacing · textAlign · textDecoration …) 가 Text 자식에 닿는다. 더블클릭은 Text 자식을 편집한다 (`resolveCatalogTextEditRecord`).
- **Button 모양 = S2 pill, 필드 안 버튼은 크기 모서리 (사용자 결정 2026-10-28)**: Button 규칙 `sizes[*].borderRadius` 는 `{radius.full}`. 필드 (Select · NumberField · ComboBox · SearchField · DatePicker · DateRangePicker) 가 소유한 Button 은 S2 의 필드 버튼이라 자기 크기의 모서리 (`FIELD_BUTTON_CORNERS`) 를 쓴다 — 모양의 주인은 그대로 Button 규칙 (부모 rule 은 배치만), 판정은 파생 `fieldButton` (`presence.ts` `catalogFieldButtonSize` — `triggerOwner` 로 part frame · control Group 을 건넌다). DOM 은 `data-field-button` → 규칙 `rootSelectors`, Canvas 는 정의의 조건 규칙 (`when: { fieldButton }`) → `catalogDerivedRestVisual` (작성 값이 이김 — `paintedNodeData` · Styles 실효값). 파생 prop 은 `accepts` 에 없으므로 검증은 `derivedVariantProps.ts` 목록만 받는다. NumberField 증감 · ComboBox · DatePicker · DateRangePicker 버튼은 S2 `controlBorderRadius('sm')` — 파생 `fieldButton` 이 `sm-<크기>` 이고 (`FIELD_BUTTON_FAMILY_OF_OWNER`) Button 규칙의 크기별 블록 (S · M 4, L · XL 5) 이 준다. 종류는 `<가족>-<크기>` — `sm` · `picker` (Select · Cascader) · `full` (SearchField 지우기), Pagination 만 `<크기>` (`catalogFieldButtonKind` 한 함수). template 에 모서리를 작성하지 않는다 (사용자 결정 2026-12-05 — 작성한 M 값 하나가 모든 크기에서 이겼다).
- **Toast (사용자 결정 2026-11-01)**: Library 의 Toast 원본 = **앱의 토스트 모양 하나** (RAC `MyToastRegion` — 페이지 요소가 아니라 팔레트는 넣지 않는다 `libraryOnly`; Site 「토스트 모양」 `toastShapeId` 가 root 가 Toast 인 사용자 컴포넌트를 고르면 Preview region 이 그것으로 그린다 — `runtime/toastShape.ts`, Do 는 데이터만). 원본 `component-toast` = `Toast > frame (S2 body — flex · wrap · 24 / 8) > frame (S2 ToastContent — 8 · baseline) > Text (S)` + S2 action Button (secondary · outline · static white, margin-start auto).
  - variant 아이콘 · 닫기는 노드가 아니라 Toast 가 자기 여백 안에 그린다 (`toastChrome.ts` — Canvas `catalogToastChromeShapes` · DOM `toast-variant-icon` · `toast-close-button`). 여백은 기기 두 벌 토큰 `{size.toast.*}` 이고 Canvas 상자는 파생 `_toastPaddingLeft/Right` (`presence.ts` `catalogToastEdges` → `catalogBoxModel`), DOM 은 rule `rootSelectors` 가 읽는다 — rule 의 size 블록은 px 숫자만 (Canvas 상자 변환 `typedCanvasBox` 은 비대칭 · 토큰 여백을 받지 않는다). 안 글자는 흰색 (파생 `color` — `catalogToastText`, Button 안 글자 제외). class 를 `toast-icon` · `toast-close` 로 두지 않는다 — Builder chrome 의 `feedback/Toast.css` 가 같은 번들에서 덮는다.
- **글자 소유 = template 바인딩 (ADR-254 Decision 5)**: template 이 부모 prop 에 묶은 글자 (`{label}` · `{title}` · `{description}`) 는 그 prop 이 정본이다 — Canvas 인라인 편집은 그 prop 에 쓰고 Properties 는 부모 소유로 안내한다 (`catalogRuntime/textBinding.ts`). 판정은 type 표가 아니라 바인딩이다 (InlineAlert 의 설명은 Content 너머). 자유 slot 에 넣은 글자 · 묶이지 않은 글자는 노드 자신의 것.
