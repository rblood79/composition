# ADR-345: 디자인 시스템 한 벌 — D3 의 값 · 모양을 기본 (S2) 외 여러 벌로 (토큰 표 + type 단위 rule · 데이터 한 형식)

## Status

Proposed — 2026-12-14

- 사용자 요청: `/create-adr` (2026-12-14) — 방향 원문 「프로젝트의 빌더의 컴퍼넌트 시스템(패턴) 은 D1,D2,D3 로 단계별로 구분되어있다」 → 「#문제점, 웹빌더 이기에 다양한 디자인 시스템을 지원해야 하지만 theme마다 일관된 디자인 패턴을위해 token 이 적용되어있다. 문제점은 현재 D3규칙이 RAC(커스텀) 디자인에 고정되어서 외부 디자인 스킬을 설치 하려고해도 규칙위반에 걸리게된다」.
- 사용자가 이미 답한 것 (2026-12-14, 같은 대화의 선택 질문 — `/execute-adr` 는 다시 묻지 않는다):
  1. 한 벌이 기본 (S2) 과 달라질 수 있는 범위 = **값 + 모양** (토큰 값 + 컴포넌트 rule). DOM 구조 (D1) · prop 이름 (D2) 은 그대로.
  2. 받아들일 대상 = Claude 디자인 스킬의 결과 **와** 기성 디자인 시스템 이식 **둘 다** — 같은 형식으로.
  3. D3 의 값 권위를 「값 정본 = S2 설치본」 에서 「기본 한 벌 = S2」 로 바꾸는 일이므로 **구현 전에 ADR 먼저**.
  4. 첫 내장 한 벌 (구조 검증용) = **shadcn/ui 계열**. 코드가 모양을 계산하는 5 type (Gantt · EventCalendar · Timeline · StepList · Rating) 은 교체하지 않고 기본 한 벌의 모양을 쓴다.
