---
description: Canvas/Skia 렌더링 관련 파일 작업 시 적용
paths:
  - "apps/builder/src/builder/workspace/canvas/**"
  - "**/nodeRenderers*"
  - "apps/builder/src/builder/catalogRuntime/canvas*.ts"
  - "apps/builder/src/builder/catalogRuntime/ruleShapes.ts"
  - "apps/builder/src/builder/catalogRuntime/textMeasure.ts"
  - "packages/shared/src/catalog/runtime/rulePaint.ts"
  - "packages/shared/src/catalog/runtime/compositionRoot.ts"
  - "packages/shared/src/catalog/runtime/presence.ts"
  - "packages/rendering/src/renderers/*.ts*"
  - "packages/rendering/src/renderers/utils/*.ts*"
---

# Canvas 렌더링 규칙

> 항목에서 뺀 사건 · 실측 기록 (Why) 일부는 [rule-why/canvas-rendering.md](../skills/composition-patterns/reference/rule-why/canvas-rendering.md) 에 있다 — 같은 증상을 디버깅하거나 규칙을 바꿀 때 읽는다.

> **주제별 분할 (2026-12-15)** — 절 번호는 그대로다. 아래 절 · 항목은 그 주제의 코드 파일을 읽을 때 자동 로드된다.
>
> - §2 Component Spec · §2.5 `_hasChildren` · §2.6 Container style pipeline · §4 Spec-CSS 경계 · §5 토큰/테마 · §6 레이아웃 통합 · 상자 · 칠 항목 → [canvas-rendering-shapes.md](canvas-rendering-shapes.md)
> - §8 Overflow Scroll · 「대량 페이지 작업 범위」 · top layer · overlay 그리기 순서 → [canvas-rendering-scene.md](canvas-rendering-scene.md)
> - 글자 · 서체 대칭 항목 (측정 동기화는 이 파일 §3) → [canvas-rendering-text.md](canvas-rendering-text.md)

> **SSOT 체인 연계**: Skia 렌더는 [ssot-hierarchy.md](ssot-hierarchy.md) **D3(시각 스타일)의 direct consumer**. CSS/DOM consumer와 **대등(symmetric)** — 한쪽이 다른 쪽 기준 아님. 대칭 = "시각 결과의 동일성" (구현 방법 자유). catalog 가 D1(DOM) 침범 금지.
>
> **2026-07-08**: D3 SSOT 는 [ADR-142](../../docs/adr/completed/142-starter-spec-component-system-cutover.md)(Implemented) 로 catalog(`COMPONENT_RULES_TABLE`) + theme/tokens 로 전환됨. 본 문서의 "Spec" 이라는 낱말은 옛 이름이다 — 컴포넌트당 spec 파일과 `packages/specs` 는 ADR-248 (2026-10-04) 에서 삭제됐고 Frame/Group/Slot 도 catalog 경로다 (ADR-036 은 Superseded by ADR-142).
>
> 구현 상세는 [canvas-details.md](../skills/composition-patterns/reference/canvas-details.md) 참조

## 0. 렌더링 버그 수정 원칙 (CLAUDE.md 에서 이관 2026-08-31)

- 말줄임은 같은 서체·문자열의 레이아웃 측정 폭과 실제 가용 폭을 비교하고, 문단 캐시도 같은 판정을 사용한다.

- 컨테이너 기본 모서리는 CSS와 Canvas가 함께 읽는 크기 규칙에 둔다. 래퍼가 data 속성을 생성하면 해당 prop을 넘기고, 균등 flex의 basis는 Hug 콘텐츠 계산을 보존한다.

2개 렌더링 타겟 (CSS/Skia)의 catalog 정의·origin template → CSS·DOM·Skia consumer → editor 경로를 함께 확인하고 `/cross-check`로 검증한다. 구조·상태 조립은 [RAC 조립 계약](../skills/composition-patterns/rules/domain-rac-composition.md)을 따른다. 동일 패턴은 관련 소비자를 검색하되 요청 범위만 수정한다.

