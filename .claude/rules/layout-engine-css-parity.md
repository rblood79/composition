---
description: Rust 레이아웃 엔진 · parity fixture 작업 시 적용 — 엔진 배치 알고리즘 불변식 (한 줄씩) · 엔진 CSS 정합 규칙 색인 (절당 한 줄 + fixture). Why · 실측 수치 · 금지 패턴 전문은 skill reference (정합 원장)
paths:
  - "packages/engine/**"
  - "apps/builder/tests/parity/**"
---

# 레이아웃 엔진 규칙 — 엔진 (Rust) 불변식 · CSS 정합 색인

> [layout-engine.md](layout-engine.md) 에서 글자 그대로 나눈 파일 (2026-12-15) — 엔진 (`packages/engine/**`) 과 parity fixture 에 해당하는 줄만 담는다. 각 줄의 Why · 실측 수치 전문은 [정합 원장](../skills/composition-patterns/reference/layout-css-parity-ledger.md), 새 실측 기록은 원장에 쓰고 여기에는 한 줄만 더한다. TS 경계 (재계산 경로 · 직렬화 계약 · TS 잔존 계약 · 금지 패턴) 는 layout-engine.md, 엔진 소속 배치 (contents · position · inline) 는 [layout-engine-placement.md](layout-engine-placement.md). 색인 §2 의 「머리말 첫 줄」 은 layout-engine.md 머리말의 page body 줄이다.

- 세로 flex 안 `align-self` 가 stretch 가 아닌 auto 폭 자식은 fit-content — max-content 가 사용 가능한 폭을 넘을 때만 fit 폭으로 **한 번** 배치한다 (`column_item_overflow_fit`). 먼저 indefinite 로 재고 다시 배치하지 않는다 (이중 solve · 증분 skip 어긋남).
- intrinsic 폭 컨테이너의 preferred aspect ratio 는 최소 높이를 인라인 최소 기여로 전송한다 — 확정 폭 유지 · max-width 로 제한 · 커진 used 폭에서 자식 재배치.
- `display: contents` 의 보고용 경계에 `position: fixed` 자식의 중간 상자를 합치지 않는다.
- flex item 재배치의 used 크기는 백분율 min/max 의 새 containing block 이 아니다 — 원래 부모 문맥에서 해소한 제약을 임시 적용하고 저작 값을 복원한다. 미해소 `%` 를 px 로 치환한 반환도 content 슬롯으로 되돌릴 때 padding 을 뺀다.
- 숨김 처리로 서브트리 layout 을 0 으로 덮어쓸 때 (`zero_subtree_layout`) 기존 solve 결과 · available 키 · 최종 fixed 크기 캐시도 함께 무효화한다 — 재표시 첫 solve 는 다시 실행돼야 한다.
- grid item 의 행 기여 측정 (1차 solve) 결과는 `grid_row_measure` 에 `subtree_gen` 키로 기억한다 — 1차 (컨테이너 available) 와 셀 배치 2차가 `last_avail` 한 칸을 번갈아 덮지 않게. 바뀌지 않은 item 은 1차를 건너뛰고 2차는 HIT (원장 §증분 skip — page 격자, 2026-11-19).
- grid 셀 배치 2차는 1차 (열 기여 · 행 높이 — 컨테이너 크기) 가 푼 서브트리를 `mark_subtree_dirty` 로 되살리지 않는다 — skip 키 (dirty · available · definite 높이) 가 셀 크기 차이를 잡는다. **Why (2026-11-21)**: 07-27 의 되살리기는 키가 dirty 뿐이던 때의 처방이었고, page 프레임이 내용만큼이 된 뒤 셀 높이 ≠ 컨테이너 높이가 늘 성립해 page 안 편집 하나가 page 전체를 다시 풀었다 (nested-flex 600 편집 1회 73 → 1,734 solve). 게이트 `page_frame_edit_leaves_other_sections_unsolved` · `grid_cell_percent_child_resolves_against_the_cell`.
- 「명시 크기 있음」 은 풀린 값이 있느냐로 가른다 (`resolve_dimension_opt(..).is_some()`) — 풀린 값 `> 0` 으로 가르면 `0` · `0px` · `0%` 가 auto 로 보여 stretch 된다. 명시 크기는 border-box 라 padding + border 가 바닥. **Why (2026-11-27)**: grid item 배치 (`place_grid_axis` 의 0 붕괴 폴백 포함) 가 그렇게 갈라 value 0 ProgressBar · Meter 의 Fill 이 Canvas 에서만 꽉 찼다 (parity `gridItemZeroSize`). 같은 `> 0.0` 판정이 엔진에 47 곳 더 있다 — 그 축을 고칠 때 같이 본다.
- fixed 배치는 viewport 단계에서 수행하고 부모 기준 임시 배치로 최종 제약 캐시를 덮어쓰지 않는다. 크기 재사용은 subtree/environment 세대와 containing block 제약이 같을 때만.
- flex 라인 수집 (`collect_lines`) 의 초과 판정은 `WRAP_FIT_EPS` (0.005px — f32 누적 오차보다 크고 Blink LayoutUnit 1/64 보다 작다) 만큼 허용한다. 컨테이너 폭이 자식 max-content 합 (fit-content) 일 때 같은 합이 1 ulp 크게 나와 한 줄이 둘로 갈렸다 (터치 Toast 본문 230.74 — Canvas 94 · DOM 70). 게이트 `wrap_body_keeps_one_line_when_children_sum_to_its_width` · `wrap_keeps_a_line_that_fits_within_f32_accumulation_error`.
- grid 열의 base 는 min 자리가 `auto` (`auto` · `fr` · `fit-content()`) 면 내용이 아니라 **최소 기여**다 (`col_minimum_contribution` — 행은 `row_minimum_contribution`). 명시 `min-width` 는 그 값, scroll container 는 padding · border. 게이트 parity `gridColumnMinimum`. grid 자신의 min-content 폭 (`grid_intrinsic_track_sizes`) 도 같은 최소 기여를 읽는다.
- 중첩 flex 의 min-content 측정은 자식 컨테이너의 min-content 를 사용하고, flex 재배치 후에는 원래 main basis 를 보존한다.

