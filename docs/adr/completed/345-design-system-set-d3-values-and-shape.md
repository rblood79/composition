# ADR-345: 디자인 시스템 한 벌 — D3 의 값 · 모양을 기본 (S2) 외 여러 벌로 (토큰 표 + type 단위 rule · 데이터 한 형식)

## Status

Implemented — 2026-12-15 (사용자 `/execute-adr 345` — Phase 0 ~ 4, G0 ~ G5 · 승격은 사용자 「다음 단계 진행해」 · 2026-12-14 Accepted: 설계 리뷰 [reviews/345.md](../reviews/345.md) round 2 pending 0 · HIGH 15건 전부 fixed)

- 사용자 요청: `/create-adr` (2026-12-14) — 방향 원문 「프로젝트의 빌더의 컴퍼넌트 시스템(패턴) 은 D1,D2,D3 로 단계별로 구분되어있다」 → 「#문제점, 웹빌더 이기에 다양한 디자인 시스템을 지원해야 하지만 theme마다 일관된 디자인 패턴을위해 token 이 적용되어있다. 문제점은 현재 D3규칙이 RAC(커스텀) 디자인에 고정되어서 외부 디자인 스킬을 설치 하려고해도 규칙위반에 걸리게된다」.
- 사용자가 이미 답한 것 (2026-12-14, 같은 대화의 선택 질문 — `/execute-adr` 는 다시 묻지 않는다):
  1. 한 벌이 기본 (S2) 과 달라질 수 있는 범위 = **값 + 모양** (토큰 값 + 컴포넌트 rule). DOM 구조 (D1) · prop 이름 (D2) 은 그대로.
  2. 받아들일 대상 = Claude 디자인 스킬의 결과 **와** 기성 디자인 시스템 이식 **둘 다** — 같은 형식으로.
  3. D3 의 값 권위를 「값 정본 = S2 설치본」 에서 「기본 한 벌 = S2」 로 바꾸는 일이므로 **구현 전에 ADR 먼저**.
  4. 첫 내장 한 벌 (구조 검증용) = **shadcn/ui 계열**. 코드가 모양을 계산하는 5 type (Gantt · EventCalendar · Timeline · StepList · Rating) 은 교체하지 않고 기본 한 벌의 모양을 쓴다.