- 같은 루트 상자는 CSS `structure.containerStyles`와 Canvas `containerStyles` 정의를 공유하고 typed box 변환을 거친다. **Why:** Button·ToggleButton의 Canvas 복사본에서 `width: fit-content`가 빠져 flex column에서 342px로 늘어났으며, CSS는 각각 약 68px·115px를 유지했다. trigger와 popover처럼 서로 다른 상자는 합치지 않는다.
- rule `containerStyles` 의 키는 Canvas 상자 키 (`CATALOG_CANVAS_BOX_KEYS` · `BOX_LAYOUT_KEYS`) 와 CSS 생성기 (`emitContainerStyles`) 양쪽에 있어야 닿는다 — 한쪽에 없으면 rule 에 적어도 조용히 버려진다. DOM 어댑터에 직접 쓴 상자 값 (inline style) 은 rule 로 옮긴다. **Why (2026-11-13):** ProgressCircle 의 `flex-shrink: 0` 이 DOM 어댑터 inline 에만 있어 Height 100% 세로 flex body 에서 Canvas 만 원을 32 → 11 로 눌렀고, SegmentedControlItem 이 rule 에 적은 S2 `flexShrink: 0` 은 두 consumer 모두 버리고 있었다 (`bodyColumnFlexSqueeze.test.tsx`).
- 콘텐츠 높이를 유지하는 버튼 루트는 `height: fit-content`를 선언하고 CSS size 축의 `auto`로 덮거나 typed box에서 숫자만 남기지 않는다. **Why:** row Frame 400px에서 기본 버튼이 양쪽 renderer 모두 400px로 stretch됐고, ButtonGroup은 별도 DOM 경로에서 catalog 높이 전달도 누락됐다.
- 배경 이미지는 box의 fill 층에서 border·inset shadow·content보다 먼저 그리며, 각 fill 층의 alpha를 독립 적용한다.

- RichText baseline은 해당 폭에서 측정한 첫 줄 metrics가 소유하고 rewrap 뒤 엔진 입력도 같이 갱신한다.

- Canvas의 해석된 px 줄 높이를 편집기 CSS에 옮길 때 글자 크기로 나눈 단위 없는 비율로 복원한다.

- collection의 선택 Checkbox는 실제 slot 자식으로 배치하고, 그 배치는 저작 template Layout에 기록한다. **Why (2026-11-05):** Select multiple의 직접 그린 checkbox가 Text와 겹쳤다. 런타임 grid/padding 보정은 Design Layout 값과 실제 배치를 갈라놓으므로 쓰지 않는다. ListBox option이 접근성·선택을 소유하고 slot은 별도 input 없이 상태를 표시한다.

- 실제 collection 선택 부품을 배치하면 옛 pseudo-glyph용 조상 padding·absolute icon 규칙에서 제외한다.

- Picker Popover의 collision 여백은 트리거 폭을 보존할 수 있는 범위로 제한하고 위치·폭 상한에 함께 사용한다.

- Picker single의 check도 실제 Icon 부품으로 두고, 모드별 부품 제외를 Canvas·Preview·Layers에 같이 적용한다. selection Checkbox의 Selected 편집은 옵션의 key 를 picker 의 선택 값에 넣고 뺀다 (ADR-308 — 옵션 자신의 `isSelected` 는 없다). **Why (2026-11-05):** 렌더러가 그린 single check는 Layers에 없고 숨긴 Checkbox만 남았다. Checkbox 자체에 Selected를 써도 ListBoxItem의 상태가 덮어 체크가 바뀌지 않았으며 Preview 초기값도 옵션을 읽지 않았다. single check의 Grid 행 중앙은 min-height로 늘어난 옵션 전체 중앙과 다르므로, 저작 Layout에서 옵션 전체 높이를 기준으로 배치한다. DOM의 기존 `translate: 0 -50%`에 `margin-top: -8px`를 더하면 위로 이중 보정되므로 음수 margin을 추가하지 않는다. 선택 열 24px 안의 16px Icon은 항목 padding 4px에 열 내부 여백 4px를 더한 left 8px로 맞춘다. multiple의 selection Checkbox도 슬롯 폭 24px와 내부 `alignItems: center`를 저작 Layout에 명시해 control이 왼쪽에 붙지 않게 한다.

