# ADR-311 구현 설계 — Anatomy SVG 미리보기와 자산 이력

> 상태: Accepted · 2026-12-31 (G0 닫힘 — §10, Phase 1 구현 — §11). [ADR 본문](../311-catalog-anatomy-svg-asset-previews.md)이 결정 정본이다.
> 아래 타입·경로·명령·성능 목표는 구현 계획이며, 존재하거나 통과한 기능으로 해석하지 않는다.

## 1. 범위와 전제

- 사용자 요청으로 하나의 신규 ADR을 작성한다. 기존 ADR의 잔여 작업 분리·통합은 없다.
- Base/응용: ADR-248 graph/runtime 및 기존 catalog rendering이 base, 311은 anatomy SVG 미리보기 응용이다. 의존 방향을 바꾸지 않는다.
- Schema: 신규 형식은 빌드 manifest·런타임 파생 preview 입력이다. `CatalogGraph` schema와 직교하며 새로운 저장 entry kind를 만들지 않는다.
- ADR-304/306/352는 이미 반영된 preset/Chart 항목의 출처다. ADR-329 는 `block` 종류의 선행 ADR 이고 이번 범위가 아니다. 이 ADR이 그 구현을 흡수하지 않으며 고정 개수 90을 schema로 만들지 않는다.
- 사용자 확정: RAC anatomy + catalog 기하 + 자체 anatomy 가이드/hover, 네 kind 확장, 목록과 산출물 버전 추적. Templates 의 제품 활성화는 본문의 사용자 결정으로 남기고, Blocks 의 삽입 관계는 ADR-329 사용자 결정 1 이 정한다.
- 이번 작성 단계는 아래 Phase 실행·리뷰 라운드·commit/push를 포함하지 않는다.

## 2. 현재 구현과 확인 근거

아래 표는 2026-11-15에 커밋 `0a02d3a70`을 조사한 기록이고, 2026-12-31 설계 리뷰에서 `9f42819e6c` 와 다시 대조했다. 그 사이 바뀐 것: 화면은 `ComponentsPanelView.tsx` (`Components | Blocks` 탭과 공통 검색) 가 그리고 `CatalogComponentsPanel.tsx` 는 삽입만 맡는다 · Chart 도형 필드가 늘었다 (ADR 본문 「확인된 구현 경계」) · `placementEngine` 은 `apps/builder/src/builder/workspace/canvas/scene/pagePlacement.ts` 에 있다.

