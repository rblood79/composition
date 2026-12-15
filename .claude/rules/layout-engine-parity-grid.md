---
description: parity 하니스 (엔진 CSS 정합 격자) 작업 시 적용 — 기본 축 격자가 닫은 축과 못 여는 축 (사각 표) · 격자 green 을 반증으로 쓰면 안 되는 경우
paths:
  - "apps/builder/tests/parity/**"
---

# 레이아웃 엔진 규칙 — parity 격자의 사각

> [layout-engine.md](layout-engine.md) 에서 글자 그대로 나눈 파일 (2026-12-15). 표의 「§position:absolute」 는 [layout-engine-placement.md](layout-engine-placement.md), fixture 가 지키는 규칙은 [layout-engine-css-parity.md](layout-engine-css-parity.md) 의 색인이다.

## 기본 축은 격자가 잠갔다 — 그 격자가 **못 여는 축** (ADR-170, 2026-07-28)

`basicAxis{ContainerSize,ChildSize,Nesting}.browser.test.ts` 가 display × width × height × min/max × leaf 종류 × 부모 컨텍스트를 **직교**로 훑는다 — 2,586 조합 (도입 때는 옛 pipeline leg 116 포함 2,702), 도입 시점 727 발산이 wave 1~7 로 **0**. 기본 축의 "미지 규모" 는 여기서 닫혔고, 반응형 발견 사이클은 이 축에 한해 종료다.

닫힌 것은 **열거한 축뿐**이다. 아래는 격자가 못 여는 축이고, 여기서 나온 발산에 격자 green 을 반증으로 들이대면 안 된다:

| 사각                                                 | 담당 / 사유                                                                                                                                     |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 텍스트 실측정 sub-pixel                              | 격자는 스칼라 leaf 로 대체 — CanvasKit↔DOM 폰트 차이는 렌더 층 교정 경로. 실텍스트는 `adr248CatalogTextLeafScalar` (catalog 경로)               |
| `position:absolute` 조상 체인 / `fixed`              | 구현됨 — fixture 는 §position:absolute. 남은 사각은 fixed 의 transform · filter 조상                                                            |
| overflow / scroll 상호작용                           | 렌더·히트 축 (canvas-rendering-scene.md §8) — 레이아웃 격자 대상 아님                                                                           |
| flex wrap 다중 라인                                  | `flexSweep` (WRAPS × LINE_COUNTS) — 격자는 nowrap 고정                                                                                          |
| 정렬 속성 (`justify-*`/`align-*`)                    | `flexSweep` + `crossAxisOverflow` + `gridAlignContent` — 격자는 부모 컨텍스트 신호로만 사용                                                     |
| 중첩 2단 이상                                        | 격자 3 은 1단 전파만 — 조합 폭발. 1단 정합이면 귀납 가정                                                                                        |
| `writing-mode` / `direction` / `float` / inline flow | 일반 IFC는 미지원. 직계 inline text와 atomic inline 조립은 `inline.rs`·`s2InlineLabel.browser.test.ts`로 검증                                   |
| grid `auto-flow: column` 의 행 extent                | ADR-206 Phase 2 (2026-09-07) 로 해소 — 암묵 행이 flow 와 무관하게 선다 (`shrinkToFitInline` 구 `[잔존]` 단언 → 20). 격자는 여전히 row-flow 고정 |
| `gap` / `padding` / `border` 조합                    | 기본 축 밖 — 격자는 0 리셋 고정 (`gridTrackContribution`/`gridMinmaxTracks` 가 부분 커버)                                                       |
| 내용 leaf 의 `height:auto`                           | **오라클 쪽 사각** — 격자의 스칼라 leaf 는 폭 스칼라만 싣는다 (아래)                                                                            |

- **격자 green ≠ 종결** 의 실증: `flexSweep` 1152 조합은 컨테이너 main 을 항상 확정으로 줘서 미결정 main 센티넬 결함을 **전부 green 으로 통과**시켰다 — 유일 감시자가 `crossAxisOverflow` 의 `INDEFINITE_MAIN_CASES` 였다.
- **사각은 오라클 쪽에도 생긴다**: 격자의 스칼라 leaf 는 폭 스칼라만 실어 (ADR-165 계약 — 높이 채널 `contentHeight` 는 ADR-224 에서 생겼고 격자는 싣지 않는다) engine leg 은 내용을 가진 leaf 의 `height:auto` 를 재지 못한다 (DOM 은 원자 높이, 엔진은 0). 격자 2 초안 발산 165건 중 **135건이 이 산출물**이었고, 확정 폭 대조군이 없었으면 엔진 결함으로 **잘못 귀속**될 뻔했다. 높이 축은 production 경로 (catalog root ↔ catalog DOM — `adr248Catalog*` parity) 가 잰다 (옛 `pipelineLeg` 은 2026-10-05 삭제).
- 신규 발산을 만나면 이 표부터 본다 — 표 안이면 담당 fixture 로, 표 밖이면 격자 축에 편입한다.
