---
description: 레이아웃 TS 경계 파일 작업 시 적용 — catalog runtime 의 레이아웃 재계산 경로 · 엔진↔TS 경계 (TS 잔존 계약) · 배치 직렬화 계약 · TS 쪽 금지 패턴 (한 줄씩). 엔진 (Rust) 불변식 · CSS 정합 색인 · 엔진 소속 배치 · parity 격자는 layout-engine-*.md, Why · 실측 수치 · 금지 패턴 전문은 skill reference (정합 원장)
paths:
  - "apps/builder/src/builder/workspace/canvas/layout/*.ts"
  - "apps/builder/src/builder/workspace/canvas/layout/engines/*.ts"
  - "apps/builder/src/builder/catalogRuntime/compositionRoot.ts"
  - "apps/builder/src/builder/catalogRuntime/canvasBinding.ts"
  - "apps/builder/src/builder/catalogRuntime/textMeasure.ts"
  - "apps/builder/src/builder/workspace/canvas/wasm-bindings/engine*.ts"
  - "apps/builder/src/builder/workspace/canvas/wasm-bindings/layoutBridge.ts"
  - "packages/shared/src/catalog/runtime/compositionRoot.ts"
  - "packages/shared/src/catalog/runtime/boxModel.ts"
  - "packages/shared/src/catalog/runtime/layout*.ts"
  - "packages/shared/src/catalog/runtime/*Layout.ts"
  - "packages/shared/src/catalog/runtime/persistentLayoutTree.ts"
  - "packages/shared/src/catalog/runtime/gridStyleAdapter.ts"
  - "packages/shared/src/catalog/runtime/engineTypes.ts"
  - "packages/shared/src/catalog/runtime/presence.ts"
  - "packages/shared/src/catalog/transactions/transaction.ts"
  - "packages/engine/src/wasm.rs"
---

# 레이아웃 엔진 규칙

> **이 파일은 불변식만 담는다.** 각 줄의 Why · 실측 수치 · fixture 민감도 전문은 [정합 원장](../skills/composition-patterns/reference/layout-css-parity-ledger.md) — 엔진 배치 알고리즘이나 아래 줄이 다루는 경로를 바꾸기 전에 해당 절 (머리말 · position · 색인 행 원문은 원장 §부록 2026-11-15) 을 읽는다. 새 실측 기록은 원장에 쓰고 여기에는 한 줄만 더한다 (크기 상한: `pnpm docs:rule-size`).

- **page body 는 엔진 노드 둘** — 화면 상자 (body record: 프레임 크기 · 배치 · overflow, `display: block`) 와 내용 상자 (`::part:page-content`: display · gap · padding · line box, 자식이 사는 곳 — `pageBodySplit` · `wrapperPartOf`). body 에 페이지 높이를 `height` 로 넣지 않는다 (세로 flex 가 넘치는 자식을 압축한다). Height 미저작 · `auto` · `fit-content` → 프레임 `height: fit-content` (키워드여야 한다 — `auto` 는 page 격자 행으로 늘어난다) + 내용 상자 `min-height` = Min H (`catalogPageContentMinHeight`). Height 저작 → 프레임 = 그 높이 (`catalogPageFrameHeight`) · 내용 상자 `height: 100%`. 내용 상자를 바꾸는 값 (gap · display …) 은 그 part 의 style 이다 — 미리보기 (`previewRecord`) · 형제 판정 (`blockFlowSiblingsFixed`) 도 part 를 읽는다.
- 측정 leaf 의 세로 flex 최소 높이는 min(내용, 직렬화된 px 높이) 를 `contentMinHeight` 로 넘긴다 — 높이가 글리프 · ColorWheel 지름에서 온 경우도 (`styleOf` 의 `out.height`).
- flex 주축에 직접 넣은 크기 (`sizing` px · 직접 쓴 `%` · `vh`) 는 `flex-shrink: 0` — 해석 단계 `catalogFixedMainShrink` (`fillLayout.ts`) 가 record 에 싣고 Canvas · DOM 이 같이 읽는다. 크기를 쓸 때 shrink 를 함께 저장하지 않는다. rule 기본 길이 · 직접 넣은 Shrink 는 제외.
- Ratio 잠금은 따라가는 축을 `fit-content` 로 문서에 쓴다 (`catalogRatioCommand`). 계산은 엔진 · 브라우저의 CSS 규칙 그대로 — TS 에서 규칙 기본 크기를 몰래 빼지 않는다.
- 접힘 재측정 (`settleTagRows` · `settleBreadcrumbs`) 은 그 step 이 바꾼 root 의 목록만 (`inRoots`) — page 의 안쪽 배치는 다른 page 를 읽지 않는다.

