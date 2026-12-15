---
description: style-ssot.md §2 · §4 — 쓰기 · 미리보기 경로 (토큰 참조 commit · 보이던 값 지움) · Dirty 판정 배열
paths:
  - "apps/builder/src/builder/panels/styles/**"
  - "apps/builder/src/builder/components/property/[Pp]ropertyUnit*"
  - "apps/builder/src/builder/catalogRuntime/styleFields.ts"
  - "apps/builder/src/builder/catalogRuntime/styleDirty.ts"
  - "apps/builder/src/builder/catalogRuntime/restoredWrites.ts"
  - "apps/builder/src/builder/catalogRuntime/panelTokens.ts"
  - "apps/builder/src/builder/catalogRuntime/canvasGesture.ts"
---

# Style SSOT — 쓰기 · 미리보기 경로 · Dirty 판정 (§2 · §4)

> [style-ssot.md](style-ssot.md) 에서 분리 (2026-12-15) — 절 번호는 원래 파일 그대로.

## 2. 쓰기 · 미리보기 경로

| 편집                          | 경로                                                                                                                                                                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Styles 값 commit              | `panels/styles/catalog/catalogStylesHost.ts` `styleCommandOf` → `catalogStyleWritesOf` + `setFields` (활성 breakpoint 레이어) → `workspace.execute` 한 step                                                                               |
| Styles 미리보기 (드래그 · 휠) | `previewStyle` / `previewFills` → `workspace.root.previewRecord` — **레이아웃까지 반영, 문서 · 히스토리 쓰기 0**. 손을 놓을 때 commit 한 번                                                                                               |
| Fill                          | `setWholeField("fills")` + 파생 visual 제거                                                                                                                                                                                               |
| Reset                         | `catalogResetStyleWrites` (`catalogRuntime/styleDirty.ts`)                                                                                                                                                                                |
| Canvas 간격 핸들              | `catalogRuntime/canvasGesture.ts` — `visual.gap` / `visual.padding*`. 기본은 Spacing 단계 스냅 → 토큰 commit, 드래그 중 ⌘/Ctrl = 1px 리터럴 (ADR-298 Phase 4 — 단계표 `components/property/propertyUnitSteps.ts` 를 입력기 scrub 과 공유) |
| Layout 섹션 Gap 필드          | 한 줄 flex 는 주축 longhand (row → `columnGap`, column → `rowGap`), 그 밖 (wrap · grid · block) 은 `gap` — `resolveGapAxisProperty` (ADR-222, `panels/styles/utils/gapAxis.ts`)                                                           |
| Props (컴포넌트 설정)         | `catalogSemanticPatchCommand` — style 과 별개 축                                                                                                                                                                                          |