## 1. Skia 단일 렌더러 (ADR-900)

- grid 안내선·셀 교환은 `hidden` 또는 `display: none`인 자식을 배치 항목에서 제외한다.
- 레이아웃 입력·편집 계산은 shared `layoutParticipation.ts`의 참여 판정을 사용한다. Grid·간격 표시는 조상의 표시 여부도 확인하고, 삭제·Hug 점유 계산과 숨긴 자식의 저작 Grid line 재매핑을 분리한다.
- Skia 가 화면을 그리고, 포인터 판정은 같은 command stream 의 맵을 읽는다 (`CatalogCanvas.tsx` 핸들러 · `canvasPick.ts`). 엔진 계산 결과 (x/y/w/h) 로 직접 배치한다. 다른 렌더러 · 레이아웃 층을 끼우지 않는다.
- 부분 갱신 영역은 device pixel 정수 경계로 바깥 정렬하고, clear·재렌더·standby 복사에 같은 AA 없는 clip을 쓴다. contributor 조회도 정렬된 영역을 scene 좌표로 역변환한다.

## 2.5.5. 칠 계약 — variant 조건 트리 하나 (ADR-297, 2026-11-02 3i)

variant 의 칠 (배경 · 글자 · 테두리와 그 상태 — hover · pressed · selected · emphasized · quiet · fillStyle · staticColor · disabled) 은 rule 의 `ComponentRuleVariant.paint` 조건 트리 하나가 정본이다. 우선순위 = 키 순서 (`default` 다음 키 순, 마지막에 맞는 가지가 이긴다).

- Canvas: `resolveCatalogPaint` 가 record 조건 (`isHovered` · `isPressed` · `isSelected` · `isDisabled` · `fillStyle` · `staticColor` …) 으로 트리를 평가해 primitive 에 `paint` 를 준다. primitive 는 해석된 `paint` 만 읽는다.
- DOM: `generate-css.ts` `variantPaintCssFor` 가 같은 트리를 `compileConditionTree` 로 `:where()` 블록에 compile 한다 (트리 순서 = cascade). 생성 sheet 의 기본 블록은 기본 variant 의 휴지 칠 (`VariantRestPaint` — 트리의 `default`) 만 싣는다.
- 투영기 (library 정의 · Design 패널) 는 `evaluatePaint` · `paintAt` 으로 같은 트리를 읽는다. Styles 패널의 칠 표시 (`useColorStyleValues.ts` — record 실효값 → `specPresetResolver.ts`) 는 `interactionState: "default"` — prop 상태 (disabled · selected) 는 보이고, hover · pressed 상태 카드는 휴지 값을 보인다 (설계).
- `ComponentVisualRule` 은 비-칠 값 (글자 굵기 · 글꼴 · 선 모양 · value 채움 색 · 아이콘) 만 싣는다.
- **composition 이 상자를 가진 rule 은 보이는 칠을 두지 않는다** (2026-11-02 Phase 3 닫힘): 생성 CSS 는 `compositionOwnsContainerBox` 인 rule (containerStyles 에 색이 없을 때) 의 variant 칠을 내지 않으므로, 그 트리에 바탕 · 테두리가 있으면 Canvas 만 그린다. 게이트 `adr297ContainerPaintGate.test.ts` (CheckboxGroup · RadioGroup · DisclosureGroup · Form · Pagination · Toolbar 가 그렇게 갈렸다). 두 consumer 의 칠은 실제 노드 트리 하니스 `adr297RealPaintParity.browser.test.ts` 로 잰다 — 합성 요소 (조상 · 부품 없음) 하니스의 차이는 artifact 가 대부분이다.

### 금지 패턴

- ❌ variant 에 칠 칸을 트리 밖에 따로 두기 (옛 `fill.<style>.<state>` · `colors` 접미사 키 · `VariantSpec` · `FillTokenSpec` 은 3i 에서 삭제) — 상태 칠은 트리의 조건 가지로
- ❌ 한 consumer 에만 상태 분기 추가 (Canvas 사슬 · 수동 CSS 상태 블록) — 두 consumer 가 같은 트리를 읽는다
- ❌ 상태 칠을 color-mix · opacity 같은 두 번째 파생식으로 (옛 `.button-base` ramp · disabled opacity) — 상태 값은 트리 leaf 로