> **분할 (2026-12-15)**: 이 파일은 TS 경계 (재계산 경로 · 직렬화 계약 · TS 잔존 계약 · 금지 패턴) 만 담는다. 엔진 (Rust) 불변식 한 줄씩 · §엔진 CSS 정합 규칙 색인 → [layout-engine-css-parity.md](layout-engine-css-parity.md) · §display: contents · §position:absolute / fixed · §실제 inline 자식의 측정과 배치 · waterfall → [layout-engine-placement.md](layout-engine-placement.md) · §기본 축은 격자가 잠갔다 (사각 표) → [layout-engine-parity-grid.md](layout-engine-parity-grid.md).

> 아키텍처/WASM 경계: [layout-engine.md](../skills/composition-patterns/reference/layout-engine.md) · **엔진 CSS 정합 실측 기록 전문**: [layout-css-parity-ledger.md](../skills/composition-patterns/reference/layout-css-parity-ledger.md)

## 레이아웃 재계산 경로 (catalog runtime — 2026-10-04 개정)

> ADR-248 Phase 4 (2026-10-03) 뒤 production 레이아웃은 shared **`runtime/compositionRoot.ts`** (`packages/shared/src/catalog/runtime/` — builder `catalogRuntime/compositionRoot.ts` 는 재수출) 가 `PersistentLayoutTree` 를 직접 몬다. 옛 `layoutVersion` 카운터 · 5-심볼 2계층 체인은 대상 파일과 함께 삭제됐고, 같은 이름의 상수는 테스트용 파생 view 로만 남았다 (§금지 패턴 · 삭제된 이름: [reference §3](../skills/composition-patterns/reference/layout-engine.md)).

편집 한 번이 레이아웃까지 가는 길 (순서대로):

| #   | 단계                       | 위치                                                                                                            | 판정                                                                                                                                                                                                                                                                               |
| --- | -------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | transaction 의 layout 영향 | `operationAffectsLayout` · `PAINT_ONLY_VISUAL_KEYS` (`packages/shared/src/catalog/transactions/transaction.ts`) | **제외 방식** — 구조 변경과 모든 op 가 layout 영향이고, `patchNodeVisual` (· visual scope 의 `patchDefinitionOverride`) 중 키가 paint-only 목록 (칠 · 모서리 · 그림자 · transform · zIndex 류 — 정본은 상수) 에 있을 때만 아니다. `setNodeField` 는 `fillSizing` · `visibility` 만 |
| 2   | 재계산 여부                | `CatalogCompositionRoot.plan` (`compositionRoot.ts`)                                                            | 값 변경 step: `computeLayout = 대상 root 있음 && (impact.layout \|\| layoutPlanChanged)` — paint-only 표시가 실제 상자 변화를 가리지 못한다. 구조 변경: 영향 root 가 있으면. 소유 노드 삭제 · 순서 변경: 항상                                                                      |
| 3   | 노드 style 변경 판정       | `planRecord` → `styleChanged = !old \|\| frameChanged \|\| !sameFields(styleFor(old), style)`                   | **키 목록이 없다** — `styleOf` 가 만든 엔진 입력 (`NodeStyle`) 전체를 비교한다                                                                                                                                                                                                     |
| 4   | 엔진에 반영                | `applyRecord` → `PersistentLayoutTree.addNode` / `updateNodeStyle`                                              | `updateNodeStyle` 은 직렬화 JSON 이 같으면 WASM 호출을 건너뛰고 (`_lastJsonMap`), 다르면 `updateStyleRaw` → 엔진 `update_style` 이 조상까지 dirty 전파                                                                                                                             |
| 5   | 계산 · 줄바꿈 재측정       | `apply()` → `layout.computeLayout` → `rewrap`                                                                   | `rewrap` = 확정 폭 기준 재측정 — 텍스트 leaf 높이 · 가상 grid 열 · calendargrid 높이 (계약: §TS 잔존 계약)                                                                                                                                                                         |
| 6   | Canvas 반영                | `canvasBinding.ts` — `root.subscribeCanvas` dirty → `root.getGeometry` rect diff                                | 바뀐 rect 의 subtree 명령만 다시 만들어 끼운다 (`presentationRevision` 로컬 증가). 전역 카운터 없음                                                                                                                                                                                |