- 미리보기도 commit 과 같은 맥락으로 쓰기를 만든다 — `catalogStyleWritesOf` 에 record 의 `visual` 을 넘겨 border companion (`catalogBorderCompanionWrites`) 이 노드에 이미 있는 축을 채우지 않게 한다.
- **토큰 preset (Spacing · Radius · Border Width · Shadow · Font Size 의 단계) 은 노드에 토큰 참조 (`TokenUse`) 로 commit 된다 (ADR-298 Phase 2)** — 패널 값의 토큰 글자는 그 토큰의 CSS 변수 (`var(--spacing-md)` — `tokenToCSSVar`) 이고, `catalogRuntime/panelTokens.ts` 가 그 글자 ↔ `lib:token:<ref>` 를 잇는 유일한 자리다 (`catalogStyleWrites` 쓰기 · `catalogStyleView` 읽기). 칸은 칩 (단계 라벨) + **활성 테마 snapshot 의 해석값** 을 보인다 — `PropertyUnitInput.runtime.ts` `getCssVariableValue` · `panels/styles/utils/cssLengthPx.ts` 가 TokenRef 를 `resolveToken` 으로 푼다 (ADR-295 Decision 5). 숫자를 치면 리터럴, 토큰 값을 보기만 하고 떠나면 토큰 그대로 (D9). Gap 필드 (한 줄 flex 의 주축 longhand · grid Gap X · Y) 의 토큰은 그 longhand 의 토큰 참조다 (아래 Phase 3).
- **색 · inset · gap longhand 도 토큰 참조다 (ADR-298 Phase 3)** — fill 색 층 · 그라데이션 스톱 (`CatalogFillColor`) 과 layout 의 inset 네 변 · `rowGap` · `columnGap` (`LayoutTokenField`) 은 `string | TokenUse` 이다. 패널 글자는 토큰의 CSS 변수 그대로 — 색은 테마 변수 이름이라 토큰 이름과 다를 수 있다 (`{color.base}` = `var(--bg)`), 그래서 commit 값은 반드시 `tokenToCSSVar(ref)` 로 만든다 (`var(--<이름>)` 을 손으로 조립하지 않는다). fill 은 `panelFillLayers` · `panelFillItems` (`panelTokens.ts`) 가 문서 ↔ 패널 항목을 잇고, 미리보기 record 는 `panelResolvedFillLayers` (활성 모드 hex). resolver 가 record 를 활성 모드 `#RRGGBBAA` · px 로 풀고 출처를 남겨 DOM 이 변수로 쓴다. **Why (2026-11-02)**: Theme 스와치가 `var(--<이름>)` 을 commit 해 이름 ≠ 변수인 8 토큰 (`base` · `raised` · `layer-1` · `layer-2` · `elevated` · `neutral` · `neutral-subtle` · `neutral-subdued`) 이 토큰이 아니라 해석 불가 글자로 떨어졌다 (live 재현 — 단위 테스트는 이름 = 변수인 `accent` 만 썼다). 게이트 `adr298Phase3.test.ts` 「every Theme palette swatch's variable writes its token」.
- **값 쓰기는 「보이던 값과 같으면 지움」 을 거친다** — Styles commit · Fill · 캔버스 글자 편집 · 캔버스 spacing/resize 손잡이는 `catalogDropRestoredWrites` (`catalogRuntime/restoredWrites.ts`) 로 감싼다: 바뀐 키마다 그 키를 지운 문서로 record 를 그 쓰기가 닿는 breakpoint (쓴 층과 그보다 좁은 층) 에서 다시 해석해 (`root.resolveRecordOver`) 값 · 토큰 출처 · fill 이 같으면 같은 step 에서 지운다. 새 값 쓰기 경로도 감싼다 (구조 명령은 제외 — pruned 해석이 지금 scene 의 경로를 읽는다).
- 미리보기는 끌기가 끝난 뒤 다시 걸리지 않는다 — 섹션이 프레임에 미룬 미리보기는 host `previewEpoch` (확정 · `cancelPreview` 마다 증가) 가 바뀌었으면 버리고, host 는 `root.previewing(id)` 인 record 의 기록만 이어받는다.

## 4. Dirty 판정 배열

Styles 섹션 reset 버튼 · 탭 dot 은 `catalogDirtyStyleProps` (`catalogRuntime/styleDirty.ts`) 가 판정한다. CSS 키마다 **그 키가 매핑되는 typed field 에 값이 있는지** 로 본다 (같은 field 를 longhand 가 이미 보고하면 shorthand 를 중복으로 세지 않는다). 그래서 섹션 키 목록 (`panels/styles/sections/styleSectionProps.ts`) 에 **longhand 를 전부** 넣어야 한다 — `rowGap` 이 목록에 없으면 `layout.rowGap` 편집을 감지하지 못한다.

```ts
// ✅ 필수 — shorthand + longhand 전체
const LAYOUT_PROPS = [
  ...,
  "gap", "rowGap", "columnGap",
  "padding", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "margin", "marginTop", "marginRight", "marginBottom", "marginLeft",
];
```