- SSOT 경계 (결정 지점 3 — [premise-decision-points.md](../../../.claude/rules/premise-decision-points.md)): D3 의 **소속은 그대로**이고 (catalog rule + theme/tokens 가 정본 · Canvas 와 Preview 가 대등한 소비자) 바뀌는 것은 D3 안의 값 권위 한 줄이다 — 위 3번 답이 그 확인이다.
- 선행 ADR 과의 관계: [ADR-295](295-d3-token-values-s2-style-macro-scale.md) (D3 값 = S2 설치본) 는 **대체하지 않는다** — 그 계약과 게이트가 「기본 한 벌」 의 계약으로 범위만 좁혀진다. [ADR-227](227-multi-theme-token-set-collection.md) (테마 컬렉션) · [ADR-302](302-theme-color-two-axis-spectrum-ladders.md) · [ADR-344](344-theme-accent-tone-contrast.md) (색 두 축) · [ADR-297](297-rule-state-condition-tree-single-priority.md) (조건 트리) · [ADR-253](253-base-ui-origin-reuse.md) (기본 UI 원본) 은 그대로 쓰고 위에 얹는다. 분류: 이 ADR 이 base (한 벌이라는 추상), 첫 내장 한 벌 (shadcn 계열) 은 그 응용으로 같은 ADR 의 Phase 3 이다 — 새 ADR 로 나누지 않는다.
- 조사 (2026-12-14, HEAD `e808cbdc0e` — 코드 읽기 · Node 측정 2건 · 공개 문서 4건 읽기. 브라우저 실행 확인 없음): 결론은 [breakdown §2 · §9](../design/345-design-system-set-d3-values-and-shape-breakdown.md).
- 설계 리뷰 round 1 (2026-12-14, codex — [reviews/345.md](../reviews/345.md)): HIGH 9건. 9건 모두 현재 코드에서 근거를 다시 확인했고 설계를 고쳤다 (같은 날). 수리 검증 결과는 다음 항목에 적었다.

  > 반영: h1 세션 라이브러리의 D3 파생값을 한 벌 단위로 (Decision 5) · h2 저장형이 길이 식을 식 그대로 보존 (Decision 8) · h3 · h6 DOM 은 최종 표 전체에서 낸 sheet 로 기본 sheet 를 대체 (Decision 5), 공통 여백 식 칸은 삭제 · h4 DOM 루트 클래스를 공유하는 type 묶음 (Decision 4) · h5 spacing 설치 경로 · 굳은 복사 · 숫자로 다시 적은 Canvas 조건 (Decision 5 · R1) · h7 키까지 닫는 허용 목록 검증 (Decision 6 · R4) · h8 두 소비자가 같이 읽는 paint 의 조건 집합 (Decision 6 · R12) · h9 색 모델 둘의 대비 판정 (Decision 6 · R11). 집행 경로 문구 (Gates) 와 HEAD 의 기존 실패 (G1 선행 조건) 도 같이 고쳤다. 사실 대조표 [breakdown §2.10](../design/345-design-system-set-d3-values-and-shape-breakdown.md#210-리뷰-round-1-에서-확인한-사실-2026-12-14).

- 설계 수리 검증 round 2 (2026-12-14, codex — [리뷰 기록](../reviews/345.md))에서 round 1의 9건은 fixed, 새 HIGH 6건 (h10 ~ h15) 이 나왔다. 설계에 반영했고 (codex, 같은 날), 실행자가 여섯 건의 근거 코드와 수리된 절을 대조해 설계상 닫힌 것으로 판정했다 (2026-12-14) — 설계 리뷰는 여기서 닫는다. 판정 근거와 구현으로 넘긴 주의점 2 는 [breakdown §2.11](../design/345-design-system-set-d3-values-and-shape-breakdown.md#211-수리-검증-round-2-사실-대조표).

  > h10 · h14는 교체하지 않은 type까지 토큰 의존 경로를 추적하고, h11 · h12 · h15는 실제 DOM 루트와 필수 별칭을 보존하며 크기별 0과 생략을 구분한다. h13은 조건을 읽는 속성별로 허용 목록을 만들고 DOM 조건 16개를 분류한다. [breakdown §2.11](../design/345-design-system-set-d3-values-and-shape-breakdown.md#211-수리-검증-round-2-사실-대조표)에서 근거를 확인할 수 있다.

- **Phase 0 (G0) 닫힘 — 2026-12-14** (HEAD `fda3dffd7f` · 코드 변경 0):

  > 측정 2건 — 브라우저 CSS 생성 (162 type 8.7 / 31.7 ms, CPU 1× / 4×) 보다 라이브러리 구성 (43 / 164 ms) 이 커서 한 벌 id + revision 단위로 미리 만들고 캐시한다 · 600 노드 테마 전환 render span p95 1× 14 ~ 19 / 4× 57 ~ 72 ms 를 G5 대조군으로 둔다. 확인 5건 — 생성 sheet 와 수동 CSS 가 같은 layer 라 import 순서가 우선순위이므로 components 묶음 전체를 같은 순서로 교체한다 · 세션 라이브러리는 graph API 와 테마 `consumeStep` 안에서 교체할 수 있어 지연 계산 대안은 쓰지 않는다 · Canvas 하드코딩 a 71 건 (`manualBoxRules` 43 · spacing 이 Canvas 와 DOM 모두 토큰 설치 경로가 없는 유일한 축) · §3.1 대응표 필수 6 쌍 (최대 16) · 조건 검사 키 623. 지금도 갈리는 경로는 이 ADR 과 무관하게 기록했다 — 의심했던 GridList 루트 모서리는 화면 확인 (Preview inline · Canvas record 모두 10) 으로 반증. S2 가 spacing 을 rem 으로 내므로 (`pxToRem`) Phase 1 은 spacing 을 rem 그대로 두고, 「동작 변경 0」 은 기본 테마 · radius `md` · base font size 16 에서 판정한다. 비 `md` preset · `base-line-height` 델타는 fixture 로 고치는 변화를 잰다 (breakdown §2.12 「Phase 1 계약」). Hard 제약과 충돌 없음. Phase 1 추정 1.16 배 (1.5 배 기준 안). 근거 [breakdown §2.12](../design/345-design-system-set-d3-values-and-shape-breakdown.md#212-g0-결과-2026-12-14).

- **Phase 1 (G1) 닫힘 — 2026-12-14** (커밋 `7931b7825` · 동작 변경 0 · 그 커밋의 perf ratchet 등급 A 초과 16 키가 커밋 전 HEAD `9c43693bd` 실행과 키 · 값 모두 같다 — 새 초과 0 · 악화 0 (초과는 다른 세션 커밋 몫)):

  > 기본 한 벌 `spectrum2` 와 활성 한 벌 (`catalog/designSystem/`) — 실행 시점 rule 표 읽기 21 파일과 모듈 로드 때 굳던 4 곳이 활성 한 벌을 거친다. `{spacing.*}` 를 테마 설치 경로 (Canvas 맵 · snapshot · DOM rem 변수) 에 넣고, snapshot 의 치수 seed 를 한 벌의 `tokens` 에서 시작한다 (radius preset 이 기본값 사본을 키우던 결함 수리). 수동 시트가 이기는 spacing 자리 (GridListItem · TreeItem · Calendar 칸) 는 Canvas 도 같은 토큰을 읽는다. 생성기 입력을 표 인자로 분리하고, 우회 읽기 다섯 부류 · 공유 루트 · 토큰 대응표 · 조건 소비자 게이트를 `codex:design-system` 으로 preflight 에 연결했다. 변경 전 덤프 (테마 4) · 생성 CSS 162 장 바이트 동일 (`--spacing-*` 추가만), G3 새 실패 0, live 에서 Canvas · DOM 값 동일. 판독 HIGH 0. radius · 행간 자리 · 그림자 · 라이브러리 한 벌 인자는 Phase 2. 근거 [breakdown §5 Phase 1 기록](../design/345-design-system-set-d3-values-and-shape-breakdown.md#phase-1--기본-한-벌에-이름-붙이기-동작-변경-0).

- **Phase 2 (G2) 닫힘 — 2026-12-15** (커밋 `986da74d3f` ~ `a224c55a02` · 단위 2a ~ 2f · contract 104):

  > 시험 한 벌을 등록 (`registerBuilderDesignSystem` — 검사 · 묶음 CSS · library) → 테마 칸 `designSystem` 으로 이름 → `setActiveTheme` 로 세션 안에서 바꾸고 Undo 로 돌리는 경로가 Canvas 와 Preview 에 같이 닿는다. 생성기는 Preview · Publish 번들에 없다 (`design-system-bundle-gate`). 교체 type 의 수동 CSS 선언을 rule 로 옮겼다 (Button 가족 · field 루트 · Checkbox · Radio · Switch · Badge · Tabs 가족 — 수동 시트는 `:where(:not([data-catalog-id]))` 범위만 칠한다) · Canvas 값 복사를 활성 rule 읽기로 바꿨다. G2 `adr345DesignSystemParity.browser.test.ts` 7 · 원복 RED 8행 반응 (반응 없던 2행은 단위 테스트가 막는다) · `gate:g3-ratchet` 새 실패 0 · live (Builder · Preview 비교 모드) 반경 · 높이 한 벌 전환과 Undo 에서 Canvas 와 Preview 가 같았다. 수리한 기존 결함: 교체 Button 이 `paddingY` 를 길이로 쓰면 library 가 만들어지지 않던 것 · rule `containerStyles.flexGrow` 를 Canvas 가 버리던 것 · 비활성 선택 Tab 글자색이 Canvas 에서만 달랐던 것. 판독 1회 (독립 reviewer — 머지를 막는 문제 0 · 수리가 없어 수리 검증은 해당 없음, 닫힘은 실행자 선언). 다음 Phase 3 (shadcn 계열 한 벌 · 입력 skill · 고르는 화면). 근거 [breakdown Phase 2 기록](../design/345-design-system-set-d3-values-and-shape-breakdown.md).

- **Phase 3 (G3) 닫힘 — 2026-12-15** (커밋 `56e700ead5` · 단위 3a ~ 3e):

  > 첫 내장 한 벌 shadcn/ui (Vega · React Aria 기반 registry) 를 넣었다 — 출처 fixture (registry 원본 14 항목 · 갱신은 생성기 하나) 와 한 벌의 대조 게이트, 입력칸 (`Input`) 을 교체 가능하게 풀기 (유일한 근거였던 `ColorPicker.css` 의 죽은 규칙 삭제), 교체 type 12 (Button 가족 · Input · Badge · Card · Switch · Tab · TabList — Checkbox · Radio 는 토큰만으로 같다), Themes 패널 「스타일」 절 (내장 한 벌은 처음 쓸 때 등록 · 준비), skill `design-system` 과 skill 절차만으로 만든 3 type 표본. 색은 테마의 것 (사용자 결정 6) · 행간은 저장소 S2 값 · Tabs 의 pill 구조는 옮기지 않았다 (수용한 한계). 확인 — shared 한 벌 167 · builder 85 · browser G3 5 (Canvas = DOM = 출처) · 원복 RED 반응 (browser · 정적 · 호스트 · workspace — 행별 반응 위치는 breakdown) · `gate:g3-ratchet` 새 실패 0 · live (Builder 에서 Button · Badge · Card · Switch · TextField 등 Canvas = Preview, 한 벌 전환 · Undo · Redo · 다시 열기 · 다른 테마 활성화 · Components 페이지의 Canvas 값). live 와 판독에서 수리한 결함 5 (Switch 표시기 크기가 Preview 에 안 닿던 것 · 행간 계산 차이 · Switch 트랙 테두리 Canvas 만 상수 · 열 때 활성이 아닌 테마의 한 벌이 준비 안 되던 것 · Style 선택의 늦은 응답). 판독 1회 (독립 reviewer — 막는 문제 3, 모두 수리 · 수리 검증은 실행자) · 닫힘은 실행자 선언. 다음 Phase 4 (프로젝트에 저장되는 한 벌 — 결정 8 · 9). 근거 [breakdown Phase 3 기록](../design/345-design-system-set-d3-values-and-shape-breakdown.md).

- **Phase 4 (G4) 닫힘 — 2026-12-15** (커밋 `237e3d002d` · 단위 4a ~ 4f · contract 105):

  > 사용자 결정 8 = 패널에서 값 편집 포함 (권장안이 아니라 사용자 선택) · 9 = 5 type 은 옮기지 않음. 만든 한 벌이 프로젝트 문서에 저장된다 — 문서에 최상위 묶음이 없어 새 `EntryKind` `designSystem` (`{kind, id, definition}`) 과 `ProjectEntry.designSystemIds?` 로 두었다 (한 벌 id 는 `definition.id` — 프로젝트 안 유일 · 내장 id 예약). revision 은 저장하지 않고 저장형 내용의 해시라 Undo 로 옛 내용이 돌아와도 같은 `id@revision` 을 찾는다. 명령 `createDesignSystem` · `updateDesignSystem` · `removeDesignSystem` (쓰던 테마는 같은 History 한 단계에서 기본으로), Builder 는 문서를 열 때 · 명령 뒤에 저장형을 등록 · 준비하고 (후보는 등록소 밖에서 먼저 검사 — 거절이면 아무것도 쓰지 않는다), Preview 메시지는 revision 을 싣고, 프로젝트 파일 (`ProjectContentV2.designSystem`) 은 활성 테마의 한 벌 `{definition, revision, css}` 하나를 싣고 Publish 가 읽어 등록한다 (생성기는 Preview · Publish 번들에 없다). 가져오기 (`importCatalogProjectContent`) 는 저장형을 `validateDesignSystem` 으로 검사한다. 사용자 표면은 Themes 패널의 「Design systems」 (내장에서 추가 · 복제 · 이름 · 토큰 값 편집 · 삭제 · JSON 가져오기) 와 에이전트 명령 `designSystem.import` (확인 필요 · Undo 한 단계). 확인 — shared 한 벌 180 · builder 108 · browser G4 5 (Canvas = DOM = 출처 · 저장 왕복 · 다시 열기 · 터치 ×1.25 · 삭제) · 원복 RED 전 행 반응 · 타입 검사 · `codex:skills:gate` · live (Builder 에서 추가 → 선택 → 값 편집 → Undo · Redo → 삭제 · 되돌리기 → 다시 열기 · 에이전트 가져오기 · Preview 와 Publish 탭에서 같은 모양). live 에서 수리한 결함 1 (값 편집 뒤 Undo 가 Canvas · Preview 에 안 닿던 것 — 테마 재평가 대상에 `designSystem` 항목이 빠져 있었다). 판독 1회 (독립 reviewer — 막는 문제 1: 후보를 준비하는 동안 등록소가 문서와 달라져 무관한 step 이 되돌려질 수 있던 것 · 수리: 후보를 등록소 밖에서 준비 + 쓰기 직전 내용 비교, 원복 RED 반응) · 수리 검증은 실행자 · 닫힘은 실행자 선언. 수용한 한계는 [breakdown Phase 4 기록](../design/345-design-system-set-d3-values-and-shape-breakdown.md). 다음은 Implemented 승격 (본문 `### Live Exercise` 절 필요).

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

### 현재 구조에서 쓸 수 있는 것 · 걸리는 것 (실측 — [breakdown §2](../design/345-design-system-set-d3-values-and-shape-breakdown.md#2-phase-0-실측-2026-12-14))

- rule 표에 함수는 없다 (182 type · 439 KB). 다만 상대 길이 식 (`ofHeight` · `scaled` · `center` · `em`) 은 로드 때 getter 로 바뀌어 `JSON.stringify` 가 그 순간의 px 로 굳힌다 (`packages/rendering/src/tokens/ruleLength.ts` `defineRuleLengthForms` · `LENGTH_REFS`). 실행 중인 표를 그대로 저장할 수 없고 식을 담은 작성 형식을 저장해야 한다.
- type 단위 덮어쓰기 자리가 이미 있다 — `resolveComponentRule(type, doc?)` 의 `doc.componentRules?.[type] ?? COMPONENT_RULES_TABLE[type]` (`catalog/resolvers/resolveComponentRule.ts`, 쓰는 쪽 0).
- 토큰 값 표를 통째로 바꾸는 지점이 이미 있다 — `installThemeMaps(snapshot)` (`catalog/runtime/themeMaps.ts`) · `catalogThemeVarsCss(snapshot)` (`catalog/runtime/domView.runtime.ts` 가 호출).
- CSS 생성기 (`packages/rendering/src/renderers/CSSGenerator.ts`) 의 import 그래프 44 파일에 Node 모듈 0. 162 type 전체 생성 11.5 ms (Node · 중앙값 · 7회).
- resolver 를 우회하는 읽기: 표 직접 읽기 21 파일 (모듈 로드 때 굳는 곳 2 — `rule/ganttBarColors.ts` · `runtime/sideNav.ts`) · 값을 담은 `catalog/rule/*.ts` export 직접 import 10 모듈 · S2 식 직접 사용 (`s2ControlPaddingY` 4 파일 · `S2_TOAST_EDGE` 2 파일).
- 수동 보충 CSS 48 파일 · 선언 2,414 · px 리터럴 352 (`Table.css` 451 · `TagGroup.css` 184 · `Toast.css` 180 …) — catalog 를 거치지 않는다.
- 5 type 은 `catalog/rule/*.ts` 의 함수가 모양을 계산한다 (`eventCalendarLayout` · `ganttLaneHeight` · `catalogRatingBox` · `catalogStepChromeAnchors` · `catalogTimelineChromeRects`).
- paint 메모 (`catalog/runtime/libraryVisual.ts` `paintMemos` · `libraryReadMemos`) 의 키는 `graph` · `revision` · `themeRevision` · 모드다.
- 세션 라이브러리는 rule 표를 한 번 컴파일해 쥔다 — `buildCodeCatalogLibrary` (`catalog/document/codeCatalogLibrary.ts`) 가 `propVisualRules` · `conditionalRules` · 부품 rule 을 만들고, Builder (`catalogRuntime/library.ts`) · Preview (`preview/catalog/catalogPreviewApp.ts`) · Publish (`apps/publish/src/App.tsx`) 가 각자 한 번 만든다. 테마를 다시 설치해도 이 값은 그대로다.
- 생성 CSS는 크기별 gap이 0이면 선언을 생략해 기본 크기의 값이 남을 수 있다. TextArea의 루트는 TextField의 sheet를 쓰고 안쪽 입력칸은 Input의 별칭으로 그린다. Token과 TokenField는 각자 sheet를 갖는다 (`CSSGenerator.ts`의 `generateSizeStyles` · `scripts/generate-css.ts`의 `buildVirtualSpecs`).
- spacing 은 설치 맵에 없다 (`themeMaps.ts` `MAPS` 8 종). DOM 변수는 정적 `styles/theme/shared-tokens.css`, Canvas 는 모듈 로드 때 복사한 값 (`document/rulePartRules.ts` `CSS_SPACING_PX`) 을 쓴다. `document/manualBoxRules.ts` 는 rule 과 같은 값을 숫자로 다시 적은 Canvas 조건을 갖는다 (TabList 간격).
- 색 모델이 둘이다 — ADR-302 사다리와 `adaptive-v1` (ADR-344, `preset.colorModel`). 같은 역할 쌍의 대비가 모델에 따라 다르다.
- 한 문서의 활성 테마는 하나다 (`document/types.ts` `activeThemeId`).

### 제약

- **Hard — 기본 한 벌에서 동작 변경 0**: 한 벌을 고르지 않은 문서의 생성 CSS 는 바이트 동일 (`generate:css --check`), 기본 테마 snapshot 동일, `d3S2Alignment` · `componentRulesTable.static` 그대로 통과, `pnpm gate:g3-ratchet` 새 실패 0.
- **Hard — 대칭**: 모든 한 벌에서 같은 노드 · 상태의 Canvas 와 Preview 가 같은 모양이다. 한 벌의 값이 한 소비자에만 닿는 경로를 만들지 않는다.
- **Hard — D1 · D2 불변**: 한 벌 데이터는 DOM 요소 · ARIA · prop 이름 · 선택지를 바꾸는 칸을 가질 수 없다 (검증기가 거절).
- **Hard — 성능**: 기본 한 벌일 때 편집 프레임 (p95 16.67 ms) · 초기 로드 (< 3초) 에 추가 비용 0 — `pnpm gate:perf-ratchet` 새 실패 0. 한 벌 전환은 테마 전환과 같은 경로이며 그 비용을 같은 문서의 테마 전환과 나란히 기록한다 (ADR-344 G5 가 600 노드 테마 전환에서 열려 있다 — render span p95 28 ~ 31 ms). 이 ADR 의 대조군은 G0 에서 같은 하니스로 다시 잰 값이다 (breakdown §2.12 측정 2).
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
  - 기술 H — 최종 표를 거치지 않는 값 (`runtime/containerLayer.ts` `RULES` · `runtime/sideNav.ts` `ROW_PARTS` · `rule/ganttBarColors.ts` `badgeColors` · `document/rulePartRules.ts` 28 회 · 세션 시작 때 컴파일된 `codeCatalogLibrary.ts` 의 라이브러리 값 · `manualBoxRules.ts` 의 숫자 조건) 이 하나라도 남으면 Canvas 와 Preview 가 갈린다. 수동 CSS는 변수로 쓴 칸만 토큰을 따라간다. `components/styles/GridList.css`의 여백과 `manualBoxRules.ts`의 하드코딩이 그 예다.
  - 유지보수 H — `catalog/rule/conditionTree.ts`의 조건, `rendering/src/tokens/ruleLength.ts`의 길이 식, `catalog/bindings/index.ts`의 루트가 바뀔 때마다 모든 한 벌의 판정과 출력을 다시 대조해야 한다.

### 대안 D: 한 벌마다 CSS 층을 받는다 (스킬 출력 그대로)

- 설명: 디자인 스킬이 낸 CSS 를 한 벌의 덮어쓰기 sheet 로 Preview · Publish 에 싣는다. Canvas 는 그 CSS 에서 값을 역으로 읽거나 Preview 를 따라 그린다.
- 근거: 외부 제품 대부분의 방식 (MUI `styleOverrides` 는 CSS 객체, shadcn 은 컴포넌트 코드 교체). 스킬 출력을 변환 없이 쓴다.
- 위험: 기술(**C**) / 성능(H) / 유지보수(H) / 마이그레이션(M)
  - 기술 C — Canvas 가 임의 CSS 를 읽을 방법이 없다 (`buildCatalogShapes.ts` · `resolveCatalogPaint.ts` · `runtime/rulePaint.ts` 는 rule 데이터를 평가한다). 대칭 원칙 · 「수동 CSS 금지」 · 「CSS 가 기준, Skia 가 따라간다 금지」 를 한꺼번에 깬다.
  - 성능 H — `rendering/src/renderers/CSSGenerator.ts`, `catalog/runtime/domView.runtime.ts`, `catalog/runtime/compositionRoot.ts`의 기존 경로에 임의 CSS 해석과 재계산 비용이 추가되며 범위를 미리 제한하기 어렵다.
  - 유지보수 H — `catalog/generated/componentRulesTable.ts`, `catalog/resolvers/resolveCatalogRuleCanvasBox.ts`, `components/styles/index.css`에 걸친 규칙과 외부 CSS의 일치를 계속 확인해야 한다.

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
4. **type 단위 통째 교체**를 유지한다. 없는 type은 기본 rule을 쓴다. DOM 루트의 소유자는 실제 binding과 생성기의 출력 조건으로 정한다. 루트를 공유하는 TextField와 TextArea는 함께 교체해 공통 크기와 상태에서 같은 루트 값을 낸다. Token과 TokenField는 독립적이다. Input이 함께 그리는 TextArea 입력칸과 FieldBox처럼 필수인 선택 대상은 기본과 동일하게 유지한다.
5. **두 소비자는 토큰과 rule을 함께 해석한 최종 표를 읽는다.**
   - 토큰 변경은 미교체 type과 수동 CSS의 부품까지 전파한다. 중앙 정렬 여백 등 파생값은 한 벌의 토큰으로 다시 계산한다. 테마 델타와 기기 조건은 같은 식의 입력이다. 기본 S2 숫자 검사는 기본 표에 그대로 적용한다. 교체한 크기에서는 중앙 정렬과 명시적 여백을 구분한다.
   - Canvas는 resolver를 거친다. 라이브러리의 `propVisualRules` · `conditionalRules` · 부품 rule을 새 입력으로 만들거나 지연 계산한다. 모듈 로드 때 복사한 값과 하드코딩은 실제 토큰 또는 rule 참조로 바꾼다. type 교체 금지로 공통 토큰의 전파 누락을 덮을 수 없다.
   - DOM은 최종 표 전체의 생성 sheet 한 묶음으로 기본 생성 sheet를 대체하고 수동 CSS와의 상대 순서를 보존한다. 크기별 명시적 0은 출력한다. 생략한 속성은 두 소비자의 최종값이 같아야 한다. 출력할 수 없는 차이는 입력 단계에서 거절한다.
   - 전환 전에 새 토큰 환경에서 표·라이브러리·sheet를 준비한다. 한 번에 활성 한 벌과 라이브러리를 바꾸고 테마를 재설치해 `themeRevision`과 DOM sheet를 함께 갱신한다. 실패하면 이전 상태를 유지한다.
6. **입력 경로는 하나다.** Claude 디자인 스킬 결과와 기성 디자인 시스템 이식 모두 `validateDesignSystem`을 거친다. 손 CSS와 `:root` 직접 작성은 금지한다. 저장소 skill이 변환 절차를 안내한다. 검증은 저장형의 값·키와 필수 선택 대상, 최종 표의 토큰 의존 경로와 출력까지 포함한다. 조건은 type·트리·대상·속성별로 실제 소비자가 평가하고 생성기가 출력할 수 있는 범위만 허용한다. 대비는 모든 색 모델의 최종 팔레트로 판정한다.
7. **첫 내장 한 벌 = shadcn/ui 계열** (사용자 답 4). 구조 검증이 목적이고 교체 type 범위는 사용자 결정 4.
8. **저장형과 실행형을 나눈다**: 한 벌의 정본은 저장형 (JSON — 상대 길이 식을 식 그대로 담는다) 이고, 실행형 (getter 가 붙은 `ComponentRule` 의 최종 표) 은 로드 때 저장형에서 만든다. 실행형은 직렬화하지 않는다.

### 위험 수용 근거

- 기술 H — `catalog/document/codeCatalogLibrary.ts`, `catalog/document/manualBoxRules.ts`, `rendering/src/renderers/CSSGenerator.ts`에서 같은 값의 출처와 최종 출력이 일치하는지 검사한다. 공통 토큰만 바꾸는 대조군과 크기·상태별 대조군을 분리해 G2에서 확인한다.
- 유지보수 H — `catalog/bindings/index.ts`, `catalog/rule/conditionTree.ts`, `catalog/runtime/rulePaint.ts`에서 루트·어휘·소비자 목록을 대조한다. 미분류 경로가 생기면 G1에서 막고, 모든 내장 한 벌을 G2에서 검사한다.

### 기각 사유

- **A**: 모양이 한 벌로 남고 입력 형식이 없다 — 문제 정의의 뒷부분 (외부 스킬) 이 그대로 남는다.
- **B**: 토큰만으로는 디자인 시스템의 골격 차이를 못 낸다 (shadcn style 사례). 다만 C 의 `tokens` 가 B 를 포함하므로 Phase 1 · 2 에서 먼저 닫힌다.
- **D**: Canvas 가 읽을 수 없는 값을 정본으로 들인다 — 대칭 원칙 위반이 구조적이라 게이트로 관리할 수 없다.
- **한 벌마다 rule 표 전체 복제** (C 의 변형): 182 type × 벌 수의 유지 비용이 생기고, 5 type 처럼 교체할 수 없는 type 도 복사본을 갖게 된다. type 단위 교체 + 기본으로 돌아가기가 같은 표현력을 더 작은 데이터로 낸다.

> 구현 상세: [345-design-system-set-d3-values-and-shape-breakdown.md](../design/345-design-system-set-d3-values-and-shape-breakdown.md)

### 사용자 결정 9건 (`/execute-adr` 가 해당 Phase 에서 묻는다 — 권장안 병기)

> **확정 (2026-12-14, Phase 2 착수 질문)**: 1 = 권장안 (교체 type 의 수동 선언만 rule 로, 생성기가 못 내는 것은 scope) · 2 = **생략 시 S2 터치 배율 적용** (권장안 아님 — 한 벌에 터치 벌이 없으면 S2 의 `scale` 1.25 · 글자 기준 17 을 쓴다. desktop 값을 그대로 쓰지 않는다) · 3 = 권장안 (static 색 overlay · 터치 media query 는 모든 한 벌이 공유).

> **확정 (2026-12-15, Phase 3 착수 질문)**: 5 = 권장안 (registry JSON 스냅샷 fixture + 대조 게이트) · 기준 style = **Vega** — base 는 registry 의 `aria-vega` (React Aria 기반 — `radix-vega` 와 클래스는 같고 상태가 RAC 속성) · 6 = 권장안 (색 역할 파생은 모든 한 벌이 공유 — shadcn 한 벌은 모양만 바꾸고 대조 게이트는 색을 비교하지 않는다) · 7 = 권장안 (Themes 패널 「Style」 — accent · tone 위) · 결정 4 의 「field 가족」 에 입력칸 (`Input` type) 을 포함한다 (교체 불가 목록에서 풀고, 수동 선언은 rule 로 옮긴다).

> **확정 (2026-12-15, Phase 4 착수 질문)**: 8 = **패널에서 값 편집 포함** (권장안 「가져오기 · 에이전트 명령만」 이 아니라 사용자 선택 — rule 단위 편집은 가져오기 · 에이전트 명령으로만) · 9 = 옮기지 않음 (권장안, 범위 밖 유지).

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

아래 경로에서 `rendering/`은 `packages/rendering/`, `catalog/` · `components/` · `types/`는 `packages/shared/src/` 아래를 가리킨다.

| ID  | 위험과 근거                                                                                                                                                                                                                                                | 심각도 | 대응                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | -------------------------------------------------------------------------- |
| R1  | 라이브러리나 메모에 이전 한 벌의 하드코딩과 복사본이 남는다 (`catalog/document/codeCatalogLibrary.ts` · `catalog/document/rulePartRules.ts` · `catalog/runtime/libraryVisual.ts`).                                                                         |  HIGH  | G1 우회 읽기 검사와 G2 같은 세션 전환·복귀 대조                            |
| R2  | 루트 공유를 잘못 판정하거나 필수 별칭을 잃고, 기본 크기 선언이 다른 크기까지 덮는다 (`catalog/bindings/TokenField.binding.ts` · `catalog/bindings/TextArea.binding.ts` · `rendering/scripts/generate-css.ts` · `rendering/src/renderers/CSSGenerator.ts`). |  HIGH  | G1 루트·별칭 대조, G2 최종 sheet와 크기별 출력 검사, G4 저장 왕복          |
| R3  | 한 벌의 어휘와 출력 규칙이 달라진다 (`catalog/rule/conditionTree.ts` · `types/catalog-style.types.ts` · `catalog/generated/componentRulesTable.ts`).                                                                                                       |  HIGH  | G1 정적 검사 연결, G2 내장 한 벌 전수 검증                                 |
| R4  | 외부 데이터의 키·값이 임의의 요소나 속성을 바꾼다 (`catalog/rule/conditionTree.ts` · `rendering/scripts/generate-css.ts` · `rendering/src/renderers/CSSGenerator.ts`).                                                                                     |  HIGH  | G4 값·키·대상 검사와 주입 반례, 신뢰 경계 목록 갱신                        |
| R5  | 라이브러리와 sheet 교체로 전환이 무거워진다.                                                                                                                                                                                                               |  MED   | G5 테마 전환과 비용 대조                                                   |
| R6  | rule만 바뀔 때 메모가 갱신되지 않는다.                                                                                                                                                                                                                     |  MED   | G2 재설치 원복 검사                                                        |
| R7  | 첫 내장 한 벌의 출처가 바뀐다.                                                                                                                                                                                                                             |  MED   | 사용자 결정 5와 G3 출처 대조                                               |
| R8  | 한 화면에서 교체한 type과 기본 모양의 조합이 어긋난다.                                                                                                                                                                                                     |  MED   | G3 Components 페이지에서 조합 확인                                         |
| R9  | 기존 문구가 모든 한 벌의 값을 S2로 제한한다.                                                                                                                                                                                                               |  LOW   | G1 규칙·문서 점검                                                          |
| R10 | 상대 길이 식이 저장 중 px로 굳는다 (`rendering/src/tokens/ruleLength.ts` · `rendering/scripts/generate-css.ts` · `catalog/runtime/exchange.ts`).                                                                                                           |  HIGH  | G4 높이·터치 변경 전후의 수치와 식 비교                                    |
| R11 | 색 모델에 따라 최종 글자 대비가 미달한다 (`catalog/__tests__/adr302HubRules.test.ts` · `catalog/__tests__/adr344Roles.test.ts` · `catalog/runtime/resolveThemeSnapshot.ts`).                                                                               |  HIGH  | G2 두 모델·두 모드와 사용자 델타 검사                                      |
| R12 | 공유 속성의 조건 입력이 달라 색·그림자가 갈리거나 생성이 중단된다 (`catalog/resolvers/paintConditions.ts` · `catalog/runtime/rulePaint.ts` · `catalog/rule/conditionTree.ts` · `rendering/scripts/generate-css.ts`).                                       |  HIGH  | G1 소비 경로·어휘 전수 대조, G2 속성별 거절과 정상 상태 대조               |
| R13 | 미교체 type에서 토큰을 바꾸면 여백 계산이 실패하거나 수동 CSS만 변한다 (`rendering/src/renderers/utils/controlPadding.ts` · `rendering/src/renderers/CSSGenerator.ts` · `components/styles/GridList.css` · `catalog/document/manualBoxRules.ts`).          |  HIGH  | G0 의존 경로 조사, G1 대응표 검사, G2 토큰만 변경해 전체 생성·양쪽 값 대조 |

## Gates

집행 수단: vitest 정적 · 단위 테스트는 명령을 명시해 실행한다 (`pnpm -F @composition/shared exec vitest run …` · `pnpm -F @composition/builder exec vitest run …`). 지금 `pnpm run codex:preflight` 에는 shared 의 rule 표 정적 테스트가 연결돼 있지 않으므로 Phase 1 에서 한 벌 게이트 묶음 (`adr345*` · `d3S2Alignment` · `componentRulesTable.static`) 을 preflight 에 연결한다. 브라우저 시각 비교는 `pnpm gate:g3-ratchet`, 성능은 `pnpm gate:perf-ratchet` 명시 실행 (pre-push 는 `PERF_RATCHET=1` 일 때만 돈다), 그리고 live exercise. 측정 대상 · 불리한 경우 · 대조군 · 소비 경로 · oracle 독립성과 측정 조건은 [breakdown §6](../design/345-design-system-set-d3-values-and-shape-breakdown.md#6-게이트의-측정-조건) 이 정한다 — 시각 비교는 Canvas 와 Preview 를 서로의 기준으로 삼지 않고 한 벌 데이터에서 계산한 기대 값과 대조한다.

| Gate | 시점        | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                   | 실패 시 대안                                                                                            |
| ---- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| G0   | Phase 0     | breakdown §2.9의 측정 2건과 확인 5건을 마친다. 생성·수동 CSS 순서, 세션 교체, 토큰과 속성별 소비 경로를 확정한다 (R13).                                                                                                                                                                                                                                                                     | 라이브러리 교체가 어려우면 D3 값을 지연 계산한다. Hard 제약과 충돌하면 해당 결정만 사용자에게 확인한다. |
| G1   | Phase 1     | 선행 조건이던 기존 Card Content `gap: 8px` 실패(`a0d1996f3f`)는 `ab492a17fa`에서 해소했다 (2026-12-14). 기본 CSS 바이트 동일(`generate:css --check`)·기존 snapshot 칸·DOM 변수와 Canvas 값 유지, 새 spacing은 기존 값과 일치, S2 검사와 preflight 연결, 우회 읽기 다섯 부류와 토큰 대응표, 루트·필수 별칭·조건 16개와 소비자 목록 대조, g3·perf 새 실패 0을 확인한다 (R1·R2·R3·R9·R12·R13). | 미분류 경로를 보완한다. 공통 토큰 전파는 type 예외로 면제하지 않는다.                                   |
| G2   | Phase 2     | [breakdown §6.1](../design/345-design-system-set-d3-values-and-shape-breakdown.md#61-g2-입력과-기대-결과)의 독립 입력을 모두 통과한다. 내장 전수 검증, 전환·복귀와 메모 원복, 미교체 type의 높이·spacing, 전체 생성, 실제 루트·별칭, 크기별 0·생략, 수동 CSS 순서, 조건별 색·그림자와 거절 입력, 두 색 모델 대비를 확인한다 (R1·R2·R3·R6·R11·R12·R13).                                      | 정상 입력은 양쪽 경로를 수리한다. 지원하지 않는 조합은 적용 전에 사유와 함께 거절한다.                  |
| G3   | Phase 3     | shadcn/ui 계열 출처 fixture와 교체 type 전수 대조, Builder에서 전환 → Canvas·Preview·Components 페이지 → 되돌리기, 입력 skill로 만든 두 번째 표본 검증을 통과한다 (R2·R7·R8).                                                                                                                                                                                                               | 형식·검증기를 수리하고 표본을 한 번 다시 검사한다.                                                      |
| G4   | Phase 4     | 저장·로드·Preview·Publish에서 높이·터치·크기별 출력과 필수 별칭을 보존한다. CSS 주입, 미등록 키와 필수 대상 삭제를 거절한다. 결과물의 생성 sheet는 한 묶음이고 Preview·Publish에 생성기가 없으며 History는 한 단계다 (R2·R4·R10).                                                                                                                                                           | 입력 경계를 수리한다. 내장 전용으로 범위를 바꾸려면 사용자 확인을 받는다.                               |
| G5   | Phase 2 ~ 4 | 기본 한 벌은 `pnpm gate:perf-ratchet` 새 실패 0, 초기 로드 3초 미만이다. 같은 문서·조건의 테마 전환과 한 벌 전환의 프레임 시간 p50·p95·p99를 비교한다 (R5).                                                                                                                                                                                                                                 | 전환이 테마 전환의 2배를 넘으면 원인을 수리하고 다시 측정한다.                                          |

### Live Exercise

실제 Builder (Chrome · `chrome-devtools` MCP · 개발 서버 5173 · 시험 프로젝트는 끝나고 대시보드 메뉴로 삭제) 에서 2026-12-14 ~ 15 에 Phase 마다 확인했다.

- **Phase 2** — 시험 한 벌 등록 → 테마 `designSystem` 칸 → 세션 안 교체 · Undo. 반경 · 높이가 바뀌면 Canvas 와 Preview 가 같은 값 (Button M 36 = DOM 36).
- **Phase 3** — Themes 패널 「Style」 에서 shadcn/ui 를 고르면 Button · Badge · Card · Switch · TextField 의 Canvas = Preview, 한 벌 전환 · Undo · Redo · 다시 열기 · 다른 테마 활성화 · Components 페이지의 Canvas 값 (활성이 아닌 테마가 가리키는 한 벌도 활성화 때 준비).
- **Phase 4** — 「Add from shadcn/ui」 로 프로젝트에 한 벌이 History 한 단계로 생김 → Style 선택 → Canvas Button M / S = 36 / 32 = Preview DOM 36 / 32 · 값 편집 (Button M 36 → 44, 한 단계) · Undo · Redo (문서 · Canvas · Preview 일관) · 삭제 (기본 한 벌로 32, 묶음 시트 사라짐) · 삭제 Undo (36 · 시트 복귀) · 다시 열기 (문서에서 한 벌 복원) · 에이전트 `designSystem.import` (확인 창 → 실행 → Undo 한 단계) · 「미리보기」 로 연 Publish 탭이 같은 한 벌 (Button M 36 · radius 8 · 묶음 시트 · 정적 시트 꺼짐). 판독 수리 뒤 값 편집 50 → Undo 40 → Redo 50 재확인, 새로 연 페이지의 콘솔 오류 0.
- **G5 (2026-12-15, production harness dist · HEAD `2fdb914650` · headless Chrome · DPR 1 · visible · 합성 600 노드 · 20 테마 전환 · 조건마다 새 context 3개 · CPU 1× / 4×)** — 같은 하니스로 테마 전환 (대조군) 과 한 벌 전환 (테마가 `spectrum2` · `shadcn` · 프로젝트에 저장한 사본을 돌아가며 가리킴) 을 나란히 쟀다. 한 벌 전환은 테마 전환의 1.0 ~ 1.2 배 (2 배 한참 아래): 4× 첫 전환 `setActiveTheme` p50 55.1 ~ 55.8 대 47.2 ~ 48.7 ms · render span p95 77.8 ~ 78.9 대 68.3 ~ 74.3 ms · 4× 편집 뒤 render p95 62.7 ~ 66.2 대 57.5 ~ 59.3 ms, 1× 첫 전환 render p95 18.8 ~ 19.3 대 17.1 ~ 18.6 ms. 오류 · 리소스 실패 0. 초기 로드 (`composition:builder.boot.workspace`) 1× 268 ~ 277 ms · 4× 879 ~ 895 ms (3 초 미만 — 기본 한 벌은 생성기를 불러오지 않는다). `pnpm gate:perf-ratchet` 는 HEAD 에서 이미 막혀 있던 등급 A 16건 (graph.ts `ownerOf` · `getEntry` 선택 카운트 · pan 프레임 179 → 180) 과 같은 키 · 같은 값 (한 키 쌍만 한 프레임 차) 이고 Phase 3 커밋 (`56e700ead5`) 의 worktree 측정과도 같다 — 이 ADR 이 올린 초과는 0. 기록: breakdown [Phase 4 기록 · G5](../design/345-design-system-set-d3-values-and-shape-breakdown.md).
- **자동 검증** — shared 한 벌 180 · builder 108 (`pnpm test:design-system`) · G3 browser 5 (shadcn) · G4 browser 5 (저장) · 원복 RED 전 행 반응 · `gate:g3-ratchet` (Phase 3 까지 새 실패 0, Phase 4 에서 1 건은 환경 의존 — breakdown) · `codex:preflight` 단계별 통과.

## Consequences

### Positive

- 「S2 와 다른 값 · 모양」 이 규칙 위반이 아니라 한 벌이라는 정당한 자리를 얻는다. 외부 디자인 스킬 · 기성 디자인 시스템이 같은 형식 하나로 들어온다.
- 사용자가 테마에서 디자인 시스템을 큰 축으로 고른다 (테마는 큰 축 선택 — 사용자 판단 2026-11-06).
- rule 읽기가 resolver 한 곳으로 모여 「catalog 에 있는데 다른 길로 읽는」 자리가 정적 게이트로 고정된다.
- ADR-295 의 계약 · 게이트는 그대로 남는다 (범위 표기만 「기본 한 벌」).

### Negative

- rule 이 두 벌 이상이 된다 — 어휘 변경 · 새 상태 추가 때 내장 한 벌 전부를 확인해야 한다.
- 수동 CSS 2,414 선언이 한 벌의 완전 교체를 막는 동안 교체 가능한 type 은 닫힌 목록이다. 5 type 은 계속 기본 모양이다.
- 문서 계약 버전은 Phase 2에서 테마에 한 벌을 지정할 때, Phase 4에서 `designSystems`를 추가할 때 각각 한 번 오른다. 옛 문서는 열리지 않는다.
- `ssot-hierarchy.md` D3 절 · `css-tokens.md` · `component-design` skill · `d3S2Alignment` 머리말을 함께 고쳐야 한다.
- 한 벌 전환은 ADR-344 G5 가 열어 둔 테마 전환 경로에 비용을 더한다 (라이브러리 교체 · 생성 sheet 교체).
- 내장 한 벌마다 생성 sheet 한 묶음이 Builder 자산으로 늘어난다(기본 한 벌은 현재 약 871 KB). Publish 결과물에는 고른 한 벌의 것 하나만 실린다.
- TextField와 TextArea는 공통 루트를 함께 교체한다. 프로젝트 저장형은 새 선택자 틀을 추가하거나 기본의 필수 대상을 제거할 수 없다. 공통 토큰을 쓰는 수동 CSS는 미교체 type까지 추적해야 한다.