- `buildFull` 은 bind 때 (`buildLayout`) 와 롤백 (`restore` · `restoreLayout`) 에서만 쓴다. 편집은 전부 증분 (`addNode` · `updateStyleRaw`) 이다.
- Grid auto 행 기여는 auto 뿐 아니라 min/max/fit-content 높이 자식도 padding · border 를 포함한다 (solve 반환이 content-box).
- **엔진 입력의 유일한 직렬화기는 `styleOf`** (`compositionRoot.ts`). 길이는 `px()` 로 `"Npx"` 문자열, grid track 은 `containerTracks` 가 `parseGridTemplate` 로 배열, 텍스트 측정 스칼라 (`contentMinWidth` · `contentMaxWidth` · `contentHeight`) 는 TS 측정값, 상속 줄 높이는 `inheritedLineHeight`.

### 새 레이아웃 키를 추가할 때 (체크리스트)

1. **`styleOf` 가 그 키를 엔진 입력으로 내보내는가** — 내보내지 않으면 엔진에 닿지 않는다 (3단계의 비교 대상에도 없다). 엔진 `NodeStyle` 에 필드가 없으면 엔진부터.
2. **paint-only 목록에 넣지 않는다** — 상자 크기 · 위치를 바꿀 수 있는 키를 `PAINT_ONLY_VISUAL_KEYS` 에 넣으면 1단계가 재계산을 건너뛴다 (2단계의 `layoutPlanChanged` 가 `styleFor` 변화로 다시 잡지만, 그 판정에 의지하지 않는다). 반대로 정말 칠만 바꾸는 키는 넣어야 불필요한 재계산이 없다.
3. 길이는 문자열, track 은 배열, 스칼라는 숫자 — 아래 §배치 직렬화 계약.
4. live 로 확인 — 값을 바꾼 직후 (새로고침 없이) Canvas 상자가 따라오는가. 새로고침 뒤에만 맞으면 증분 경로 (4단계) 를 의심한다.

### 재확인 필요 — 옛 경로가 full rebuild 로 피하던 증상

**catalog 경로에는 옛 grid full rebuild 가드가 없고**, 재현 여부를 확인한 기록도 없다. 기존 grid 컨테이너의 padding · gap · gridTemplate · 크기 변경 뒤 1줄로 무너지거나 (새로고침 뒤 정상) 새로 넣은 컨테이너의 자식 배치가 비면 엔진 `update_style` 의 grid 캐시 무효화 · `create_node` + `set_children` 증분부터 본다 (TS 에 rebuild 가드를 되살리는 것은 엔진 수정이 막혔을 때만). 옛 가드의 실측 원문: [reference §3](../skills/composition-patterns/reference/layout-engine.md).

## 엔진 선택

- production 은 `PersistentLayoutTree` 와 `parseGridTemplate` 만 쓴다 (본체는 `packages/shared/src/catalog/runtime/` 의 `persistentLayoutTree.ts` · `gridStyleAdapter.ts`). 계산은 단일 자체 Rust WASM (`packages/engine`, ADR-916 Implemented 2026-07-06) 이 하고, TS 는 `styleOf` 로 입력을 직렬화할 뿐이다. 옛 style 어댑터 삭제 · `Taffy*` → `Engine*` 개명 이력: [reference §1](../skills/composition-patterns/reference/layout-engine.md)

## 옛 TS 레이아웃 파이프라인 — 삭제됨 (2026-10-05)

옛 `fullTreeLayout.ts` 와 그것만 쓰던 TS 전처리 · parity 하니스의 pipeline leg 는 production 에서 닿지 않아 삭제했다 (사용자 판정 2026-10-05 — 삭제 목록 원문: [reference §3](../skills/composition-patterns/reference/layout-engine.md)). production 은 §레이아웃 재계산 경로 하나다.

- parity 하니스는 DOM leg ↔ engine leg (엔진 CSS 정합) 와 `adr248Catalog*` (catalog root ↔ catalog DOM) 만 남았다. 옛 파이프라인이 덮던 텍스트 leaf 스칼라 축은 `adr248CatalogTextLeafScalar` 가 catalog 경로로 잰다.
- 남은 TS 보조 모듈 (`layout/engines/` — 사용처 표는 [reference §4](../skills/composition-patterns/reference/layout-engine.md)): 텍스트 측정 (`utils.ts` — `catalogTextMeasure` 의 Canvas 2D 폴백) · CSS 값 파서 (`cssValueParser.ts` · `cssResolver.ts`) · overflow/shadow 해석 (`implicitStyles.ts` 잔여) · `PersistentLayoutTree` 감싸개 (엔진 주입). `defaultDisplay.ts` 는 Styles 패널 tier seed 전용이다.