## 3. 텍스트 측정 동기화

측정은 두 곳이다 (2026-10-04 개정). **레이아웃 측정** (엔진에 주는 텍스트 크기) 은 `catalogRuntime/textMeasure.ts` `catalogTextMeasure` — CanvasKit 이 준비되면 페인트와 같은 paragraph 로 재고 (기본 font feature 가 advance 를 바꾸므로), 준비 전에만 Canvas 2D (`utils/textMeasure.ts`) 로 잰다. **페인트 줄바꿈 hint** 는 `nodeRendererText.ts` 가 Canvas 2D 로 정한 줄바꿈을 `\n` 으로 넣어 CanvasKit 렌더에 강제한다 (ADR-051) — `needsFallback` (`utils/canvas2dSegmentCache.ts` — `ctx.letterSpacing` 미지원 브라우저의 letterSpacing · wordSpacing · `nowrap` / `pre` 등) 은 Canvas 2D hint 대신 CanvasKit 쪽 줄바꿈 전처리로 간다. 두 기준이 다르므로 줄 수 발산은 둘을 나란히 대조한다. ParagraphStyle 변경 시 **동시 업데이트**: nodeRendererText.ts · `catalogRuntime/textMeasure.ts` · specShapeConverter.ts · TextMeasureStyle 인터페이스.