| 경로 / 심볼                                                                                                                                                  | 관찰                                                              | 재사용 / 보강                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `apps/builder/src/builder/panels/components/paletteItems.ts` / `getPaletteItems`, `PALETTE_CATEGORIES`                                                       | category·label·icon·creationVariants를 catalog와 overlay에서 파생 | 실행 결과를 inventory 입력으로 사용; TS 정규식 파싱 제거   |
| `apps/builder/src/builder/panels/components/ComponentList.tsx` / `ComponentItem`                                                                             | RAC Button + 16px icon + label, 최근/즐겨찾기/검색/Section        | 삽입과 section ID 유지, SVG slot 추가                      |
| `apps/builder/src/builder/panels/components/CatalogComponentsPanel.tsx`                                                                                      | `catalogPaletteInsertPlan` → command runner                       | presentation과 activation 분리                             |
| `apps/builder/src/builder/components/styles/list-group.css`                                                                                                  | `auto-fill minmax(80px, 1fr)`                                     | 기존 공통 class를 전역 변경하지 않음                       |
| `packages/shared/src/components/styles/ComponentList.css`                                                                                                    | 별도 3열 선언도 공존                                              | 새 chrome scoped selector로 최종 cascade를 명확히 함       |
| `apps/builder/src/builder/catalogRuntime/ruleShapes.ts` / `catalogRuleShapes`, `catalogRuleNodeData`                                                         | Shape 생성 뒤 텍스트 보정·outline·ellipsis·정렬 추가              | 필요한 공통 처리를 SVG 앞에서도 이용 가능하도록 분리       |
| `packages/rendering/src/renderers/buildCatalogShapes.ts`                                                                                                     | catalog visual/paint/props/size에서 기본 도형 생성                | 기하 정본 재사용                                           |
| `packages/rendering/src/renderers/composeCatalogShapes.ts`                                                                                                   | prepend/base/append 순서                                          | 순서 보존                                                  |
| `packages/rendering/src/types/shape.types.ts`                                                                                                                | Shape에 token·auto·container·image·conic gradient 포함            | 해소 책임을 나누고 벡터 출력 coverage 명시                 |
| `apps/builder/src/builder/workspace/canvas/skia/specShapeConverter.ts`                                                                                       | Shape → SkiaNodeData; border/shadow target 2-pass, token 해소     | target 해소·순수 계산만 공통화, CanvasKit 객체 의존 금지   |
| `apps/builder/src/builder/catalogRuntime/canvasBinding.ts`                                                                                                   | scene·children·합성 paint·배치 맵 구성                            | SVG 장면에 필요한 실제 경계 inventory                      |
| `packages/shared/src/catalog/runtime/compositionRoot.ts`                                                                                                     | layout과 상태 파생을 소유                                         | fixture graph의 계산 경로 재사용, live workspace 변경 금지 |
| `apps/builder/src/builder/panels/navigator/catalog/CatalogNavigatorPanel.tsx`                                                                                | Layouts tab은 `usage="layout"`을 전달                             | 기존 tab과 정의 정체성 유지                                |
| `packages/shared/src/catalog/commands/project.ts` / `createLayout`, `applyLayout`                                                                            | layout definition과 Slot 기반 명령                                | 카드의 layout 활성화도 이 경로 사용                        |
| [당시 SVG·manifest와 Python 도구](https://github.com/rblood79/composition/tree/c64a1136681eaf5d2f2373269b205fb5d572a210/docs/design/component-illustrations) | 8개 분류 90종. Chart 7종과 Slot을 포함하고 Toast는 제외했다.      | 시각 비교에만 사용하고 새 목록은 실행 결과로 검증          |

2026-12-24 정리 전 커밋 `c64a113668`에서 [팔레트 대조표](../../../apps/builder/src/builder/panels/components/__tests__/paletteOracle.ts)에 [패널 노출 조건](../../../apps/builder/src/builder/panels/components/usePaletteSearch.ts)을 적용한 결과는 150개였다. 기존 SVG와 같은 ID는 87개였고, 패널에만 63개, 기존 SVG에만 `Keyboard`·`Section`·`Slot`이 있었다. 당시 제작물을 다시 검증하려면 생성기와 입력 소스를 모두 `0a02d3a70`에서 읽어야 한다.

2026-11-15 세션의 실제 브라우저 관찰: Components 패널 폭 228px에서 2열·카드 102×100px. Nexvyn Action Button hover에서 idle opacity 1→0 / pending 0→1, Saving 표시를 확인했다. Builder에서는 패널 열기·치수 확인·닫기만 했으며 문서 삽입은 하지 않았다. 전체 90종 적용 성능·모든 Nexvyn 도면 동작은 **UNVERIFIED**다.

### 2.1 Nexvyn 갤러리 실측 (2026-11-15)

조건: Chrome, viewport 1800px, `ui.nexvyn.dev/components`, 카드 66개 (Blocks 32 · Components 34). DOM·computed style·stylesheet 규칙을 읽었고 코드는 가져오지 않았다. 소스 구조는 `component-card.tsx` · `diagram-parts.tsx` 를 요약으로만 확인했다.

| 항목        | Nexvyn 관찰                                                                                                                                                                                                      | Composition 적용                                                                                                                                       |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Grid        | `grid` · gap 16px · 폭 640px 미만 1열 / 이상 2열 / 896px 이상 3열. 카드 391×260 (63개), 세로 2칸 391×536 (2개), 2×2 797×536 (1개)                                                                                | 패널 폭 container query 로 열 수 결정. 큰 카드 (span) 는 도입하지 않음                                                                                 |
| 도면 크기   | `viewBox 0 0 220 140`, CSS `scale` 1.25 (62개) · 1.1 (3개) → 275×175px. 높이 44 인 banner 를 46 단위로 그림 — 거의 실제 크기                                                                                     | 내보내기는 300×300 유지 (제약 1). inline 은 같은 장면을 가로형 3:2 (세로형 3:4) 로 잘라 실제 크기 근처로 그림 (§3.3)                                   |
| 삽입 방식   | inline SVG, `aria-hidden`, `pointer-events: none`, 카드 전체가 링크                                                                                                                                              | inline SVG, 카드 = 기존 RAC Button, SVG 는 장식                                                                                                        |
| 요소 수     | SVG 당 최소 19 · 중앙값 48 · 최대 217, 합계 3,533 (문서 전체 4,229). `rect` 894 · `line` 943 · `g` 815 · `text` 393 · `path` 188                                                                                 | SVG 당 상한과 패널 합계 상한을 둠 (§6)                                                                                                                 |
| ID          | SVG 66개에 `id` 76개 (clipPath 54 · gradient 4 · mask 2 · filter 1)                                                                                                                                              | `defs` 를 최소화하고 mount 별 prefix 치환 유지 (§3.4)                                                                                                  |
| 색          | `currentColor` (글자색 80%) + CSS 변수, 가이드·손잡이는 accent. 선 굵기 0.5 ~ 1.5 단위, `vector-effect` 없음 (배율 고정이라 불필요)                                                                              | inline 은 chrome token — 구조선·치수선·손잡이 = `--canvas-selection-strong`, 숫자 = `--focus-ring`. 내보내기는 고정 무채색. 선 굵기는 화면 기준 (§3.3) |
| 본체        | idle = `fill-transparent` + `stroke-current` (속 빈 윤곽선), 글자는 35% 불투명. hover = 같은 도형에 실제 칠, stroke 투명                                                                                         | 도형 한 벌, 상태별 칠만 교체. 글자는 막대 (제약 2)                                                                                                     |
| 가이드 어휘 | 외곽 + 모서리 손잡이 4 (62/66) · 여백 점선 (scaffold, 1 ~ 6) · 치수선 (중앙값 2, 최대 6) · 숫자와 사양 메모 글자 (중앙값 5, 최대 13)                                                                             | 같은 네 가지. 숫자·메모는 layout 값·토큰 이름에서 생성, chrome 글자 층에만                                                                             |
| 메모 내용   | `44` · `w-full` · `ps 16 · pe 48 · py 12` · `r4 · gap 8` 처럼 치수와 간격 약어 1 ~ 2줄, 글자 12 단위 (화면 15px)                                                                                                 | 치수 숫자 + rule 의 TokenRef 이름. Tailwind 약어는 쓰지 않음                                                                                           |
| Hover       | 부모 `.group:hover` · `:focus-visible` CSS 만. hover 화면에는 칠해진 본체만 남고 가이드·치수·메모가 모두 사라짐 (스크린샷 확인). 치수선 dash offset · 숫자 accent 규칙도 stylesheet 에 있으나 적용 시점은 미확인 | CSS 만으로 전환. 가이드 묶음 opacity 전환을 기본으로 하고 선 그리기 연출은 넣지 않음                                                                   |
| 개별 동작   | 10/66 만 SVG 안 `<style>` 로 press (scale 0.97) · pending 연출                                                                                                                                                   | 지원 상태가 있는 일부 항목만 (§3.4)                                                                                                                    |
| 진입·idle   | 진입 때 선 그리기·메모 fade 를 카드 순번 × 90ms (최대 450ms) 로 지연. idle 점선 행진                                                                                                                             | 진입 연출은 도입 — 카드가 처음 그려질 때 한 번, 순번 × 90ms (최대 450ms). idle 반복은 도입하지 않음 (§3.4)                                             |
| 접근성      | `prefers-reduced-motion` 에서 animation 전부 해제, `(hover: none)` 에서 다른 연출, focus ring 은 카드 링크                                                                                                       | reduced motion 즉시 교체, touch 는 anatomy 고정, focus ring 은 기존 chrome 규칙                                                                        |

Nexvyn 의 치수 표기는 도면을 275px 이상으로, 거의 실제 크기로 그리기 때문에 읽힌다. 300×300 에 맞춘 도면을 102px 카드에 넣으면 배율이 0.34 라 같은 표기가 읽히지 않는다 — §3.3 의 가로형 틀과 폭 단계가 이 차이를 다룬다.

### 2.2 목표 기준 — 사용자 제공 분석과 판정 (2026-11-15)

사용자가 목표로 지정한 분석 (「Nexvyn UI — Grid · SVG · Hover Animation 구조 분석」, ChatGPT 공유 대화, 소스 코드 기준) 의 항목별 판정이다. 분석의 타이밍 · token 수치는 이 세션에서 Nexvyn 소스로 다시 확인하지 않았다 — 카드 순번 지연 90ms · 최대 450ms 만 §2.1 실측과 일치한다. Composition 의 값은 자체 값이다 (제약 7).

| 분석 항목               | 분석 내용                                                                                                                             | 판정                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| SVG 계층 6종            | Outline · Content · Structure · Measurement · Handle · Interactive layer                                                              | 채택 — 역할 class 를 이 여섯 계층으로 둔다 (§3.3)                                              |
| 공통 선 굵기 · 불투명도 | wireframe 1.25 · text 0.9 · guide 0.75 · selection 0.75, wireframe 0.85 · guide 0.3                                                   | 채택 (자체 값) — 윤곽 1.25px · 내용 1px · 가이드 0.75px · 손잡이 4px, 화면 기준                |
| 진입 연출               | 윤곽 그리기 0ms → 구조선 200 ~ 350ms → 해칭 · 글자 400 ~ 500ms → 치수 550ms 부터 70ms 간격 → 손잡이 600ms. 카드마다 90ms (최대 450ms) | 채택 — 카드가 처음 그려질 때 한 번 (§3.4). 앞 결정 「진입 stagger 0」 을 바꾼다                |
| 윤곽 그리기 방식        | `pathLength="1"` + `stroke-dashoffset`                                                                                                | 채택 — 시안 2차에서 `non-scaling-stroke` 와 함께 동작 확인 (Chromium)                          |
| Hover 전환              | fill · stroke · opacity 700ms, 가이드 · 손잡이 투명                                                                                   | 채택 — 칠 700ms, 가이드 320ms                                                                  |
| motion token            | 50 · 120 · 200 · 320 · 700 · 1,000ms                                                                                                  | 채택 (자체 token) — 120 · 200 · 320 · 700ms 네 단. 1,000ms 는 idle 반복용이라 두지 않음        |
| 컴포넌트 전용 연출      | Action Button: 550ms 뒤 누름 → 700ms 뒤 Saving + spinner. Checkbox: 채움 → 체크 그리기                                                | 채택 — catalog 상태 쌍이 있는 항목만, CSS delay 로 (§3.4)                                      |
| 클릭으로 상태 유지      | Checkbox 의 44px 클릭 영역 + `useState`                                                                                               | 채택 안 함 — 카드 클릭은 삽입이다                                                              |
| 글자                    | 속 빈 글자 → 채워진 글자                                                                                                              | 채택 안 함 (사용자 확정 2026-11-15) — 내용 글자는 막대 (제약 2). 막대의 색과 불투명도가 바뀐다 |
| 특수 카드               | `card-tall` (2행) · `card-feature` (2×2)                                                                                              | 세로형만 채택 (overlay 가 열린 항목). 2×2 는 채택 안 함                                        |
| 적용 위치               | 편집 Canvas 가 아니라 카탈로그 · 안내 · 온보딩                                                                                        | 일치 — Components 패널과 Navigator Layouts                                                     |
| 같은 스키마에서 생성    | 크기 · 여백 · 상태 값을 시각화와 같은 스키마에서                                                                                      | 일치 — Decision 2 (catalog · layout 결과의 소비자)                                             |

이 ADR 은 `LIBRARY_CONTRACT_VERSION` 을 올리지 않는다. RAC workspace 요구 범위는 `^1.22.1`; G0 manifest에는 저장소 patch 의 hash 와 lockfile로 해소된 실제 버전과 참조 문서 revision/hash를 기록한다. 범위 문자열이나 외부 `main` URL만으로 재현 가능하다고 하지 않는다.

### 2.3 coss Particles의 부품 접합

데스크톱 헤더의 coss 도면은 부품이 어디에서 맞닿는지 보여준다. 접촉 시 안쪽 모서리를 펴고 마주 보는 두 변 가운데 한쪽을 흐리거나 숨겨 이음새를 한 줄로 남긴다. 각 장면의 크기와 위치는 소스에 직접 정의되어 있다. Composition에서는 catalog가 그리는 구분선·모서리·간격을 기준으로 같은 관계를 설명한다. [페이지 원본](https://github.com/cosscom/ui/blob/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/apps/ui/app/particles/page.tsx#L81-L85), [장면과 경계선](https://github.com/cosscom/ui/blob/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/apps/ui/components/particles-assembly-drawing.tsx#L126-L211), [접합 기하](https://github.com/cosscom/ui/blob/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/apps/ui/components/particles-assembly-geometry.ts#L105-L138)

원본은 React가 SVG 속성값과 시간을 만들고 브라우저 SMIL이 세 장면을 각 5.4초씩 재생한다. 최초 화면 진입 전과 reduced motion에서는 정적 도면을 표시한다. 재생 중 화면을 벗어나거나 탭이 숨겨지면 SVG 시계를 멈추고 다시 보일 때 이어 간다. [SMIL 타임라인](https://github.com/cosscom/ui/blob/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/apps/ui/components/particles-assembly-drawing.tsx#L81-L124), [정적·동적 도면 연결](https://github.com/cosscom/ui/blob/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/apps/ui/components/particles-motion.tsx), [재생 제어](https://github.com/cosscom/ui/blob/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/apps/ui/components/blueprint-motion.tsx), [레이어 CSS](https://github.com/cosscom/ui/blob/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/apps/ui/components/blueprint-motion.module.css), [MIT 라이선스](https://github.com/cosscom/ui/blob/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/LICENSE)

고정 커밋의 두 도면을 각각 React의 `renderToStaticMarkup`으로 출력해 루트부터 XML 요소를 집계했다. 정적 SVG는 72개, 동적 SVG는 510개이며 후자에는 `animate` 121개와 `animateTransform` 12개가 포함된다. 동적 도면 하나로 §6의 카드당 제안 상한 250개를 넘는다. 따라서 목록에서는 기존 SVG 한 벌의 경계와 가이드만 CSS로 전환한다. 이 수치는 마크업 규모이며 실제 패널의 프레임 비용은 G6에서 측정한다.

### 2.4 dimensional-drawing 의 도면 표기 규칙 (2026-12-03)

UI 컴포넌트 하나를 1700×1060 SVG 치수 도면 한 장으로 그리게 하는 agent skill 묶음이다 (라이브러리가 아니다 — 좌표는 항목마다 agent 가 적는다). `skills/dimensional-drawing/SKILL.md` 와 `examples/dialog-sheet.html` 원문을 읽었고 실행하지는 않았다. 예제 한 장의 치수 호출은 44개다. 가져오는 것은 표기 규칙뿐이고 수치는 자체 값이다 (제약 7 과 같은 원칙). [SKILL.md](https://github.com/enesozturk/dimensional-drawing/blob/main/skills/dimensional-drawing/SKILL.md), [MIT 라이선스](https://github.com/enesozturk/dimensional-drawing/blob/main/LICENSE)

| 항목                  | 원문의 규칙                                                                                                | 판정                                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 내용이 정하는 크기    | 글자 폭 치수 금지 · 내용에 따라 달라지는 폭 금지. 숫자 대신 크기 단어 (HUG · FLEX · FILL)                  | 채택 — 숫자는 정해진 값에만 (§3.3 치수 규칙). 단어는 catalog 의 크기 방식 이름을 쓴다                                   |
| 출처 없는 값          | 소스에 없는 값은 `[TBD]` 로 적고 비례 도식으로 그린다                                                      | 일치 — Decision 1 「보이지 않는 수치를 지어내지 않는다」. 311 은 표기 대신 그 가이드를 뺀다                             |
| 좁은 구간             | 28px 미만 구간은 화살표를 구간 밖에 둔다                                                                   | 채택 (자체 값) — 숫자를 구간 밖에 (§3.3)                                                                                |
| 숫자 겹침             | 빽빽한 사슬은 `dx` · `dy` 로 어긋나게. 1800px 로 렌더해 겹침을 눈으로 확인                                 | 채택 — 생성 때 숫자 상자로 계산하고 겹치면 바깥 줄로 (§3.3). 눈 확인이 아니라 G2 검사                                   |
| 치수 줄 순서          | 예제: 부분 치수 사슬이 본체 가까이, 전체 치수가 가장 바깥 (명시된 규칙은 아님)                             | 채택                                                                                                                    |
| 유도식과 닫힘 확인    | 치수는 코드, 유도값은 식 (`H1 = 2·S1 + H3`). 배포 전 확인: 모든 식이 닫힌다 · 전체 = 영역 합               | 검사만 채택 — 치수 사슬 합 = root 크기 (§3.3). 메모에 식은 적지 않는다 (메모는 2줄 · rule 이 선언하지 않은 관계가 섞임) |
| 변수 코드 체계        | S# 간격 · H# 높이 · R# radius … 코드와 변수 표                                                             | 채택 안 함 — rule 의 TokenRef 이름이 이미 변수 이름이다. 코드를 두면 이름 체계가 둘이 된다                              |
| 무채색 선 종류        | 회색만. 굵기 · 점선 패턴 · 해칭 · 옅은 칠로 구분 (윤곽 1.6 · 치수선 0.7 · slot 점선 `4 3` · 일점쇄선 중심) | 채택 — 가이드는 뜻마다 패턴이 다르다 (§3.3 선 종류 표). 해칭 · 외피선은 채택 안 함 (요소 수 · 대응하는 뜻 없음)         |
| 보조선 · 화살촉       | 보조선 0.55px · 대상에서 3px 띄우고 5px 넘김 · 채운 화살촉 7px                                             | 채택 안 함 — 시안 2 · 3차의 눈금식 치수선을 유지한다. 본체와의 거리는 viewBox 폭 비례 규칙 (§3.3) 그대로                |
| 숫자 knockout         | 치수 글자 11px 에 흰 `paint-order: stroke`                                                                 | 해당 없음 — 숫자는 SVG 밖 HTML 글자 층이다. 선과의 겹침은 배치로 피한다                                                 |
| 내용 표현             | 실제 문구를 그리지 않고 slot 만                                                                            | 일치 — 제약 2 (글자 막대)                                                                                               |
| 도면 구성             | 표제란 · 번호 주석 · 변수 표 · 확대 상세도 · 분해 등각 투영 · viewport 배치도                              | 채택 안 함 — 카드 한 장 · SVG 요소 상한 250 (§6)                                                                        |
| 측정 절차             | Playwright 로 렌더해 `getBoundingClientRect` · `getComputedStyle` 로 상자 트리를 읽는다                    | 이미 반영 — 대안 B′ 로 생성 경로에서는 기각, G2 의 외부 기준으로 채택                                                   |
| motion (약 11초 film) | 확대 → 평면 → 층 분해 → 전체, 평면 ↔ 등각 행렬 보간                                                        | 채택 안 함 — 전환은 CSS 뿐이고 geometry morph · idle 반복이 없다 (§3.4)                                                 |

## 3. 처리 흐름과 책임

```text
등록 항목 / project definition snapshot
           + 고정 sample props·locale·date·theme·viewport
                            ↓
             기존 catalog resolve + layout + paint
                            ↓
             해소된 벡터 장면 + semantic anchors
                   ├─ 기존 Canvas 경로와 대조
                   └─ illustration presentation
                       (gray · text bars · fit · vector placeholders)
                            ↓
                 SVG 본체 + anatomy guides
                            ↓
           정적 artifact / 취소 가능한 동적 preview cache
                            ↓
               공통 카드 + kind별 activation adapter
```

### 3.1 기하 해소 계약

`ResolvedIllustrationScene`(제안)은 immutable 파생 결과다. source-space bounds, ordered nodes, clip stack, transform, resolved paint, semantic anchors와 diagnostics를 담는다. 문서에 저장하지 않는다.

**입력 지점 (2026-12-31 결정)**: 장면은 `catalogCanvasNodeData(root, id)` 와 같은 경로의 최종 `SkiaNodeData` 에서 만든다. Skia 변환 뒤의 보정과 합성 paint 가 이미 들어 있어 아래 표의 paint adapter · shape normalizer 는 새 계산이 아니라 **옮기기** 다. `SkiaNodeData` 타입은 Builder 에 있으므로 옮기는 코드는 `apps/builder/src/builder/illustrations/` 에 두고, `packages/rendering` 의 emitter 는 순수 숫자 · 색 · 경로만 든 장면을 받는다. 계층 (윤곽 · 내용 · 면) 은 값이 온 칸 (box 의 fill · stroke · outline · shadow, text, icon_path, path, line, arc) 으로 정하고, 회색 단계는 light root 의 해석된 색을 기본 테마의 색 표로 되돌린 휘도로 정한다 (같은 token 의 기본값 — accent 가 다른 프로젝트에서도 카드끼리 기준이 같다) — 되돌리는 방법 (변환이 색 token 이름을 선택 필드로 옮기기 · 기본 색 표로 만든 별도 light 해석) 은 Phase 1 이 정한다. 노드 데이터 밖의 것 (자식 순서 · 조상 clip · backdrop · overlay 화살표 · 고정 층) 은 scene 구성에서 읽으며, 그 목록은 G0 표가 확정한다.

**미리 갖출 것**: Chart family · 일정표 · Gantt 도형 모듈 · 폰트 · CanvasKit 이 모두 준비된 뒤 장면을 만든다. Chart 의 일괄 준비 함수는 실패를 모아 돌려주므로 결과를 직접 검사한다. 하나라도 실패하면 생성이 실패한다. 빌드 생성은 시계 · timezone · locale 을 고정하고, 요청 시 생성은 fixture 가 준 날짜만 쓴다.

| 책임             | 입력과 출력 계약                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| catalog adapter  | 실제 origin/template과 지원 prop을 고정 sample에 적용. raw 사용자 데이터/API/비밀/이벤트 dispatcher를 연결하지 않음                                                             |
| layout adapter   | root와 자식 rect, intrinsic 크기, 축별 크기 방식 (길이 · `fit-content` · `fill` · `auto` · %), gap, baseline, portal anchor를 기존 계산에서 읽음. CSS 박스를 다시 추정하지 않음 |
| paint adapter    | token, radius, border target, shadow, state, outline, node별 prepend/append를 해소; 중복 도형 생성 금지                                                                         |
| shape normalizer | `auto`·TokenRef·forward target을 제거하고 순수 숫자/색/경로로 변환. unknown kind는 diagnostic error                                                                             |
| SVG emitter      | rect/circle/path/g/clipPath/gradient/filter/mask/pattern과 내부 fragment 참조만 출력 (id prefix 치환은 `mask="url(#…)"` 도 포함). 사용자 문자열을 markup으로 주입하지 않음      |
| anatomy composer | 역할 anchor의 bounds에서 guide 위치/치수 계산. guide가 콘텐츠 clip에 잘리지 않도록 별도 overlay group                                                                           |
| presentation     | gray 역할 매핑, text→bar, image→기하 placeholder, uniform fit. 원래 scene은 불변으로 유지                                                                                       |

지금의 `catalogRuleShapes`를 이미 완결된 scene이라 부르지 않는다. 노드 외부 shadow·clip·레이어 순서도 G0 책임표에 포함한다.

**생성 실행 환경**: 장면 생성은 브라우저에서만 한다. 빌드 생성은 Playwright 로 띄운 builder 빌드 (또는 browser vitest project) 안에서 fixture graph 를 풀고, 프로젝트 정의의 요청 시 생성은 실행 중인 builder 에서 같은 함수를 부른다. 두 경로 모두 wasm 엔진 (`createLayoutEngine()`) · CanvasKit 글자 측정 (`textMeasure.ts`) · 내장 Pretendard 를 쓴다. Node 에서 엔진·CanvasKit·폰트를 따로 올리는 이식 경로는 만들지 않는다 — 측정 경로가 둘이 되면 같은 입력에서 값이 갈릴 수 있다. inventory 추출 (§5.2) 만 Node 에서 돈다. `definitionDigest` 의 환경 입력은 `packages/engine` 추적 파일 (`Cargo.lock` 포함) · `canvaskit-wasm` 버전 · 폰트 파일의 hash 다. 빌드된 엔진 wasm 의 hash 는 기기마다 달라 생성 기록에만 남긴다. `pnpm wasm:build:engine` 산출물이 없으면 생성은 실패한다 (조용히 건너뛰지 않음).

**노드 안 부품 key**: `ShapeBase` 에 선택 필드 `part?: string` (제안) 을 둔다. 도형 생성 단계 (`buildCatalogShapes` · `ruleShapes` 의 달력·Chart·segment 경로) 가 역할 key 를 적고, `specShapesToSkia` 는 만들어진 `SkiaNodeData` 의 같은 이름 선택 필드로 옮기기만 한다 (그리기 · 캐시 키는 읽지 않는다). ellipsis · 낱말 배치 · 표 정렬이 변환 뒤에 자리를 옮기므로 앵커는 그 뒤의 값을 읽는다. 기존 `id` (border/shadow 대상) 와 뜻이 달라 재사용하지 않는다. G0 inventory 에 「노드 = 부품」 인 항목과 「노드 안 도형 = 부품」 인 항목을 나눠 적고, 뒤쪽만 key 를 붙인다. key 가 없는 도형은 본체로만 그려지고 가이드 대상이 아니다.

**표현 변환표**: 끝 흐림 (`fade`) = `mask` + linear gradient, 빗금 = `pattern` 을 쓴 `mask`, `glow` · 그림자 = `filter`, 채움과 선의 gradient = 회색 stop 의 gradient, `clip` · `ring` = `clipPath` (evenodd). blend (`screen` — ColorArea) 는 해석된 색을 회색으로 옮긴 두 gradient 의 겹침으로 바꾸고 표현 변환으로 표시한다. SVG 기본 지원에 없는 conic gradient는 미리보기 프로필에서 명시한 무채색 벡터 구간 표현으로 전환하거나 vector wedge로 근사하고 오차를 기록한다. bitmap fallback은 금지한다. 사진·동영상은 동일 bounds의 기하 placeholder를 쓰고 원본 요청은 하지 않는다. 이런 **표현 변환**과 **기하 누락**을 구분하며, 알 수 없는 path/clip은 생성 실패다.

### 3.2 Anatomy 연결

프로필은 `sourceRef`(공식 URL·설치 버전·참조 snapshot hash), role key, catalog 의미 경로/slot, optional 조건, guide 관계를 가진다. 새 RAC tree나 별도 child 좌표를 저장하지 않는다.

- 앵커 identity: asset ID + sample-state ID + 안정 template/slot 경로 + 필요한 반복 item key. React mount ID는 별도다.
- selector 결과 cardinality를 `one / optional / many`로 검증한다. 필수 앵커 0 또는 단일 앵커 2개는 실패한다.
- optional part는 존재할 때만 가이드에 참여한다. 두 anchor 중 하나가 없으면 gap guide도 제거한다.
- collection sample은 고정 item key를 사용한다. array index에 영속 의미를 부여하지 않는다.
- Popover/Calendar 등 overlay는 sample의 open display state와 기존 anchor 배치 계산을 사용한다. 실제 portal을 mount하지 않는다.
- custom component는 `referenceKind=composition`과 catalog 출처를 적는다. block/template 상위 region도 custom 의미를 쓸 수 있다.
- 앵커 key 는 노드 부품이면 template/slot 경로, 노드 안 부품이면 그 경로 + `part` key (§3.1) 다.

**기본 프로필 유도**: 항목마다 프로필을 손으로 쓰지 않는다. 기본값은 아래 규칙으로 만들고, 프로필 파일에는 기본값과 다른 것만 적는다.

- 역할: origin template 의 slot 이름과 부품 type → role key. RAC 공식 anatomy 이름과의 대응표는 type 단위로 한 번만 둔다 (항목 단위 아님).
- sample: binding 의 기본 props 와 origin template 기본 자식. overlay 가 있는 항목만 open 상태를 명시한다.
- 가이드: 외곽 + 손잡이, root 의 padding 이 0 이 아니면 여백 점선, root 폭·높이 중 정해진 값인 축의 치수선 (§3.3 치수 규칙 — `fit-content` · `fill` 축에는 달지 않는다), 첫 두 부품 사이 gap. 이 순서가 치수의 우선순위다. 폭 단계 (§3.3) 가 이 중 몇 개를 그릴지 정한다.
- 손으로 적는 예외: overlay · 반복 부품 · 날짜/시간 조건 · block/layout/template 의 상위 region.

G0 에서 기본 규칙만으로 통과하는 항목 수와 예외 프로필이 필요한 항목 수를 센다. 예외가 전체의 1/3 을 넘으면 규칙을 고친다 (프로필을 늘리지 않음).

| fixture               | 연결할 역할                                              | 주요 가이드                              |
| --------------------- | -------------------------------------------------------- | ---------------------------------------- |
| Button / ActionButton | container, label, optional icon                          | 외곽·콘텐츠 padding·아이콘/라벨 gap      |
| DatePicker            | label, group, date-input, trigger, popover, calendar     | 입력/달력 좌우 끝·trigger 영역·날짜 grid |
| DateRangePicker       | start-input, end-input, trigger, range-calendar, month   | 두 input 관계·2개월 경계·전체 너비       |
| TimeField             | date-input, segment, literal                             | 공통 baseline·segment/literal 중심 간격  |
| RangeCalendar         | grid, cell, selected cell/range                          | 날짜 중심과 선택 범위의 일치             |
| Layout                | body, declared content Slot, optional side/header region | 영역 경계·Slot 위치·컬럼과 gap           |

### 3.3 300×300·무채색 출력

- 본체와 anatomy guide (내보내는 파일은 치수 계층 제외 — 아래 치수 규칙) 를 합친 painted bounds에 stroke/filter 영역을 포함하고 최소 12 source-output px 안전 여백으로 uniform fit한다. fit은 root transform 한 곳에서 한다.
- 원형·아이콘·달력 cell의 가로/세로 배율을 다르게 하지 않는다. non-scaling stroke 여부는 출력과 카드 크기별로 검증한다.
- 내보내는 SVG 의 필수 경계선은 white/black 배경 각각 대비 3:1 이상을 목표로 한다. 두 조건을 함께 만족하는 회색은 상대 휘도 0.10 ~ 0.30 (대략 `#5A5A5A` ~ `#949494`) 뿐이므로 경계선 색은 이 구간의 한 값으로 고정하고, 면 채움 단계에는 이 조건을 적용하지 않는다. 부가 guide는 시각 회귀로 판정하며 핵심 구조를 그 선만으로 구별하게 만들지 않는다.
- inline SVG 는 색 값을 싣지 않는다. 도형마다 계층 class (윤곽 · 내용 · 구조 · 치수 · 손잡이 · 상태 예시 — §2.2) 와 면 단계 class 를 싣고 chrome CSS 가 `currentColor` · accent token 으로 칠한다. light/dark 는 chrome theme 을 따른다. 내보내는 SVG 는 같은 기하에 고정 회색 표를 적용한 결과다 — `artifactDigest` 는 기하와 역할 class 까지를, 내보내기 파일은 여기에 회색 표 버전을 더해 hash 한다.
- **inline 틀 — 실제 크기 근처**: inline SVG 의 viewBox 는 300×300 이 아니라 그려진 범위 (본체 + 가이드) 를 카드 비율로 넓힌 것이다. 미리보기는 가로형 3:2 이고, overlay 가 열려 세로로 긴 항목은 세로형 3:4 (2열 이상에서는 2행 차지) 다. viewBox 최소 폭은 155 source px — 단계 M (미리보기 192px) 에서 실제 크기의 1.25배, 단계 L (284px) 에서 1.85배가 확대 상한이다. 큰 항목은 제한 없이 줄인다. 내보내는 300×300 은 같은 장면을 정사각으로 fit 한 것이며 기하는 하나다. 줄인 뒤 화면에서 2px 미만이 되는 부품은 가이드 대상에서 빼고 본체만 그린다.
- **가이드 간격은 viewBox 폭에 비례**: 치수선과 본체 사이 거리 · 눈금 길이를 source px 로 고정하면 큰 항목 (Layout 1280px) 에서 화면 1px 로 붙는다. viewBox 폭의 일정 비율로 적는다.
- **선 굵기는 화면 기준**: 윤곽 1.25px · 내용 1px · 가이드 0.75px · 손잡이 4px (시안 2차 값). inline SVG 는 한 벌이 카드 폭 68 ~ 284px 에 걸쳐 그려지므로 (시안 실측) chrome CSS 가 `vector-effect: non-scaling-stroke` 와 굵기를 준다 — 굵기를 SVG 좌표로 적으면 작은 카드에서 0.3px 가 된다. 내보내는 파일은 300px 표시를 기준으로 emitter 가 fit 배율의 역수를 곱한 굵기를 적는다 (`vector-effect` 에 기대지 않음 — 파일을 여는 도구마다 지원이 다름).
- **모서리 손잡이는 길이 0 인 선** (`stroke-linecap: square`, 굵기 4px) 으로 그린다 — 카드 폭과 무관하게 화면에서 같은 크기다.

**선 종류** (2026-12-03, §2.4). 가이드는 뜻마다 굵기와 점선 패턴이 다르다. inline 과 내보내는 파일이 같은 표를 쓰고, inline 은 여기에 색이 더해진다. 굵기 · 점선 길이는 화면 기준 px 이다 — 내보내는 파일은 emitter 가 굵기와 같이 점선 길이에도 fit 배율의 역수를 곱한다. 굵기 · 외곽 · 여백 패턴은 시안 2 · 3차 값이고, 정렬 · 접합 패턴은 제안값이다 (시안 3차는 접합을 여백과 같은 `3 2` 로 그리고 색으로만 갈랐다 — 무채색에서 갈리지 않는다).

| 선     | 뜻                                   | 굵기 | 패턴               | 내보내는 파일 |
| ------ | ------------------------------------ | ---- | ------------------ | ------------- |
| 윤곽   | part 의 경계 (본체)                  | 1.25 | 실선               | 있음          |
| 외곽   | root 의 layout 상자                  | 0.75 | 실선               | 있음          |
| 여백   | padding 안쪽 경계                    | 0.75 | 점선 `3 2`         | 있음          |
| 정렬   | 중심 · baseline · 끝 맞춤            | 0.75 | 일점쇄선 `8 2 1 2` | 있음          |
| 접합   | 두 part 가 공유하는 경계             | 1    | 점선 `1 2`         | 있음          |
| 치수   | 치수선과 양 끝 눈금                  | 0.75 | 실선               | 없음          |
| 손잡이 | root 상자의 네 모서리 (길이 0 인 선) | 4    | —                  | 있음          |

**치수 규칙** (2026-12-03, §2.4). 치수 계층은 inline 전용이다 — 내보내는 파일은 숫자를 싣지 않으므로 치수선도 싣지 않고, painted bounds 계산에서 치수 계층을 뺀다.

- **숫자는 정해진 값에만**: 그 축의 선언 크기가 길이 (px · TokenRef · `scaled`) 이거나, min · max 가 결과를 정했으면 (해소된 크기 = 그 값) 정해진 값이다. `fit-content` · `fill` · `auto` · % · flex 로 늘어난 크기는 표본 글자 막대와 카드 틀이 만든 값이라 치수선을 그리지 않는다. 내장 fixture 의 표본 props · viewport 가 준 크기 (날짜 fixture 의 폭, Layout 의 viewport) 도 정해진 값이 아니다. 프로젝트 정의의 작성값은 정해진 값이다. 여백 · gap 은 선언이 길이면 정해진 값이다. 판정 입력은 layout adapter 의 축별 크기 방식 (§3.1) 이다.
- **크기 방식 표기**: 치수를 달지 않은 root 축은 단계 L 의 사양 메모에 방식만 적는다 (`폭 fit-content`). 메모에 식은 적지 않는다.
- **치수 사슬**: root 크기가 정해진 축에 여백 치수를 달려면 여백 + 부품 + gap 의 합이 root 크기와 같아야 한다 (≤ 0.5 source px). 같지 않으면 남는 공간은 여백이 아니라 정렬이 만든 것이다 — 그 축에는 root 치수와 정렬선만 그리고 여백 치수는 달지 않는다 (예상 사례: 높이는 control 높이 토큰이 정하고 내용이 가운데 놓이는 Button). G0 inventory 에 항목 · 축마다 「여백으로 닫힘 / 정렬로 놓임 / 내용이 정함」 을 적는다. 이 검사는 가이드가 layout 결과와 맞는지 보는 자기 일관성 검사다 — 값 자체의 외부 기준은 G2 의 DOM 대조 그대로다.
- **줄 순서**: 본체에 가까운 줄이 부분 치수 (여백 · gap), 바깥 줄이 전체 치수다.
- **숫자 상자**: 숫자는 mono 글꼴이라 폭 = 글자 수 × 한 글자 폭으로 생성 때 계산한다 (글자 크기 · 한 글자 폭은 presentation 설정 값 — `presentationDigest` 입력). SVG 는 카드 폭에 따라 줄고 글자는 줄지 않으므로, 배치 판정은 폭 단계마다 그 단계의 가장 좁은 미리보기 폭 (M 144px · L 260px) 에서 한다.
- **세로 변의 첫 줄**: 숫자는 눕히지 않는다. 좌우 변의 치수선은 본체에서 숫자 반 폭 + 2px 이상 띄운다 (위아래 변은 8px) — 숫자가 본체 윤곽에 닿지 않는다.
- **좁은 구간**: 구간의 화면 길이가 숫자 폭 + 4px (세로 치수는 줄 높이 + 4px) 보다 짧으면 숫자를 구간 끝 옆에 놓는다. 같은 변에 이웃 치수가 한쪽에만 있으면 그 반대쪽 끝, 아니면 본체 중심에서 먼 쪽 끝이다. 치수선은 늘이지 않는다 (시안 4차 — 숫자 밑으로 선을 이으면 취소선처럼 읽힌다). 글자 층이 숫자를 그 끝점에 놓고 눈금과의 간격을 화면 px (가로 4 · 세로 3) 로 고정하므로, 카드가 커져도 숫자가 눈금에서 멀어지지 않는다.
- **겹침**: 숫자 상자가 이웃 숫자 · 본체 윤곽 · 카드 틀과 겹치면 한 줄 바깥으로 옮긴다 (부분 치수는 최대 2줄). 그래도 겹치면 우선순위 (§3.2 기본 가이드 순서) 가 낮은 치수부터 선과 숫자를 함께 뺀다. 결과는 가이드 묶음의 단계 class 로 적는다 — 실행 중에 계산하지 않는다.

**카드 폭 단계** (2026-11-15 시안 2차로 확정). 기준은 미리보기의 화면 폭이다. 본체는 모든 단계에서 윤곽선 ↔ 칠이다.

| 단계 | 미리보기 폭 | 가이드                                       | 글자 층                        |
| ---- | ----------- | -------------------------------------------- | ------------------------------ |
| S    | 144px 미만  | 외곽 + 손잡이, 핵심 치수 1개                 | 그 치수의 숫자                 |
| M    | 144 ~ 260px | S + 구조 점선 (여백 · 정렬), 치수 최대 3     | 치수 숫자                      |
| L    | 260px 이상  | M + 부품 간 gap, 치수 최대 6 (Nexvyn 최대치) | 치수 숫자 + 사양 메모 최대 2줄 |

- **열 수는 (가) 로 확정** (사용자 판정 2026-11-15): grid 최소 카드 폭 160px. 228px 패널 1열 · M, 320px 1열 · L, 360px 부터 2열. Components 패널에서는 S 가 나오지 않는다 — S 는 80px 급 썸네일을 쓰는 다른 소비자용이다.
- **치수선은 숫자와 함께만 그린다** (사용자 판정 「뜻이 전달되게」). 숫자를 놓을 자리가 없으면 선도 그리지 않는다. 숫자는 HTML 글자 층이라 카드가 작아도 화면 10px 로 읽힌다.
- **가이드 색은 본체와 갈린다** (사용자 판정 「구분되게」): 구조선 · 치수선 · 손잡이 = `--canvas-selection-strong` (Canvas 선택 표시와 같은 계열), 숫자 = `--focus-ring` (10px 글자 대비 4.5:1 이상). 색 외에 굵기 (0.75px) 와 점선으로도 갈린다. 본체는 `currentColor` 다.
- 글자는 chrome 의 mono 글꼴 token 을 쓰고 내보내는 SVG 에는 들어가지 않는다.
- 단계는 container query 로 CSS 가 고른다. 단계별로 SVG 를 따로 생성하지 않고, 한 SVG 안의 가이드 묶음에 단계 class 를 붙여 숨긴다.
- text bar는 실제 계산된 line box/정렬을 소비한다. 측정은 고정 sample과 고정 폰트 환경에서 끝내고, export에 font 의존성을 남기지 않는다.
- DateField fixture locale/format은 `/`, TimeField는 두 구간과 `:`가 보이는 고정 형식을 사용한다. 실제 사용자 locale을 바꾸지 않는다.
- 날짜 너비/간격 요구는 **preview fixture의 명시적 구성**으로 충족한다. 지원된 catalog props/visual 입력으로 계산하고 child를 출력 단계에서 임의 이동하지 않는다. 기존 원본의 128/256 같은 좌표를 새 catalog의 일반 치수로 강제하지 않는다. 두 월은 같은 month viewport를 공유해 2배 관계를 비교한다.
- anatomy와 rendered 두 상태에서 날짜 정렬 관계가 유지되어야 한다. 부족하면 fixture/공통 계산을 수정하고 gate를 통과시킨다.

### 3.4 Hover·focus

상태는 `anatomy → rendered → anatomy`. 가이드 opacity와 본체 fill/stroke/opacity 전환을 기본으로 하고 path geometry morph는 초기 필수 범위에서 제외한다. 칠 전환은 700ms, 가이드가 물러나는 전환은 320ms 다. idle 반복 애니메이션은 없다.

**진입 연출** (사용자 목표 2026-11-15, §2.2): 카드가 처음 그려질 때 한 번 재생한다 — 윤곽 그리기 (0ms 시작, 500ms) → 구조선 (200ms) → 내용 (400ms) → 치수선 · 숫자 (550ms 부터 70ms 간격) → 손잡이 (600ms) → 메모 (700ms). 카드마다 순번 × 90ms (최대 450ms) 를 더한다. CSS `animation` 뿐이고 `backwards` 로만 채워, 끝나면 idle 스타일로 돌아간다. hover 를 벗어나거나 스크롤로 다시 보여도 재생하지 않는다. section 을 다시 펼치면 내용이 새로 렌더되므로 재생된다. reduced motion 에서는 없다. 여러 카드가 함께 재생되므로 G6 에서 패널 열기 비용을 재고, 넘으면 화면에 보이는 카드로 제한한다.

상태 쌍은 동일 part key로 대응한다. part가 추가/제거되면 fade로 처리하며 무관한 path끼리 보간하지 않는다. `pending` 등 동작 예시는 지원 상태가 있는 일부 항목만 synthetic state로 보여준다. 이를 실제 저장·선택·네트워크 동작으로 연결하지 않는다.

**전환 수단은 CSS 뿐이다** (Nexvyn 과 같은 방식). 카드 Button 의 `:hover` · `:focus-visible` (RAC `data-hovered` · `data-focus-visible`) 이 SVG 안 역할 class 의 fill · stroke · opacity 를 바꾼다. 내장 항목에는 상태 기계 · 타이머 · 재생 큐가 없으므로 pointer leave · blur · unmount 의 cancel 은 CSS 가 처리한다. 본체 도형은 한 벌이고 anatomy 에서는 `fill: none` + 경계선, rendered 에서는 역할별 칠이다. 가이드 묶음과 글자 층은 opacity 로만 물러난다.

**접합부의 표현**은 catalog에 대응하는 복합 부품에 적용한다. 가이드는 같은 경계 구간에 한 번만 그리며, rendered 상태에서는 완성 도형의 stroke와 radius가 그대로 보인다. 위치가 가깝다는 이유로 두 부품을 병합하지 않는다. 실제 틈이 있거나 한쪽 part가 생략된 상태에서는 접합 가이드를 그리지 않는다. reduced motion에서도 같은 두 상태를 즉시 확인할 수 있다.

글자 층 (치수 숫자 · 사양 메모) 은 SVG 밖의 HTML 층에 % 좌표로 놓는다 — SVG 가 줄어도 글자 크기가 화면 기준으로 고정된다. 좌표와 문자열은 생성 때 anchors 에서 만든 메타데이터다.

hover 카드와 focus-visible 카드가 다르면 둘 다 rendered 로 보인다 (전환은 한 번씩이고 반복이 없다). synthetic state 예시 (`pending` 등) 를 가진 항목만 재생 대상이며 동시에 하나만 재생한다. section collapse 때는 내용이 렌더되지 않는다. reduced motion은 상태를 즉시 교체하고 모든 keyframe/transition 반복을 끈다. touch에서는 hover 예열 없이 첫 탭이 기존 activation을 수행한다.

**컴포넌트 전용 연출**: catalog 상태 쌍이 있는 항목은 rendered 전환 뒤에 상태 예시를 이어 붙인다 (Button: 550ms 뒤 pressed → 700ms 뒤 pending, Checkbox: selected 의 체크 그리기). 두 상태의 도형을 생성 때 같은 장면에 함께 넣고 CSS delay 로 바꾼다. 대상 항목과 상태 쌍은 G0 inventory 에 적는다. 카드 클릭으로 상태를 유지하는 동작은 없다 — 클릭은 삽입이다.

정적 파일의 ID는 asset hash 기반으로 결정적이다. inline mount에서는 `useId` 등 mount별 prefix로 `id`, `url(#...)`, `href`, aria 참조를 일괄 치환한다. 같은 항목이 최근·즐겨찾기·일반 목록에 함께 있어도 전역 ID 중복이 없어야 한다.

## 4. 네 종류의 registry와 동작

공통 descriptor(제안)는 아래 필드를 가진다. **목록 표시용 adapter 결과**이며 새로운 CatalogGraph entry가 아니다.

| 필드                                           | 의미                                                                                         |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `assetId`                                      | namespace가 있는 안정 ID. 기존 palette ID는 명시적으로 매핑하여 보존                         |
| `kind`                                         | `component / block / layout / template`                                                      |
| `sectionId`, `order`, `labelKey`, `visibility` | 목록 분류와 노출. 현재 component 값은 getPaletteItems/PALETTE_CATEGORIES에서 파생            |
| `source`                                       | catalog palette ID, builtin recipe, project definition 등 판별 가능한 참조                   |
| `previewProfileId`                             | sample와 anatomy/표현 프로필 참조                                                            |
| `activation`                                   | kind별 명령 adapter capability 또는 미지원 사유; 실행 함수 자체는 manifest에 직렬화하지 않음 |
| `dependencies`                                 | transitive origin/recipe/theme/anatomy 연결과 해시                                           |

component는 primitive 수와 무관한 사용자 팔레트 단위다. `DatePicker`가 여러 RAC 요소로 구성된다고 자동으로 block이 되지 않는다. `category=layout`인 Frame/Card와 `kind=layout`인 재사용 page layout을 구분한다.

프로젝트 definition ID에는 project namespace를 포함하고 built-in ID와 섞지 않는다. 원본 definition label은 편집해도 identity가 유지된다. project graph revision 전체를 모든 카드의 영구 cache key로 쓰지 않고 참조 subtree/definition/theme dependency digest를 구한다.

### 확장 도입 범위

1. 기존 Components 목록과 command runner에 preview만 연결한다. 추가/필터/검색 정본을 교체하지 않는다.
2. Navigator Layouts는 동일 SVG consumer에 기존 definition snapshot을 넘긴다. layout 편집·선택·적용 버튼 의미는 유지한다.
3. block/template은 최소 각 1개 합성 fixture로 nesting·dependency·preview·unsupported activation을 검증한다. 실제 제품 항목 등록은 유효한 source와 activation adapter를 함께 제공할 때만 허용한다.
4. Templates 제품화 시 사용자 결정을 확정하고 (Blocks 는 ADR-329) 기존 명령의 transaction 계획으로 연결한다. 새 authoring/store/marketplace/version-upgrade UI는 이 ADR의 미리보기 구현에 포함하지 않는다.

중첩 dependency cycle은 오류다. 참조 누락·삭제된 layout definition은 stale SVG를 계속 보여주지 않고 preview unavailable 상태로 전환한다. 대상이 유효한 경우에만 기존 동작을 활성화한다.

## 5. 버전관리·이력·재생성

### 5.1 정본과 파일 배치 제안

아래 출력 경로는 구현 단계에 만들 계획이다. 과거 Python 제작물의 보관 위치는 [ADR-311 결정 §6](../311-catalog-anatomy-svg-asset-previews.md#6-기존-제작물과-라이선스)에 기록했다.

| 위치                                                | 소유 내용                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 기존 catalog / palette / theme / definition         | 구조·목록·기하 정본 그대로                                                           |
| `apps/builder/src/builder/illustrations/`           | source adapters, RAC anchor 연결, sample·presentation profiles, preview cache bridge |
| `packages/rendering/src/illustrations/`             | scene/anchor 출력 타입, 순수 SVG emitter와 geometry/guide 계산; builder import 금지  |
| `apps/builder/src/builder/styles/`                  | 카드·anatomy·motion chrome 스타일                                                    |
| `apps/builder/scripts/illustrations/`               | inventory, fixture resolve, generate, check, release 명령 구현                       |
| `apps/builder/src/builder/illustrations/generated/` | 패널이 읽을 manifest와 kind/section별 lazy SVG 모듈. 생성기로만 변경                 |
| `docs/design/component-illustrations/anatomy/`      | 전달용 SVG·contact sheet·manifest·release ledger의 생성 예정 위치                    |
| `.agent/runs/<run-id>/`                             | 임시 비교 이미지·성능·검증 로그. 제품 artifact와 분리, 로컬 전용                     |

하나의 생성 명령이 profiles와 catalog를 읽어 두 경로에 같은 SVG와 manifest를 출력한다. 양쪽 결과의 해시가 일치하는지 검사하고 생성 명령을 문서에 기록한다.

Phase 3에서 전달용 파일을 처음 추적할 때 [Git 제외 규칙](../../../.gitignore)에 위 `anatomy/` 출력만 허용하는 예외를 추가한다. 상위 폴더는 Git이 해당 경로를 탐색할 수 있게 열되 다른 시안과 임시 파일은 계속 제외한다. 저장소 루트에 `design/`·`assets/`를 만들지 않는다.

### 5.2 버전 필드

| 필드                                   | 바뀌는 조건                                                                    | 저장/검증                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `schemaVersion`                        | manifest reader 계약 변경                                                      | 지원하지 않는 버전은 읽지 않고 이전 release/아이콘으로 복귀                           |
| `releaseId`                            | 배포할 inventory/definition/presentation/output 변경 묶음                      | 증가하는 정수; 같은 releaseId의 내용 변경 금지                                        |
| `inventoryDigest`                      | 종류·section ID/label/order·항목 order/label/visibility/source/activation 변경 | canonical JSON hash; section-only 변경도 검출                                         |
| `designSystem`                         | 정적 SVG 를 만든 내장 한 벌                                                    | `id@revision` — 패널이 활성 한 벌의 모듈을 고른다                                     |
| `geometryKey`                          | 색을 뺀 테마 snapshot · 한 벌 · 원본 정의 변경                                 | 원본 id 목록과 함께 기록. 패널이 정적 / 요청 시를 고른다                              |
| `definitionDigest`                     | origin/template/props/layout/paint/theme 또는 중첩 구성 변경                   | transitive dependency hash; dependency 목록을 함께 기록                               |
| `presentationDigest`                   | anatomy 연결·표시 가이드·gray/text-bar·motion 설정 변경                        | reference snapshot·generator version 포함                                             |
| `artifactDigest`                       | canonical SVG/inline 상태 데이터 결과                                          | 정규화한 안정 serialization bytes SHA-256                                             |
| `sourceRevision` / `sourceInputDigest` | 생성한 source provenance                                                       | 생성물·ledger를 제외한 입력 commit/파일 hash; dirty 입력은 표시하며 정식 release 금지 |

**읽는 곳** — 소비자가 없는 필드는 두지 않는다.

- `schemaVersion`: 패널의 manifest reader (모르는 버전이면 아이콘으로 복귀).
- `inventoryDigest`: `illustrations:check` — 실행된 palette 목록과 다르면 실패. section 만 바뀐 변경을 여기서 잡는다.
- `definitionDigest` · `presentationDigest`: 생성기 — 둘 다 같으면 그 항목의 재생성을 건너뛴다. 동적 preview 의 cache key 이기도 하다.
- `artifactDigest`: lazy SVG 모듈의 파일 이름 (cache 갱신) 과 두 출력 디렉터리의 일치 검사.
- `releaseId` · `release-history.json`: `illustrations:check` — manifest 가 직전 release 와 다른데 기록 항목이 없으면 실패한다 (변경 사유를 강제). 패널 runtime 은 읽지 않는다.
- `sourceRevision`: 사람이 읽는 provenance. 검사는 dirty 여부만 본다.

생성 명령을 두 단계로 나눈다. `generate/check`는 현재 입력으로 deterministic 결과를 만든다. `release`는 입력 commit이 확정된 뒤 그 commit과 결과를 기록한다. 출력 파일의 자기 commit hash는 output 내용과 cache key에 넣지 않는다. 생성 시간은 release 기록에만 남기고 SVG/geometry hash에는 넣지 않는다.

`release-history.json`(제안)은 releaseId, previousReleaseId, sourceRevision, 각 digest, added/removed/renamed/moved/reclassified/visualChanged 항목, 사유와 검사 결과 참조를 append-only로 보관한다. 원본 파일의 실제 diff는 Git에 맡기며 모든 버전의 SVG 복사본을 제품 번들에 넣지 않는다. 롤백도 새로운 release 기록으로 남기고 manifest와 artifact를 한 묶음으로 전환한다.

component 목록은 generator가 **실행된** `getPaletteItems()`와 category 순서를 읽는다. React icon 참조를 제외한 직렬화 descriptor를 공유 추출하여 generator가 browser/CanvasKit을 import하지 않게 한다. 수작업 항목 배열/regex로 둘째 목록을 만들지 않는다. libraryOnly/layoutOnly 조건은 inventory에 남기고 컨텍스트별 expected visible IDs도 검증한다.

### 5.3 변경 사례와 호환성

| 변경                               | 처리                                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| label 변경 / section 이동·재정렬   | asset ID 유지, inventoryDigest 변경, release에 사유 기록; SVG가 동일하면 재생성 캐시 재사용                                |
| Chart 변형 추가                    | 새 palette ID와 fixture/profile coverage 필요; canonical Chart로 합쳐지면 실패                                             |
| 새 종류 도입                       | kind registry/reader 지원과 source·activation capability 검증; 기존 ID를 위치로 재번호 매기지 않음                         |
| definition·theme·nested block 변경 | 전이 dependency로 관련 SVG만 무효화; parent template까지 전파                                                              |
| ID 변경                            | 명시적 old→new alias (release 기록). chain cycle·알 수 없는 target 거부; 저장된 즐겨찾기/최근 사용의 옛 ID 는 읽을 때 버림 |
| 항목 삭제                          | tombstone, 이유, 대체 항목 선택적 기록. 새 목록에서 제거하고 stale 참조 정리; 문서 노드 삭제 금지                          |
| 이미 삽입한 문서                   | preview release와 분리. 기존 graph/명령/definition 계약을 따르며 자동 migration·자동 교체 없음                             |
| 프로젝트 정의 수정                 | 로컬 dependency digest로 캐시 교체; 사용자 내용·SVG를 Git ledger/배포 ZIP에 넣지 않음                                      |

저장된 즐겨찾기 · 최근 사용 · collapse 값에 alias 를 적용하는 코드는 만들지 않는다 (ADR 사용자 결정 3 — 2026-11-15 확정). alias · tombstone 은 release 기록에만 남고, 저장값 중 모르는 ID 는 읽을 때 버린다. component 의 `assetId` 는 현재 palette `type` 에서 순수 함수로 만들므로 지금 저장값은 그대로 읽힌다.

기존 `comp-${categoryKey}` collapse ID는 유지한다. section 을 개명하면 release 기록에 alias 를 남기고, 옛 ID 의 collapse 값은 읽을 때 버려 그 section 만 기본 상태로 돌아간다. 전체 최근/즐겨찾기/collapse 상태를 초기화하는 방식은 금지한다.

## 6. 성능·실행 격리

- 내장 항목은 생성 완료된 SVG를 kind/section별로 lazy load한다. active panel이 없는 초기 경로에서 emitter·fixture runtime·CanvasKit을 로드하지 않는다.
- 동적 preview는 프로젝트 graph의 읽기 전용 snapshot과 고정 dummy data를 사용한다. 실제 endpoint/binding/action은 해석해 실행하지 않고 preview용 표본으로 치환한다.
- **정적 / 요청 시 선택** (사용자 결정 4): 정적 SVG 모듈은 `한 벌 id / section` 별로 나눠 활성 한 벌의 것만 불러온다. manifest 는 항목마다 기하 key 와 항목이 쓰는 원본 id 목록을 싣는다. 테마 몫은 `ResolvedThemeSnapshot` 에서 색을 뺀 필드 (`typography` · `explicitTypography` · `radius` · `spacing` · `border` · `shadows` · `size` · `base`) 의 hash 하나로, 테마 설치 때 한 번 계산해 모든 항목이 같이 쓴다. snapshot 에 필드가 늘면 key 에 넣을지 정하지 않은 필드를 타입 검사가 막는다. 비교에 layout 이나 emitter 는 필요하지 않다. 잠금 해제한 사본은 저장 모양이 원본과 다르므로 (안쪽 patch 를 사본의 override 로 옮긴다) id 만 되돌려 비교하지 않는다 — `commands/originFork.ts` `lockOrigins` 의 판정을 순수 함수로 꺼내 「고치지 않은 사본」 이면 원본의 key 를 쓴다.
- 요청 시 생성은 active 한 `Components` 패널 · Layouts 탭에서 화면에 보이는 카드만, 보이는 순서대로 한다. 테마 · 원본 편집 중에는 시작하지 않고 마지막 변경 뒤 300 ms 에 시작한다 (제안값). 그 사이와 실패한 카드는 아이콘을 보인다.
- 요청 시 생성은 설치된 프로젝트 한 벌 · 테마만 읽는다. `installThemeMaps` · `setActiveDesignSystem` · `withDesignSystemValues` 를 부르지 않는다 (정적 검사). 단계 사이에 `activeDesignSystemKey()` 나 `installedThemeMapsRevision` 이 바뀌면 결과를 버린다.
- 생성 동시 실행은 1개, unmount/새 요청/definition 삭제 시 이전 작업을 취소하거나 결과를 폐기한다. 긴 작업은 yield 가능한 단계로 나누며 비용이 크면 작업 실행 위치를 G0 근거로 조정한다. worker로 옮겼다고 DOM/폰트 의존이 자동 해결된다고 가정하지 않는다.
- 제안 상한: 동적 scene 500개 노드, 목록 표본 8개 항목, decoded preview cache 총 16 MiB 및 256 entries (팔레트 160개 + Layouts — 한 프로젝트의 목록 전체가 들어가야 스크롤이 cache 를 계속 비우지 않는다) 중 먼저 닿는 쪽에서 LRU eviction. 제한 초과는 명시적인 요약/미리보기 제한 표시; 전체 항목을 그린 것처럼 제시하지 않는다.
- 동적 생성은 live root 와 다른 엔진 인스턴스를 쓴다 (`createLayoutEngine()` — `pagePlacement.ts` 의 `placementEngine` 이 같은 방식의 선례). 글자 측정 cache 는 읽기 공유하되 preview 가 live root 의 layout 상태를 바꾸지 않는다.
- 무효화 시점: 상태 변경 파이프라인의 구독자 단계에서 「바뀐 definition ID」 만 표시해 두고, digest 계산과 재생성은 그 카드가 화면에 보일 때 한다. 편집마다 digest 를 계산하지 않는다. Layouts 탭이 닫혀 있으면 아무것도 하지 않는다.
- SVG 요소 상한 (제안): SVG 하나 250 (Nexvyn 최대 217), 열린 section 합계 6,000. 초과 항목은 먼저 같은 칠의 반복 도형을 path 하나로 합친다 (달력 셀). 그래도 넘으면 반복 부품을 표본 수로 줄이고 제한 표시를 한다. 닫힌 section 은 내용을 렌더하지 않으므로 합계에 들지 않는다.
- cache key는 asset ID + 기하 key + dependency digests + profile/state + theme/density/locale + viewport bucket + emitter version. 실제 hover frame마다 layout을 재계산하지 않는다.
- 성능 수치는 신규 목표이며 실측 아님: 같은 production 문서·장치·viewport에서 30회 열기/검색 비교, warm panel 반응 p95 증가 ≤ 20ms, preview로 발생한 main-thread 단일 task < 50ms. 추가 JS heap은 cache byte 상한과 별도로 전후 계측한다. 실패하면 원인과 cold/warm을 분리 보고한다.
- Builder · Preview 크기에는 상한이 없고 기록만 한다 (사용자 결정 2026-12-04 — ADR-201 판정기는 업로드 chunk 용이라 쓰지 않는다). 생성 코드 · emitter · SVG 모듈이 초기 로드에 들지 않는지는 import 닫힘으로 검사한다. part key 는 Publish 도 쓰는 Chart 도형 코드에 들어가므로 Publish 첫 로드는 ADR-353 의 허용치로 판정한다. G0 기준선 미측정은 PASS가 아니다.

## 7. Phase와 파일 변경표

| Phase | 작업                                                             | 주요 파일/경계                                                                                           | 종료 조건                                 |
| ----- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 0     | 실행 inventory·anatomy 출처·shape/후처리 coverage·성능 기준 고정 | palette, ruleShapes, canvasBinding, layout, Adobe snapshot, 보관본에서 복원한 SVG. 결과는 이 문서에 기록 | G0, unknown 목록과 지원 전략 확정         |
| 1     | 해소된 scene 경계와 순수 SVG emitter · SVG ↔ Canvas 픽셀 비교기  | rendering illustrations 신규, 기존 shape/render helpers의 필요한 부분만 추출                             | G1, Canvas 공통 경로 인접 회귀            |
| 2     | semantic anchors·가이드·presentation·상태 쌍                     | Builder profiles와 rendering guide 함수; 날짜/시간·overlay·collection fixture                            | G2, 타입별 coverage 전수                  |
| 3     | inventory/manifest/hash/release·재생성·alias/tombstone           | scripts illustrations, generated modules, anatomy export, release ledger                                 | G4, 변화 시나리오와 재현성                |
| 4     | Components 카드 연결                                             | ComponentList, 전용 SVG preview/card, chrome CSS; 기존 command runner 유지                               | G3, current palette 전수 + 실제 Builder   |
| 5     | Layouts 재사용·네 kind adapter 확장 검증                         | Navigator 소비자, 기존 layout 명령 회귀, block/template 합성 fixture                                     | G5; 미구현 activation과 구현 preview 구분 |
| 6     | 비용 계측·문서·출력 정본 전환                                    | performance/browser harness, SVG README, CHANGELOG, ADR 진행 기록                                        | G6, 실측 증거와 미검증 범위 보고          |

**Phase 0 의 시안 (emitter 구현 전)**: Button · DatePicker (열림) · TableView · Chart 한 종 · Layout 한 종을 손으로 만든 SVG 로 폭 단계 S · M · L 과 열 수 (가)/(나) 안에 넣어 실제 패널 (228 · 320 · 480px, light/dark) 에서 본다. 판정은 사용자 confirm 이다. 1 ~ 3차 시안은 저장소에 두지 않았고 4차만 사용자 판정 자료로 저장소에 둔다. 시안에서 S 단계가 읽히지 않으면 열 수 (가) 안으로 가거나 단계 경계를 고친 뒤 Phase 1 에 들어간다.

**시안 1차 (2026-11-15, 판정 완료 — (가) · 가이드는 구분되게 · 치수선은 뜻이 전달되게)**: `.agent/runs/adr311-g0-mockups/index.html` — 5종 × 패널 폭 3 × 열 수 2안, light/dark · 가이드 색 · 상태 전환 버튼. Playwright Chromium 에서 연 실측 (미리보기는 1:1, 카드 = 미리보기 + 이름, L 은 메모 2줄 추가):

| 패널  | 안   | 열 수 | 카드    | 미리보기 | 단계 | 90개 스크롤 길이 |
| ----- | ---- | ----- | ------- | -------- | ---- | ---------------- |
| 228px | (가) | 1     | 210×230 | 192px    | M    | 21,420px         |
| 228px | (나) | 2     | 101×121 | 83px     | S    | 5,805px          |
| 320px | (가) | 1     | 302×354 | 284px    | L    | 32,580px         |
| 320px | (나) | 3     | 95×115  | 77px     | S    | 3,700px          |
| 480px | (가) | 2     | 227×247 | 209px    | M    | 11,475px         |
| 480px | (나) | 5     | 86×106  | 68px     | S    | 2,052px          |

현재 아이콘 카드 (228px 패널 2열 · 102×100) 는 같은 계산으로 4,860px 이다. 시안에서 함께 드러난 것: S 단계의 치수선은 숫자가 없어 뜻이 전달되지 않는다. chrome 의 `--accent` 는 무채색이라 가이드가 본체 윤곽선과 색으로 갈리지 않는다 — 시안에 focus 파랑 안을 같이 넣었고 가이드 색도 사용자 판정 항목이다.

**시안 2차 (2026-11-15)**: `.agent/runs/adr311-g0-mockups/v2.html` — 판정과 §2.2 를 반영한 6종 (Button · Checkbox · DatePicker 열림 · TableView · Bar Chart · Layout). Playwright Chromium 실측:

| 패널              | 열 수 | 카드 (세로형)     | 미리보기 | 단계 | 일반 카드 90개 스크롤 길이 |
| ----------------- | ----- | ----------------- | -------- | ---- | -------------------------- |
| 228px             | 1     | 210×166 (210×294) | 192×128  | M    | 15,660px                   |
| 320px             | 1     | 302×259 (302×449) | 284×189  | L    | 24,060px                   |
| 480px             | 2     | 227×177 (227×363) | 209×139  | M    | 8,340px                    |
| 참고: 80px 썸네일 | 2     | 101×93 (101×195)  | 83×55    | S    | 4,560px                    |

228px 패널의 길이는 정사각 미리보기 (1차) 21,420px 에서 15,660px 로 줄었고, 현재 아이콘 카드의 3.2배다 (세로형 항목이 있으면 더 길다). 확인한 것: 윤곽 그리기 (`pathLength` + `non-scaling-stroke`), Button 의 pending 전환, dark, S 단계의 숫자. 실제 Builder 패널에 넣은 확인은 아니다 — G3 대상이다.

**시안 3차 (2026-11-26)**. [당시 Anatomy 카드 HTML 샘플](https://github.com/rblood79/composition/blob/c5481f9464b69a8e7e8bb8fde9d9ca2524f7dba0/docs/adr/design/311-anatomy-cards-v3.html)을 Git 이력에서 복원해 브라우저에서 열면 6종 카드와 접합·간격·부품 생략 사례를 비교할 수 있다. 샘플 좌표로 부품 경계를 확인하는 G0 시안이며, 실제 catalog 출력 대조는 G2에서 수행한다.

**시안 4차 (2026-12-03)**. [Anatomy 카드 HTML 샘플 4차](311-anatomy-cards-v4.html) — §3.3 의 선 종류 표와 치수 규칙을 3차의 6종 카드에 적용했다. 3차의 CSS 를 옮겨 담은 독립 파일이라 3차 파일 없이 열린다. 치수는 손으로 놓지 않고 선언 (변 · 구간 · 단계 · 전체 여부) 에서 배치 함수가 놓는다. Chrome 실측 (패널 228 · 320 · 480px 와 80px 썸네일, 카드 30장 · 아이콘 있음 / 없음):

- 숫자끼리 겹침 0, 미리보기 틀 밖으로 나간 숫자 0. 내보내기 틀 6장의 치수선 · 숫자 · 메모 요소 0, 그려진 범위 (본체 + 넘긴 정렬선 · 여백선 · 손잡이, 선 굵기 반 포함) 밖 여백은 300px 환산 최소 12.5px 다 (§3.3 의 12px 안전 여백). 틀을 본체 상자 기준으로 잡으면 넘긴 정렬선 때문에 Button 이 7px 로 모자란다 — 틀은 그려진 범위에서 잡는다.
- 숫자가 빠진 것: Button 폭 84, Checkbox 폭 88, DatePicker 폭 256, TableView 열 폭 140, Bar Chart 폭 300 · 막대 28 · 간격 14, App Layout 폭 1280, 접합부 표본 폭 156. 새로 들어온 것: Button 좌우 여백 16 과 가운데 정렬선, TableView 칸 여백 12, Bar Chart 범례 표식 10 · 범례 아래 8, App Layout 사이드바 여백 24.
- 단계 M · L 에서는 선언한 치수가 모두 놓였다. 단계 M 의 가장 좁은 폭 (144px) 에서는 2 ~ 3개가 구간 밖 배치다.
- **단계 S (80px 썸네일) 에서는 6종 중 4종의 핵심 치수가 놓이지 않는다** (DatePicker · TableView · Bar Chart · App Layout). 숫자 상자 (약 16×12px) 와 본체 사이 여유를 지키면 80px 틀에 자리가 없다. 3차는 숫자를 손으로 틀 가장자리에 붙여 놓았다. S 는 Components 패널에 나오지 않으므로 M · L 의 본체 크기를 줄여 S 자리를 만들지 않았다 — S 소비자가 생기면 S 전용 틀을 두거나 S 는 숫자 없이 가는 것 중에 정한다.
- 본체가 미리보기 폭에서 차지하는 비율 (3차 → 4차): Button 52 → 55 %, Checkbox 57 → 57 %, DatePicker 76 → 67 %, TableView 78 → 67 %, Bar Chart 75 → 73 %, App Layout 78 → 64 %. 치수 줄 자리를 단계 M 의 가장 좁은 폭 기준으로 잡은 값이다 (세로 변 한 줄 24px · 가로 변 한 줄 16px · 두 줄이면 + 12px).
- **내보내는 파일의 본체는 윤곽선이다** (사용자 판정 2026-12-31 「시안대로 하고 본체는 윤곽선으로」). 칠 상태에서는 진한 칠 (Button) 위의 가이드가 잘 보이지 않는다.

추정 영향 범위 20–30개 파일(신규 모듈/테스트 포함), 생성 SVG·manifest는 별도다. G0에서 확정하며 추정 초과를 이유로 별도 ADR로 자동 분리하지 않는다. Blocks/Templates 실제 제품 활성화는 해당 사용자 결정과 adapter 준비가 충족되어야 하며, fixture 통과만으로 완료 표시하지 않는다.

## 8. 검증 매트릭스

| 대상       | 사례                                                                                                                                                                  | 기대 / gate                                                                                                                                                                  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 목록       | 항목 추가·삭제·개명·section 이동/순서·종류 변경·layoutOnly/libraryOnly                                                                                                | inventory diff와 release 분류 정확, 누락 검출 / G0·G4                                                                                                                        |
| 기하       | rect, 4-corner radius, arc, icon/path, border/shadow target, clip, nested transform, gradient                                                                         | 해소 오류 0, source bounds 오차 ≤ 0.5px, paint 순서 일치 / G1                                                                                                                |
| 상태       | rest/selected/disabled/invalid, optional label/icon, overlay open, repeated parts                                                                                     | 동일 semantic part 대응, 없는 guide 없음 / G2                                                                                                                                |
| 카드 기준  | `spectrum2` · `shadcn` · radius · control 높이를 바꾼 테마 · 색만 바꾼 테마 · 저장된 한 벌 · 기본 행간만 · 기본 서체만 바꾼 테마 · 고친 원본 · 잠금 해제만 한 Library | 정해진 값인 축 · 여백 · gap · radius 와 숫자 = 같은 표본 props · viewport 에 놓은 노드의 layout 값 (날짜 fixture 크기 제외). 색만 · 잠금 해제만이면 요청 시 생성 0 / G2 · G3 |
| 접합부     | 공유 경계가 있는 두 part, gap이 있는 두 part, 한쪽 part 생략                                                                                                          | 공유 가이드 1개, 나머지 두 사례 0개. 완성 상태의 경계·모서리·간격은 catalog 기준과 일치 / G2                                                                                 |
| 치수       | `fit-content` 폭 Button, 고정 높이 + 가운데 정렬 control, 여백으로 닫히는 상자, 좁은 여백 (8px) 이 이웃한 사슬, 단계 M · L 의 가장 좁은 폭                            | 내용 · 부모가 정하는 축의 숫자 0, 닫히지 않는 축의 여백 치수 0 (정렬선), 숫자 상자 겹침 0, 내보내는 파일의 치수 계층 0 · 선 종류 표와 일치 / G2                              |
| 날짜       | DateField, TimeField, DatePicker, DateRangePicker, RangeCalendar                                                                                                      | 본문 좌표 관계 전부, anatomy/rendered 양쪽 / G2                                                                                                                              |
| 출력       | 300×300·흰/검은 배경·100%/작은 thumbnail·shadow 최대 경계                                                                                                             | 투명·gray·비율·no raster/external·clipping 0 / G1·G2                                                                                                                         |
| 중복 mount | 같은 항목 recent/favorite/category 3곳                                                                                                                                | gradient/filter/clip/aria ID 충돌 0 / G3                                                                                                                                     |
| panel      | 228/320/480/640px, 검색, 접기, resize, 한국어/영어 긴 이름                                                                                                            | Section 보존, label 읽기 가능, 실제 열/크기 기록 / G3                                                                                                                        |
| 조작       | hover, focus, blur, Enter/Space, touch, reduced motion                                                                                                                | 삽입 1회·Undo 1회, hover 쓰기 0, idle 반복 0 / G3                                                                                                                            |
| 문서 격리  | hover 전후 graph revision/history/autosave/network 비교                                                                                                               | 변화 0 / G3                                                                                                                                                                  |
| kinds      | component·block·layout·template, 중첩·cycle·삭제 dependency                                                                                                           | 일치하는 preview·명시적 실패, layout은 기존 apply/Undo / G5                                                                                                                  |
| 재현성     | clean 동일 입력 2회, section-only, theme-only, nested dependency 수정                                                                                                 | byte 일치 또는 정확한 관련 digest 변경, stale 산출물 거부 / G4                                                                                                               |
| 호환       | 옛 favorites/recent/section state, alias chain/cycle/tombstone                                                                                                        | 지금 저장값 그대로 읽힘 · 모르는 ID 는 버림 · alias 검사, 문서 변경 0 / G4                                                                                                   |
| 성능       | 90 기준+현재 inventory, 중복 recent/favorite, 복잡 template, hidden panel                                                                                             | warm/cold·frame·long task·heap·번들 및 상한 / G6                                                                                                                             |

새 명령은 구현 시 root `pnpm` script로 등록할 계획이다: `illustrations:generate`, `illustrations:check`, `illustrations:release` (이름 제안, 현재 없음). `check`는 inventory·byte 재현성·manifest·coverage·출처 검사를 묶으며 실패 시 exit nonzero다. release 전에 검사하고 pre-push 또는 `push: main` workflow에 경로별 gate로 연결한다.

TS 변경에는 `pnpm run codex:typecheck`, 공통 shape 변경에는 인접 Vitest, UI 변경에는 실제 Builder 흐름을 실행한다. 마지막은 `pnpm run codex:preflight`; 문서 작성 시 통과와 구현 gate 통과를 섞지 않는다. 정식 review가 요청되면 별도 `review-adr` 절차를 따르며 이 문서 자체 점검을 승인 round로 기록하지 않는다.

## 9. 현재 검증 상태

- 확인: 기존 소스 경로·정적 SVG manifest·RAC API 구조·Nexvyn 라이선스와 대표 hover·Builder 현재 카드 크기.
- 확인 (2026-11-15 보완): Nexvyn grid · viewBox · 요소 수 · 가이드 어휘 · hover CSS (§2.1), `ShapeBase` 식별자, `textMeasure.ts` 의 CanvasKit 의존, 즐겨찾기 저장 키. 달력 셀이 grid 노드의 도형으로 그려지는지는 `ruleShapes.ts` · `canvasBinding.ts` 주석 수준으로만 봤다 — G0 inventory 에서 확정한다.
- 외부 기준 (G1 · G2): G2 의 DOM 대조는 팔레트 전수의 Canvas ↔ DOM 노드 상자를 1 CSS px 로 재는 `tests/adr248-g3/adr295PaletteSymmetry.browser.test.ts` 를 쓴다 (알려진 예외 목록의 항목은 별도 기준). G1 의 SVG ↔ Canvas 픽셀 비교기는 없다 — Phase 1 의 작업이며 장면 준비는 `fieldScene.ts` `installFieldScene` 을 재사용한다.
- 확인 (2026-12-03 보완): dimensional-drawing 의 `SKILL.md` · `dialog-sheet.html` · LICENSE 원문 (§2.4), 시안 3차의 선 표현 (외곽 실선 · 여백 `3 2` · 눈금식 치수선 · 접합 `3 2`). §3.3 의 정렬 · 접합 패턴과 좁은 구간 기준 (숫자 폭 + 4px) 은 시안 4차 (§7) 에 넣어 Chrome 에서 겹침 0 을 확인했고, 사용자가 2026-12-31 에 확정했다. Button 은 rule 을 읽어 확인했다: 높이는 `minHeight: {size.height.M}`, 세로 여백은 그 높이에서 줄 높이와 테두리를 뺀 값의 절반으로 계산되는 파생값 (`BUTTON_PADDING_BLOCK`), 가로 여백은 높이의 1/2 (`ofHeight(1, 2)`), min-width 없음 — 높이 축은 「정렬로 놓임」, 폭은 「내용이 정함」 이다. 나머지 항목의 축 분류는 G0 inventory 에서 확정한다.
- 미구현: SVG consumer, anatomy 연결 registry, 네 kind preview adapter, release manifest/ledger와 자동 gate.
- UNVERIFIED: 생성된 anatomy 화면의 품질, 전체 항목 coverage, Canvas 공통화 회귀, 최종 번들·성능·사용자 조작. 위 Phase/gate는 구현 후의 검증 계획이다.

## 10. Phase 0 기록 (2026-12-31)

커밋 `c16a328e36` 에서 쟀다. 제품 코드 변경은 0 이다. 항목별 값은 [전수표](311-catalog-anatomy-svg-asset-previews-inventory.md) 에 있다.

### 10.1 G0 조건별 결과

| G0 조건                           | 결과                                                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 팔레트 목록                       | 160개 — content 16 · layout 22 · buttons 12 · forms 29 · collections 10 · charts 55 · dateTime 6 · overlays 10                                              |
| 구조 출처 전수표                  | root type 이 RAC 인 것 58, 나머지는 composition (Chart 55 포함). 부품마다의 RAC 역할 이름은 Phase 2 의 type 단위 대응표 몫                                  |
| 최종 노드 데이터 · 후처리 경계 표 | §10.2                                                                                                                                                       |
| 라이선스 출처                     | §10.6                                                                                                                                                       |
| 성능 · 초기 로드 기준             | §10.5                                                                                                                                                       |
| 재현성                            | 같은 조건 2회 (새 브라우저) — 노드 상자 · 글자 폭 · 엔진 입력 · 노드 데이터가 160개 모두 같다. 날짜를 2027-02 로 옮긴 1회 — 날짜 의존 항목만 다르다 (§10.4) |
| 시안 판정                         | 통과 — 시안 4차 확정, 내보내는 파일의 본체는 윤곽선 (사용자 2026-12-31)                                                                                     |

측정 도구: `apps/builder/tests/adr311/g0Inventory.browser.test.ts` (`vitest.adr311.browser.config.ts` — 기존 G3 ratchet 에 들지 않는다) 와 `apps/builder/scripts/adr311-panel-baseline.mjs`. 둘 다 Phase 6 이 같은 조건으로 다시 쓴다.

### 10.2 emitter 가 다룰 노드 데이터

`spectrum2` 와 `shadcn` 두 한 벌에서 나온 칸의 종류는 같다.

| 구분                                  | 목록                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 팔레트 표본에 나온 것                 | box (채움 · linear / angular gradient · 네 변 테두리 · 비균일 테두리 · outline), text (정렬 · clip · ellipsis · 회전 · 구간 서식 · 장식선), icon_path (선 · 채움 · 원), path (채움 · 선 · gradient · fade · 파선 · clip · fillRule), line (fade · 파선), arc, drop-shadow · opacity 효과, blendMode, clipPath, clipChildren, paintHeight, zIndex |
| 타입에는 있으나 표본에 나오지 않은 것 | image, partial_border, path 의 fillPattern · glow · strokeGradient, box 의 fillUnderlays · offGrid · shadows, text 의 textShadows · skeleton · ancestorDecoration · 장식선 모양 · 자간, maskImage, transform                                                                                                                                     |
| 함수 밖 (화면 등록 단계 · scene 구성) | 자식 순서 · 조상 clip · modal 배경막 (`withModalBackdrop`) · overlay 화살표 (`withOverlayArrow`) · sticky · fixed / overlay 층 · own layer · ellipsis 의 intrinsicWidth · scrollbar · 빈 Slot 의 chrome                                                                                                                                          |

둘째 줄은 고친 원본 · 프로젝트 정의에서 나올 수 있다. Phase 1 은 합성 fixture 로 하나씩 확인하고, 지원하지 않는 것은 생성 실패로 둔다. scrollbar 와 빈 Slot chrome 은 편집 표시라 그리지 않는다.

**노드 안 도형이 부품인 type** (part key 대상): Chart, CalendarGrid, DateInput, EventCalendarView, Gantt 의 시간축 Column · Cell, Step, Rating, ProgressCircle, OtpInput 의 Input, ColorArea · ColorThumb · SliderTrack · ColorWheelTrack. 나머지는 노드가 곧 부품이다.

### 10.3 기본 프로필 규칙 — 고친다

지금 규칙 (§3.2) 대로면 overlay · 반복 · 날짜 · Chart 조건이 하나라도 걸리는 항목이 160개 중 115개로 1/3 기준을 크게 넘는다. 그 기준대로 프로필을 늘리지 않고 규칙을 넓힌다.

| 조건      | 항목 수 (중복 포함) | 자동 규칙                                                                                                        |
| --------- | ------------------: | ---------------------------------------------------------------------------------------------------------------- |
| 반복 부품 |                  53 | 같은 부모 아래 같은 type 이 둘 이상이면 첫 항목에만 외곽을, 첫 두 항목 사이에 간격을 단다                        |
| overlay   |                  17 | 닫힌 overlay 본체가 있고 root 가 `isOpen` 을 받으면 연 상태로 그린다. 가이드 기준은 trigger 가 아니라 본체다     |
| Chart     |                  55 | 종류마다 쓰지 않고 하나의 규칙 (그림 영역 · 범례 · 축) 으로 묶는다                                               |
| 날짜      |                   6 | 손으로 적는다 (값과 보이는 달) — DatePicker · DateRangePicker · Calendar · RangeCalendar · EventCalendar · Gantt |

자동 규칙 뒤에 손으로 적는 것은 날짜 6개다. 규칙이 실제로 맞는지는 G2 가 판정한다.

**치수를 root 에서만 찾으면 대부분 비게 된다.** root 의 폭이나 높이가 정해진 값인 항목은 30개뿐이다 (Chart 55개는 폭이 부모 · 높이가 비율이다). 67개는 안쪽 부품에 정해진 값이 있으므로 (예: TextField 의 상자 높이) 치수는 「root, 없으면 문서 순서에서 정해진 값을 가진 첫 부품」 에서 찾는다. 그래도 없는 8개는 여백과 간격만 표시한다 (5개). Text · Link · frame 은 치수가 0개다. Chart 는 크기 숫자 없이 구조만 보인다. `frame` 은 그리는 것이 없어 외곽 가이드만 있는 항목으로 등록한다 — 빈 그림 검사의 유일한 예외다.

### 10.4 표본 입력에서 찾은 것

- **Chart 는 종류별 표본 행을 기다려야 한다.** 팔레트의 `initialProps` 만 쓰면 새 종류 47개가 바탕 상자만 그리고 오류를 내지 않았다. 삽입 경로처럼 `completeChartCreationProps` 를 거치면 55개 모두 그려진다. Phase 1 의 생성기는 이 함수를 쓰고 항목별 최소 조각 수를 검사한다.
- **Icon 은 넣을 때마다 글리프를 무작위로 고른다** (`createDefaultIconProps`). 표본은 글리프를 고정한다. 카드와 삽입 결과의 글리프는 다를 수 있다.
- **날짜를 읽는 항목**은 위 여섯이다. Timeline · DateField · TimeField 는 날짜를 옮겨도 같다. Gantt 는 삽입할 때 그날로 옮겨지지만 표본은 원본의 고정 날짜를 쓴다.
- `isOpen` 을 받지 않는데 닫힌 overlay 를 가진 항목 (AssetCard · Pagination · Menubar · FilterBar · Gantt · EventCalendar) 은 닫힌 상태로 그린다.

### 10.5 기준선

조건: Apple M4 Pro · Chrome 159 headless · DPR 1 · 1440×900 · 보이는 탭 · 1분 부하 약 1.5. CPU 4배는 DevTools 의 throttle 이다.

**요청 시 생성 비용의 하한** (문서 해석 → layout → 노드 데이터. SVG 출력은 아직 없어 빠졌다):

|                        |                                        CPU ×1 |                                                          CPU ×4 |
| ---------------------- | --------------------------------------------: | --------------------------------------------------------------: |
| 160개 합 (두 번째부터) |                                        269 ms |                                                        1,170 ms |
| 가장 느린 셋           | Gantt 31 · EventCalendar 19 · FilterBar 16 ms |              **Gantt 132 · EventCalendar 72 · FilterBar 68 ms** |
| 첫 생성에서 50 ms 이상 |                   0개 (Gantt 42 · Text 35 ms) | 4개 (Gantt 181 · Text 143 · FilterBar 97 · EventCalendar 83 ms) |

- 사용자 결정 4 (프로젝트가 쓰는 모양대로) 는 보통 기기에서 비용이 문제 되지 않는다. 160개가 모두 대상이어도 합이 0.3초쯤이다.
- 느린 기기에서는 위 셋이 G6 의 단일 작업 50 ms 를 넘는다. 셋 모두 닫힌 편집기 같은 숨은 부품이 200 ~ 400개이므로, Phase 4 는 숨은 부품을 뺀 표본을 먼저 시도한다. G6 의 50 ms 는 ×1 로 판정하고 ×4 값은 함께 적는다. Text 의 첫 비용은 목록의 첫 항목이라 준비 비용이 섞인 값이다.

**Components 패널** (228px · 아이콘 카드, 30회):

|        | 첫 열기 | 다시 열기 p50 / p95 | 검색 p50 / p95 |
| ------ | ------: | ------------------: | -------------: |
| CPU ×1 |   47 ms |          23 / 35 ms |     16 / 36 ms |
| CPU ×4 |  154 ms |          48 / 58 ms |     20 / 24 ms |

CPU ×4 의 첫 열기에는 이미 123 ms 짜리 작업이 하나 있다. 첫 열기 비교는 이 값을 기준으로 한다. 패널 전체의 SVG 요소는 643개다. 스크롤은 재지 않았다 — G6 전에 하니스에 더하고 이 커밋의 빌드로 before 를 잰다.

**SVG 요소**: 그리기 조각은 항목당 중앙값 18 · 최대 272 (Chart Skyline). 상한 250 을 넘는 것은 Skyline 하나이고 Density 2D (247) 가 경계에 있다 — 둘은 같은 칠의 도형을 path 하나로 합친다. section 합은 charts 3,228 이 가장 크고 여덟 section 을 모두 펼치면 약 5,000 이라 합계 상한 6,000 안이다. 조각 수는 하한이라 가이드를 더한 값은 Phase 2 에서 다시 센다.

**초기 로드 JS** (gzip, 정적 import 닫힘): Builder 1,753,713 B · Preview 107,321 B · Publish 551,846 B. Publish 의 전체 JS 는 1,781,979 B (235개 파일) 다.

**Publish 의 여유가 작다.** ADR-353 의 전체 팔레트 허용치까지 남은 양은 마지막 기록에서 2,351 B 였다. 그 수신량은 이번에 다시 재지 않았다. part key 는 Publish 도 받는 도형 코드에 들어가므로 Phase 1 은 key 를 짧게 쓰고, 넣기 전후로 그 값을 잰다.

### 10.6 출처와 라이선스

| 자료                                  | 라이선스                                 | 쓰는 방식                                                       |
| ------------------------------------- | ---------------------------------------- | --------------------------------------------------------------- |
| `react-aria-components` 1.22.1 · 문서 | Apache-2.0                               | 역할 이름과 구조 참조. 예제 CSS 는 쓰지 않는다                  |
| `lucide-react` 1.68.0                 | ISC                                      | 이미 쓰는 아이콘의 path 가 SVG 에 들어간다 — 고지 유지          |
| `canvaskit-wasm` 0.42.0 · Pretendard  | BSD-3-Clause · 폰트 폴더의 라이선스 파일 | 글자 측정만. 글자는 막대로 바뀌어 폰트가 SVG 에 들어가지 않는다 |
| Nexvyn 도면 · dimensional-drawing     | CC BY-NC 4.0 · MIT                       | 표현 원리와 표기 규칙만 참고. 코드 · 도안을 가져오지 않는다     |
| 사용자 문서                           | —                                        | 빌드 입력에 없다. 표본은 팔레트의 내장 값뿐이다                 |

## 11. Phase 1 기록 (2026-12-31)

장면 경계 · SVG 출력기 · 픽셀 비교기 · 부품 key 를 넣었다. 화면에 보이는 변화는 없다 — 카드 연결은 Phase 4 다.

### 11.1 만든 것

| 위치                                                                       | 내용                                                                                                                                                                            |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/rendering/src/illustrations/`                                    | `scene.ts` 장면 타입 · `geometry.ts` 경계 계산 · `svg.ts` 출력기 · `exportSvg.ts` 300×300 윤곽선 파일. CanvasKit 과 Builder 를 import 하지 않는다. package index 에 싣지 않았다 |
| `apps/builder/src/builder/illustrations/`                                  | `canvasIllustrationScene.ts` 명령 → 장면 · `nodeShapes.ts` 노드 데이터 → 도형 · `textLines.ts` 글자 줄 · `paints.ts` 칠 · `tone.ts` 회색 단계                                   |
| `catalogRuntime/canvasBinding.ts` `catalogStillScene`                      | Canvas 가 그릴 명령을 등록 없이 만든다. 장면 수집을 `collectCatalogScene` 으로 꺼내 live 바인딩과 함께 쓴다                                                                     |
| `ShapeBase.part` · `SkiaNodeData.part` · `renderers/shapePart.ts`          | 부품 key. 변환기는 옮기기만 한다                                                                                                                                                |
| `apps/builder/tests/adr311/` (`g1SvgCanvas` · `g1NodeFields` · `g1Export`) | G1 하니스                                                                                                                                                                       |

### 11.2 Phase 1 이 정한 것

- **장면은 명령 목록에서 만든다.** `catalogCanvasNodeData` 만으로는 modal 배경막 · overlay 화살표와 순서 · z-index · 접힌 Breadcrumbs 의 메뉴 · 정렬 표시가 빠진다. Canvas 와 같은 `buildRenderCommandStream` 의 결과를 읽으므로 순서와 자르기를 다시 구현하지 않는다. 등록부 · 스크롤 표 · 공간 색인 · 끌기 상태는 읽지도 쓰지도 않는다 (`withStillNodes`) — 160개를 만드는 동안 등록부가 그대로인 것을 `g1Export` 가 검사한다 (R12).
- **글자 줄은 Canvas 의 `renderText` 가 직접 알려 준다.** 그리기 호출의 자리만 적는 대역 canvas 를 넘긴다. 줄바꿈 · 정렬 · 말줄임 · token 상자를 따로 계산하지 않는다.
- **회색 단계**는 설치된 색에서 token 을 되찾아 같은 token 의 기본 테마 색의 휘도로 정한다 (`toneTable`). 노드 데이터에 색 token 이름을 싣지 않는다. 같은 색을 쓰는 token 이 둘이면 이름순 첫째를 따른다.
- **conic gradient** 는 120개 조각으로 그리고, 자르기 대신 마스크로 덮는다. 자르기는 조각마다 따로 적용돼 겹친 가장자리가 두 번 칠해진다 (ColorWheel 1.4 % → 기준 안).
- **그림**은 원본을 읽지 않고 자리만 그린다. 노드 데이터를 만드는 길이 그림을 불러오고 있어 장면을 만드는 동안 막았다 (`withPicturesUnread`) — live Canvas 가 그 그림을 이미 가졌는지와 상관없이 같은 장면이 나온다. Chart 의 데이터 파일도 읽지 않고 읽는 중 문구를 그린다. mesh gradient 와 이미지 mask 는 생성 실패다.
- **부품 key**: Chart `grid` · `mark` · `axis` · `legend`, 달력 `weekday` · `day` · `range` · `selected` · `today`, 날짜 입력 `segment` · `literal`, ProgressCircle `track` · `value`, OtpInput `cell`, Rating `star`, 단계 표시 `marker`, EventCalendar `event`, Gantt `today` · `bar` · `link`. Color 조작기는 노드마다 모양이 하나라 붙이지 않았다. 표본에 선택된 날이 없어 `range` · `selected` 는 아직 나온 적이 없다 — Phase 2 의 날짜 표본이 확인한다. 팔레트의 Gantt 에는 의존선이 없어 `link` 는 합성 표본이 확인한다. 도형 묶음의 이름은 장면의 묶음에 붙는다.

### 11.3 G1 결과

조건: Chrome 159 · CanvasKit CPU surface · DPR 2 · 1440×900. Canvas 쪽은 실제 바인딩과 실행기로 그린다. 두 그림은 노드 데이터와 명령을 같이 쓰므로, 이 대조가 보는 것은 그 뒤의 그리기다. Canvas ↔ DOM 은 기존 G3 하니스가 본다.

| 조건                               | 결과                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 도형 픽셀 (`spectrum2` · `shadcn`) | 160개와 열린 overlay 17개, 한 벌에 177 장면. 아래 예외 밖에서는 모두 0.1 % 이하 · 이어진 획 0                                                                       |
| 글자 줄 상자                       | Canvas 가 실제로 그린 줄과 차이 0.01 px 이하. 줄 상자 밖 (1 px 여유) 의 글리프 픽셀 0                                                                               |
| 변이                               | 선 · 테두리 · 자르기 · 그림자를 하나씩 뺀 네 그림이 모두 실패한다                                                                                                   |
| 표본에 없는 필드 (§10.2 둘째 줄)   | 합성 노드 45개 대조. 지원하지 않는 것 셋은 이름을 대고 실패한다                                                                                                     |
| 내보내는 파일                      | 두 한 벌의 159개 — 300×300 · 허용 요소만 · 무채색 · 외부 참조 0 · id 중복 0 · 가장자리 여백 안 그림 0 · 두 번 만든 결과 byte 일치. `frame` 은 빈 그림 (유일한 예외) |
| Canvas 노드 데이터                 | 부품 key 전후로 key 말고 차이 0 (160개)                                                                                                                             |
| Publish 수신 JS                    | 전체 팔레트 1,481,349 B → 1,481,349 B. key 가 Canvas 전용 코드에만 들어가 늘지 않았다. ADR-353 허용치까지 2,710 B                                                   |

**G1 의 픽셀 기준을 넘지만 획이 빠진 것은 아닌 예외** (하니스의 `KNOWN` 에 픽셀 수와 이어진 길이의 상한을 고정했다. 합성 표본 둘은 이어진 길이 8 px 기준도 넘는다):

| 항목                                 | 남은 차이                               | 까닭                                                                                          |
| ------------------------------------ | --------------------------------------- | --------------------------------------------------------------------------------------------- |
| ContextualHelp                       | 잉크 320 px 중 2 px                     | 14px 물음표의 점. 0.1 % 가 1 px 보다 작다                                                     |
| Skeleton · ImageCoordinator          | 3,589 px 중 6 px                        | 1px 파선의 끝                                                                                 |
| 합성: 기울인 타원 자르기 · 빗금 무늬 | 43 px · 146 px (이어진 길이 15 · 31 px) | 두 래스터라이저의 가장자리 처리 차이 — 같은 타원을 기울이지 않으면 기준 안이다. 눈으로는 같다 |

**Canvas 회귀**: Canvas · catalog runtime 단위 테스트 7,478개 통과 (병렬 부하에서 시간 초과한 1개는 단독 실행 통과), rendering 패키지 4,511개 통과. 실제 Builder (production 빌드, Chrome 159) 의 새 프로젝트에 7종을 놓고 실행 취소 · 다시 실행한 Canvas 화면 세 장이 변경 전 빌드와 바이트까지 같다 (두 번 쟀다 — 첫 회에는 변경 전 쪽 한 장이 달랐는데, 그 쪽을 다시 찍으니 변경 후와 같았다). 그 뒤에 고친 그림 읽기 · conic 채움까지 넣은 최종 코드의 빌드도 같은 세 장이 바이트까지 같고 콘솔 오류는 0이다. G3 시각 기준선: `pnpm gate:g3-ratchet` 1,314건에서 새 실패 0 (Gantt 1건은 첫 실행만 실패하고 다시 돌려 통과).

**초기 로드**: 출력기와 생성 코드는 아직 어느 빌드에도 들지 않는다. Builder 초기 JS 는 1,753,713 → 1,754,304 B gzip (장면 수집 분리와 부품 이름).

### 11.4 찾아서 고친 것

- 둥근 파선 테두리의 시작점이 Canvas 와 달라 파선이 밀렸다 (Skeleton 14.7 % → 0.17 %). CanvasKit 이 돌려준 path 글자 대신 같은 둥근 사각형을 직접 쓴다.
- 호를 한 번에 그리면 Skia 가 90° 씩 나눈 호와 최대 1/4 px 어긋났다. 출력기도 90° 씩 나눈다.
- 표본의 Separator 가 가로 배치 안에서 폭 0 이라 G0 부터 빈 그림이었다. 표본에 폭을 주고, 잉크와 글자가 모두 0 이면 실패하는 검사를 더했다.

### 11.5 다음 Phase 로 넘기는 것

- 파일의 태그 수가 250 을 넘는 것이 셋이다: EventCalendar 379 · Skyline 288 · Density 2D 256. 자르기 정의까지 센 값이다. 같은 칠의 도형 합치기는 가이드를 더한 뒤 판단한다 (Phase 2 · 4).
- 지도 셋 (Map · Route map · Bubble map) 은 파일당 146 ~ 159 KB 다. 159개 합은 1.4 MB 이고 압축 전 값이다.
- Dialog 류는 trigger 와 본체가 화면에서처럼 멀리 떨어져 작게 나온다. 배치는 Phase 2 의 표현 프로필이 정한다.
- **화면 배율을 고정해야 한다.** 테두리와 상자는 기기 픽셀에 맞춰지므로 (`setBorderSnapRatio` · root 의 `devicePixelRatio`) 배율이 다르면 장면이 조금 달라진다. G1 은 모두 2배로 쟀다. 생성기 (Phase 3) 와 요청 시 생성 (Phase 4) 이 같은 배율을 쓰거나 기하 key 에 넣는다.
- 정지 장면에 live root 를 그대로 넘기지 않는다. Carousel 의 점은 그릴 때 root 에 쪽 수를 적는다 (`setCarouselPageCount`).
- `toneTable` 은 아직 부르는 곳이 없다. 요청 시 생성 (Phase 4) 이 쓴다.