## 배치 직렬화 계약 — 숫자 하나가 페이지 레이아웃을 끈다

엔진 `NodeStyle` 의 길이 필드는 전부 `Option<String>` 이라 숫자가 들어오면 엔진이 **배치 전체**를 거부한다 (`invalid type: integer, expected a string`) → **그 페이지 레이아웃이 통째로 사라진다**. 요소 하나의 값 하나가 페이지 전체를 끄는 구조다.

- production 직렬화기는 `styleOf` (`compositionRoot.ts`) 하나다. 길이는 지역 `px()` 가 숫자를 `"Npx"` 문자열로 바꾼다 (width · height · gap · padding · inset). 새 길이 필드도 `px()` 를 거쳐야 한다.
- 타입별 계약: 길이 = 문자열 / `flexGrow`·`flexShrink`·`aspectRatio`·측정 스칼라 = 숫자(f32) / grid track = 배열 (`containerTracks` → `parseGridTemplate`). `order` 는 `NodeStyle` 미선언이라 무시된다 — 순서는 `NodeEntry.children` · `PageEntry.children` 배열이 정본이다 (ADR-118, `order_num` 은 없다).
- **전례 2건** (옛 파이프라인 시절): `rowGap: 4` + `display:grid` (2026-07-06, ProgressBar/Meter/Slider) · `flexBasis:"0px"` block 자식 (2026-07-27). 둘 다 정규화를 우회한 덧쓰기 경로였다.
- 감시: `flexItemDimContract.browser.test.ts` (engine leg 에 문자열 길이를 싣는 계약 fixture).

### 금지 패턴

- ❌ 엔진에 길이를 숫자로 전달 (`flexBasis: 0`) — 숫자→문자열 변환은 직렬화기 책임

## TS 잔존 계약 (ADR-164 Phase 3 — 엔진↔TS 경계 규칙)

다음은 **의도적으로 TS 에 남는** 것들이다. 엔진 gap 처럼 보여도 아래 사유가 유효한 한 엔진 이관·중복 구현 양쪽 모두 금지 — 변경은 해당 사유를 뒤집는 ADR 로만:

| 잔존                                                                                                                                           | 사유                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 텍스트 leaf 측정 스칼라 공급 (`contentMinWidth` · `contentMaxWidth` · `contentHeight` — `compositionRoot.ts` `styleOf` + `catalogTextMeasure`) | 폰트 측정 = CanvasKit paragraph (준비 전 Canvas 2D) 가 oracle. 엔진 자체 텍스트 측정 도입 금지. **경계 = 폰트 측정은 TS / 구조 집계는 엔진** (ADR-169) — 컨테이너 intrinsic 은 자식 값의 집계라 TS 가 공급하면 레이아웃 재구현이 된다 |
| 비텍스트 합성 leaf 측정값 (glyph · drop zone 등, `styleOf`)                                                                                    | 그리는 쪽이 정한 크기 — 엔진이 알 수 없는 콘텐츠 크기만 스칼라로 넘긴다                                                                                                                                                               |
| `rewrap` — **확정 폭 기준 재측정** (`compositionRoot.ts`, ADR-165 Phase 2)                                                                     | 텍스트 leaf 의 height-for-width 재측정 + 예외 둘 (표 아래) — 그 밖의 폭 재보정으로 확장 금지 (폭 축은 엔진 소유)                                                                                                                      |
| f32 `Math.ceil` 보정 (`catalogTextMeasure` 의 정수 스칼라)                                                                                     | 엔진 f32 ↔ JS f64 정밀도 경계 — 흡수 대상 아님                                                                                                                                                                                        |
| 레이아웃 재계산 판정 (transaction `impact.layout` + `planRecord` 엔진 입력 diff)                                                               | 문서 transaction 이 판정 정본 — 마샬링 비용 > 계산 비용. 측정 스칼라는 문서 키가 아닌 `styleOf` 파생값이라 diff 가 그대로 잡는다 (§레이아웃 재계산 경로)                                                                              |

`rewrap` 의 일: 텍스트 leaf 를 확정 폭으로 다시 재 `wrapHeights` → `updateNodeStyle` → `computeLayout` 한 번 더. 예외 둘 — 가상 grid (`_rowDisplay: virtual`) 는 확정 폭에서 `catalogVirtualGridStyle` 로 열을 다시 내고 (ADR-310 Phase 8, grid 마다 `computeLayout`), calendargrid 는 폭 기준 높이를 다시 낸다.