## 엔진 CSS 정합 규칙 색인 (2026-07-25 ~ 07-28 실측 — 전문은 reference)

엔진 (`packages/engine/**`) 의 배치 알고리즘을 바꾸기 전에 [정합 원장](../skills/composition-patterns/reference/layout-css-parity-ledger.md) 의 해당 절 — 규칙 · 거처 (함수) · Chrome 실측 표 · fixture 민감도 · **금지 패턴** — 을 읽는다. 아래는 절당 한 줄이다 (거처 · 세부 조건 · 날짜별 추가분을 담은 행 원문은 원장 §부록 D).

- **§1** 컨테이너 used size 는 min/max clamp **뒤** 값 — flex main·cross / grid block / 인라인 네 축 모두 clamp 값으로 재분배. aspect-ratio 는 clamp 뒤 파생 — fixture: basicAxisContainerSize
- **§2** body 는 뷰포트가 아니다 — 상자는 둘 (머리말 첫 줄) — fixture: 없음 (옛 parity fixture 삭제 — 원장 §부록 D 끝)
- **§3** 늘어날 available 이 없으면 기여는 **content** — auto 폭은 fit-content — fixture: containerAlign
- **§4** shrink-to-fit 은 크기 확정 **뒤** 한 번 더 — 컨테이너 상자는 1차 값 유지 — fixture: shrinkToFitInline
- **§5** automatic minimum size §4.5 는 엔진 소속 — 텍스트 leaf 는 스칼라 2종 (`contentMinWidth` · `contentMaxWidth`), 구 Step 5.7 재도입 금지 — fixture: autoMin · intrinsicSizing
- **§6** 컨테이너 intrinsic 은 측정 모드 센티넬 재실행 — 캐시 키는 `mutation_gen` (dirty 아님), 자기 폭 제외 슬롯은 `max(subtree_gen, viewport_gen)` (ADR-268) — fixture: containerIntrinsic
- **§7** 증분 skip 키는 dirty **와** `last_avail` 둘, 반환은 `last_solved` — `last_compute` 는 root handle 자신을 지울 때만 비운다 — fixture: tree.rs `reparent_*` · `incremental_skip_*`
- **§8** 컨테이너 `width: min/max/fit-content` 는 엔진이 측정으로 해소 (clamp 앞) — TS 선해석 금지 (합성 leaf 만 예외) — fixture: basicAxisContainerSize
- **§9** 그리드 자신의 min/max-content 는 `inline_intrinsic` 한 곳 — `%` = `auto`, min-content 에서 `fr` 안 폄 — fixture: gridContainerIntrinsic
- **§10** 그리드 블록 크기 = **행 트랙 extent** (셀 bbox 아님), 반환은 content-box — fixture: gridContainerBlockSize
- **§11** 교차축 라인 cross 는 컨테이너 cross **대입** (`max` 아님) — fixture: flexSweep
- **§12** 넘칠 때의 정렬 — 위치 정렬은 음수 offset, 분배 정렬은 `.max(0)` 유지 — fixture: crossAxisOverflow · gridAlignContent
- **§13** 백분율 — 인라인 축은 상속 available 로 확정, 블록 축은 `explicit_h>0` 만 (부모 배치가 확정한 used 값도 온다, ADR-206) — fixture: percentSize
- **§14** flex item 재-solve 는 **자기가 푼 available** 기준 — fixture: basicAxisContainerSize
- **§15** `margin:auto` 는 커널이 **라인 단위**로 흡수 — tree.rs 후처리 재도입 금지 — fixture: autoMargin
- **§16** `*-reverse` 는 위치만 반사 — 물리 margin 쌍 + auto 마스크를 스왑해 커널에 정방향 전달 — fixture: reverseMargin
- **§17** 그리드 영역은 containing block — `place_grid_axis` 단일 함수, 넘침은 자르지 않음 — fixture: gridItemBox
- **§18** `auto` 트랙 §12.8 stretch — 측정 후 판정, `normal`/`stretch` 게이트 — fixture: gridAutoTrackStretch
- **§19** `minmax()` §12.6 는 상한까지 — fixture: gridMinmaxTracks
- **§20** 트랙 크기는 자식 **content 기여** §12.5 — clamp 는 아이템 단위 — fixture: gridTrackContribution
- **§21** 단독 `fr` = `minmax(auto, fr)` — 기여는 margin-box — fixture: basicAxisContainerSize/ChildSize
- **§23** grid item 의 크기 키워드도 stretch 를 이김 — fixture: gridTrackContribution I
- **§24** absolute used size 는 min/max clamp **뒤** 값 · 빈 block 상자도 stretch 폭에서 aspect 높이 전송 — fixture: absClampAspectLeaf
- **§25** grid 암묵 트랙은 **배치 결과**에서 — 크기는 `grid-auto-*` 순환, 셀 폴백 100 없음 (ADR-206) — fixture: gridImplicitTracks
- **§26** auto 축 solve 반환은 **content-box** (layout 은 border-box 별도) — grid 기여/배치는 auto 축 자식에 pad/border 가산 — fixture: 없음 (옛 fixture 삭제)
- **§28** BFC 원인 넷 — scroll container · flex/grid item · flow-root/inline-block · abs-pos · block `align-content` 는 in-flow 묶음을 정렬 — fixture: blockFlowRootAlignContent
- **§29** grid `[name]` 은 트랙이 아니다 · auto-repeat 는 반복 밖 트랙 + gutter 를 먼저 뺀다 · auto-fit 빈 트랙은 gutter 까지 삭제 — fixture: gridLineNamesAutoRepeat
- **§30** flex `baseline` 정렬은 **그룹** · `safe` 는 넘칠 때만 start · `self-start`/`self-end` = start/end — fixture: flexBaselineSafeAlign
- **§31** intrinsic 키워드 폭의 보고는 auto 와 같은 **content-box** — 컨테이너 · leaf · grid · flex 3.5 — fixture: 없음 (옛 fixture 삭제)
- **§32** flex item 의 preferred aspect ratio 는 커널 슬롯 22 (`aspect_main_per_cross`) — leaf 는 전송으로 굳힌 축을 content-box 로 보고 (ADR-224) — fixture: (현재 fixture 없음)
- **§33** absolute 자식의 auto 축 — 컨테이너는 content-box + pad/border, **leaf 는 자기 layout (border-box)** · auto 폭 컨테이너는 shrink-to-fit — fixture: —
- **§35** `%` padding / margin 은 **엔진이 containing block 폭으로 푼다** — TS px 선해석 금지 · grid 행은 열 확정 뒤 area 폭으로 · auto 크기는 자식 margin-box extent — fixture: marginBoxContributionAxes
- **기타** border 폭 = device pixel snap — 엔진은 `resolve_border`, Canvas 는 `snapBorderWidth`. 새 border 소비자는 둘 중 하나를 거친다 — fixture: borderWidthSnap

삭제된 TS 전처리 규칙 (옛 행 22 · 27 · 34 — 부활 금지) 의 이름은 [원장](../skills/composition-patterns/reference/layout-css-parity-ledger.md) §부록 D 끝에 있다. 같은 원칙 (텍스트 leaf 스칼라는 부모 display 와 무관 · root 폭은 containing block) 은 `styleOf` 가 엔진에 넘기는 입력으로 유지된다.