- **구간 서식 글자 (ADR-299 — RichText)**: record 는 `props.children` 에 plain, `textRuns` 에 run 을 싣는다 (`compositionRoot.ts` `withState` · `previewRecord` · 증분 rebuild 가 `textRuns` 를 새 `children` 으로 다시 만든다). 측정 · Canvas · DOM 은 `runtime/textRunStyles.ts` 한 읽기로 run 마다 굵기 · 기울임 · 크기 · 색 · 장식선을 얻는다 — 측정 (`catalogTextMeasure` 4번째 인자) 과 Canvas paragraph 는 run 마다 `pushStyle`, 강제 strut 은 끈다 (큰 run 이 줄을 키운다 — CSS 줄 상자), Canvas 2D 줄바꿈 힌트를 넣지 않고 문단이 스스로 끊되, 그 줄이 CSS 와 다르면 (URL 을 「/」 뒤에서 끊음 · 상자보다 긴 낱말) 측정과 그리기가 같은 `tellParagraphLines` (`utils/textWrapUtils.ts`) 로 줄을 `\n` 으로 알려 준다. 공백 접기 · 힌트 · 알려 준 줄이 바꾼 글자 위 run 구간은 `utils/textRunAlign.ts` `alignTextRuns` 로 옮기고, 그리기는 옮긴 run 을 보유 문단과 같이 기억한다 (`retainedPaint` — 다시 그릴 때 원문 번호로 장식선 · token 을 놓지 않는다). 장식선: 노드 자신의 것은 run 으로 옮기고 (DOM span), 물려받은 것은 요소에 남아 모든 run 아래 글자 색으로 (frame 은 DOM 에 장식선을 쓰지 않는다 — 글자 요소가 inline 으로 받는다). **Why (2026-11-02)**: 증분 rebuild 의 「before 에서 버릴 필드」 목록에 `textRuns` 가 없어, ⌘Z 로 글자가 문자열로 돌아가도 Canvas 가 옛 run (마지막 글자 빨강 · 굵게) 을 그렸다 (live). 대칭 게이트 `tests/adr248-g3/adr299RichTextParity.browser.test.ts` (500 % raster ↔ DOM, fixture 10).
- CanvasKit `heightMultiplier`에 `halfLeading: true` 필수. **Why**: CSS line-height 상하 균등 분배
- fontFamilies: 측정기와 렌더러가 **동일한 배열** 사용. CSS 체인 전체를 `split(",")` → `resolveFamily()` 매핑. **Why**: font 설정 불일치 → 텍스트 줄바꿈 위치 어긋남
- strutStyle: 렌더러는 `heightMultiplier > 0` 이고 run 이 없을 때 `forceStrutHeight` (run 이 있으면 끈다 — ADR-299). 레이아웃 측정기는 strut 을 강제하지 않고 높이를 직접 낸다 — run 이 없으면 줄 수 × 줄 높이, 있으면 paragraph 높이 (`catalogRuntime/textMeasure.ts`)
- 측정 font: 텍스트 leaf 의 text · font 는 `textLeaf` (`compositionRoot.ts`) 가 catalog resolved record (`node.visual` · `catalogTextTypography`) 에서 읽는다 — 렌더와 같은 값
- Paragraph API: 콘텐츠 폭=`getLongestLine()`, max-content=`getMaxIntrinsicWidth()`. `getMaxWidth()` 사용 금지
- 측정 경로의 WASM Paragraph 는 **크기 미리보기 한 번 동안 leaf 마다 한 문단만** 보유한다 (ADR-319 Decision 3 — `textMeasure.ts` `holdMeasureParagraphs`): 보유는 크기 · 여백 · 간격을 바꾸는 미리보기의 호출자가 연다 (`workspace.holdMeasureParagraphs` — Canvas 크기 · 여백 손잡이, Styles 크기 · 여백 · 간격 칸 · 글자 편집 · 글꼴 크기는 열지 않는다), 같은 leaf 의 글자 · 서체 · run 이 바뀌면 이전 문단을 그 자리에서 지운다, 닫는 곳 = commit · 취소 · root 교체 · 글꼴 모음 변경 · Canvas teardown (진행 중 끌기 `cancel`) · `workspace.dispose`, 폐기는 즉시 `.delete()` (측정 문단은 그리기 호출에 넘기지 않는다), 결과 = 새 문단의 결과. 보유 키에 폭은 없고 폭마다 `layout(width)` 를 다시 부른다 — 폭이 든 수치 결과 캐시 (`textMeasureCache`) 는 그대로. 이 밖의 측정 경로 보유 (전역 LRU · 미리보기 밖) 는 금지 — 결과값만 (Canvas 2D 세그먼트 캐시는 결과값 폭만 보관). 렌더 측 paragraph 는 **텍스트 노드 소유 retained + deferred 폐기** (ADR-174 — 전역 content-키 LRU/상한 재도입 금지: 상한→퇴거→프레임 중 폐기가 텍스트 소실의 병인. paragraph 생성은 `MakeFromFontCollection` + 공유 FontCollection 경유만 — per-call `ParagraphBuilder.Make` 는 paragraph 마다 ~5.78MB variable font 인스턴스를 복제 보유시킨다, 정적 가드 `nodeRendererText.static.test.ts`)
- **Layout 보정 금지**: 측정 경로 (`catalogTextMeasure` · `utils.ts` 측정 함수) 에 `+2/+4px` 경험 보정 사용 금지. **Why**: 측정은 CanvasKit paragraph (준비 전 Canvas 2D) 의 값 그대로 엔진에 넘긴다. 남는 sub-pixel 차이는 **렌더링 단**(nodeRendererText.ts)에서 post-layout `getMaxIntrinsicWidth()` 교정으로 처리.
- **min/max-content 스칼라 경로 (ADR-165)**: 텍스트 leaf 폭 intrinsic 은 `styleOf` (`compositionRoot.ts`) 가 `catalogTextMeasure` (`catalogRuntime/textMeasure.ts`) 로 `contentMinWidth`(최장 단어)/`contentMaxWidth`(단일줄) 스칼라 2종을 측정해 엔진 NodeStyle 로 공급 — 엔진이 fit/min/max-content 공식과 §4.5 floor 를 소유. min-content 측정은 max-content 와 **동일 font 체인** (inline style 우선 fontFamily/fontWeight/fontSize) 필수 — 불일치 시 floor 가 다른 폰트 기준으로 어긋남. CanvasKit 준비 뒤에는 렌더와 같은 paragraph 로 재고, 준비 전에는 Canvas 2D (`utils.ts` `calculateMinContentWidth` · `calculateMaxContentWidth`) 로 잰다.
- **CanvasKit 오발 줄바꿈 교정**: nodeRendererText.ts에서 `paragraph.layout()` 후 `\n` 없는 단일줄 텍스트가 줄바꿈되면 `getMaxIntrinsicWidth() + 1`로 재layout. **Why**: Canvas 2D↔CanvasKit 엔진 차이로 같은 텍스트가 다른 폭으로 측정됨. CanvasKit 자체 측정 기반 교정이므로 경험적 tolerance 불필요.