역방향(재침식)도 같은 강도로 금지: **CSS 표준 의미론의 새 gap 을 발견하면 TS 보정이 아니라 엔진 구현이 기본 경로** (ADR-164 Decision — Step 5.7 형 coarse 근사 재생산 금지).

잔존 목록에 없는 것: 컨테이너의 **intrinsic 키워드** 선해석 (ADR-170 — 엔진이 측정으로 소유, 색인 §8) · 컴포넌트별 TS 주입 (구조값은 catalog rule 의 containerStyles · part rules 가 공급). 제거 경위: 원장 §부록 B.

## 금지 패턴

- **상자를 바꿀 수 있는 키를 `PAINT_ONLY_VISUAL_KEYS` 에 넣기 금지** → transaction 이 재계산을 건너뛴다 (§레이아웃 재계산 경로 1단계)
- **`styleOf` 를 거치지 않고 엔진 입력을 만들거나 덧쓰기 금지** → 직렬화 계약 (문자열 길이 · track 배열) 이 한 곳에 있어야 한다. grid track 문자열 (`gridTemplateColumns: "1fr auto"`) 도 그대로 보내지 않는다 — `containerTracks` 가 `parseGridTemplate` 로 배열화
- **TS IFC 시뮬레이션 재도입 금지** (ADR-923 Phase 5, 2026-09-02) → block 부모 + inline-level 자식을 flex row wrap 으로 합성 / inline-block 을 크기 고정 block leaf 로 / block 형제 width:100% 보정 / TS blockify / vertical-align→alignItems 근사 — 전부 삭제됐고 엔진 `display.rs` (outer/inner) + `block.rs` (line box) + `tree.rs` (blockify) 가 맡는다. 엔진 입력의 기본 display 는 `catalogBoxModel` (`boxModel.ts`) 하나가 정한다 — record 의 `layout.display`, 없으면 `blockBindings` 는 block · 그 밖은 flex (`resolveDefaultDisplay` 는 Styles 패널 tier seed 전용)
- 텍스트 leaf 에 width/minWidth 주입 재도입 금지 → 측정 스칼라 계약 (`contentMinWidth`/`contentMaxWidth`) 이 대체 (ADR-165 — 재도입 시 스칼라와 이중 적용)
- 자식 보유 컨테이너의 intrinsic 키워드(`min/max/fit-content`) 를 TS 에서 선해석해 주입 금지 → 엔진 소유 (ADR-170 — `measure_intrinsic_width` + `solve_node` 키워드 해소). 자식 없는 합성 leaf 만 예외
- used size clamp 를 부모 intake 에만 걸기 금지 → 인라인 축도 `solve_node` 가 dispatch 전에 clamp (ADR-170 — 상자만 clamp 되고 자식은 clamp 이전 폭으로 배치됨)
- `rewrap` 을 폭 재보정 용도로 확장 금지 → §TS 잔존 계약의 `rewrap` 행 (ADR-165 Phase 2 — 폭 축은 엔진 소유, 예외는 그 절에 적은 둘뿐)
- overflow 기준 flexShrink 주입 보정 (구 Step 5.7) 재도입 금지 → automatic minimum size 는 엔진 소속 (`flex.rs` §4.5, ADR-164 + ADR-165 정확 min-content)
- `display` 는 **CSS 값 그대로** 엔진 경계로 운반 (`styleOf` 가 `box.display` 를 그대로 싣는다 — 미인식 값의 `block` 폴백은 엔진 `parse_display`) — inline-flex/inline-grid/inline-block 의 outer 를 TS 에서 지우는 정규화 (구 `toBatchDisplay` · `flexStyleAdapter` inline-flex→flex · `toEngineDisplay` inner-only) 재도입 금지. outer(line item)/inner(solver)/flex·grid 자식 blockify 는 엔진 `display.rs`·`tree.rs` 소유 (ADR-923 Phase 5, 2026-09-02)
- 옛 TS 파이프라인 (`fullTreeLayout` · `enrichWithIntrinsicSize` · `applyImplicitStyles` · `propagationRegistry`) 부활 금지 — 엔진 입력은 `styleOf` 하나 (2026-10-05 삭제)

## paths 관리

`paths` 는 production 레이아웃 경로만 — 패널 `builder/layout` · `styles/layout` 은 매칭하지 않는다 (매칭하면 패널 작업에 본 규칙 전량이 실린다). 새 레이아웃 파이프라인 경로가 생기면 frontmatter 에 등재.