- SSOT 경계 (결정 지점 3 — [premise-decision-points.md](../../.claude/rules/premise-decision-points.md)): D3 의 **소속은 그대로**이고 (catalog rule + theme/tokens 가 정본 · Canvas 와 Preview 가 대등한 소비자) 바뀌는 것은 D3 안의 값 권위 한 줄이다 — 위 3번 답이 그 확인이다.
- 선행 ADR 과의 관계: [ADR-295](completed/295-d3-token-values-s2-style-macro-scale.md) (D3 값 = S2 설치본) 는 **대체하지 않는다** — 그 계약과 게이트가 「기본 한 벌」 의 계약으로 범위만 좁혀진다. [ADR-227](completed/227-multi-theme-token-set-collection.md) (테마 컬렉션) · [ADR-302](completed/302-theme-color-two-axis-spectrum-ladders.md) · [ADR-344](completed/344-theme-accent-tone-contrast.md) (색 두 축) · [ADR-297](completed/297-rule-state-condition-tree-single-priority.md) (조건 트리) · [ADR-253](completed/253-base-ui-origin-reuse.md) (기본 UI 원본) 은 그대로 쓰고 위에 얹는다. 분류: 이 ADR 이 base (한 벌이라는 추상), 첫 내장 한 벌 (shadcn 계열) 은 그 응용으로 같은 ADR 의 Phase 3 이다 — 새 ADR 로 나누지 않는다.
- 조사 (2026-12-14, HEAD `e808cbdc0e` — 코드 읽기 · Node 측정 2건 · 공개 문서 4건 읽기. 브라우저 실행 확인 없음): 결론은 [breakdown §2 · §9](design/345-design-system-set-d3-values-and-shape-breakdown.md).
- 설계 리뷰 round 1 (2026-12-14, codex — [reviews/345.md](reviews/345.md)): HIGH 9건. 9건 모두 현재 코드에서 근거를 다시 확인했고 설계를 고쳤다 (같은 날). 수리 검증 round 전이다.
  > 반영: h1 세션 라이브러리의 D3 파생값을 한 벌 단위로 (Decision 5) · h2 저장형이 길이 식을 식 그대로 보존 (Decision 8) · h3 · h6 DOM 은 최종 표 전체에서 낸 sheet 로 기본 sheet 를 대체 (Decision 5), 공통 여백 식 칸은 삭제 · h4 DOM 루트 클래스를 공유하는 type 묶음 (Decision 4) · h5 spacing 설치 경로 · 굳은 복사 · 숫자로 다시 적은 Canvas 조건 (Decision 5 · R1) · h7 키까지 닫는 허용 목록 검증 (Decision 6 · R4) · h8 두 소비자가 같이 읽는 paint 의 조건 집합 (Decision 6 · R12) · h9 색 모델 둘의 대비 판정 (Decision 6 · R11). 집행 경로 문구 (Gates) 와 HEAD 의 기존 실패 (G1 선행 조건) 도 같이 고쳤다. 사실 대조표 [breakdown §2.10](design/345-design-system-set-d3-values-and-shape-breakdown.md#210-리뷰-round-1-에서-확인한-사실-2026-12-14).

## Context

### 도메인

**D3 (시각 스타일) 만 바꾼다.** D1 (RAC DOM · ARIA · 키 동작) 과 D2 (S2 prop 이름 · 선택지) 는 손대지 않는다. D3 안에서도 원칙 셋은 그대로다 — (1) 정본은 catalog rule + theme/tokens, (2) Canvas (Skia) 와 Preview · Publish (DOM + CSS) 는 같은 정본의 대등한 소비자, (3) catalog 에서 파생되지 않은 수동 CSS 금지. 바뀌는 것은 「그 정본이 한 벌뿐」 이라는 점이다.

### 문제

웹빌더의 사용자는 자기 사이트의 디자인 시스템을 골라야 한다. 지금 테마가 바꿀 수 있는 것은 색 (accent · tone) · Radius 배율 · border 폭 · 그림자 · 기본 서체 · 토큰별 델타이고, **컴포넌트 모양은 한 벌**이다.

| 고정된 것     | 위치                                                                                                                                  | 실측                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 규칙 문구     | `.claude/rules/ssot-hierarchy.md` D3 절 「값 정본 = S2 설치본」                                                                       | ADR-295                                                 |
| 토큰 기본 표  | `packages/rendering/src/primitives/` (`device.ts` `S2_CONTROL_HEIGHT` · `typography.ts` `S2_FONT_RATIO` · `radius.ts` · `spacing.ts`) | 치수 단이 S2 상수 한 벌                                 |
| 컴포넌트 모양 | `packages/shared/src/catalog/generated/componentRulesTable.ts`                                                                        | 182 type · 토큰 참조 2,253 · 치수 숫자 633              |
| 값 게이트     | `d3S2Alignment.static.test.ts` · `componentRulesTable.static.test.ts`                                                                 | 기본 표 · rule 값이 S2 와 같아야 통과                   |
| 입력 경로     | D3 금지 패턴 「catalog 파생이 아닌 수동 CSS」                                                                                         | 외부 스킬의 `:root` 토큰 + 손 CSS 는 값과 무관하게 위반 |

그래서 외부 디자인 스킬 (2026-12-04 Hallmark 검토가 이 이유로 부적합 판정) 이나 기성 디자인 시스템을 넣을 정당한 자리가 없다. 입력 경로 금지는 풀 수 없다 — Canvas 는 CSS 를 읽지 못하므로 손 CSS 를 허용하면 Canvas 와 Preview 가 갈린다.

### 레퍼런스가 보여 주는 것 (공개 문서 읽기 2026-12-14)

- **테마가 컴포넌트별 스타일을 갖는다** — MUI 는 테마의 `components.<MuiName>` 아래 `defaultProps` · `styleOverrides` (slot 별 CSS 객체) · `variants` (`{ props, style }` 배열) 를 둔다. Chakra 는 `defineRecipe` · `defineSlotRecipe` (`base` · `variants` · `compoundVariants` · `defaultVariants` · `slots`) 를 system config 의 `theme.recipes` · `theme.slotRecipes` 에 두고 컴포넌트가 key 로 찾는다. 둘 다 **DOM 구조는 그대로 두고 스타일만 컴포넌트 단위로 교체**한다.
- **스타일은 토큰 너머다** — shadcn `create` (2025-12) 의 style (Vega · Nova · Maia · Lyra · Mira) 은 「색만 바꾸지 않고 컴포넌트 코드를 다시 쓴다 — 글꼴 · 간격 · 구조」. 고르는 축은 컴포넌트 라이브러리 · 아이콘 · 기본 색 · 테마 · 글꼴이다 (사용자가 2026-11-06 에 테마 UI 레퍼런스로 지정한 것).
- **토큰 표준은 토큰까지만** — Design Tokens Format Module (2025.10) 은 `$value` · `$type` · 별칭 · 묶음의 JSON 형식만 정하고 컴포넌트 단위 모양은 다루지 않는다. 컴포넌트 모양의 교환 형식은 각 제품이 정한다.
- 차이: 위 제품들은 소비자가 DOM + CSS 하나다. 여기는 Canvas (Skia) 가 같은 값을 그려야 하므로 컴포넌트 스타일이 **CSS 객체가 아니라 두 소비자가 읽는 데이터 (rule)** 여야 한다 — 저장소에는 그 데이터 형식 (`ComponentRule`) 과 생성기가 이미 있다.

### 현재 구조에서 쓸 수 있는 것 · 걸리는 것 (실측 — [breakdown §2](design/345-design-system-set-d3-values-and-shape-breakdown.md#2-phase-0-실측-2026-12-14))

- rule 표에 함수는 없다 (182 type · 439 KB). 다만 상대 길이 식 (`ofHeight` · `scaled` · `center` · `em`) 은 로드 때 getter 로 바뀌어 `JSON.stringify` 가 그 순간의 px 로 굳힌다 (`packages/rendering/src/tokens/ruleLength.ts` `defineRuleLengthForms` · `LENGTH_REFS`). 실행 중인 표를 그대로 저장할 수 없고 식을 담은 작성 형식을 저장해야 한다.
- type 단위 덮어쓰기 자리가 이미 있다 — `resolveComponentRule(type, doc?)` 의 `doc.componentRules?.[type] ?? COMPONENT_RULES_TABLE[type]` (`catalog/resolvers/resolveComponentRule.ts`, 쓰는 쪽 0).
- 토큰 값 표를 통째로 바꾸는 지점이 이미 있다 — `installThemeMaps(snapshot)` (`catalog/runtime/themeMaps.ts`) · `catalogThemeVarsCss(snapshot)` (`catalog/runtime/domView.runtime.ts` 가 호출).
- CSS 생성기 (`packages/rendering/src/renderers/CSSGenerator.ts`) 의 import 그래프 44 파일에 Node 모듈 0. 162 type 전체 생성 11.5 ms (Node · 중앙값 · 7회).
- resolver 를 우회하는 읽기: 표 직접 읽기 21 파일 (모듈 로드 때 굳는 곳 2 — `rule/ganttBarColors.ts` · `runtime/sideNav.ts`) · 값을 담은 `catalog/rule/*.ts` export 직접 import 10 모듈 · S2 식 직접 사용 (`s2ControlPaddingY` 4 파일 · `S2_TOAST_EDGE` 2 파일).
- 수동 보충 CSS 48 파일 · 선언 2,414 · px 리터럴 352 (`Table.css` 451 · `TagGroup.css` 184 · `Toast.css` 180 …) — catalog 를 거치지 않는다.
- 5 type 은 `catalog/rule/*.ts` 의 함수가 모양을 계산한다 (`eventCalendarLayout` · `ganttLaneHeight` · `catalogRatingBox` · `catalogStepChromeAnchors` · `catalogTimelineChromeRects`).
- paint 메모 (`catalog/runtime/libraryVisual.ts` `paintMemos` · `libraryReadMemos`) 의 키는 `graph` · `revision` · `themeRevision` · 모드다.
- 세션 라이브러리는 rule 표를 한 번 컴파일해 쥔다 — `buildCodeCatalogLibrary` (`catalog/document/codeCatalogLibrary.ts`) 가 `propVisualRules` · `conditionalRules` · 부품 rule 을 만들고, Builder (`catalogRuntime/library.ts`) · Preview (`preview/catalog/catalogPreviewApp.ts`) · Publish (`apps/publish/src/App.tsx`) 가 각자 한 번 만든다. 테마를 다시 설치해도 이 값은 그대로다.
- 생성 CSS 는 0 이거나 빠진 속성의 선언을 내지 않고 (`CSSGenerator.ts` 의 `if (size.gap …)`), DOM 루트 클래스가 다른 type 의 것이면 sheet 를 내지 않는다 (`scripts/generate-css.ts` — TextArea 는 `.react-aria-TextField`, TokenField 는 `.react-aria-Token`).
- spacing 은 설치 맵에 없다 (`themeMaps.ts` `MAPS` 8 종). DOM 변수는 정적 `styles/theme/shared-tokens.css`, Canvas 는 모듈 로드 때 복사한 값 (`document/rulePartRules.ts` `CSS_SPACING_PX`) 을 쓴다. `document/manualBoxRules.ts` 는 rule 과 같은 값을 숫자로 다시 적은 Canvas 조건을 갖는다 (TabList 간격).
- 색 모델이 둘이다 — ADR-302 사다리와 `adaptive-v1` (ADR-344, `preset.colorModel`). 같은 역할 쌍의 대비가 모델에 따라 다르다.
- 한 문서의 활성 테마는 하나다 (`document/types.ts` `activeThemeId`).

### 제약

- **Hard — 기본 한 벌에서 동작 변경 0**: 한 벌을 고르지 않은 문서의 생성 CSS 는 바이트 동일 (`generate:css --check`), 기본 테마 snapshot 동일, `d3S2Alignment` · `componentRulesTable.static` 그대로 통과, `pnpm gate:g3-ratchet` 새 실패 0.
- **Hard — 대칭**: 모든 한 벌에서 같은 노드 · 상태의 Canvas 와 Preview 가 같은 모양이다. 한 벌의 값이 한 소비자에만 닿는 경로를 만들지 않는다.
- **Hard — D1 · D2 불변**: 한 벌 데이터는 DOM 요소 · ARIA · prop 이름 · 선택지를 바꾸는 칸을 가질 수 없다 (검증기가 거절).
- **Hard — 성능**: 기본 한 벌일 때 편집 프레임 (p95 16.67 ms) · 초기 로드 (< 3초) 에 추가 비용 0 — `pnpm gate:perf-ratchet` 새 실패 0. 한 벌 전환은 테마 전환과 같은 경로이며 그 비용을 같은 문서의 테마 전환과 나란히 기록한다 (ADR-344 G5 가 600 노드 테마 전환에서 열려 있다 — render span p95 28 ~ 31 ms).
- **Hard — Preview · Publish 에 생성기를 싣지 않는다**: 번들 판정 대상은 퍼블리시 결과물이다 (사용자 결정 2026-12-04). 다른 한 벌의 CSS 는 빌드 시 (내장) 또는 Builder · publish 단계 (프로젝트 저장형) 에서 만들고, Preview · Publish 는 결과 CSS 만 받는다.
- **Hard — 신뢰 경계**: 프로젝트에 저장된 한 벌은 외부에서 들어올 수 있는 데이터이고 그 값이 CSS 글자로 나간다. 값 문법을 닫아 CSS 주입 (`}` · `url(` · `@import` · `expression`) 을 막는다.
- **Hard — 마이그레이션 코드 0**: 테마에 한 벌 지정이 없으면 기본 한 벌. 문서 계약 버전이 오르면 옛 문서는 지금처럼 거절한다 (지금 103).
- **Soft**: shadcn 계열은 npm 패키지가 아니라 registry 로 배포돼 S2 처럼 「설치본 대조」 를 그대로 쓸 수 없다. 색 역할 파생 (ADR-302 · 344) 은 Spectrum 사다리 기준이다.

## Alternatives Considered

### 대안 A: 규칙 문구 · 게이트 범위만 좁힌다 (장치 없음)

- 설명: 「값 정본 = S2」 를 「기본 테마의 값 정본 = S2」 로 고치고 게이트 이름만 바꾼다. 다른 디자인 시스템은 테마의 토큰 델타 (`setThemeToken`) 로 표현한다.
- 근거: 게이트가 이미 기본 표만 검사한다.
- 위험: 기술(L) / 성능(L) / 유지보수(M) / 마이그레이션(L)
- 한계: 모양 (어느 부품에 어떤 토큰 · 여백 식 · 상태 칠) 은 여전히 한 벌이다. 사용자 답 1 (값 + 모양) 을 충족하지 못하고, 외부 스킬 결과가 들어올 형식도 없다.

### 대안 B: 값만 한 벌로 (토큰 표 교체 · rule 공유)

- 설명: 한 벌 = 기본 토큰 표 (radius 단 · 글자 단계식 · control 높이 · spacing · shadow). rule 표는 공유한다.
- 근거: DTCG 형식처럼 토큰만 교환하는 방식. `installThemeMaps` 가 이미 표를 통째로 바꾼다.
- 위험: 기술(M) / 성능(L) / 유지보수(L) / 마이그레이션(L)
- 한계: 모든 한 벌이 S2 의 골격 (pill 버튼 · `edge-to-text` = 높이 × 3/8 · S2 상태 칠 트리) 으로 보인다. shadcn style 이 보여 주듯 디자인 시스템의 차이는 토큰 너머에 있다. 사용자 답 1 미충족.

### 대안 C: 값 + 모양을 한 벌 데이터로 (토큰 표 + type 단위 rule 교체)

- 설명: 한 벌 = `{ id, name, tokens, rules }`. `rules` 는 type → `ComponentRule` 이고 **type 단위로 통째 교체**하며 없는 type 은 기본 한 벌의 rule 을 쓴다. 테마가 한 벌을 가리킨다. Canvas 는 resolver 와 한 벌 단위 라이브러리로, DOM 은 같은 생성기가 최종 표 (기본 + 교체) 전체에서 낸 sheet 로 읽는다. 외부 스킬 · 기성 시스템은 이 데이터 한 형식으로 들어오고 검증기를 통과해야 한다.
- 근거: MUI `components` · Chakra `recipes` 와 같은 「테마가 컴포넌트 스타일을 key 로 갖는다」 구조를, 두 소비자가 읽는 기존 rule 형식으로 옮긴 것. 덮어쓰기 자리 · 표 교체 지점 · 생성기가 이미 있다.
- 위험: 기술(**H**) / 성능(M) / 유지보수(**H**) / 마이그레이션(L)
  - 기술 H — 최종 표를 거치지 않는 값 (`runtime/containerLayer.ts` `RULES` · `runtime/sideNav.ts` `ROW_PARTS` · `rule/ganttBarColors.ts` `badgeColors` · `document/rulePartRules.ts` 28 회 · 세션 시작 때 컴파일된 `codeCatalogLibrary.ts` 의 라이브러리 값 · `manualBoxRules.ts` 의 숫자 조건) 이 하나라도 남으면 Canvas 와 Preview 가 갈린다. 수동 CSS (`components/styles/Table.css` · `TagGroup.css` · `Toast.css`) 는 한 벌을 따라오지 않는다.
  - 유지보수 H — rule 이 두 벌 이상이 된다. rule 어휘 (조건 키 · 길이 식) 가 바뀔 때마다 모든 한 벌이 따라와야 한다.

### 대안 D: 한 벌마다 CSS 층을 받는다 (스킬 출력 그대로)

- 설명: 디자인 스킬이 낸 CSS 를 한 벌의 덮어쓰기 sheet 로 Preview · Publish 에 싣는다. Canvas 는 그 CSS 에서 값을 역으로 읽거나 Preview 를 따라 그린다.
- 근거: 외부 제품 대부분의 방식 (MUI `styleOverrides` 는 CSS 객체, shadcn 은 컴포넌트 코드 교체). 스킬 출력을 변환 없이 쓴다.
- 위험: 기술(**C**) / 성능(H) / 유지보수(H) / 마이그레이션(M)
  - 기술 C — Canvas 가 임의 CSS 를 읽을 방법이 없다 (`buildCatalogShapes.ts` · `resolveCatalogPaint.ts` 는 rule 데이터를 평가한다). 대칭 원칙 · 「수동 CSS 금지」 · 「CSS 가 기준, Skia 가 따라간다 금지」 를 한꺼번에 깬다.

### Risk Threshold Check

| 대안 |   HIGH+   | 판정                                              |
| ---- | :-------: | ------------------------------------------------- |
| A    |     0     | 위험은 낮지만 요구 (값 + 모양 · 입력 형식) 미충족 |
| B    |     0     | 위험은 낮지만 요구 (모양) 미충족                  |
| C    |    2 H    | 요구 충족. HIGH 2 는 게이트로 관리 (아래)         |
| D    | 1 C · 2 H | CRITICAL — 기각                                   |

HIGH 가 없는 대안 (A · B) 이 있으므로 루프 조건 (전 대안 HIGH) 은 아니다. 다만 A · B 는 사용자가 확정한 범위를 충족하지 못해 고를 수 없고, C 의 HIGH 를 낮추는 변형을 검토했다 — **교체 범위를 닫는다** (코드가 모양을 정하는 5 type 제외 · 수동 CSS 가 남은 type 은 교체 전 조건 확인) 와 **우회 읽기를 정적 게이트로 0 에 고정한다**. 이 둘을 C 에 넣은 것이 채택안이다. 「Phase 3 (첫 내장 한 벌) 을 새 ADR 로 나눌 수 있는가」 — 나누지 않는다: 두 번째 한 벌이 실제로 없으면 Phase 1 · 2 의 구조가 맞는지 검증할 수 없다 (같은 ADR 의 게이트 대상).

## Decision

**대안 C 를 채택한다 — 디자인 시스템 한 벌을 D3 의 단위로 둔다.**

1. **층 셋**: 디자인 시스템 한 벌 (기본 토큰 표 + 컴포넌트 rule) → 테마 (accent · tone · Radius 배율 · 서체 + 토큰 델타 — 지금 그대로) → 문서 노드의 작성값. 테마 정의가 한 벌을 가리키고 (`designSystem`), 없으면 기본 한 벌이다.
2. **S2 = 기본 한 벌**: 지금의 토큰 표 · `COMPONENT_RULES_TABLE` 이 그대로 기본 한 벌의 내용이다. 「값 정본 = S2 설치본」 (ADR-295) 과 그 게이트 둘은 **기본 한 벌의 계약**으로 남는다. 다른 한 벌의 값 정본은 그 한 벌의 정의 데이터다.
3. **한 벌이 바꾸는 것 · 못 바꾸는 것**: 바꾸는 것 = 토큰 값과 type 단위 rule. 공유하는 것 = 토큰 이름 (`{radius.md}` · `{size.height.M}` · `{color.accent}`) · rule 어휘 (조건 키 · 길이 식) · 색 역할 파생 (ADR-302 · 344 의 accent · tone resolver). 못 바꾸는 것 = DOM · ARIA (D1) · prop 이름과 선택지 (D2) · origin template 의 부품 조립 · 코드가 모양을 계산하는 5 type. DOM 을 바꿔야 나오는 모양 (예: 떠 있는 라벨) 은 범위 밖이다.
4. **교체는 type 단위 통째** (깊은 병합 없음): 한 벌이 `Button` 을 가지면 그 rule 전체가 한 벌의 것이고, 없으면 기본 한 벌의 rule 이다. 부분 병합은 「어느 칸이 어디서 왔는가」 를 두 소비자가 각자 풀게 만든다. DOM 루트 클래스를 공유하는 type 묶음 (TextField · TextArea, Token · TokenField) 은 함께 교체하고 루트에 나가는 값이 같아야 한다 — 생성 sheet 가 묶음에 하나뿐이다.
5. **소비자 — 두 쪽 모두 최종 표 (기본 + 교체, 한 벌의 토큰) 를 읽는다**:
   - Canvas: 실행 시점 rule 읽기는 resolver 한 곳을 거친다. 세션 라이브러리의 D3 파생값 (`propVisualRules` · `conditionalRules` · 부품 rule) 은 한 벌마다 만들고 전환 때 같이 바꾼다. 모듈 로드 때 굳는 복사와 rule 값을 숫자로 다시 적은 Canvas 조건은 활성 표에서 파생하도록 고치고, 고치지 못한 type 은 교체 금지 목록에 둔다. spacing 은 다른 토큰과 같은 설치 경로 (snapshot → 설치 맵 → DOM 변수) 에 넣는다. 우회 읽기는 허용 목록 + 개수 고정 정적 게이트로 막는다.
   - DOM: 다른 한 벌의 CSS 는 같은 `CSSGenerator` 가 **최종 표 전체**에서 낸 sheet 한 묶음이고 기본 생성 sheet 를 **대체**한다. 위에 얹지 않는다 — 얹으면 기본 선언이 남고 (0 · 뺀 선언), 교체하지 않은 type 에 토큰 변경이 닿지 않는다. 한 문서의 활성 테마가 하나이므로 문서마다 생성 sheet 는 한 묶음이다.
   - 전환은 한 동작이다: 활성 한 벌 지정 → 라이브러리 교체 → 테마 재설치 (메모 키가 `themeRevision`) → DOM sheet 교체.
6. **입력 경로는 하나**: Claude 디자인 스킬의 결과든 기성 디자인 시스템이든 한 벌 데이터로 들어오고 `validateDesignSystem` 을 통과해야 한다. 손 CSS · `:root` 토큰 직접 작성은 계속 금지다. 저장소 skill 하나가 「스킬 결과 → 한 벌 데이터」 절차를 안내한다. 검증 대상은 한 벌의 `rules` 만이 아니라 최종 표다 (토큰 변경은 교체하지 않은 type 에도 닿는다). 검증기는 허용 목록 방식이다 — 값뿐 아니라 CSS 선택자 · 속성 이름으로 나가는 **키** (raw 선택자 · 부품 선택자 틀 · 속성 이름 · 값 조건의 가지 이름) 도 닫는다. 두 소비자가 같이 읽는 paint 트리에는 Canvas 가 평가하는 조건만 쓴다. 대비는 테마가 고를 수 있는 색 모델 전부에서 판정한다.
7. **첫 내장 한 벌 = shadcn/ui 계열** (사용자 답 4). 구조 검증이 목적이고 교체 type 범위는 사용자 결정 4.
8. **저장형과 실행형을 나눈다**: 한 벌의 정본은 저장형 (JSON — 상대 길이 식을 식 그대로 담는다) 이고, 실행형 (getter 가 붙은 `ComponentRule` 의 최종 표) 은 로드 때 저장형에서 만든다. 실행형은 직렬화하지 않는다.

### 위험 수용 근거

- 기술 H: 우회 경로는 실측으로 닫힌 목록 (표 21 파일 · rule 모듈 10 · S2 식 2 종 + round 1 리뷰가 더한 라이브러리 컴파일 · 토큰 표 복사 · 숫자 Canvas 조건 — [breakdown §2.10](design/345-design-system-set-d3-values-and-shape-breakdown.md#210-리뷰-round-1-에서-확인한-사실-2026-12-14)) 이고 정적 게이트로 0 에 고정할 수 있다. DOM 쪽은 생성 sheet 를 대체하므로 기본 생성 선언이 남는 경로가 없다. 남는 불확실성은 수동 CSS 인데, 교체 대상 type 을 닫고 type 별 조건 (수동 CSS 선언이 scope 로 끊기거나 rule 로 옮겨졌는가) 을 게이트로 건다.
- 유지보수 H: 없는 type 이 기본으로 돌아가므로 한 벌의 크기는 「다르게 보이고 싶은 type 수」 다. 어휘 변경은 내장 한 벌 전수 검증 테스트가 잡는다.

### 기각 사유

- **A**: 모양이 한 벌로 남고 입력 형식이 없다 — 문제 정의의 뒷부분 (외부 스킬) 이 그대로 남는다.
- **B**: 토큰만으로는 디자인 시스템의 골격 차이를 못 낸다 (shadcn style 사례). 다만 C 의 `tokens` 가 B 를 포함하므로 Phase 1 · 2 에서 먼저 닫힌다.
- **D**: Canvas 가 읽을 수 없는 값을 정본으로 들인다 — 대칭 원칙 위반이 구조적이라 게이트로 관리할 수 없다.
- **한 벌마다 rule 표 전체 복제** (C 의 변형): 182 type × 벌 수의 유지 비용이 생기고, 5 type 처럼 교체할 수 없는 type 도 복사본을 갖게 된다. type 단위 교체 + 기본으로 돌아가기가 같은 표현력을 더 작은 데이터로 낸다.

> 구현 상세: [345-design-system-set-d3-values-and-shape-breakdown.md](design/345-design-system-set-d3-values-and-shape-breakdown.md)

### 사용자 결정 9건 (`/execute-adr` 가 해당 Phase 에서 묻는다 — 권장안 병기)

| #   | 결정                                                                                              | 권장                                                                                                           | Phase |
| --- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | :---: |
| 1   | 수동 CSS 처리 — 한 벌이 교체한 type 에서 scope 로 끊기 / rule 로 먼저 옮기기                      | 교체 대상 type 의 수동 선언만 rule 로 옮기고 (생성기가 못 내는 것은 scope), 나머지 type 은 그대로              |   2   |
| 2   | 한 벌이 기기 벌 (터치 × 1.25 · 글자 기준 17) 을 생략할 수 있는가                                  | 생략 가능 — 한 벌에 터치 벌이 없으면 desktop 값을 그대로                                                       |   2   |
| 3   | static 색 overlay (`S2_STATIC_OVERLAY_ALPHA`) · 터치 media query 를 한 벌마다 바꿀 수 있는가      | 공유 (바꾸지 않음)                                                                                             |   2   |
| 4   | shadcn 계열 한 벌이 교체할 type 범위 (TextField · TextArea 는 한 묶음 — Decision 4)               | 수동 CSS · 코드 모양이 적은 것부터: Button 가족 · field 가족 · Checkbox · Radio · Switch · Badge · Card · Tabs |   3   |
| 5   | shadcn 계열 값의 출처 고정 방식                                                                   | registry JSON 스냅샷을 fixture 로 두고 대조 게이트 (S2 의 oracle fixture 와 같은 방식)                         |   3   |
| 6   | 한 벌이 색 역할 파생 방식을 바꿀 수 있는가                                                        | 아니오 — accent · tone resolver 공유, 한 벌은 역할을 rule 에 배치만                                            |   3   |
| 7   | Themes 패널의 축 이름과 자리                                                                      | 「Style」 — accent · tone 위                                                                                   |   3   |
| 8   | 프로젝트에 저장되는 한 벌의 편집 방식                                                             | 가져오기 · 에이전트 명령만 (패널에서 칸 편집 없음 — 테마는 큰 축 선택)                                         |   4   |
| 9   | 5 type (Gantt · EventCalendar · Timeline · StepList · Rating) 의 모양 함수를 rule 데이터로 옮길지 | 옮기지 않음 (범위 밖 유지)                                                                                     |   —   |

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 심각도 | 대응                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | 최종 표를 거치지 않는 Canvas 값이 남아 한 벌에서 Canvas 와 Preview 가 갈린다 — 표 직접 읽기 (`runtime/containerLayer.ts` · `runtime/sideNav.ts` · `rule/ganttBarColors.ts` · `document/rulePartRules.ts` · `s2ControlPaddingY` 4 파일), 세션 시작 때 컴파일된 라이브러리 값 (`document/codeCatalogLibrary.ts` `propVisualRules`), 모듈 로드 때 복사한 토큰 (`rulePartRules.ts` `CSS_SPACING_PX`), 숫자로 다시 적은 Canvas 조건 (`document/manualBoxRules.ts`) |  HIGH  | G1 정적 게이트 (다섯 부류 허용 목록 + 개수 고정) · G2 같은 세션의 전환 · 복귀 시각 비교                                                          |
| R2  | DOM 에 기본 한 벌의 선언이 남는다 — 수동 CSS (`components/styles/*.css` 2,414 선언), 기본 생성 sheet 가 같이 실린 경우의 0 · 뺀 선언 (`renderers/CSSGenerator.ts`), 루트 클래스를 공유하는 type (`bindings/TextArea.binding.ts` · `scripts/generate-css.ts`)                                                                                                                                                                                                  |  HIGH  | 생성 sheet 대체 (Decision 5) · G2 0 값 · 뺀 선언 · 공유 묶음 나란히 · 교체 type 의 「수동 선언 0 또는 scope」 검사 · G3 시각 비교                |
| R3  | 어휘 변경 때 한 벌이 따라오지 않아 낡은 rule 이 남는다                                                                                                                                                                                                                                                                                                                                                                                                        |  HIGH  | G2 내장 한 벌 전수 `validateDesignSystem` 테스트 — Phase 1 에서 preflight 에 연결한다 (지금 preflight 에는 shared 의 rule 표 정적 테스트가 없다) |
| R4  | 프로젝트 저장형 한 벌의 값 · 키가 CSS 로 나가며 주입되거나 승인하지 않은 요소를 칠한다 (`rule/conditionTree.ts` 의 `domOnly` raw 선택자 · `partStateStyles` 선택자 틀 · `scripts/generate-css.ts` `stateStylesCssFor`)                                                                                                                                                                                                                                        |  HIGH  | G4 허용 목록 검증 (값 문법 + 키) · 주입 반례와 미등록 키 반례 테스트 · `security-audit` 신뢰 경계 목록에 추가                                    |
| R5  | 한 벌 전환이 테마 전환보다 무겁다 (라이브러리 교체 + sheet 교체 + 전 노드 재계산)                                                                                                                                                                                                                                                                                                                                                                             |  MED   | G5 전환 비용을 테마 전환과 나란히 기록 · 기본 한 벌 ratchet 새 실패 0                                                                            |
| R6  | rule 만 바뀌고 테마가 재설치되지 않아 메모가 낡은 값을 낸다                                                                                                                                                                                                                                                                                                                                                                                                   |  MED   | 전환을 한 동작으로 묶음 (Decision 5) · G2 원복 RED                                                                                               |
| R7  | shadcn 계열의 출처가 registry 라 값이 조용히 바뀐다                                                                                                                                                                                                                                                                                                                                                                                                           |  MED   | 사용자 결정 5 (스냅샷 fixture)                                                                                                                   |
| R8  | 한 벌이 교체하지 않은 type (기본 모양) 과 교체한 type 이 한 화면에서 어긋나 보인다                                                                                                                                                                                                                                                                                                                                                                            |  MED   | 토큰 값이 공통으로 바뀌어 대부분 따라온다 · Phase 3 live 에서 Components 페이지 전수 확인 · 어긋나는 type 은 교체 범위에 추가                    |
| R9  | 문서 · 규칙 문구가 「값 정본 = S2」 로 남는다                                                                                                                                                                                                                                                                                                                                                                                                                 |  LOW   | Phase 1 에서 `ssot-hierarchy.md` · `css-tokens.md` · `component-design` skill 동시 수정 · `pnpm docs:stale-symbols`                              |
| R10 | 저장 → 로드에서 상대 길이 식이 px 로 굳어 높이 · 터치 조건 변경을 따라가지 않는다 (`tokens/ruleLength.ts` 의 getter · `LENGTH_REFS` · `scripts/generate-css.ts` `lengthRefs`)                                                                                                                                                                                                                                                                                 |  HIGH  | 저장형 = 식을 담은 작성 형식 (Decision 8) · G4 저장 전후 높이 · 터치 변경 대조                                                                   |
| R11 | 대비 검증이 색 모델 하나만 봐서 다른 모델의 테마에서 글자가 안 읽힌다 (`__tests__/adr302HubRules.test.ts` 의 조합 행렬 · `runtime/resolveThemeSnapshot.ts` 의 adaptive 분기 · `on-accent` × `accent-fill`)                                                                                                                                                                                                                                                    |  HIGH  | 검증기가 두 모델의 최종 팔레트로 판정 · 테마 델타 때는 경고 경로 — G2                                                                            |
| R12 | 두 소비자가 같이 읽는 paint 트리에 Canvas 가 평가하지 못하는 조건이 들어가 같은 상태의 색이 갈린다 (`rule/conditionTree.ts` `DOM_CONDITIONS` · `resolvers/paintConditions.ts` · `scripts/generate-css.ts` `variantPaintCssFor`)                                                                                                                                                                                                                               |  HIGH  | 검증기의 채널별 조건 집합 · G2 같은 상태의 전경 · 배경 색 대조                                                                                   |

## Gates

집행 수단: vitest 정적 · 단위 테스트는 명령을 명시해 실행한다 (`pnpm -F @composition/shared exec vitest run …` · `pnpm -F @composition/builder exec vitest run …`). 지금 `pnpm run codex:preflight` 에는 shared 의 rule 표 정적 테스트가 연결돼 있지 않으므로 Phase 1 에서 한 벌 게이트 묶음 (`adr345*` · `d3S2Alignment` · `componentRulesTable.static`) 을 preflight 에 연결한다. 브라우저 시각 비교는 `pnpm gate:g3-ratchet`, 성능은 `pnpm gate:perf-ratchet` 명시 실행 (pre-push 는 `PERF_RATCHET=1` 일 때만 돈다), 그리고 live exercise. 측정 대상 · 불리한 경우 · 대조군 · 소비 경로 · oracle 독립성과 측정 조건은 [breakdown §6](design/345-design-system-set-d3-values-and-shape-breakdown.md#6-게이트의-측정-조건) 이 정한다 — 시각 비교는 Canvas 와 Preview 를 서로의 기준으로 삼지 않고 한 벌 데이터에서 계산한 기대 값과 대조한다.

| Gate | 시점        | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 실패 시 대안                                                                                                                              |
| ---- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| G0   | Phase 0     | 실측 표 확정 (breakdown §2) + 남은 측정 2 (브라우저 CSS 생성 시간 · 기준선 테마 전환 비용) + 확인 3 — Preview · Publish 가 생성 sheet 묶음을 바꿔 끼우는 로드 경로 · 세션 graph 의 라이브러리 교체 경로 · 숫자 Canvas 조건과 굳은 복사의 type 별 목록                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 라이브러리를 교체할 수 없으면 D3 파생값을 활성 표에서 읽는 지연 계산으로 (불변식은 같다) · 측정이 Hard 제약을 깨면 해당 결정만 사용자에게 |
| G1   | Phase 1     | 선행: HEAD 의 `componentRulesTable.static` 실패 (Card Content `gap: 8px` — `a0d1996f3f`) 가 해소돼 기준선이 통과 상태다. 동작 변경 0 — `generate:css --check` 바이트 동일 · 기본 테마 snapshot 의 기존 칸 동일 (새 spacing 칸은 코드 값) · 기본 테마의 DOM 변수와 Canvas 값 동일 · `d3S2Alignment` · `componentRulesTable.static` 통과 · 우회 읽기 정적 게이트 (표 직접 읽기 · 값 담은 rule 모듈 import · S2 식 · 토큰 표 복사 · Canvas 조건의 숫자) 허용 목록 개수 고정 · 한 벌 게이트 묶음이 preflight 에서 실행됨 · g3 · perf ratchet 새 실패 0 (R1)                                                                                                                                                                                                                                                                              | 우회를 못 없애는 파일은 사유와 함께 허용 목록에 (개수 고정) 그리고 그 type 은 교체 금지 목록에                                            |
| G2   | Phase 2     | 시험 한 벌 (fixture — Button · TextField + TextArea 교체, `spacing.lg` · `size.height.M` 변경) 로 다음을 모두 확인: (1) 같은 세션에서 전환 → 복귀 — 토큰 값은 같고 참조만 바꾼 rule (Button `borderRadius` `radius.full` → `radius.md`) 의 Skia 값이 바뀌고 돌아온다 (2) DOM — 0 으로 바꾼 값과 뺀 선언 (TextField `gap`) 이 그대로 나오고, TextField 와 TextArea 가 나란히 같은 값 (3) 교체하지 않은 type 에 토큰 변경이 두 소비자 모두에 닿는다 (Dialog 의 ButtonGroup 여백 · TabList 간격 · Button 위아래 여백) (4) 같은 상태의 전경 · 배경 색이 Canvas 와 DOM 에서 같다 (5) 메모 무효화 원복 RED (6) 교체 type 의 수동 CSS 선언 0 또는 scope (7) `validateDesignSystem` 이 D1 · D2 칸 · 미해석 토큰 · 리터럴 색 · 두 색 모델의 대비 미달 · 공유 paint 의 DOM 전용 조건 · 묶음 일부만 교체를 거절 (R1 · R2 · R3 · R6 · R11 · R12) | 갈리는 type 은 교체 금지 목록에 올리고 사유 기록                                                                                          |
| G3   | Phase 3     | shadcn 계열 한 벌 — 출처 fixture 대조 · 교체 type 전수 시각 비교 · Builder live (한 벌 전환 → Canvas · Preview · Components 페이지 · 되돌리기) · 입력 skill 로 두 번째 표본 한 벌을 만들어 검증기 통과 (R2 · R7 · R8)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 표본이 검증기를 못 넘으면 형식 · 검증기 수리 뒤 재시도 (1회)                                                                              |
| G4   | Phase 4     | 저장 → 로드 → Preview · Publish 가 같은 모양 · 저장 전후에 `size.height.M` 과 터치 조건을 바꿔도 Canvas 값과 생성 CSS 식이 저장 전과 같다 · Publish 결과물에 생성기 없음 (생성 sheet 는 한 묶음) · CSS 주입 반례와, 값은 유효하지만 등록되지 않은 키 (raw 선택자 · 새 부품 틀 · 속성 이름) 거절 · History 한 step (R4 · R10)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 주입이 닫히지 않으면 Phase 4 를 내장 한 벌 전용으로 축소 (사용자 확인)                                                                    |
| G5   | Phase 2 ~ 4 | 기본 한 벌: `pnpm gate:perf-ratchet` 새 실패 0 · 초기 로드 < 3초. 한 벌 전환: 같은 문서 · 같은 조건의 테마 전환 대비 frame time p50 / p95 / p99 기록 (R5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 전환이 테마 전환의 2배를 넘으면 원인 수리 뒤 재측정                                                                                       |

### Live Exercise

(Implemented 승격 시 기재)

## Consequences

### Positive

- 「S2 와 다른 값 · 모양」 이 규칙 위반이 아니라 한 벌이라는 정당한 자리를 얻는다. 외부 디자인 스킬 · 기성 디자인 시스템이 같은 형식 하나로 들어온다.
- 사용자가 테마에서 디자인 시스템을 큰 축으로 고른다 (테마는 큰 축 선택 — 사용자 판단 2026-11-06).
- rule 읽기가 resolver 한 곳으로 모여 「catalog 에 있는데 다른 길로 읽는」 자리가 정적 게이트로 고정된다.
- ADR-295 의 계약 · 게이트는 그대로 남는다 (범위 표기만 「기본 한 벌」).

### Negative

- rule 이 두 벌 이상이 된다 — 어휘 변경 · 새 상태 추가 때 내장 한 벌 전부를 확인해야 한다.
- 수동 CSS 2,414 선언이 한 벌의 완전 교체를 막는 동안 교체 가능한 type 은 닫힌 목록이다. 5 type 은 계속 기본 모양이다.
- 문서 계약 버전이 최소 한 번 오른다 (테마의 한 벌 지정 · Phase 4 의 `designSystems` 묶음) — 옛 문서는 열리지 않는다.
- `ssot-hierarchy.md` D3 절 · `css-tokens.md` · `component-design` skill · `d3S2Alignment` 머리말을 함께 고쳐야 한다.
- 한 벌 전환은 ADR-344 G5 가 열어 둔 테마 전환 경로에 비용을 더한다 (라이브러리 교체 · 생성 sheet 교체).
- 내장 한 벌마다 생성 sheet 한 묶음 (기본과 같은 크기 — 지금 871 KB) 이 Builder 자산으로 는다. Publish 결과물에는 고른 한 벌의 것 하나만 실린다.
- TextField · TextArea 와 Token · TokenField 는 따로 교체할 수 없다. 프로젝트 저장형 한 벌은 새 부품 선택자 틀을 더할 수 없다 (기본 한 벌이 가진 틀 안에서 값만).