## 6.5 Drag-and-Drop 원칙

- 시각적 offset 변경 금지 → **문서 명령** (`moveNodes` → `host.execute` → `workspace.execute`, `canvasGesture.ts`) 필수. **Why**: visual hack은 drop 시 원위치 + Skia 미동기화
- 좌표 변환: DOM clientX/Y → canvas 좌표 시 viewport offset + zoom 반영 필수. **Why**: pan/zoom 적용된 canvas와 DOM은 1:1 아님
- 이벤트 리스너: `useRef`로 핸들러 참조 유지. **Why**: 드래그 중 리렌더 → addEventListener 소실

## 7. 금지 패턴 종합

- ❌ Label generated CSS 부활 (부모 CSS 변수 상속 깨짐)
- ❌ CSS `var(--text-md)` 사용 (미정의 → `var(--text-base)` 사용)
- ❌ Label height에 `Math.ceil(fontSize * 1.5)` 같은 추정값 사용 (catalog `Label` size 블록 역참조 필수)
- ❌ `type: "arc"` 별도 사용 (HMR 이슈 → box + arc 데이터)
- ❌ 트랙에 circle + stroke (inset 차이 → arc 360° 사용)
- ❌ `size.height/2`로 세로 중앙 (`containerHeight/2` 사용)
- ❌ 레이아웃 타이밍을 우회하려는 `notifyLayoutChange()` 강제 호출
- ❌ parentElement를 useMemo 내 직접 참조 (stale closure)
- ❌ 히트한 원시 id 를 이동 대상으로 직접 전달 (session selection · 정규화된 `picking.target` 사용)
- ❌ 텍스트 leaf 에 width/minWidth 주입 재도입 (ADR-165 스칼라 계약과 이중 적용 — `contentMinWidth`/`contentMaxWidth` 공급이 정본.)
- ❌ overflow 기준 flexShrink 주입 보정 (구 Step 5.7) TS 재도입 (automatic minimum size 는 엔진 소속 — `flex.rs` §4.5, ADR-164. layout-engine.md §"TS 잔존 계약" 참조)

## 8.5–8.8 인터랙션 규칙 → [canvas-interaction.md](canvas-interaction.md)

히트 바운드(§8.5) · hover 그룹 하이라이트(§8.6) · 선택 박스 좌표계(§8.7) · 드래그 의도 판정(§8.8) 은 2026-08-31 분리 — `canvas/{interaction,selection}/**` · overlay/paint-order/pointer/drag 파일 작업 시 자동 로드.

## 9. 렌더 identity ↔ 편집 대상 분리 (ADR-248 catalog runtime — 2026-10-04 개정)

> 옛 Page Frame projection 경로 (ADR-135/136 — `::page-frame::` projected ID · `renderNodesMap` / `sceneNodesMap` · `resolveCanonicalMoveTarget` · `sceneVersion` signature · `canonicalDocumentToElements`) 는 ADR-248 Phase 4 에서 store 와 함께 삭제됐다. 원칙 (렌더 공간 id 를 문서에 쓰지 않는다) 은 아래 형태로 남는다.

- **identity 는 렌더 키, 문서 키가 아니다**: 해석된 노드의 `identity` = `instancePath` + `sourceId` (`packages/shared/src/catalog/resolution/positions.ts` `CatalogPosition`). composition root 레코드 · Canvas 명령 · overlay 가 이 키를 쓴다. 문서 · IndexedDB · 히스토리에는 저장하지 않는다.
- **편집은 `EditTarget` 으로**: 같은 position 의 `target` (소유 노드 또는 instance address 가 붙은 template position) 이 명령의 대상이다. identity 문자열을 쪼개 문서 id 로 쓰지 않는다. 이동 · 삽입은 `moveNodes` 등 catalog 명령 하나로 간다.
- **Canvas 무효화**: 전역 `sceneVersion` 카운터는 없다. `canvasBinding.ts` 가 `root.subscribeCanvas` dirty → rect diff 로 바뀐 subtree 만 다시 만든다 ([layout-engine.md](layout-engine.md) 「레이아웃 재계산 경로」 6단계).
- **root 에 붙인 구독은 root 교체를 따라간다**: breakpoint · 테마를 바꾸면 workspace 가 root 를 새로 만든다 (`workspace.subscribeRoot`). Canvas 가 root 에 직접 붙인 구독 (`subscribePreviews` 등) 은 그 콜백에서 새 root 로 옮긴다 (`CatalogCanvas.tsx`).
- 증분 step 에서 「이 instance 의 template 이 바뀐 prop 을 묶는가」 는 노드 자신의 정의만이 아니라 record 가 접은 층 (`collapsedSourceIds`) 의 정의 전부로 판정한다 (`compositionRoot.ts` `bindingDependents`).

## 9.5 페이지 레이아웃 적용 — 해석은 한 곳, consumer 는 둘 (2026-10-04 개정)

- 페이지는 레이아웃을 **body 를 레이아웃 정의 (`DefinitionEntry.usage: "layout"`) 의 instance 로 만들고 template slot 을 `fillSlot` override 로 채워** 적용한다 (`packages/shared/src/catalog/document/types.ts`, 생성 명령 `createLayout`).
- 펼침은 shared resolver (`catalog/resolution/resolver.ts` `resolveCatalogNode` · `positions.ts`) 한 곳이 한다. Canvas (`compositionRoot.ts`) 와 DOM (`domBinding.runtime.ts`, Preview 는 `preview/catalog/catalogPreviewSession.ts`) 는 같은 해석 결과 (`CatalogConsumerNode`) 를 소비한다 — 옛 경로처럼 축마다 합성 층 (`resolvePageWithFrame` · `projectPageFrameNode` · `pageFrameProjection.ts`) 을 두지 않는다.
- `workspace.root.pageFrameRects()` 의 "page frame" 은 Canvas 위 페이지 사각형이며 레이아웃 투영과 무관하다.

### 금지 패턴

- ❌ identity (`instancePath` + `sourceId`) 를 문서 · 히스토리 payload 에 저장하거나 명령 대상 id 로 직접 사용
- ❌ 레이아웃 · slot 펼침을 Canvas 또는 DOM 한쪽에 따로 구현 (D3 symmetric consumer — 해석은 resolver 하나)
- ❌ 레이아웃 적용 변경을 한 consumer 에서만 확인하고 종결 — Canvas · Preview 양쪽 확인 (`/cross-check`)

## 10. 게이트/플래그 단일 registry (2026-08-15)

- Canvas 게이트/플래그의 유일 정의처는 `wasm-bindings/featureFlags.ts`. 파일 밖 boolean 게이트 상수 신설 금지 — `featureFlags.test.ts` 의 registry 계약이 기계 집행 (registry 밖 게이트 상수 0건 + 게이트별 코드 소비처 ≥1)
- 소비자 0건이 된 게이트는 **삭제**한다 — 전환 계획·완료 사실은 ADR/CHANGELOG 가 기록. 의도적 보존은 `INTENT_PRESERVED` allowlist 에 사유와 함께 등재
- **Why**: ADR-900 잔재 게이트 9개가 소비자 0건인 채 "토글할 수 있는 것" 으로 잘못 읽히며 수개월 잔존했고, 발견 수단이 수동 전수 스윕뿐이었다 (스윕 기록: [rule-why/canvas-rendering.md](../skills/composition-patterns/reference/rule-why/canvas-rendering.md) §10). 가드는 발견 시점을 커밋 시점으로 앞당긴다

## 상세 레퍼런스

- [Canvas 렌더링 구현 상세](../skills/composition-patterns/reference/canvas-details.md)
