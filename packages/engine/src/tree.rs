//! ADR-916 Phase 2-B — `tree.rs` 트리 오케스트레이션 (단위 4: 증분 dirty 추적)
//!
//! `apps/builder/.../wasm/src/taffy_bridge.rs` 의 `TaffyLayoutEngine` batch 계약
//! (`build_tree_batch` → `compute_layout` → `get_layouts_batch`) 을 Taffy 없이
//! 자체 flex/block/grid 커널(`crate::flex`/`crate::block`/`crate::grid`) 로
//! 오케스트레이션하는 계층. 본 계층이 `LayoutEngineAPI`(layoutBridge.ts) seam 에
//! 꽂힐 Rust 구현이다.
//!
//! ## 2-B 이관 경계 (2026-07-04 실사, 사용자 "실측 하단만 착수" 승인)
//!
//! 입력 생성(당시 DFS 상단 3-step resolveStyle+applyImplicitStyles+enrichWithIntrinsicSize,
//! 지금은 catalog `compositionRoot.ts` `styleOf`)은 도메인 의존이라 **JS 잔류**. 본 모듈은 상단이 이미 순수화한
//! EngineStyle 레코드(= `build_tree_batch` 의 nodesJson payload)를 입력받아 트리
//! 레이아웃만 계산한다. (Phase 1 flat f32 센티넬 철학과 동일 — 도메인 해석은 JS,
//! 순수 계산만 Rust.)
//!
//! ## 층별 점진 (단위 분할 — 2-A 최소 검증 단위 패턴 승계)
//!
//! flex/block/grid.rs 는 모두 "부모 available 크기 + 자식 flat f32 → 자식 위치"
//! 1-depth 커널이며 **컨테이너 자기 크기를 반환하지 않는다**. batch 계약은 N-depth
//! 트리 상호의존을 해결해야 하므로, 그 사이를 잇는 오케스트레이션을 층별로 나눠
//! 각 단위를 cargo test 로 검증한다.
//!
//! **단위 2/3 병합 (2026-07-04 재정의)**: 원안은 "단위 2=intrinsic(bottom-up)/
//! 단위 3=placement(top-down)" 분리였으나, 실측상 height:auto 부모의 intrinsic
//! 크기는 **자식을 먼저 배치(커널 호출)해 bounding box 를 봐야** 나온다 —
//! intrinsic 과 placement 가 물리적으로 분리 불가. 따라서 "post-order 트리 solve"
//! (각 노드에서 display 별 커널 dispatch → 자식 배치 → bounding box 로 컨테이너
//! content 크기 도출) 를 한 단위로 병합하고, 내부를 display 별 최소 검증층으로
//! 다시 쪼갠다.
//!
//! - **단위 1 (land)**: tree 자료구조 + handle 관리 + `build_tree_batch` 골격 +
//!   `get_layouts_batch` + 증분 API. `compute_layout` = leaf-only(자기 크기만).
//! - **단위 2 (land)**: **post-order flex solve** — flex 컨테이너에서 자식을
//!   `flex.rs`(`flex_layout`) 로 배치하고, 자식 bounding box 로 컨테이너 content
//!   크기(height:auto sentinel) 를 도출. 재귀로 손자까지 bottom-up.
//! - **단위 3 (land)**: block + grid dispatch 추가 (display 별 분기 완성).
//!   세 커널의 계약이 비대칭이라(2026-07-04 실사) display 별 최소 검증층으로 재분할:
//!   - **단위 3-a (land)**: **block dispatch** — `block_layout`.
//!     flex 와 계약이 가장 가까움(자식 flat f32, 자식 재귀 solve 로 content_w/h 확보).
//!     block.rs 는 21필드/자식(물리축, vertical stacking — r10m2 로 19→21) + OUT 은
//!     `4*n + 6` (trailing firstChildMarginTop/lastChildMarginBottom/lastLineBaseline/
//!     inFlowBottom + 음수 성분 2). auto width 는 컨테이너로
//!     stretch, fit-content 는 content_w 사용. margin collapse/inline-block/BFC 는
//!     block.rs 내부 처리 — tree.rs 는 오케스트레이션(자식 solve → flat → 위치 반영).
//!   - **단위 3-b (본 파일 현재)**: **grid dispatch** — `grid_layout`. grid 는 계약이
//!     근본적으로 다름 — 자식 flat 을 안 받고 `template_cols/rows/areas` +
//!     `placement_spec` **문자열**만 받아 트랙 산술로 셀 배치(자식 크기는 트랙이 결정).
//!     tree.rs 어댑터가 NodeStyle → grid.rs 문자열 계약 변환:
//!     (1) `grid_template_columns: Vec<String>`(track array `["1fr","auto"]`) →
//!     space-join `"1fr auto"` (grid.rs `tokenize_template` 재분해),
//!     (2) 자식 `grid_column_start`+`grid_column_end`(taffy_bridge 처럼 분리된 단일
//!     line/span 값) → grid.rs `parse_grid_line` 결합 형식 `"{start} / {end}"` 재조립,
//!     (3) 자식들을 `area_name|grid_column|grid_row` 파이프 형식(개행 구분)으로 직렬화.
//!     NodeStyle 에 gridArea 이름/`grid_template_areas` 필드 없음(taffy_bridge 동일 —
//!     Skia 경로는 숫자 line 사용, factory 가 이름+line 병기) → area_name 항상 빈 문자열,
//!     template_areas 미사용. 자식 크기는 grid.rs 가 트랙에서 산출(intrinsic track 미측정).
//! - **단위 3-b (land)**: grid dispatch (위 어댑터).
//! - **단위 4 (본 파일 현재)**: **증분 dirty 추적** — taffy 의 "dirty 조상 자동
//!   전파" 계약(taffy_bridge.rs:890-893) 이식. 증분 API(`update_style`/
//!   `set_children`/`mark_dirty`)가 변경 노드 + 조상 체인을 dirty 로 마킹하고,
//!   `solve_node` 는 서브트리가 전부 clean 이면 저장된 layout 을 재사용하고 재귀를
//!   생략한다(dirty 서브트리만 재계산). 정확성 안전판: (1) 부모가 재solve 되면
//!   자식 available 이 바뀔 수 있어 dirty 노드 하위는 무조건 전체 재solve, (2)
//!   root-level available-space 가 직전과 다르면(`last_compute` 비교) 서브트리
//!   전체를 강제 dirty 로 skip 무효화(%/auto 크기 stale 방지). taffy 의 layout
//!   cache(available-space 키) 대비 캐시 없는 보수적 skip — 관찰 계약(최종 layout
//!   값의 정확성)을 절대 위반하지 않는 선에서만 재계산을 절감한다.
//!
//! ## flex.rs 알려진 제약 (단위 2 착수 중 발견, Phase 1 flex.rs scope)
//!
//! `flex.rs` 의 `ALIGN_STRETCH`(align-items 기본값)는 자식의 **명시 cross size 를
//! 무시하고** 컨테이너 cross available 로 stretch 한다 (flex.rs:664 `cross_avail`
//! 무조건 사용). CSS 명세상 stretch 는 cross size 가 `auto` 인 경우에만 적용되고
//! 명시 크기는 존중해야 하므로 이는 flex.rs Phase 1 의 미구현/버그다. 단위 2
//! tree.rs solve 는 이 버그를 **건드리지 않으며**(scope: 오케스트레이션), 테스트는
//! stretch 가 관여하지 않는 케이스(`align-items:flex-start`)로 구성해 solve 로직만
//! 검증한다. flex.rs stretch 수정은 Phase 1 flex.rs 후속(별도 착수).
//!
//! seam 미배선 순수 Rust — live builder 영향 0. `createLayoutEngine` 실배선(flag
//! 전환)은 flex/block/grid 트리 dual-run(Taffy self-diff 0) 통과 후 별도 단계.

use serde::{Deserialize, Serialize};
#[cfg(test)]
use std::cell::Cell;
use std::rc::Rc;

use crate::block;
use crate::display::{self, Display, InnerDisplay};
use crate::flex;
use crate::grid;
use crate::style::{
    resolve_css_size_value, snap_line_width, CssValueContext, FIT_CONTENT, MAX_CONTENT, MIN_CONTENT,
};
use crate::trace::{Axis, ClampBound, SkipReason, TraceEvent, TraceSink, TracedEvent, TrackStage};

/// indefinite available 센티넬 (음수). `%` 크기는 indefinite containing block 에 대해
/// `auto` 로 풀린다(CSS §10.2) — `resolve_dimension` 이 음수 ctx 에서 0(=auto) 을 반환하고,
/// `solve_flex/block` 의 `avail >= 0.0` 가드가 감산을 건너뛴다.
const INDEFINITE_AVAIL: f32 = -1.0;

/// intrinsic 측정 모드 센티넬 (ADR-169 Phase 1).
///
/// `INDEFINITE_AVAIL` 의 음수 도메인을 **확장**한다 — Taffy `AvailableSpace::{MinContent,
/// MaxContent}` / Yoga `MeasureMode` / Blink `ComputeMinMaxSizes` 와 같은 "동일 알고리즘을
/// 특수 모드로 재실행" 표현이되, `solve_node(handle, avail_w, avail_h)` 시그니처를 그대로
/// 두므로 호출부 전수 변경이 없다.
///
/// **성립 근거**: available 소비 지점의 가드가 전부 `avail >= 0.0` 형태고 `INDEFINITE_AVAIL`
/// 과의 **등가 비교가 0건**이다. 따라서 새 음수 값은 기존 indefinite 경로를 그대로 타고,
/// 모드 판정이 필요한 지점(leaf intrinsic 해석)에서만 추가로 읽힌다.
pub(crate) const MIN_CONTENT_AVAIL: f32 = -2.0;
const MAX_CONTENT_AVAIL: f32 = -3.0;

/// available 센티넬이 지시하는 intrinsic 측정 모드. 평범한 indefinite/definite 는 `None`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum IntrinsicMode {
    Min,
    Max,
}

/// available 값 → 측정 모드. 센티넬은 정확값 비교 — 산술로 만들어지지 않는 상수라
/// 부동소수 오차가 끼어들 여지가 없다 (감산 경로는 `avail >= 0.0` 가드가 차단).
fn intrinsic_mode(avail: f32) -> Option<IntrinsicMode> {
    if avail == MIN_CONTENT_AVAIL {
        Some(IntrinsicMode::Min)
    } else if avail == MAX_CONTENT_AVAIL {
        Some(IntrinsicMode::Max)
    } else {
        None
    }
}

/// **shrink-to-fit 인라인 축이 확정된 뒤 자식을 다시 풀 border-box 폭** (CSS-SIZING-3 §5.1).
///
/// 인라인 available 이 미결정이면 컨테이너 크기가 **자식으로부터** 나온다. 그 pass 에서
/// 자식의 `%` 는 참조할 확정 크기가 없어 `auto` 로 풀리고(순환 백분율), auto 폭 블록 자식은
/// stretch 대신 fit-content 가 된다 — 둘 다 **intrinsic 기여를 구하는 동안만** 맞는 해석이다.
/// CSS 는 크기가 정해진 **뒤** 그 크기를 containing block 으로 삼아 자식을 정상 배치한다.
///
/// 그래서 확정값으로 **한 번 더** 푼다. 재진입은 확정 폭을 `explicit_w` 로 넘기므로 2차 pass
/// 에서 이 게이트가 닫혀 1회로 끝난다 (flex 3.6/3.7, grid 블록 축 clamp 와 같은 형태).
///
/// **컨테이너 상자는 1차 pass 값을 유지한다** — intrinsic 크기는 `%` 를 `auto` 로 본 값이고,
/// 재해소로 자식이 더 커지면 CSS 도 넘치게 둔다 (실측 `width:150%` → 상자 120 / 자식 180).
///
/// 측정 모드 센티넬(`-2`/`-3`)은 대상이 아니다 — 거기서는 `%` 가 `auto` 인 것이 최종 답이다.
/// 호출부가 `inline_shrink_to_fit` 에 그 판정을 담아 넘긴다 (block/flex 는 상속 available 이
/// 미결정일 때, grid 는 `inline_intrinsic` — `width: max-content` 같은 키워드까지 포함).
fn shrink_to_fit_settled(
    inline_shrink_to_fit: bool,
    content_w: f32,
    own_pb_h: f32,
    own_min_w: Option<f32>,
    own_max_w: Option<f32>,
) -> Option<f32> {
    if !inline_shrink_to_fit {
        return None;
    }
    // shrink-to-fit 의 used size 도 자기 min/max clamp **뒤**의 값이다 (CSS-SIZING-3
    // §5.1 / ADR-170 군집 A). clamp 가 바인딩하면 재진입 폭이자 상자 폭이 된다 —
    // 호출부가 (settled − pb) ≠ 1차 content 비교로 바인딩 여부를 판정한다.
    let mut settled = content_w + own_pb_h;
    if let Some(mx) = own_max_w {
        settled = settled.min(mx);
    }
    if let Some(mn) = own_min_w {
        settled = settled.max(mn);
    }
    // 0 이하면 2차 pass 도 `explicit_w <= 0` 이라 게이트가 안 닫힌다 — 재진입 자체를 막는다.
    if settled > 0.0 {
        Some(settled)
    } else {
        None
    }
}

/// 트리 노드의 스타일 표현 (taffy_bridge.rs `StyleInput` 대응).
///
/// 모든 필드 optional — 미설정 필드는 CSS 초기값. camelCase JSON 계약은
/// `build_tree_batch` 의 nodesJson payload(PersistentLayoutTree.buildFull 이
/// `JSON.stringify(node.style)` 로 직렬화) 와 1:1 대응해야 한다.
///
/// 단위 1 은 자기 크기 해결에 필요한 필드만 실사용하지만, 계약 정합을 위해
/// StyleInput 전체 스키마를 그대로 보유한다(누락 필드는 다음 단위에서 소비).
#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NodeStyle {
    /// Shaped glyph clusters; the inline kernel owns line breaks and placement.
    /// Shared (`Rc`) so the hot-path `NodeStyle` clones copy a pointer, not the text and clusters.
    pub inline_text: Option<Rc<crate::inline::InlineText>>,
    // Display & position
    pub display: Option<String>,
    pub position: Option<String>,
    pub overflow_x: Option<String>,
    pub overflow_y: Option<String>,

    // Flex container
    pub flex_direction: Option<String>,
    pub flex_wrap: Option<String>,
    pub justify_content: Option<String>,
    pub justify_items: Option<String>,
    pub align_items: Option<String>,
    pub align_content: Option<String>,

    // Flex item
    pub flex_grow: Option<f32>,
    pub flex_shrink: Option<f32>,
    pub flex_basis: Option<String>,
    pub align_self: Option<String>,
    pub justify_self: Option<String>,

    // Grid container
    pub grid_template_columns: Option<Vec<String>>,
    pub grid_template_rows: Option<Vec<String>>,
    pub grid_auto_flow: Option<String>,
    pub grid_auto_columns: Option<Vec<String>>,
    pub grid_auto_rows: Option<Vec<String>>,

    // Grid item
    pub grid_column_start: Option<String>,
    pub grid_column_end: Option<String>,
    pub grid_row_start: Option<String>,
    pub grid_row_end: Option<String>,

    // Size
    pub width: Option<String>,
    pub height: Option<String>,
    pub min_width: Option<String>,
    pub min_height: Option<String>,
    pub max_width: Option<String>,
    pub max_height: Option<String>,

    // Spacing
    pub margin_top: Option<String>,
    pub margin_right: Option<String>,
    pub margin_bottom: Option<String>,
    pub margin_left: Option<String>,
    pub padding_top: Option<String>,
    pub padding_right: Option<String>,
    pub padding_bottom: Option<String>,
    pub padding_left: Option<String>,
    pub border_top: Option<String>,
    pub border_right: Option<String>,
    pub border_bottom: Option<String>,
    pub border_left: Option<String>,

    // Inset (position offsets)
    pub inset_top: Option<String>,
    pub inset_right: Option<String>,
    pub inset_bottom: Option<String>,
    pub inset_left: Option<String>,

    // Gap
    pub column_gap: Option<String>,
    pub row_gap: Option<String>,

    // Aspect ratio
    pub aspect_ratio: Option<f32>,

    // Intrinsic 측정 스칼라 (ADR-165 측정 계약) — CSS 속성이 아니라 TS 가 공급하는
    // 텍스트 leaf content 측정값 (content-box, ceil 적용 px). 엔진은 텍스트 측정
    // 불가(CanvasKit oracle 불변 — ADR-164 HC2)이므로 이 두 스칼라가 폭 축
    // intrinsic (fit/min/max-content + §4.5 floor) 의 유일한 입력이다.
    /// min-content 폭 (최장 단어 폭)
    pub content_min_width: Option<f32>,
    /// max-content 폭 (단일줄 폭)
    pub content_max_width: Option<f32>,
    /// 세로축 정확 min-content (content-box px) — ADR-204 Phase 2. 가상화 collection owner
    /// 처럼 레이아웃 자식이 없어 content 제안이 0 인 노드에 TS 가 "내용은 최소 이만큼" 을
    /// 공급하는 채널. column 컨테이너의 item 일 때 슬롯 19 로 실린다 (§4.5 floor 입력).
    pub content_min_height: Option<f32>,
    /// ADR-224: 재줄바꿈 후 콘텐츠 높이. CSS height 선언과 분리된 content-box 제안값.
    pub content_height: Option<f32>,

    // Baseline 계약 (ADR-923 Phase 2) — block line box 의 vertical-align/baseline 슬롯
    // 배선 + 컨테이너 baseline 출력의 입력. line_height 는 컨테이너 strut 으로 소비되고
    // block item 슬롯 18 은 S4 text run 예약 (P3 r8l1/r9l2 정정 — "슬롯 미소비 해소" 아님).
    /// vertical-align CSS 키워드 (baseline/top/middle/bottom — 그 외/미설정 = baseline).
    /// tree.rs 가 block.rs u8 코드로 매핑한다 (flex enum 매핑과 같은 경계 역할).
    pub vertical_align: Option<String>,
    /// line-height — **px 해석 완료 스칼라** (TS 가 배율·단위를 fontSize 로 선해석.
    /// 엔진은 폰트 메트릭이 없어 배율을 스스로 해석할 수 없다 — ADR-165 와 같은 계약).
    /// 소비는 컨테이너 strut(solve_block → block_layout_with_strut) — item 슬롯 18 은 S4 예약.
    pub line_height: Option<f32>,
    /// 텍스트 leaf 의 첫 줄 baseline (content-box 상단 기준 px — TS 측정 공급 채널.
    /// content_min/max_width 와 같은 성격: CSS 속성이 아니라 측정 스칼라).
    pub leaf_baseline: Option<f32>,
    /// 컨테이너 strut 의 ascent (baseline 위 높이, px — TS 측정 공급 채널, 2026-09-26). CSS §10.8 의
    /// strut 은 컨테이너 폰트의 A + half-leading 이다 — 엔진은 폰트 메트릭이 없어 이 값이 없으면
    /// 종전대로 lh/2 로 근사한다. `line_height` 와 짝으로만 의미가 있다.
    pub strut_baseline: Option<f32>,
    /// 컨테이너 글꼴의 x-height (px — TS 측정 공급 채널, 2026-11-02). `vertical-align: middle` 은
    /// margin box 중심을 부모 baseline 위 x-height/2 에 둔다 (CSS 2.1 §10.8.1). 없으면 0.
    pub strut_x_height: Option<f32>,
}

/// `NodeStyle` 선언 필드 수 — ADR-156 R7/G6 정적 가드 앵커.
///
/// breakdown §1-3 3축 교차표의 "NodeStyle 49필드"(현재 56 — ADR-165 +2 ·
/// ADR-923 P2 +3 · ADR-204 +1 · ADR-224 +1) 를 코드로 고정한다. 이 값을
/// 바꾸면(= 필드 추가/삭제) `nodestyle_field_contract_guard` 의 전수 구조분해가
/// 먼저 컴파일 RED 이므로, 교차표 갱신 없이 필드만 늘리는 silent drift 가 차단된다.
pub const NODESTYLE_FIELD_COUNT: usize = 59;

/// 「선언 O · 송신 O · 소비 X」 필드 (camelCase = serde 계약명).
///
/// ADR-156 §Residual 잔존과 1:1. 파이프라인이 값을 보내지만 엔진이 읽지 않는
/// 필드로, 소비 코드를 배선하면 이 목록에서 제거한다. 반대로 신규 미소비 필드가
/// 생기면 여기 등재해야 `nodestyle_field_contract_guard` 산술(소비+미소비=선언)이
/// 맞는다. `order`(E16)·`grid_template_areas` 는 `NodeStyle` 미선언(serde silent
/// drop)이라 필드 수(54)에 불포함 — 유입 경로가 생기면 선언 후 재판정.
///
/// **2026-07-18 (옵션 3-a)**: `justifySelf`/`justifyItems` 는 `solve_grid` 의
/// `grid_inline_justify`/`parse_justify_items` 배선으로 소비 전환 → 목록 비움.
/// 남은 미소비 필드 0 (전부 소비 — 이후 ADR-165 +2 · ADR-923 P2 +3 로 54).
pub const UNCONSUMED_NODESTYLE_FIELDS: [&str; 0] = [];

/// `NodeStyle` 의 serde 계약명 (camelCase) 전수 — strict 입력 검증의 allowlist.
///
/// **왜 `deny_unknown_fields` 가 아닌 이름 표인가**: 기본 경로는 관대해야 하고
/// (production 에서 미지 키 하나로 레이아웃이 통째로 실패하면 안 된다) strict 는
/// 하니스·진단 전용이다. serde 로는 한 타입이 두 정책을 가질 수 없어 54 필드 구조체를
/// 복제해야 하는데, 복제본은 조용히 드리프트한다. 대신 이름 표 하나를 두고
/// `nodestyle_serde_names_match_field_table` 이 **serde 가 실제로 쓰는 이름**과
/// 기계 대조한다 (`Serialize` 로 직렬화한 키 집합 == 이 표).
///
/// 기본 경로 비용 0 — 이 표는 `strict_input` 이 켜졌을 때만 읽힌다.
pub const NODESTYLE_FIELD_NAMES: [&str; NODESTYLE_FIELD_COUNT] = [
    "display",
    "position",
    "overflowX",
    "overflowY",
    "flexDirection",
    "flexWrap",
    "justifyContent",
    "justifyItems",
    "alignItems",
    "alignContent",
    "flexGrow",
    "flexShrink",
    "flexBasis",
    "alignSelf",
    "justifySelf",
    "gridTemplateColumns",
    "gridTemplateRows",
    "gridAutoFlow",
    "gridAutoColumns",
    "gridAutoRows",
    "gridColumnStart",
    "gridColumnEnd",
    "gridRowStart",
    "gridRowEnd",
    "width",
    "height",
    "minWidth",
    "minHeight",
    "maxWidth",
    "maxHeight",
    "marginTop",
    "marginRight",
    "marginBottom",
    "marginLeft",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "borderTop",
    "borderRight",
    "borderBottom",
    "borderLeft",
    "insetTop",
    "insetRight",
    "insetBottom",
    "insetLeft",
    "columnGap",
    "rowGap",
    "aspectRatio",
    "contentMinWidth",
    "contentMaxWidth",
    "contentMinHeight",
    "contentHeight",
    "verticalAlign",
    "lineHeight",
    "leafBaseline",
    "strutBaseline",
    "strutXHeight",
    "inlineText",
];

/// `BatchNodeInput` 의 serde 계약명.
pub const BATCH_NODE_FIELD_NAMES: [&str; 2] = ["style", "children"];

/// TS 가 소유해 엔진이 읽을 필요가 없는 키 — strict 입력이 통과시킨다.
///
/// 파이프라인이 경계까지 실어 보내지만 엔진 `NodeStyle` 에 없어 serde 가 조용히 버리는
/// 키다. **버려도 되는 이유가 확인된 것만** 여기 등재한다 — 등재는 "엔진이 안 읽어도
/// 결과가 맞다" 는 주장이고, 근거는 TS 쪽 소유 경로다. 새 무음 드롭은 strict 실패로
/// 남아야 하므로 이 목록은 자라지 않는 것이 정상이다.
///
/// - `whiteSpace` — 텍스트 줄바꿈은 TS 측정이 소유한다. TS 측정
///   (`compositionRoot.ts` `textLeaf` · `catalogTextMeasure`) 이 해석해 `contentMinWidth`/`contentMaxWidth` 스칼라로 환원해 보내므로
///   엔진은 원값이 필요 없다 (ADR-165 스칼라 계약).
/// - `order` — flex/grid item 순서는 TS (`compositionRoot.ts` 의 CSS `order` 안정 정렬) 가
///   미리 정렬해 batch 배열 순서로 넘긴다 — 엔진은 배열 순서만 본다. 엔진이 읽으면 이중 정렬이다.
pub const TS_OWNED_INPUT_KEYS: [&str; 2] = ["style.whiteSpace", "style.order"];

/// batch payload 에서 엔진이 읽지 않는 키를 모은다 — 노드 인덱스별 (키는 정렬).
///
/// 진단·하니스 전용이다. `serde_json::Value` 선파싱은 파싱을 두 번 하므로
/// **기본 레이아웃 경로에서는 절대 호출하지 않는다** (EXTERNAL_PATTERN_DELTA_2026-09 §A5-2).
///
/// # Errors
/// JSON 파싱 실패 시 `Err`.
pub fn collect_unknown_keys(nodes_json: &str) -> Result<Vec<(usize, Vec<String>)>, String> {
    let parsed: serde_json::Value = serde_json::from_str(nodes_json)
        .map_err(|e| format!("collect_unknown_keys: parse error: {e}"))?;
    let nodes = parsed
        .as_array()
        .ok_or_else(|| "collect_unknown_keys: 최상위가 배열이 아니다".to_string())?;

    let mut out: Vec<(usize, Vec<String>)> = Vec::new();
    for (i, node) in nodes.iter().enumerate() {
        let Some(obj) = node.as_object() else { continue };
        let mut unknown: Vec<String> = obj
            .keys()
            .filter(|k| !BATCH_NODE_FIELD_NAMES.contains(&k.as_str()))
            .map(|k| k.to_string())
            .collect();
        if let Some(style) = obj.get("style").and_then(|v| v.as_object()) {
            unknown.extend(
                style
                    .keys()
                    .filter(|k| !NODESTYLE_FIELD_NAMES.contains(&k.as_str()))
                    .map(|k| format!("style.{k}")),
            );
        }
        if !unknown.is_empty() {
            unknown.sort();
            out.push((i, unknown));
        }
    }
    Ok(out)
}

/// batch 트리 빌드 입력 (taffy_bridge.rs `BatchNodeInput` 대응).
///
/// post-order(리프 먼저, 루트 마지막) 배열. `children` 은 같은 배열 내 인덱스.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct BatchNodeInput {
    style: NodeStyle,
    /// 같은 batch 배열 내 자식 인덱스 (post-order — 자식이 부모보다 앞).
    children: Vec<usize>,
}

/// ADR-267 — sticky constraints 의 사각형 (scroll container border-box 원점, 스크롤 0).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct StickyRect {
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
}

/// ADR-267 — `LayoutTree::sticky_constraints` 결과. inset `None` = auto.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct StickyConstraints {
    /// 가장 가까운 scroll container handle. `None` = root (viewport — Canvas 는 스크롤하지 않음).
    pub owner: Option<usize>,
    pub constraining: StickyRect,
    pub sticky: StickyRect,
    pub containing: StickyRect,
    pub top: Option<f32>,
    pub right: Option<f32>,
    pub bottom: Option<f32>,
    pub left: Option<f32>,
}

/// 계산된 레이아웃 결과 (taffy_bridge.rs `LayoutOutput` 대응, content-box 위치/크기).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct NodeLayout {
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
    /// border-box 상단 기준 in-flow baseline (ADR-923 Phase 2).
    ///
    /// - leaf: `leaf_baseline` 입력 + padding/border-top (텍스트 첫 줄)
    /// - flex/grid 컨테이너: 첫 in-flow item 의 baseline (Flexbox §8.5 근사)
    /// - block 컨테이너: 마지막 in-flow line box(또는 마지막 baseline 보유 자식)
    ///
    /// **내부 센티널 `BASELINE_NONE`(-1.0) = baseline 원천 없음.** 경계 출력
    /// (`get_layouts_batch`/`getLayout`)과 block intake 는 height(bottom) 폴백으로
    /// 해석한다 (CSS 2.1 §10.8.1 — in-flow line box 없는 inline-block 은 bottom).
    /// 센티널을 내부에 보존하는 이유: 폴백값(height)을 저장해 두면 부모가 stretch 로
    /// height 를 덮어쓸 때 stale 이 되고, "원천 없음" 과 "실측 baseline == height" 를
    /// 구분할 수 없어 컨테이너 전파(원천 있는 자식만 전파)가 깨진다.
    pub baseline: f32,
}

/// `NodeLayout.baseline` 의 "원천 없음" 센티널 — 경계에서 height 폴백.
pub const BASELINE_NONE: f32 = -1.0;

impl NodeLayout {
    const ZERO: NodeLayout =
        NodeLayout { x: 0.0, y: 0.0, width: 0.0, height: 0.0, baseline: BASELINE_NONE };

    /// 경계 계약값 — 원천 있으면 그 값, 없으면 height (bottom 폴백).
    #[inline]
    pub fn resolved_baseline(&self) -> f32 {
        if self.baseline >= 0.0 { self.baseline } else { self.height }
    }
}

/// 측정 패스 전후 복구 단위 — `(handle, dirty, subtree_dirty, layout, last_avail, last_solved)`.
type SubtreeSnap = (
    usize,
    bool,
    bool,
    NodeLayout,
    Option<(f32, f32)>,
    Option<(f32, f32)>,
    Option<f32>,
    Vec<crate::inline::InlineFragment>,
);

/// 트리 노드 (style + 자식 handle + 계산 결과).
#[derive(Debug, Clone)]
struct TreeNode {
    /// 복제는 같은 값을 가리킨다 (`Rc`). solve 는 노드를 방문할 때마다 style 을 지역 변수로 꺼내는데
    /// (`n.style.clone()` — 트리를 `&mut` 로 빌린 채로는 읽을 수 없다) `NodeStyle` 은 문자열 필드가
    /// 43개라 값 복제 · 해제가 계산 시간의 큰 몫이었다 (2026-12-23 실측 — 66 page 문서 재구축의
    /// `computeLayout` 합이 약 1/3 줄었고 좌표는 같다).
    ///
    /// 쓰는 자리는 `Rc::make_mut` 를 거친다 — 그 노드의 style 을 다른 곳이 들고 있으면 그때 값 전체가
    /// 복사되므로, 임시로 고쳐 쓰는 자리는 꺼내 둔 handle 을 먼저 놓는다 (`drop`).
    style: Rc<NodeStyle>,
    children: Vec<usize>,
    layout: NodeLayout,
    inline_fragments: Vec<crate::inline::InlineFragment>,
    /// 이 노드 자신의 style/children 변경 여부. 다음 compute_layout 에서
    /// (조상 dirty 전파와 결합해) 재계산 대상 판정에 사용.
    dirty: bool,
    /// 이 노드의 자손 중 dirty 노드가 있는지 요약한다.
    ///
    /// `subtree_has_dirty`가 clean subtree를 매번 재귀 순회하지 않도록 하는
    /// O(1) 게이트다. `dirty`는 자기 자신, 이 필드는 자손 요약을 나타내며,
    /// solve 완료 시 두 값을 함께 clear한다.
    subtree_dirty: bool,
    /// 부모 handle (조상 dirty 전파용). root 는 None.
    ///
    /// **Why**: taffy 계약(taffy_bridge.rs:890-893)은 "dirty 를 조상까지 자동
    /// 전파" 한다. 자식 크기 변경 시 부모의 intrinsic size(auto width/height)와
    /// 자식 available 이 바뀌므로, 자식만 재계산하면 부모 배치가 stale 해진다.
    /// parent 포인터로 dirty 를 root 까지 상향 전파해 정확성을 보장한다.
    parent: Option<usize>,
    /// 부모-자식 마진 상쇄로 이 컨테이너 **밖으로 hoisted 된** 첫 자식 top /
    /// 마지막 자식 bottom margin (E3/ADR-156 P4). `solve_block` 이 BFC 차단 요인
    /// (padding/border/overflow≠visible / flex·grid item)이 없을 때만 nonzero 로 채운다.
    /// 부모(=조부모)의 `solve_block` 이 이 노드를 block flat 으로 직렬화할 때 자기 style
    /// margin 과 collapse 하여 상쇄 chain 을 잇는다. 비-block solve(flex/grid/leaf)는 ZERO.
    /// 값이 아니라 adjoining **집합** (block.rs `MarginSet`, r10m2) — 손자→자식→형제 3층의
    /// margin 이 한 집합이라 최대 양수 + 최소 음수 로만 닫힌다.
    escaped_mt: block::MarginSet,
    escaped_mb: block::MarginSet,
    /// 이 block 컨테이너가 **self-collapsing** 인가 (CSS 2.1 §8.3.1 — 상하 padding/border 0 ·
    /// height auto 또는 0 · min-height 0 · line box 없음 · in-flow 자식 없거나 전부 관통 ·
    /// BFC 아님). 재귀 정의라 자식의 `solve_block` 이 판정해 두면 부모 intake 가 읽어 block
    /// flat 코드 2 로 보낸다 — `height: 0` 명시 컨테이너는 intake 의 auto-height 규칙만으론
    /// 분류할 수 없다 (ADR-923 P3 r9 후속 ①, Chrome height-zero-self-collapsing). leaf
    /// (in-flow 자식 없음 — absolute 자식만 있는 경우 포함, r10m1) 는 `solve_node` leaf 경로가
    /// 같은 조건 + `leaf_baseline` 없음(= 텍스트 line box 없음, r10h1) 으로 판정한다.
    /// **단일 원천** — intake 는 이 플래그만 읽는다 (r9m2 이중 층 교훈).
    self_collapsing: bool,
    /// 폭 축 intrinsic 측정 캐시 `(mutation_gen, min_content, max_content)` — border-box
    /// (ADR-169 Phase 1).
    ///
    /// **Why 캐시**: 측정은 서브트리 재귀라, 캐시 없이 중첩 컨테이너마다 두 번씩 재실행하면
    /// **깊이에 지수적**이다 (R1/G4).
    ///
    /// **Why generation**: 무효화를 `dirty` 마킹에 얹으면 `propagate_dirty` 의 조기 종료
    /// (이미 dirty 인 조상에서 break) 때문에 조상 캐시가 살아남는다. 트리 단위 mutation
    /// 카운터와 대조하면 그 구멍이 원천적으로 없고 판정도 O(1) 이다. mutation 은 layout
    /// pass 사이에 일어나므로, 한 pass 안에서는 캐시가 온전히 유효하다 — 지수 폭발이
    /// 실제로 발생하는 구간이 거기다.
    intrinsic_w: Option<(u64, f32, f32)>,
    /// ADR-268 — **자기 `width` 를 auto 로 둔** 폭 축 intrinsic
    /// `(max(subtree_gen, viewport_gen), min, max)` (content-box).
    /// `intrinsic_w` 와 뜻이 다르다 (그쪽은 자기 폭 포함 — grid 기여가 소비). row definite item 의
    /// §4.5 content size suggestion 전용이고, 키는 전역 `mutation_gen` 이 아니라 이 노드의
    /// `subtree_gen` 과 viewport 환경 세대의 최신값이다 — 형제 · 다른 서브트리 편집은 HIT 를
    /// 깨지 않되, vw/vh 기준이 바뀌면 다시 잰다 (ADR-188 `2N`).
    intrinsic_content_w: Option<(u64, f32, f32)>,
    /// fixed auto 폭: 무관한 문서 mutation은 측정 결과를 무효화하지 않는다.
    /// (subtree/environment 세대, containing block 폭, fit border-box 폭).
    fixed_fit: Option<(u64, f32, f32)>,
    /// viewport 배치가 확정한 border-box 크기. 위치 환산은 매번 현재 부모/흐름 좌표로 한다.
    fixed_size: Option<(u64, f32, f32, f32, f32)>,
    /// fixed가 없는 가지를 생략하기 위한 구조 요약. mutation 경로의 subtree_gen을 공유한다.
    fixed_subtree: Option<(u64, usize)>,
    /// ADR-268 — 이 노드 서브트리 (자신 포함) 의 마지막 mutation 세대. mutation 진입점
    /// (`propagate_dirty` · `remove_node` · 재부모화 · `alloc_handle`) 만 쓴다 — 측정 pass 의
    /// `mark_subtree_dirty` 는 쓰지 않는다 (쓰면 측정마다 조상 캐시가 MISS).
    subtree_gen: u64,
    /// 저장된 `layout` 이 계산될 때 받은 available `(avail_w, avail_h)`.
    ///
    /// 증분 skip 의 **두 번째 키**다. dirty 만으로는 재부모화를 못 잡는다 — 옮겨온
    /// 노드는 자기 style/children 이 안 바뀌어 clean 인데 새 부모가 주는 available 은
    /// 다르다. 트리 단위 `last_compute` 는 root·available 이 같으면 통과시키므로
    /// 이 축을 노드마다 따로 들고 있어야 한다.
    last_avail: Option<(f32, f32)>,
    /// 직전 `solve_node` 가 **반환**한 `(w, h)`.
    ///
    /// 증분 skip 이 돌려줄 값은 `layout` 이 아니라 이것이다. `layout` 은 배치 단계에서
    /// **부모가 border-box 로 덮어쓴다** — auto 축의 반환 계약(content-box)과 다른
    /// 값이 되므로, skip 이 `layout` 을 돌려주면 부모가 pad+border 를 다시 더해
    /// skip 마다 그만큼 부풀어 오른다 (라이브: 다른 요소를 편집할 때마다 컬렉션
    /// item origin 높이가 `2×(padding+border)` 씩 누적 — 새로고침하면 원상복귀).
    last_solved: Option<(f32, f32)>,
    /// ADR-206 — **definite 입력 채널** (per-solve, 부모가 `solve_node` 직전에 넣고 진입부가
    /// `take()` 한다). 자기 `height` 가 auto 인데 부모 배치가 이 축을 확정했을 때 (stretch
    /// 된 flex item · grid area · definite 컨테이너의 post-flexing main — CSS-FLEXBOX-1 §9.8 ·
    /// CSS-GRID-1 §6.6) 그 used 값 (border-box). `explicit_h` 와 같은 자리를 차지해 기존
    /// 게이트 (`child_containing_h` · `cross_ctx` · `main_ctx` · grid definite) 가 전부 열린다.
    /// `NodeStyle` 은 안 건드린다 — style 이 아니라 배치 결과다.
    definite_h: Option<f32>,
    /// 증분 skip 의 **세 번째 키** — `last_avail` 와 같은 이유. 같은 available 이어도
    /// definite 입력이 달라지면 손자 `%` 해소가 달라진다.
    last_definite_h: Option<f32>,
    /// 높이가 auto 인 row 에서 늘어난 item 의 used 상자 `(폭, 높이, 부모가 준 available 높이)` —
    /// compute 끝에 그 높이로 내용을 다시 배치한다 (`settle_stretched_items`).
    stretched: Option<(f32, f32, f32)>,
    /// 내용이 지금 놓인 늘어난 상자 (`stretched` 와 같은 값) 와, 이번 compute 가 그 상자를 다시 확인했는가.
    /// 증분 key (`last_*`) 는 늘어나기 **전** 배치의 것이라, 편집하지 않은 item 은 첫 solve 를 건너뛰고 같은
    /// 상자로 늘어나면 다시 풀지 않는다 (perf-ratchet `600:nested-flex` edit 1,254 → 9,351).
    settled: Option<((f32, f32, f32), bool)>,
    /// ADR-206 — aspect w→h 전송값 (border-box). 상자 자신은 auto (내용 하한, §5.2.2) 로 풀되
    /// 자식 `%` 의 containing block 높이는 이 값이다 (Chrome: `w300 ratio 2` > `h50%` = 75,
    /// 내용 200 이 넘어도 `%` 는 150 기준 → 상자 275). dispatch 동안만 Some.
    pct_base_h: Option<f32>,
    /// 서브트리에 definite 높이를 **소비**하는 노드가 있는가 — `(mutation_gen, %만, 중첩 컨테이너 포함)`.
    /// post-kernel 재-solve 를 소비자가 있는 item 으로 한정하는 게이트 (G3 — 2^d 차단).
    definite_consumer: Option<(u64, bool, bool)>,
    /// waterfall (`grid-template-rows: masonry`) 배치 중인 lane — 자식 순서대로 열 인덱스.
    /// `solve_grid_masonry` 가 트랙 pass 동안만 Some (빈 Vec = 순환 배치), 끝나면 None.
    masonry_lanes: Option<Vec<usize>>,
    /// 트랙 pass 가 센 명시 열 수 (waterfall lane 수).
    masonry_cols: usize,
    /// grid item 의 **행 기여 측정** (1차 solve) 결과 —
    /// `(max(subtree_gen, viewport_gen), area_w, container_h, 반환 w, 반환 h)`.
    ///
    /// **Why**: `solve_grid` 는 item 을 두 번 푼다 — 행 높이를 재는 1차 (available = 컨테이너) 와
    /// 셀에 놓는 2차 (available = 셀). `last_avail` 은 칸이 하나라 둘이 번갈아 덮어, 셀 높이가
    /// 컨테이너 available 과 다르면 계산마다 서브트리 전체가 MISS 였다 (page 격자: 프레임이
    /// 내용만큼이면 편집 한 번에 모든 page 를 다시 풀었다, 2026-11-19). 1차 결과를 서브트리 세대로
    /// 기억하면 바뀌지 않은 item 은 1차를 건너뛰고, 서브트리에는 직전 2차 (셀) 상태가 그대로
    /// 남아 2차도 HIT 한다. 키가 `intrinsic_content_w` 와 같은 이유로 `subtree_gen` 이다 — 형제
    /// 편집은 HIT 를 깨지 않는다.
    grid_row_measure: Option<(u64, f32, f32, f32, f32)>,
}

/// 자체 레이아웃 트리 엔진 (taffy_bridge.rs `TaffyLayoutEngine` 대응).
///
/// handle → 노드 mapping. 해제된 handle 은 `None` 이 되고 `free_list` 로 재활용.
/// (Taffy `TaffyTree` 없이 자체 flex/block/grid 커널로 트리를 해결한다.)
#[derive(Debug, Default)]
pub struct LayoutTree {
    /// handle(index) → 노드. 해제 시 None.
    nodes: Vec<Option<TreeNode>>,
    /// 재활용 가능한 (해제된) handle 인덱스.
    free_list: Vec<usize>,
    /// 직전 `compute_layout` 의 (root, available_width, available_height).
    ///
    /// **Why**: 증분 skip(clean 서브트리 재계산 생략)은 available-space 가
    /// 직전과 동일할 때만 정확하다. %/auto 크기는 available 에 의존하므로
    /// available 이 바뀌면 clean 노드도 stale — 이 경우 skip 을 무효화(전체
    /// 재계산)한다. taffy 는 layout cache 의 available-space 키로 처리하지만
    /// 자체 트리는 캐시가 없어 root-level available 비교로 갈음한다.
    last_compute: Option<(usize, f32, f32)>,
    /// vw/vh 기준 viewport (border-box page 크기 = breakpoint). `None` 이면
    /// `style.rs` 기본값 1920×1080.
    ///
    /// **Why**: Preview iframe 은 breakpoint 폭 안에 있어 `50vw` 가 breakpoint 기준으로
    /// 풀리는데, 엔진은 상수 1920 을 써 Canvas 만 달랐다 (390 breakpoint 에서 195 vs 960,
    /// 2026-09-19). Builder 가 `set_viewport` 로 page 크기를 넘기면 두 leg 가 같은 기준.
    viewport: Option<(f32, f32)>,
    /// viewport 가 마지막으로 바뀐 `mutation_gen`. 문서 서브트리 세대와 같은 시간축을 써서
    /// content intrinsic 키를 둘의 max 로 판정한다 — viewport 변경 때 노드 순회 없이 무효화.
    viewport_gen: u64,
    /// 트리 mutation 카운터 — intrinsic 측정 캐시 유효성 판정 (ADR-169 Phase 1).
    /// 노드 생성/스타일·자식 변경/제거/clear · viewport 변경마다 증가.
    mutation_gen: u64,
    /// min/max 크기에 intrinsic 키워드를 쓰는 노드 수. 0 인 일반 문서는 측정 순회를 건너뛴다.
    intrinsic_size_constraint_count: usize,
    /// `position: fixed` 노드 수 (ADR-275 Phase 7). 0 인 일반 문서는 viewport 배치 순회를 건너뛴다.
    fixed_count: usize,
    /// 가상 intrinsic 측정 중의 결과는 실제 배치 캐시에 저장하지 않는다.
    measure_depth: usize,
    /// strict 입력 모드 — 켜면 `build_tree_batch` 가 미지 키를 오류로 낸다.
    ///
    /// 기본 false: production 은 미지 키를 조용히 버린다 (레이아웃 전체 실패보다 낫다).
    /// 하니스 (`tests/parity` · visual-parity doctor) 만 true 로 켜서 "파이프라인이
    /// 보냈는데 엔진이 버린 키" 를 그 자리에서 실패로 만든다. 켜기 전에는 그 차이가
    /// rect 불일치로만 나타나 엔진 결함으로 오판됐다 (1차 sweep 오탐 132/288).
    strict_input: bool,
    /// 높이 **확정 0** 판정 (`height_is_definite_zero`) — 기본 false 라 현재 Builder 는 종전
    /// 경로 (0 = 미지정) 그대로다. ADR-248 새 runtime 만 켠다 (Phase 3 은 기존 앱 출력 불변 —
    /// breakdown §임시 코드). Phase 4 전환에서 기본값으로 올린다.
    definite_zero_height: bool,
    /// border 폭 snap 기준 device pixel ratio (`set_device_pixel_ratio`). `None` 이면 snap 없음 —
    /// 하니스 · 테스트 기본. Builder 는 창의 `devicePixelRatio` 를 넘긴다.
    device_pixel_ratio: Option<f32>,
    /// ADR-183 — 판정 트레이스 sink. `None` 이 기본이고, 그때 계측 지점의 비용은
    /// `Option` 분기 1회다 (HC1). `Box` 인 이유는 off 상태 `LayoutTree` 를
    /// 포인터 하나만큼만 키우기 위함.
    trace: Option<Box<TraceSink>>,
    /// ADR-188 G0/G1 계측. Test builds count skip-gate invocations separately from
    /// production layout behavior.
    #[cfg(test)]
    skip_walk_visits: Cell<usize>,
    /// ADR-268 Phase 0 — 엔진 결정적 카운트 (ADR-246 ratchet `engine.solveVisits` ·
    /// `engine.intrinsicMeasureMiss`). `solve_node` 진입 수와 intrinsic 측정 MISS 수 —
    /// 누적이고 `reset_counters` 로만 0 이 된다 (`clear` 와 무관).
    solve_visits: u32,
    intrinsic_measure_miss: u32,
    /// leaf 경로 (in-flow 자식 없음) 가 absolute 자식을 놓을 때 쓴 containing block — (handle,
    /// border-box 폭, 높이, avail_w). auto 크기 leaf 는 자기 solve 에서 0 이고 used 크기는 부모가
    /// 정한다 (block stretch · flex/grid stretch). compute 끝에 used 크기가 다르면 absolute 자식을
    /// 그 크기로 다시 놓는다 (`resettle_leaf_absolutes`, ADR-275 — Chrome: 폭 auto block 안의
    /// Right · Center pin 이 부모 폭 기준).
    leaf_absolute_cbs: Vec<(usize, f32, f32, f32)>,
    /// `stretched` 가 있는 노드 (안쪽이 먼저 들어온다 — `settle_stretched_items`).
    stretched_items: Vec<usize>,
    /// 첫 solve 를 건너뛴 늘어난 item (`settled`) — 이번에는 늘어나지 않으면 제 높이로 되돌린다.
    settled_hits: Vec<usize>,
}

impl LayoutTree {
    /// 빈 트리 생성.
    pub fn new() -> Self {
        Self::default()
    }

    // ── ADR-183 판정 트레이스 (디버그 채널) ──────────────────────────────

    /// 트레이스 게이트를 켠다. 이 시점부터의 solve 판정이 노드별로 쌓인다.
    ///
    /// **라이브 캐시 상태 그대로 기록되는 것이 채널의 존재 이유다** (ADR-183
    /// Decision 1). 문제 노드를 fresh 로 다시 풀면 skip 게이트·측정 캐시를 타지
    /// 않아, 오진 반복 최다 축(캐시 계열)이 정확히 사각이 된다. 그러므로 진단 시
    /// 트리를 새로 만들지 말고 **살아 있는 트리에 이걸 켜라**.
    pub fn enable_trace(&mut self) {
        if self.trace.is_none() {
            self.trace = Some(Box::new(TraceSink::new()));
        }
    }

    /// 게이트를 끄고 기록을 해제한다 (R3 — WASM 힙 반환).
    pub fn disable_trace(&mut self) {
        self.trace = None;
    }

    pub fn trace_enabled(&self) -> bool {
        self.trace.is_some()
    }

    /// 노드의 기록된 판정. 게이트가 off 면 빈 슬라이스.
    pub fn trace_events(&self, handle: usize) -> &[TracedEvent] {
        match self.trace.as_ref() {
            Some(sink) => sink.events(handle),
            None => &[],
        }
    }

    /// 노드당 상한(`MAX_EVENTS_PER_NODE`) 초과로 버려진 개수.
    pub fn trace_dropped(&self, handle: usize) -> usize {
        self.trace.as_ref().map(|s| s.dropped(handle)).unwrap_or(0)
    }

    /// 이벤트가 하나라도 기록된 노드 handle 목록.
    pub fn traced_handles(&self) -> Vec<usize> {
        self.trace.as_ref().map(|s| s.traced_handles()).unwrap_or_default()
    }

    /// 기록된 이벤트만 비운다 (게이트는 유지) — 재현 구간을 좁힐 때.
    pub fn clear_trace(&mut self) {
        if let Some(sink) = self.trace.as_mut() {
            sink.clear();
        }
    }

    /// 노드 판정 트레이스의 JSON 보고 (ADR-183 Phase 2 — WASM 경계용).
    ///
    /// `{"handle":N,"enabled":bool,"dropped":N,"events":[{"measure_pass":bool,
    /// "type":"...",...}]}` — wasm32 표면(`wasm.rs::getLayoutTrace`)은 이 문자열을
    /// 그대로 위임하므로, 스키마 계약은 native 테스트(`tests/layout_trace.rs`)가
    /// 여기서 잠근다. `enabled:false` 도 유효 JSON 을 낸다 — TS 판독자가 "게이트가
    /// 꺼져 있다" 와 "판정이 없었다" 를 구분해야 하기 때문 (R2 거짓 안심 방지).
    pub fn trace_json(&self, handle: usize) -> String {
        #[derive(serde::Serialize)]
        struct TraceNodeReport<'a> {
            handle: usize,
            enabled: bool,
            dropped: usize,
            events: &'a [TracedEvent],
        }
        let report = TraceNodeReport {
            handle,
            enabled: self.trace_enabled(),
            dropped: self.trace_dropped(handle),
            events: self.trace_events(handle),
        };
        // 실패 경로 없음(NAN 은 null 로 직렬화) — 방어적 fallback 만 둔다.
        serde_json::to_string(&report).unwrap_or_else(|_| {
            format!(r#"{{"handle":{handle},"enabled":false,"dropped":0,"events":[]}}"#)
        })
    }

    /// 판정 1건 기록 — **off 경로 비용은 `Option` 분기 1회**.
    ///
    /// 호출부는 이벤트를 클로저로 넘긴다: 인자로 만들어 넘기면 `Vec` 를 쓰는
    /// variant(`GridTrackResolve`)가 off 경로에서도 할당을 지불한다 (HC1).
    #[inline]
    fn trace_push(&mut self, handle: usize, event: impl FnOnce() -> TraceEvent) {
        if let Some(sink) = self.trace.as_mut() {
            sink.push(handle, event());
        }
    }

    /// 증분 skip 게이트의 판정 — **게이트 자신과 트레이스가 공유하는 단일 정의**.
    ///
    /// 반환 `Some(prev)` 면 그 값을 그대로 돌려주면 된다(HIT). `subtree_dirty` 를
    /// 클로저로 받는 이유는 단축 평가 보존이다 — `last_solved` 가 없으면 트리 walk
    /// 자체를 돌지 않는 것이 기존 동작이고, 여기서 그것을 잃으면 계측이 아니라
    /// 성능 회귀가 된다 (HC1).
    #[inline]
    fn skip_decision(
        node: &TreeNode,
        subtree_dirty: impl FnOnce() -> bool,
        avail_w: f32,
        avail_h: f32,
        definite_h: Option<f32>,
    ) -> (SkipReason, Option<(f32, f32)>) {
        let Some(prev) = node.last_solved else {
            return (SkipReason::NoPrev, None);
        };
        if subtree_dirty() {
            return (SkipReason::Dirty, None);
        }
        if node.last_avail != Some((avail_w, avail_h)) || node.last_definite_h != definite_h {
            return (SkipReason::AvailChanged, None);
        }
        (SkipReason::Hit, Some(prev))
    }

    // ── handle 관리 (taffy_bridge.rs alloc_handle/resolve 대응) ──

    /// 노드를 저장하고 handle 을 발급 (free_list 우선 재활용).
    fn alloc_handle(&mut self, mut node: TreeNode) -> usize {
        self.mutation_gen += 1; // 측정 캐시 무효화 (ADR-169)
        // ADR-268 — 새 노드 자신. 부모 체인은 붙일 때의 `propagate_dirty` 가 쓴다.
        node.subtree_gen = self.mutation_gen;
        if has_intrinsic_size_constraint(&node.style) {
            self.intrinsic_size_constraint_count += 1;
        }
        if style_is_fixed(&node.style) {
            self.fixed_count += 1;
        }
        if let Some(idx) = self.free_list.pop() {
            self.nodes[idx] = Some(node);
            idx
        } else {
            let idx = self.nodes.len();
            self.nodes.push(Some(node));
            idx
        }
    }

    /// handle 이 유효하면 노드 참조 반환.
    fn get(&self, handle: usize) -> Option<&TreeNode> {
        self.nodes.get(handle).and_then(|n| n.as_ref())
    }

    /// handle 이 유효하면 노드 가변 참조 반환.
    fn get_mut(&mut self, handle: usize) -> Option<&mut TreeNode> {
        self.nodes.get_mut(handle).and_then(|n| n.as_mut())
    }

    // ── 증분 API (taffy_bridge.rs 대응) ──

    /// leaf 노드 생성 → handle 반환.
    pub fn create_node(&mut self, style: NodeStyle) -> usize {
        self.alloc_handle(TreeNode {
            style: Rc::new(style),
            children: Vec::new(),
            layout: NodeLayout::ZERO,
            inline_fragments: Vec::new(),
            dirty: true,
            subtree_dirty: false,
            parent: None,
            escaped_mt: block::MarginSet::ZERO,
            escaped_mb: block::MarginSet::ZERO,
            self_collapsing: false,
            intrinsic_w: None,
            intrinsic_content_w: None,
            fixed_fit: None,
            fixed_size: None,
            fixed_subtree: None,
            subtree_gen: 0,
            last_avail: None,
            last_solved: None,
            definite_h: None,
            last_definite_h: None,
            stretched: None,
            settled: None,
            pct_base_h: None,
            definite_consumer: None,
            masonry_lanes: None,
            masonry_cols: 0,
            grid_row_measure: None,
        })
    }

    /// 기존 노드 스타일 교체 (해당 노드 + 조상 dirty 전파).
    ///
    /// **Why 조상 전파**: taffy 계약(taffy_bridge.rs:895)에서 `set_style` 은 내부적으로
    /// `mark_dirty` 를 호출하고, dirty 는 조상까지 전파된다. style 변경이 노드 크기를
    /// 바꾸면 부모 intrinsic/배치가 stale 되므로 root 까지 마킹해야 정확.
    pub fn update_style(&mut self, handle: usize, style: NodeStyle) {
        let Some((was_constrained, was_fixed)) = self
            .get(handle)
            .map(|node| (has_intrinsic_size_constraint(&node.style), style_is_fixed(&node.style)))
        else {
            return;
        };
        let is_fixed = style_is_fixed(&style);
        if was_fixed != is_fixed {
            if is_fixed {
                self.fixed_count += 1;
            } else {
                self.fixed_count -= 1;
            }
        }
        let is_constrained = has_intrinsic_size_constraint(&style);
        if was_constrained != is_constrained {
            if is_constrained {
                self.intrinsic_size_constraint_count += 1;
            } else {
                self.intrinsic_size_constraint_count -= 1;
            }
        }
        if let Some(node) = self.get_mut(handle) {
            node.style = Rc::new(style);
        }
        self.propagate_dirty(handle);
    }

    /// 노드 자식 교체 (parent 배선 + 해당 노드 + 조상 dirty 전파).
    ///
    /// 새 자식들의 parent 를 이 노드로 설정한다(조상 전파 경로 확보). 자식 집합
    /// 변경은 컨테이너 재배치를 유발하므로 taffy 처럼 조상까지 dirty 전파.
    pub fn set_children(&mut self, handle: usize, children: Vec<usize>) {
        let mut old_parents = Vec::new();
        for &c in &children {
            if let Some(child) = self.get_mut(c) {
                if let Some(old) = child.parent.filter(|&p| p != handle) {
                    old_parents.push(old);
                }
                child.parent = Some(handle);
            }
        }
        // ADR-268 — 재부모화는 옛 부모 체인의 서브트리도 바뀐다 (새 체인은 아래 propagate_dirty).
        if !old_parents.is_empty() {
            self.mutation_gen += 1;
            for old in old_parents {
                self.stamp_subtree_gen(old);
            }
        }
        if let Some(node) = self.get_mut(handle) {
            node.children = children;
        }
        self.propagate_dirty(handle);
    }

    /// 노드를 dirty 로 표시 (해당 노드 + 조상 전파 — 다음 compute_layout 재계산).
    pub fn mark_dirty(&mut self, handle: usize) {
        self.propagate_dirty(handle);
    }

    /// ADR-268 — `handle` 부터 root 까지 `subtree_gen = mutation_gen` (조기 종료 없음).
    fn stamp_subtree_gen(&mut self, handle: usize) {
        let gen = self.mutation_gen;
        let mut cur = Some(handle);
        let mut guard = self.nodes.len() + 1;
        while let Some(h) = cur {
            if guard == 0 {
                break; // 순환 방지 안전판
            }
            guard -= 1;
            let Some(node) = self.get_mut(h) else { break };
            node.subtree_gen = gen;
            cur = node.parent;
        }
    }

    /// `handle` 부터 root 까지 조상 체인을 dirty 로 마킹.
    ///
    /// taffy 의 "dirty 를 조상까지 자동 전파" 계약(taffy_bridge.rs:890-893) 이식.
    /// 순환(비정상 트리)에서도 무한 루프를 막기 위해 방문 노드 수를 노드 총수로 상한.
    fn propagate_dirty(&mut self, handle: usize) {
        self.mutation_gen += 1; // 측정 캐시 무효화 (ADR-169)
        // ADR-268 — 서브트리 세대는 아래 dirty 루프 (`already_dirty` 에서 조기 종료) 와 따로,
        // 끝까지 올라가며 쓴다. 이미 dirty 인 중간 노드 위 조상이 옛 세대로 남으면 stale HIT.
        self.stamp_subtree_gen(handle);
        let mut cur = Some(handle);
        let mut guard = self.nodes.len() + 1;
        while let Some(h) = cur {
            if guard == 0 {
                break; // 순환 방지 안전판 (정상 트리에선 도달 불가)
            }
            guard -= 1;
            let Some((parent, already_dirty)) = self
                .get(h)
                .map(|node| (node.parent, node.dirty))
            else {
                break;
            };
            if let Some(parent_handle) = parent {
                if let Some(parent_node) = self.get_mut(parent_handle) {
                    parent_node.subtree_dirty = true;
                }
            }
            if already_dirty {
                // 이미 dirty인 노드는 이전 전파에서 조상까지 dirty/summary를
                // 올렸으므로 중복 전파를 생략한다. 단, 바로 위 부모 summary는
                // 위에서 먼저 갱신해 재부모화 경계에서도 보수적으로 유지한다.
                break;
            }
            if let Some(node) = self.get_mut(h) {
                node.dirty = true;
            }
            cur = parent;
        }
    }

    /// 노드 제거 + handle 을 free_list 로 반환(재활용 대상).
    ///
    /// 부모의 `set_children` 이 조상 체인을 dirty 로 올리므로 제거 자체는 증분이다. 트리 단위
    /// `last_compute` 는 **root handle 자신을 지울 때만** 비운다 — 재발급된 handle 이 다른 root 가
    /// 되면 `(root, avail)` 키가 오염되기 때문. 그 밖의 노드는 `alloc_handle` 이 skip 키
    /// (`last_solved` · `last_avail`) 를 비워 만들어 재활용돼도 stale skip 이 없다.
    ///
    /// **Why (2026-10-21)**: 종전엔 모든 제거가 `last_compute` 를 비워 다음 `compute_layout` 이
    /// 「available 변경」 으로 읽고 `mark_subtree_dirty(root)` — 22 페이지 문서에서 삭제 · 데이터
    /// 연결 1건이 solve 46k (문서 전체 1 pass, 80 ms · 4x 290 ms). 삽입 · 폭 편집은 55~651.
    pub fn remove_node(&mut self, handle: usize) {
        if handle < self.nodes.len() && self.nodes[handle].is_some() {
            if self
                .get(handle)
                .map(|n| has_intrinsic_size_constraint(&n.style))
                .unwrap_or(false)
            {
                self.intrinsic_size_constraint_count -= 1;
            }
            if self.get(handle).is_some_and(|n| style_is_fixed(&n.style)) {
                self.fixed_count -= 1;
            }
            self.mutation_gen += 1; // 측정 캐시 무효화 (ADR-169)
            if let Some(parent) = self.get(handle).and_then(|n| n.parent) {
                self.stamp_subtree_gen(parent); // ADR-268 — 옛 부모 체인
            }
            self.nodes[handle] = None;
            self.free_list.push(handle);
            if self.last_compute.is_some_and(|(root, _, _)| root == handle) {
                self.last_compute = None;
            }
        }
    }

    /// 전체 트리 초기화.
    pub fn clear(&mut self) {
        self.mutation_gen += 1; // 측정 캐시 무효화 (ADR-169)
        self.nodes.clear();
        self.free_list.clear();
        self.intrinsic_size_constraint_count = 0;
        self.fixed_count = 0;
        // handle 이 0 부터 재발급되므로 stale skip 방지 위해 무효화.
        self.last_compute = None;
    }

    /// ADR-268 — 결정적 카운트 `[solve_visits, intrinsic_measure_miss]`.
    pub fn counters(&self) -> [u32; 2] {
        [self.solve_visits, self.intrinsic_measure_miss]
    }

    /// ADR-268 — 결정적 카운트를 0 으로 (하니스가 조작 직전에 부른다).
    pub fn reset_counters(&mut self) {
        self.solve_visits = 0;
        self.intrinsic_measure_miss = 0;
    }

    /// strict 입력 모드 토글 (기본 false).
    ///
    /// true 면 `build_tree_batch` 가 `NodeStyle` / `BatchNodeInput` 에 없는 키를
    /// 조용히 버리지 않고 오류를 낸다. 하니스에서만 켠다.
    pub fn set_strict_input(&mut self, enabled: bool) {
        self.strict_input = enabled;
    }

    /// 현재 strict 입력 모드.
    pub fn strict_input(&self) -> bool {
        self.strict_input
    }

    /// 높이 확정 0 판정 토글 (기본 false — ADR-248 새 runtime 전용).
    pub fn set_definite_zero_height(&mut self, enabled: bool) {
        if self.definite_zero_height != enabled {
            self.definite_zero_height = enabled;
            self.mutation_gen += 1;
            self.viewport_gen = self.mutation_gen;
            self.last_compute = None;
        }
    }

    /// border 폭 snap 기준 device pixel ratio — 값이 바뀌면 다음 `compute_layout` 이 전 서브트리를
    /// 다시 푼다 (viewport 와 같은 환경 세대 — 측정 캐시도 무효).
    pub fn set_device_pixel_ratio(&mut self, dpr: Option<f32>) {
        let next = dpr.filter(|s| s.is_finite() && *s > 0.0);
        if self.device_pixel_ratio != next {
            self.device_pixel_ratio = next;
            self.mutation_gen += 1;
            self.viewport_gen = self.mutation_gen;
            self.last_compute = None;
        }
    }

    /// 현재 살아있는 노드 수.
    pub fn node_count(&self) -> usize {
        self.nodes.iter().filter(|n| n.is_some()).count()
    }

    // ── batch 트리 빌드 (taffy_bridge.rs build_tree_batch 대응) ──

    /// post-order(리프 먼저) JSON 배열을 파싱해 트리를 일괄 구축, handle 배열 반환.
    ///
    /// 입력 인덱스와 반환 handle 은 1:1 대응. 자식 인덱스가 이미 처리된 앞선
    /// 노드의 handle 로 치환된다(post-order 이므로 자식이 항상 부모보다 앞).
    ///
    /// # Errors
    /// JSON 파싱 실패 또는 자식 인덱스 범위 초과 시 `Err`. (taffy_bridge.rs 와
    /// 동일한 no-silent-drop 정책 — filter_map/unwrap 금지.)
    pub fn build_tree_batch(&mut self, nodes_json: &str) -> Result<Vec<usize>, String> {
        // strict 는 하니스·진단 전용 — 기본 경로가 지나는 것은 이 분기 하나다.
        if self.strict_input {
            let unknown: Vec<(usize, Vec<String>)> = collect_unknown_keys(nodes_json)?
                .into_iter()
                .filter_map(|(i, keys)| {
                    let rest: Vec<String> = keys
                        .into_iter()
                        .filter(|k| !TS_OWNED_INPUT_KEYS.contains(&k.as_str()))
                        .collect();
                    (!rest.is_empty()).then_some((i, rest))
                })
                .collect();
            if !unknown.is_empty() {
                let detail = unknown
                    .iter()
                    .take(8)
                    .map(|(i, keys)| format!("node {i}: {}", keys.join(", ")))
                    .collect::<Vec<_>>()
                    .join(" | ");
                return Err(format!(
                    "build_tree_batch: strict 입력 — 엔진이 읽지 않는 키를 가진 노드 {}개 ({detail})",
                    unknown.len()
                ));
            }
        }

        let inputs: Vec<BatchNodeInput> = serde_json::from_str(nodes_json)
            .map_err(|e| format!("build_tree_batch: parse error: {e}"))?;

        let mut handles: Vec<usize> = Vec::with_capacity(inputs.len());

        for (i, input) in inputs.into_iter().enumerate() {
            // 자식 인덱스 → 이미 발급된 handle 로 치환 (post-order 보장).
            let mut child_handles: Vec<usize> = Vec::with_capacity(input.children.len());
            for &child_idx in &input.children {
                if child_idx >= i {
                    return Err(format!(
                        "build_tree_batch: child index {child_idx} out of range at node {i} (post-order 위반)"
                    ));
                }
                child_handles.push(handles[child_idx]);
            }

            let handle = self.alloc_handle(TreeNode {
                style: Rc::new(input.style),
                children: child_handles.clone(),
                layout: NodeLayout::ZERO,
            inline_fragments: Vec::new(),
                dirty: true,
                subtree_dirty: !child_handles.is_empty(),
                parent: None,
                escaped_mt: block::MarginSet::ZERO,
                escaped_mb: block::MarginSet::ZERO,
                self_collapsing: false,
                intrinsic_w: None,
                intrinsic_content_w: None,
                fixed_fit: None,
                fixed_size: None,
                fixed_subtree: None,
                subtree_gen: 0,
                last_avail: None,
                last_solved: None,
                definite_h: None,
                last_definite_h: None,
                stretched: None,
                settled: None,
                pct_base_h: None,
                definite_consumer: None,
                masonry_lanes: None,
                masonry_cols: 0,
                grid_row_measure: None,
            });
            // 자식들의 parent 를 이 노드로 배선 (조상 dirty 전파 경로 확보).
            for &ch in &child_handles {
                if let Some(child) = self.get_mut(ch) {
                    child.parent = Some(handle);
                }
            }
            handles.push(handle);
        }

        Ok(handles)
    }

    // ── 레이아웃 계산 (단위 1: leaf-only 자기 크기 해결) ──

    /// `root` 를 뿌리로 트리 레이아웃 계산.
    ///
    /// **단위 1 (leaf-only)**: 각 노드를 자기 크기(width/height)만 해결한다.
    /// `root` 를 뿌리로 트리 레이아웃을 post-order solve.
    ///
    /// **단위 2 (post-order flex solve)**: 각 노드를 bottom-up 으로 방문 —
    /// (1) leaf 는 자기 크기(width/height, auto 는 0)만 해결, (2) flex 컨테이너는
    /// 자식을 먼저 solve 한 뒤 `flex.rs`(`flex_layout`) 로 배치하고 자식 bounding
    /// box 로 컨테이너 content 크기(width/height auto sentinel) 를 도출.
    ///
    /// 자식 좌표는 부모 content-box 기준 상대 좌표(taffy_bridge.rs 와 동일 — 부모
    /// origin 은 부모의 x/y, 자식 좌표는 부모 안 상대). `available_height < 0`
    /// sentinel 은 "부모 height:auto → 자식 합산으로 결정" 을 의미.
    ///
    /// block/grid dispatch 는 단위 3.
    ///
    /// **단위 4 (증분 dirty 추적)**: 증분 API(`update_style`/`set_children`/
    /// `mark_dirty`)가 변경 노드 + 조상 체인을 dirty 로 마킹한다(taffy 조상 전파
    /// 계약 이식). `solve_node` 는 서브트리에 dirty 가 하나도 없으면 저장된 layout
    /// 을 재사용하고 재귀를 생략 — dirty 서브트리만 재계산한다. 단, root-level
    /// available-space 가 직전 호출과 다르면 %/auto 크기가 stale 될 수 있어
    /// skip 을 전면 무효화(전체 재계산)한다.
    pub fn compute_layout(&mut self, root: usize, available_width: f32, available_height: f32) {
        if self.get(root).is_none() {
            return;
        }
        // 실측 last_compute 키에 viewport 도 넣으면 avail 이 같고 viewport 만 바뀔 때 (breakpoint
        // 전환 시 avail 도 같이 바뀌므로 드묾) 전체 재계산이 필요하다 — set_viewport 가
        // 값이 바뀔 때 last_compute 를 지워 같은 효과를 낸다.
        // available-space 가 직전과 다르면 증분 skip 무효화 (전 서브트리 강제 dirty).
        //
        // **Why 전 서브트리**: root 만 dirty 로 하면 root 재solve 시 clean 자식이
        // skip 되어 저장된(stale) layout 을 재사용한다. 하지만 available 이 바뀌면
        // 자식의 %/auto/상속 크기가 달라질 수 있으므로 clean 자식도 재계산해야 정확.
        // → root 서브트리 전체를 dirty 로 마킹해 skip 게이트를 전면 무효화한다.
        let avail_changed = self.last_compute != Some((root, available_width, available_height));
        if avail_changed {
            self.mark_subtree_dirty(root);
            self.last_compute = Some((root, available_width, available_height));
        }
        // min/max 크기의 intrinsic 키워드는 고정 길이가 아니라 자손의 intrinsic 크기다.
        // 길이 파서(resolve_dimension_opt)는 이 키워드를 None 으로 남기므로, 실제 solve 동안만
        // content 측정값을 px 제약으로 투영한다. 측정할 때는 자기 width/min/max 를 걷어
        // 명시 width(예: 20px)가 intrinsic 폭으로 잘못 보고되지 않게 한다.
        let intrinsic_size_constraints = if self.intrinsic_size_constraint_count > 0 {
            self.materialize_intrinsic_size_constraints(root, available_width)
        } else {
            Vec::new()
        };
        // r13l4 (ADR-923 P3) — root 의 auto 폭은 containing block(available_width) 을 채운 뒤 자기
        // min/max 로 clamp 한 값이 **used 폭**이고 (§10.3.3 + §10.4, max-then-min), 자식은 그 used
        // 폭 안에 배치된다. 종전엔 solve 뒤 `fixup_root_self_size` 가 root 상자만 clamp 해 자식은
        // clamp 전 폭으로 배치됐다 (Chrome root min-width:250 + max-width:100 → c.w 250 / 종전 300).
        // 비-root 는 부모 intake 가 used 폭을 넘기므로 (ADR-170 §1) root 만 여기서 같은 규칙을
        // 건다. % min/max 는 containing block(원래 available_width) 기준.
        let solve_w = {
            let style = self.get(root).map(|n| n.style.clone()).unwrap_or_default();
            let ctx_w = self.ctx_for(available_width);
            let has_w = resolve_dimension_opt(style.width.as_deref(), &ctx_w).is_some();
            if has_w || available_width <= 0.0 {
                available_width
            } else {
                clamp_width_to_constraints(&style, &ctx_w, available_width)
            }
        };
        self.leaf_absolute_cbs.clear();
        self.stretched_items.clear();
        self.settled_hits.clear();
        self.solve_node(root, solve_w, available_height);
        // flex/grid 분배 뒤 폭이 달라진 컨테이너만 확정 폭으로 높이 제약을 다시 잰다.
        // 폭과 무관한 leaf 스칼라는 TS 재측정 경로가 소유한다. 무조건 반복 solve 하지 않는다.
        if self.refresh_intrinsic_height_constraints(&intrinsic_size_constraints) {
            self.solve_node(root, solve_w, available_height);
        }
        self.settle_stretched_items();
        self.fixup_root_self_size(root, available_width, available_height);
        self.resettle_leaf_absolutes();
        if self.fixed_count > 0 {
            self.place_fixed_boxes(root);
        }
        for original in intrinsic_size_constraints {
            if let Some(node) = self.get_mut(original.handle) {
                let style = Rc::make_mut(&mut node.style);
                style.min_width = original.min_width;
                style.max_width = original.max_width;
                style.min_height = original.min_height;
                style.max_height = original.max_height;
                node.intrinsic_w = None;
                node.fixed_fit = None;
                node.fixed_size = None;
            }
        }
    }

    /// intrinsic 제약의 측정/복원은 공통 순회로 처리한다. 폭은 min/max-content,
    /// 높이는 해당 폭에서 auto block-size 를 측정하며 두 축의 측정 공식은 분리한다.
    fn materialize_intrinsic_size_constraints(
        &mut self,
        root: usize,
        available_width: f32,
    ) -> Vec<IntrinsicConstraintRestore> {
        let mut stack = vec![(root, false, available_width)];
        let mut restore = Vec::new();
        while let Some((handle, visited, containing_width)) = stack.pop() {
            if !visited {
                stack.push((handle, true, containing_width));
                if let Some(node) = self.get(handle) {
                    let ctx = self.ctx_for(containing_width);
                    let own_width = clamp_width_to_constraints(
                        &node.style,
                        &ctx,
                        resolve_dimension_opt(node.style.width.as_deref(), &ctx).unwrap_or(containing_width),
                    );
                    let child_width =
                        (own_width - axis_pad_border(&node.style, &ctx, true)).max(0.0);
                    for &child in node.children.iter().rev() {
                        stack.push((child, false, child_width));
                    }
                }
                continue;
            }
            let Some(node) = self.get(handle) else { continue };
            if !has_intrinsic_size_constraint(&node.style) {
                continue;
            }
            let mut original = IntrinsicConstraintRestore {
                handle,
                min_width: node.style.min_width.clone(),
                max_width: node.style.max_width.clone(),
                min_height: node.style.min_height.clone(),
                max_height: node.style.max_height.clone(),
                containing_width,
                measured_width: None,
            };
            let width_constrained = has_intrinsic_axis_constraint(&node.style, true);
            let height_constrained = has_intrinsic_axis_constraint(&node.style, false);
            let pad_border_w = axis_pad_border(&node.style, &self.ctx_for(containing_width), true);
            if width_constrained {
                let original_width = node.style.width.clone();
                if let Some(node) = self.get_mut(handle) {
                    let style = Rc::make_mut(&mut node.style);
                    style.width = None;
                    style.min_width = None;
                    style.max_width = None;
                    node.intrinsic_w = None;
                }
                let (min_content, max_content) = self.measure_intrinsic_width(handle).unwrap_or((0.0, 0.0));
                let min = min_content + pad_border_w;
                let max = max_content + pad_border_w;
                let fit = containing_width.clamp(min, max);
                if let Some(node) = self.get_mut(handle) {
                    let style = Rc::make_mut(&mut node.style);
                    style.width = original_width;
                    style.min_width = materialized_constraint(&original.min_width, min, max, fit);
                    style.max_width = materialized_constraint(&original.max_width, min, max, fit);
                    node.intrinsic_w = None;
                }
            }
            if height_constrained {
                let (width, min_height, max_height) = self.measure_height_constraints(&original, None);
                original.measured_width = Some(width);
                if let Some(node) = self.get_mut(handle) {
                    let style = Rc::make_mut(&mut node.style);
                    style.min_height = min_height;
                    style.max_height = max_height;
                }
            }
            restore.push(original);
        }
        restore
    }

    /// 블록 축 intrinsic 크기는 내용의 auto 높이다. 측정 동안 자기 height/min/max만 제거한다.
    /// TS leaf는 contentHeight, 컨테이너는 기존 block/flex/grid solve의 내용 높이를 쓴다.
    fn measure_intrinsic_height(
        &mut self, handle: usize, containing_width: f32, used_width: Option<f32>,
    ) -> (f32, f32) {
        let Some(node) = self.get(handle) else { return (0.0, 0.0) };
        let width = node.style.width.clone();
        let height = node.style.height.clone();
        let min_height = node.style.min_height.clone();
        let max_height = node.style.max_height.clone();
        self.with_measure_pass(handle, |tree| {
            if let Some(node) = tree.get_mut(handle) {
                let style = Rc::make_mut(&mut node.style);
                if let Some(used_width) = used_width {
                    style.width = Some(format!("{used_width}px"));
                }
                style.height = None;
                style.min_height = None;
                style.max_height = None;
            }
            tree.mark_subtree_dirty(handle);
            let measured = tree.solve_node(handle, containing_width, INDEFINITE_AVAIL);
            if let Some(node) = tree.get_mut(handle) {
                let style = Rc::make_mut(&mut node.style);
                style.width = width;
                style.height = height;
                style.min_height = min_height;
                style.max_height = max_height;
            }
            measured
        })
    }

    /// 블록 축 intrinsic 제약은 min/max/fit-content 모두 해당 폭에서의 auto border-box 높이다.
    /// 반환: (측정 폭, min-height, max-height)
    fn measure_height_constraints(
        &mut self, original: &IntrinsicConstraintRestore, used_width: Option<f32>,
    ) -> (f32, Option<String>, Option<String>) {
        let pad_border = self
            .get(original.handle)
            .map_or(0.0, |n| axis_pad_border(&n.style, &self.ctx_for(original.containing_width), false));
        let (width, content_height) =
            self.measure_intrinsic_height(original.handle, original.containing_width, used_width);
        let h = content_height + pad_border;
        (
            width,
            materialized_constraint(&original.min_height, h, h, h),
            materialized_constraint(&original.max_height, h, h, h),
        )
    }

    fn refresh_intrinsic_height_constraints(&mut self, originals: &[IntrinsicConstraintRestore]) -> bool {
        let mut changed = false;
        // postorder: 자손 제약을 먼저 갱신해야 부모의 내용 높이가 정확하다.
        for original in originals {
            let Some(measured_width) = original.measured_width else { continue };
            let Some(node) = self.get(original.handle) else { continue };
            if node.children.is_empty()
                || (!node.subtree_dirty && (node.layout.width - measured_width).abs() <= 0.5)
            {
                continue;
            }
            let used_width = node.layout.width;
            let (_, min, max) = self.measure_height_constraints(original, Some(used_width));
            if let Some(node) = self.get_mut(original.handle) {
                if node.style.min_height == min && node.style.max_height == max {
                    continue;
                }
                let style = Rc::make_mut(&mut node.style);
                style.min_height = min;
                style.max_height = max;
            }
            self.propagate_dirty(original.handle);
            changed = true;
        }
        changed
    }

    /// E5: root 자기 크기 결함군 정정 (ADR-156 Phase 5).
    ///
    /// solve_block/flex/grid 는 auto 크기를 **content bounding box**(shrink-to-fit, pad_border
    /// 제외)로 반환한다. 중첩 노드는 부모의 배치 커널이 stretch/clamp 하지만 **root 는 부모가
    /// 없어** 그 shrink-to-fit 이 그대로 최종 크기가 된다. CSS 는 block-level root 를 containing
    /// block(availW)으로 fill 하고, auto 높이에 pad_border 를 더하며, 자기 min/max 로 clamp 한다.
    ///
    /// 폭: explicit 은 유지, auto 는 availW fill + min/max clamp (r13l4 이후 `compute_layout` 이 solve
    /// **전**에 같은 clamp 를 걸어 자식도 used 폭 기준 — 여기서는 idempotent 재적용). 높이: auto 는
    /// content + pad_border, min/max clamp 는 **명시 높이에도** 적용 (r12 과제 5 · §10.7). 라이브
    /// root(body) 는 Builder 가 authored height 를 걷어내고 viewport `minHeight` 를 주입한다
    /// (당시 `fullTreeLayout.ts` Step 1.5, 2026-10-05 삭제 — Preview 도 `minHeight:100vh`) → 처음부터 `!has_h` + min-height
    /// clamp 경로였고, 수리 26 (clamp 를 has_h 밖으로) 으로 body 동작은 바뀌지 않는다 (r13l1).
    fn fixup_root_self_size(&mut self, root: usize, avail_w: f32, avail_h: f32) {
        let style = self.get(root).map(|n| n.style.clone()).unwrap_or_default();
        let ctx_w = self.ctx_for(avail_w);
        let ctx_h = self.ctx_for(avail_h);
        let has_w = resolve_dimension_opt(style.width.as_deref(), &ctx_w).is_some();
        let has_h = resolve_dimension_opt(style.height.as_deref(), &ctx_h).is_some();
        // 컨테이너 자신의 세로 pad_border (auto 높이 = content + pad_border, border-box).
        let own_pb_v = axis_pad_border(&style, &ctx_w, false);

        let mut layout = self.get(root).map(|n| n.layout).unwrap_or(NodeLayout::ZERO);

        // ① auto width → availW fill (block-level root). explicit 폭은 유지.
        if !has_w && avail_w > 0.0 {
            layout.width = avail_w;
            // min/max width clamp (자기 크기 — CSS §10.4).
            // r12m2 sweep — §10.4: max 먼저, 그 다음 min (min > max 면 min 우선).
            if let Some(mx) = resolve_dimension_opt(style.max_width.as_deref(), &ctx_w) {
                layout.width = layout.width.min(mx);
            }
            if let Some(mn) = resolve_dimension_opt(style.min_width.as_deref(), &ctx_w) {
                layout.width = layout.width.max(mn);
            }
        }

        // ② auto height → content + pad_border. 이어서 자기 min/max clamp 는 **명시 높이에도**
        //    적용 (§10.7 은 computed height 가 무엇이든 min/max 를 건다 — r12 과제 5: root
        //    `height:0 + min-height:10` Chrome 10 / 종전 has_h 분기가 clamp 를 건너뛰어 0.
        //    명시 높이 > 0 인 비-root 는 solve_node :1512~ 가 같은 clamp 를 이미 한다). 라이브
        //    root(body) 는 height 미명시 + viewport minHeight 주입 (당시 `fullTreeLayout.ts`) 이라 종전부터
        //    `!has_h` clamp 경로 — 이 이동으로 동작 불변 (r13l1).
        if !has_h {
            layout.height += own_pb_v;
        }
        {
            // r12m2 sweep — §10.7: max 먼저, 그 다음 min (Chrome root min-height:30 + max-height:10
            // → 30 / 종전 10).
            if let Some(mx) = resolve_dimension_opt(style.max_height.as_deref(), &ctx_h) {
                layout.height = layout.height.min(mx);
            }
            if let Some(mn) = resolve_dimension_opt(style.min_height.as_deref(), &ctx_h) {
                layout.height = layout.height.max(mn);
            }
        }

        if let Some(n) = self.get_mut(root) {
            n.layout = layout;
        }
    }

    /// 트랙 intrinsic 측정용 자식 기여값 — 자식 **자신의** min/max 로 clamp.
    ///
    /// CSS-GRID-1 §12.5: `auto` 트랙 크기는 자식의 content 크기가 아니라 min/max 로 clamp 된
    /// **기여값(contribution)** 의 최댓값이다. `solve_node` 는 노드 자신의 min/max 를 적용하지
    /// 않는다 — flex item 은 `flex.rs` 가 프로토콜 off 10/12 로 따로 처리하고, root 는
    /// `fixup_root_self_size` 가 처리하므로 그 두 경로만 덮여 있었다. 그래서 grid auto 트랙
    /// 측정에서는 콘텐츠가 없고 `min-height` 만 선언한 자식이 0 으로 측정되어 트랙 전체를
    /// 무너뜨렸다 — Frame 프리셋의 header/navigation 밴드가 캔버스에서 사라지던 원인
    /// (2026-07-26 실측: 같은 자리에 `height` 를 주면 60, `minHeight` 는 0).
    ///
    /// 여기서만 clamp 하고 `solve_node` 는 건드리지 않는다. 트랙 크기 산정은 CSS 가 기여값을
    /// 따로 정의하는 지점이라 국소 적용이 맞고, `solve_node` 전역 변경은 flex/block 경로와
    /// 이중 적용될 위험이 있다.
    fn track_contribution(
        &self,
        child: usize,
        width: f32,
        height: f32,
        avail_w: f32,
        avail_h: f32,
    ) -> (f32, f32) {
        let Some(node) = self.get(child) else {
            return (width, height);
        };
        let ctx_w = self.ctx_for(avail_w);
        let ctx_h = self.ctx_for(avail_h);
        let style = &node.style;
        let mut w = width;
        let mut h = height;
        // r12m2 sweep — max 먼저, 그 다음 min (§10.4/§10.7; Chrome grid item min-height:30 +
        // max-height:10 → 트랙 30 / 종전 10).
        if let Some(mx) = resolve_dimension_opt(style.max_width.as_deref(), &ctx_w) {
            w = w.min(mx);
        }
        if let Some(mn) = resolve_dimension_opt(style.min_width.as_deref(), &ctx_w) {
            w = w.max(mn);
        }
        if let Some(mx) = resolve_dimension_opt(style.max_height.as_deref(), &ctx_h) {
            h = h.min(mx);
        }
        if let Some(mn) = resolve_dimension_opt(style.min_height.as_deref(), &ctx_h) {
            h = h.max(mn);
        }
        (w, h)
    }

    /// 아이템의 **최소 기여**에 CSS-GRID-1 §6.6 자동 최소 크기 clamp 를 적용한다.
    ///
    /// §12.5 의 minimum contribution 정의가 두 갈래다:
    /// - 선호 크기가 **확정**(`width:90px`) → 최소 기여 = min-content 기여 = 그 크기. clamp 없음.
    /// - 선호 크기가 **`auto` 처럼 동작**(auto / % / fit-content 등) → 최소 기여 = *used
    ///   minimum size*. 명시 `min-*` 이 있으면 그 값이고, 없으면 자동 최소 크기이며 이때만
    ///   §6.6 이 "고정 max 트랙만 span 하면 그 상한으로 clamp" 를 건다.
    ///
    /// Chrome 실측(트랙 `minmax(auto,20px)`, 내용 min 40)이 네 줄로 갈라 준다:
    /// `width:auto`→20 · `width:90px`→**90** · `min-width:70px`→**70** · `width:50%`→20.
    /// 세로도 같다 — `minmax(auto,40px)` 행에서 `height:60px` 자식은 **60**.
    /// 명시 `min-*` 은 뒤이어 도는 `track_contribution` 의 `max(min)` 이 되살리므로,
    /// 여기서는 clamp 를 걸어도 결과가 같다 (실측 70 = max(clamp 20, min-width 70)).
    fn clamp_auto_min_contribution(
        &self,
        child: usize,
        raw_min: f32,
        fixed_max: Option<f32>,
        horizontal: bool,
    ) -> f32 {
        let Some(limit) = fixed_max else {
            return raw_min;
        };
        let Some(node) = self.get(child) else {
            return raw_min;
        };
        let pref = if horizontal {
            node.style.width.as_deref()
        } else {
            node.style.height.as_deref()
        };
        if preferred_size_behaves_as_auto(pref) {
            raw_min.min(limit)
        } else {
            raw_min
        }
    }

    /// grid 아이템의 **행 최소 기여** (margin-box). 선호 높이가 `auto` 처럼 동작하면 최소 기여는 *used
    /// minimum size* 다 (CSS-GRID-1 §12.5) — 명시 `min-height` 가 있으면 내용이 아니라 그 값이라, 고정
    /// 높이 grid 의 `auto` 행은 내용보다 낮아질 수 있다 (Chrome: 높이 120 grid 안 min-height 40 · 내용 53
    /// 세 줄 → 40 씩). `outer` = 내용 기여 (margin 포함).
    fn row_minimum_contribution(&self, child: usize, outer: f32, area_w: f32, area_h: f32) -> f32 {
        let Some(node) = self.get(child) else {
            return outer;
        };
        if !preferred_size_behaves_as_auto(node.style.height.as_deref()) {
            return outer;
        }
        match resolve_dimension_opt(node.style.min_height.as_deref(), &self.ctx_for(area_h)) {
            Some(min) => (min + self.child_block_margin(child, area_w)).min(outer),
            // 자동 최소 크기는 scroll container 에서 0 이다 (CSS-GRID-1 §6.6) — padding · border · margin 만
            // 남는다. 낮은 행을 받은 GridListItem 의 두 줄 (말줄임이라 `overflow: hidden`) 이 그 높이를 나눈다.
            None if is_scroll_container(&node.style) => {
                (axis_pad_border(&node.style, &self.ctx_for(area_w), false)
                    + self.child_block_margin(child, area_w))
                .min(outer)
            }
            None => outer,
        }
    }

    /// grid 아이템의 **열 최소 기여** (margin-box) — `row_minimum_contribution` 의 인라인 축 짝. min 자리가
    /// `auto` 인 트랙 (`auto` · `fr` · `fit-content()`) 의 base 다: 선호 폭이 `auto` 처럼 동작하면 명시
    /// `min-width`, 없으면 자동 최소 크기 (scroll container 는 padding · border 만). `outer` = min-content
    /// 기여 (margin 포함 · 아이템 clamp 반영).
    ///
    /// **Why (2026-12-31)**: 휴대폰 폭 앱 헤더 (`1fr auto 1fr`, 양 끝 `min-width: 0`) 가 Canvas 에서만 내용
    /// 폭까지 벌어져 126 / 200 이었다 (Chrome 163 / 163) — parity `gridColumnMinimum`.
    fn col_minimum_contribution(&self, child: usize, outer: f32, container_w: f32) -> f32 {
        let Some(node) = self.get(child) else {
            return outer;
        };
        let style = &node.style;
        if !preferred_size_behaves_as_auto(style.width.as_deref()) {
            return outer;
        }
        // `%` margin · padding 은 구하는 크기 자신이 기준이라 0 이다 (`col_contribution` 과 같다).
        let zero = self.ctx_for(0.0);
        let margin = resolve_signed(style.margin_left.as_deref(), &zero)
            + resolve_signed(style.margin_right.as_deref(), &zero);
        let edges = axis_pad_border(style, &zero, true);
        match resolve_dimension_opt(style.min_width.as_deref(), &self.ctx_for(container_w.max(0.0))) {
            // (border-box 라 padding + border 가 바닥이다.)
            Some(min) => (min.max(edges) + margin).min(outer),
            None if is_scroll_container(style) => (edges + margin).min(outer),
            None => outer,
        }
    }

    /// 자식의 **인라인 축** content 기여 `(min-content, max-content)`.
    ///
    /// CSS-GRID-1 §12.5 의 트랙 기여값이다. 두 값이 갈려야 `auto` 트랙이 base(min-content)
    /// ↔ 상한(max-content) 사이에서 움직인다 — 실측 `auto auto` / 컨테이너 150 에서
    /// 트랙이 75·75 가 되는 것은 base 40 에 여유 35 씩이 §12.6 으로 붙기 때문이다.
    ///
    /// grid 서브트리는 `measure_intrinsic_width` 가 `None` 이라(ADR-169 이연) 기존
    /// "컨테이너 크기로 solve" 근사로 떨어지고, 그때는 min·max 를 같은 값으로 둔다 —
    /// `(v, v)` 는 base == 상한이라 종전 동작(측정값에 고정)과 정확히 같다. 컨테이너 크기로 푼
    /// 서브트리를 셀 크기 solve 가 다시 쓰는지는 증분 skip 의 available 키가 가른다 (`solve_grid`).
    fn col_contribution(
        &mut self,
        c: usize,
        container_w: f32,
        container_h: f32,
        fixed_max: Option<f32>,
    ) -> (f32, f32) {
        // §12.5 의 기여는 **outer size(margin-box)** 다 (ADR-170 군집 H). border-box
        // 측정값에 가로 margin 을 더한다 — item min/max clamp(track_contribution) 는
        // border-box 대상이라 margin 은 clamp **뒤**에 더한다. 실측 `auto auto`/300 +
        // `marginLeft:10px` 자식: Chrome 트랙 175(기여 80 + §12.8 95) / 종전 엔진 170
        // (기여 70) — Δ = margin/2 이 §12.8 균등 분배로 두 트랙에 갈라져 나타난다.
        let m_h = {
            let ctx = self.ctx_for(container_w.max(0.0));
            let resolve_margin = |v: Option<&str>| -> f32 {
                match v.map(str::trim) {
                    // `%` margin 은 intrinsic 기여에서 0 — 기준이 지금 구하는 크기
                    // 자신이라 순환이다 (§5.1 순환 백분율과 같은 규칙). auto 도 0.
                    Some(t) if t.ends_with('%') => 0.0,
                    _ => resolve_signed(v, &ctx),
                }
            };
            self.get(c)
                .map(|n| {
                    resolve_margin(n.style.margin_left.as_deref())
                        + resolve_margin(n.style.margin_right.as_deref())
                })
                .unwrap_or(0.0)
        };
        // **auto · intrinsic 키워드 폭 자식의 측정/solve 반환은 content-box** 다 (컨테이너 `solve_*`
        // · leaf 스칼라 경로 공통 계약) — 기여는 border-box 라 자식 pad/border 를 여기서 더한다. 명시
        // 크기 (px/%) 는 border-box 로 돌아오므로 더하지 않는다. 종전엔 leaf 가 border-box 를 보고해
        // 우연히 맞았고 padded **컨테이너** 는 padding 만큼 트랙이 모자랐다 (실측 50 / 70).
        let pb_h = self.child_auto_inline_pad_border(c, container_w);
        // `%` 폭은 측정 (센티넬 available) 에서 auto 로 풀려 content-box 로 돌아온다 — 순환 백분율
        // (CSS-SIZING-3 §5.2.1c). 확정 폭으로 풀리는 `container_w` 로 판정하면 pad/border 가 기여에서 빠진다
        // (실측 fit-content grid `auto 1fr` + `width:100%` padding 12 · border 2 필드 상자: Chrome 208 / 180).
        let measured_pb_h = if pb_h == 0.0 {
            self.child_percent_inline_pad_border(c)
        } else {
            pb_h
        };
        if let Some((mn, mx)) = self.measure_intrinsic_width(c) {
            let pb_h = measured_pb_h;
            let mn = self.clamp_auto_min_contribution(c, mn + pb_h, fixed_max, true);
            let (mn, _) = self.track_contribution(c, mn, 0.0, container_w, container_h);
            let (mx, _) = self.track_contribution(c, mx + pb_h, 0.0, container_w, container_h);
            return ((mn + m_h).min(mx + m_h), mx + m_h);
        }
        let (cw, ch) = self.solve_node(c, container_w, container_h);
        let (cw, _) = self.track_contribution(c, cw + pb_h, ch, container_w, container_h);
        (cw + m_h, cw + m_h)
    }

    /// 자식의 세로 margin 합 (`%` 는 `area_w` 기준 · auto 는 0). grid 행 기여를 margin-box 로
    /// 올릴 때 쓴다 — 열이 먼저 확정되므로 인라인 축 (`col_contribution`) 과 달리 순환이 아니다.
    fn child_block_margin(&self, c: usize, area_w: f32) -> f32 {
        let Some(n) = self.get(c) else { return 0.0 };
        let ctx = self.ctx_for(area_w.max(0.0));
        resolve_signed(n.style.margin_top.as_deref(), &ctx)
            + resolve_signed(n.style.margin_bottom.as_deref(), &ctx)
    }

    /// 자식의 블록 축이 auto 또는 intrinsic 키워드이면 상하 pad+border 합, 아니면 0.
    /// 두 경우 모두 solve 반환은 content-box이므로 행 기여는 border-box로 올린다 (인라인 축 대칭).
    /// grid item `c` 의 행 기여 측정 (`grid_row_measure`) 을 그대로 쓸 수 있으면 그 반환값.
    ///
    /// 조건: 본 배치 (측정 pass 아님) · 서브트리와 viewport 가 기록 뒤로 그대로 · 같은 available ·
    /// 서브트리에 dirty 없음 · 직전 solve 결과가 살아 있음 (숨김 처리는 `last_solved` 를 지운다).
    fn grid_row_measure_hit(&self, c: usize, area_w: f32, container_h: f32) -> Option<(f32, f32)> {
        if self.measure_depth != 0 {
            return None;
        }
        let node = self.get(c)?;
        let (gen, w, h, cw, ch) = node.grid_row_measure?;
        (gen == node.subtree_gen.max(self.viewport_gen)
            && w == area_w
            && h == container_h
            && node.last_solved.is_some()
            && !self.subtree_has_dirty(c))
        .then_some((cw, ch))
    }

    /// grid item 의 결과가 area 높이에 달렸는가: 자기 블록 크기의 `%`, 또는 높이가 auto 일 때 자손의 `%`
    /// (auto 상자는 받은 available 을 자손에게 내린다).
    fn reads_area_height(&mut self, c: usize) -> bool {
        let Some(n) = self.get(c) else { return false };
        style_has_pct_block_size(&n.style)
            || (preferred_size_behaves_as_auto(n.style.height.as_deref())
                && self.definite_consumer_flags(c).0)
    }

    fn child_auto_block_pad_border(&self, c: usize, container_w: f32, container_h: f32) -> f32 {
        let Some(n) = self.get(c) else { return 0.0 };
        let h = n.style.height.as_deref();
        let is_auto = resolve_dimension_opt(h, &self.ctx_for(container_h)).is_none();
        if is_auto {
            axis_pad_border(&n.style, &self.ctx_for(container_w.max(0.0)), false)
        } else {
            0.0
        }
    }

    /// 자식의 **인라인 축이 auto 또는 intrinsic 키워드** (미설정/auto/min·max·fit-content — `%`·px
    /// 아님) 이면 그 pad+border 합, 아니면 0. content-box 반환을 border-box **기여**로 올릴 때 쓴다.
    ///
    /// `%` padding 은 **0** — intrinsic 기여에서 백분율은 기준이 지금 구하는 크기 자신이라
    /// 순환이다 (`col_contribution` 의 `%` margin 과 같은 규칙, CSS-SIZING-3 §5.2.1). 재진입
    /// pass 에서 확정 폭으로 풀면 auto 트랙이 부풀어 Chrome 과 갈린다 (실측 shrink-to-fit grid
    /// + `paddingLeft:10%` 자식: Chrome 120 / 확정 기준 132).
    fn child_auto_inline_pad_border(&self, c: usize, container_w: f32) -> f32 {
        let Some(n) = self.get(c) else { return 0.0 };
        let ctx = self.ctx_for(container_w.max(0.0));
        let w = n.style.width.as_deref();
        // intrinsic 키워드 (min/max/fit-content) 도 auto 와 같이 content-box 로 보고된다 (2026-09-18
        // 박스 계약) — `resolve_dimension_opt` 가 키워드를 None 으로 돌려주므로 그대로 auto 취급.
        let is_auto = resolve_dimension_opt(w, &ctx).is_none();
        if is_auto {
            axis_pad_border(&n.style, &self.ctx_for(0.0), true)
        } else {
            0.0
        }
    }

    /// 자식 폭이 `%` 단독이면 그 pad+border 합 (`%` padding 은 0 — 위와 같은 순환), 아니면 0.
    fn child_percent_inline_pad_border(&self, c: usize) -> f32 {
        self.get(c)
            .filter(|n| {
                n.style
                    .width
                    .as_deref()
                    .and_then(|w| w.trim().strip_suffix('%'))
                    .is_some_and(|w| w.trim().parse::<f32>().is_ok())
            })
            .map(|n| axis_pad_border(&n.style, &self.ctx_for(0.0), true))
            .unwrap_or(0.0)
    }

    /// 서브트리(`handle` 포함)에 dirty 노드가 하나라도 있으면 true.
    ///
    /// 자손 요약 플래그로 판정하므로 clean subtree를 재귀 순회하지 않는다.
    /// dirty 노드가 하나라도 있으면 정확성을 위해 해당 노드부터 전체 재solve
    /// (자식 available 이 부모 재배치로 바뀔 수 있으므로).
    #[inline]
    fn subtree_has_dirty(&self, handle: usize) -> bool {
        #[cfg(test)]
        self.skip_walk_visits
            .set(self.skip_walk_visits.get().saturating_add(1));
        let Some(node) = self.get(handle) else {
            return false;
        };
        node.dirty || node.subtree_dirty
    }

    /// display:none 서브트리(`handle` 포함) 전체를 zero layout + clean 처리.
    ///
    /// none 자식은 solve 재귀에서 제외되므로, dirty 를 남기면 부모의
    /// `subtree_has_dirty` skip 게이트가 영구 무력화된다 — 자손까지 함께 정리.
    fn zero_subtree_layout(&mut self, handle: usize) {
        let children = match self.get(handle) {
            Some(n) => n.children.clone(),
            None => return,
        };
        if let Some(n) = self.get_mut(handle) {
            n.layout = NodeLayout { x: 0.0, y: 0.0, width: 0.0, height: 0.0, baseline: BASELINE_NONE };
            // 표시 중 계산한 반환값은 zero layout과 한 쌍이 아니다. 재표시 때 clean 자손을
            // skip하면 부모 크기만 복원되고 내부 좌표는 모두 0에 남는다.
            n.inline_fragments.clear();
            n.last_solved = None;
            n.last_avail = None;
            n.last_definite_h = None;
            n.fixed_size = None;
            n.grid_row_measure = None;
            n.dirty = false;
            n.subtree_dirty = false;
        }
        for c in children {
            self.zero_subtree_layout(c);
        }
    }

    /// 서브트리(`handle` 포함) 전체를 dirty 로 마킹.
    ///
    /// available-space 변경 시 skip 게이트를 전면 무효화하는 데 사용. 조상 전파와
    /// 달리 하향(자손 방향) 마킹이다.
    fn mark_subtree_dirty(&mut self, handle: usize) {
        let children = match self.get(handle) {
            Some(node) => {
                // 이미 서브트리 전체가 dirty 라면 재하향 불필요 (동일 avail 반복 호출 절감).
                node.children.clone()
            }
            None => return,
        };
        if let Some(node) = self.get_mut(handle) {
            node.dirty = true;
            node.subtree_dirty = !children.is_empty();
        }
        for c in children {
            self.mark_subtree_dirty(c);
        }
    }

    /// ADR-206 — 서브트리 (자손만) 에 definite 높이를 **소비**하는 노드가 있는가.
    ///
    /// 반환 `(pct, nested)`: `pct` = `%` 블록 크기 (height/min-height/max-height/flex-basis) 자손 존재 ·
    /// `nested` = 그에 더해 자식을 가진 flex/grid 컨테이너 자손 존재 (그 컨테이너의 cross/main 확정이
    /// 손자 stretch 를 바꾼다). post-kernel 재-solve 의 게이트 — 소비자 없는 item 을 다시 풀면
    /// 결과가 같은데 solve 만 는다 (중첩 깊이에 2^d, ADR-169 G4 재발). `mutation_gen` 캐시라 O(1).
    fn definite_consumer_flags(&mut self, handle: usize) -> (bool, bool) {
        if let Some((g, pct, nested)) = self.get(handle).and_then(|n| n.definite_consumer) {
            if g == self.mutation_gen {
                return (pct, nested);
            }
        }
        let children = self.get(handle).map(|n| n.children.clone()).unwrap_or_default();
        let mut pct = false;
        let mut nested = false;
        for c in children {
            if let Some(cn) = self.get(c) {
                if style_has_pct_block_size(&cn.style) {
                    pct = true;
                }
                if !cn.children.is_empty()
                    && matches!(
                        classify_container_display(cn.style.display.as_deref()),
                        ContainerDisplay::Flex | ContainerDisplay::Grid
                    )
                {
                    nested = true;
                }
            }
            let (cp, cn_) = self.definite_consumer_flags(c);
            pct |= cp;
            nested |= cn_;
        }
        let nested = nested || pct;
        let gen = self.mutation_gen;
        if let Some(n) = self.get_mut(handle) {
            n.definite_consumer = Some((gen, pct, nested));
        }
        (pct, nested)
    }

    /// 늘어난 row item 의 내용을 used 상자 (border-box) 에 다시 배치한다. 상자 자체는 부르는 쪽이 정한다.
    fn solve_stretched(&mut self, c: usize, used_w: f32, used_h: f32, avail_h: f32) {
        self.mark_subtree_dirty(c);
        // 재배치도 같은 used border-box 폭을 보존한다.
        let saved_width = self.get(c).and_then(|n| n.style.width.clone());
        if let Some(n) = self.get_mut(c) {
            Rc::make_mut(&mut n.style).width = Some(format!("{used_w}px"));
        }
        self.solve_node_definite(c, used_w, avail_h, Some(used_h));
        if let Some(n) = self.get_mut(c) {
            Rc::make_mut(&mut n.style).width = saved_width;
        }
    }

    /// 높이가 auto 인 row 에서 늘어난 item 들을 바깥부터 한 번씩 그 높이로 다시 배치한다. 안쪽 item 은
    /// 바깥을 풀 때 새로 적히거나 (다시 풀렸다) 지워지므로 (높이를 바로 받았다), 뒤에서부터 꺼내면
    /// 바깥이 먼저이고 남은 옛 항목은 비어 있다.
    fn settle_stretched_items(&mut self) {
        for c in std::mem::take(&mut self.settled_hits) {
            let Some(n) = self.get(c) else { continue };
            // (다른 상자로 늘어난 것은 아래에서 다시 놓인다.)
            if !matches!(n.settled, Some((_, false))) || n.stretched.is_some() {
                continue;
            }
            let (Some((w, h)), definite_h, placed) = (n.last_avail, n.last_definite_h, n.layout) else {
                continue;
            };
            self.mark_subtree_dirty(c);
            self.solve_node_definite(c, w, h, definite_h);
            if let Some(n) = self.get_mut(c) {
                n.layout = placed;
            }
        }
        while let Some(c) = self.stretched_items.pop() {
            let Some((w, h, avail_h)) = self.get_mut(c).and_then(|n| n.stretched.take()) else {
                continue;
            };
            let before = self
                .get(c)
                .map(|n| (n.layout, n.last_solved, n.last_avail, n.last_definite_h));
            self.solve_stretched(c, w, h, avail_h);
            if let (Some(n), Some((placed, solved, avail, definite_h))) = (self.get_mut(c), before) {
                n.layout = placed;
                n.last_solved = solved;
                n.last_avail = avail;
                n.last_definite_h = definite_h;
                n.settled = Some(((w, h, avail_h), true));
            }
        }
    }

    /// `container_places_children_by_block_size` 에 더해, column flex 의 늘어나는 자식 (`flex-grow`) 과
    /// 세로 auto margin 도 자기 블록 크기로 배치된다 (남는 높이를 나눈다).
    fn places_children_by_block_size(&self, handle: usize) -> bool {
        let Some(n) = self.get(handle) else { return false };
        container_places_children_by_block_size(&n.style)
            || (classify_container_display(n.style.display.as_deref()) == ContainerDisplay::Flex
                && parse_flex_direction(n.style.flex_direction.as_deref()) != flex::DIR_ROW
                && n.children
                    .iter()
                    .any(|&c| {
                        self.get(c).is_some_and(|k| {
                            k.style.flex_grow.is_some_and(|g| g > 0.0)
                                || is_auto_margin(k.style.margin_top.as_deref())
                                || is_auto_margin(k.style.margin_bottom.as_deref())
                        })
                    }))
    }

    /// `definite_h` 를 넣고 한 번 풀고 반드시 비운다 — 소비되지 않은 입력이 다음 호출에 새지 않게.
    fn solve_node_definite(&mut self, c: usize, sw: f32, sh: f32, definite_h: Option<f32>) -> (f32, f32) {
        if let Some(n) = self.get_mut(c) {
            n.definite_h = definite_h;
        }
        let r = self.solve_node(c, sw, sh);
        if let Some(n) = self.get_mut(c) {
            n.definite_h = None;
        }
        r
    }

    // ── intrinsic 측정 패스 (ADR-169 Phase 1) ──

    /// 서브트리의 `(dirty, subtree_dirty, layout, last_avail, last_solved)` 를
    /// 수집 — 측정 패스 전후 원상 복구용.
    fn snapshot_subtree(&self, handle: usize, out: &mut Vec<SubtreeSnap>) {
        let Some(node) = self.get(handle) else { return };
        out.push((
            handle,
            node.dirty,
            node.subtree_dirty,
            node.layout,
            node.last_avail,
            node.last_solved,
            node.last_definite_h,
            node.inline_fragments.clone(),
        ));
        for c in node.children.clone() {
            self.snapshot_subtree(c, &mut *out);
        }
    }

    /// `snapshot_subtree` 결과를 되돌린다.
    ///
    /// `last_avail` 도 함께 되돌린다 — 측정 pass 는 센티넬 available 로 돌므로
    /// 그 값이 남으면 skip 게이트의 키가 측정값으로 오염된다 (복구 대상은
    /// layout·dirty·available 3종이 한 묶음).
    fn restore_subtree(&mut self, snap: Vec<SubtreeSnap>) {
        for (h, dirty, subtree_dirty, layout, last_avail, last_solved, last_definite_h, fragments) in snap {
            if let Some(node) = self.get_mut(h) {
                node.inline_fragments = fragments;
                node.dirty = dirty;
                node.subtree_dirty = subtree_dirty;
                node.layout = layout;
                node.last_avail = last_avail;
                node.last_solved = last_solved;
                node.last_definite_h = last_definite_h;
            }
        }
    }

    /// 측정 전용 가상 solve 의 공통 틀 — 서브트리 layout 을 스냅샷하고 trace 를 측정 구간으로
    /// 태그한 뒤 `f` 를 돌리고 원상 복구한다. 측정이 본 배치 캐시를 오염시키지 않는 계약이다.
    fn with_measure_pass<R>(&mut self, handle: usize, f: impl FnOnce(&mut Self) -> R) -> R {
        let mut snap = Vec::new();
        self.snapshot_subtree(handle, &mut snap);
        if let Some(sink) = self.trace.as_mut() {
            sink.enter_measure();
        }
        self.measure_depth += 1;
        let result = f(self);
        self.measure_depth -= 1;
        self.restore_subtree(snap);
        if let Some(sink) = self.trace.as_mut() {
            sink.exit_measure();
        }
        result
    }

    /// 노드의 폭 축 intrinsic `(min_content, max_content)` 측정 — 값은 auto 폭 solve 의 반환이라
    /// **content-box** (자기 pad/border 는 소비처가 더한다).
    ///
    /// 동일 `solve_node` 를 **측정 모드 available 로 재실행**한다 — Taffy/Yoga/Blink 가
    /// 공유하는 형태다. 컨테이너는 기존 집계 경로를 그대로 쓰고, 모드 분기는
    /// `resolve_leaf_intrinsic_width` 한 곳에만 있다.
    ///
    /// **부작용 없음이 계약**: solve 는 서브트리의 `layout`/`dirty` 를 건드리므로
    /// 측정 전 스냅샷을 떠 끝나면 원상 복구한다. 복구하지 않고 `mark_subtree_dirty` 로
    /// 갈음하면 **자손 측정 캐시까지 함께 날아가** 중첩 깊이에 지수적이 된다 (R1/G4).
    /// 측정 pass 가 서브트리를 clean 으로 남겨 이후 solve 가 증분 skip 하는 오염
    /// (grid 측정 pass 선례) 도 이 복구로 함께 차단된다.
    ///
    /// **grid 서브트리도 대상**이다 (2026-07-28 — ADR-169 이 이연했던 축). `solve_grid` 가
    /// 측정 센티넬을 받으면 트랙을 available 분배 대신 **자식 기여**로 세우므로
    /// (§12.5–§12.7.1), 음수 available 에서 `fr_size = 0` 으로 붕괴하던 경로가 없다.
    /// 반환이 `None` 인 경우는 이제 없다 — 시그니처는 호출부 폴백 계약 때문에 유지한다.
    fn measure_intrinsic_width(&mut self, handle: usize) -> Option<(f32, f32)> {
        let gen = self.mutation_gen;
        if let Some((g, min_w, max_w)) = self.get(handle).and_then(|n| n.intrinsic_w) {
            if g == gen {
                // ADR-183 #5 — HIT. "부모는 맞고 자손만 틀림" 서명의 판별점이다:
                // 세대가 안 바뀌면 스타일이 바뀌어도 옛 측정값이 그대로 소비된다.
                if self.trace.is_some() {
                    self.trace_push(handle, || TraceEvent::IntrinsicMeasure {
                        hit: true,
                        generation: g,
                        min: min_w,
                        max: max_w,
                    });
                }
                return Some((min_w, max_w));
            }
        }
        let result = self.solve_min_max_content(handle);
        if let Some(node) = self.get_mut(handle) {
            node.intrinsic_w = Some((gen, result.0, result.1));
        }
        // MISS — 재측정이 실제로 돌았다. `generation` 이 직전 HIT 과 다르면 그 사이
        // mutation 이 있었다는 뜻이고, 같은 세대에서 MISS 가 반복되면 캐시가 안 잡히는 것.
        if self.trace.is_some() {
            self.trace_push(handle, || TraceEvent::IntrinsicMeasure {
                hit: false,
                generation: gen,
                min: result.0,
                max: result.1,
            });
        }
        Some(result)
    }

    /// 폭 축 intrinsic 측정 본체 — 센티넬 available 의 가상 solve 2회 (MISS 1회로 센다).
    /// 캐시 · trace 는 호출부 (`measure_intrinsic_width` · `measure_intrinsic_content_width`) 몫이다.
    fn solve_min_max_content(&mut self, handle: usize) -> (f32, f32) {
        self.intrinsic_measure_miss = self.intrinsic_measure_miss.wrapping_add(1);
        // 이 아래 두 번의 solve 는 **센티넬 available 로 도는 가상 solve** 다 (R5 — trace 태그는
        // `with_measure_pass` 가 건다).
        let (min_w, max_w) = self.with_measure_pass(handle, |tree| {
            // 측정 전 dirty 강제 — clean 서브트리면 `solve_node` 가 저장된 layout 을
            // 그대로 돌려줘 측정이 아니라 **직전 배치 결과**를 읽게 된다.
            tree.mark_subtree_dirty(handle);
            let (min_w, _) = tree.solve_node(handle, MIN_CONTENT_AVAIL, INDEFINITE_AVAIL);
            tree.mark_subtree_dirty(handle);
            let (max_w, _) = tree.solve_node(handle, MAX_CONTENT_AVAIL, INDEFINITE_AVAIL);
            (min_w, max_w)
        });
        // min ≤ max 불변식 — 집계 근사라 역전이 원리상 가능하다(§9.9.3 미구현, R4).
        (min_w.min(max_w), max_w)
    }

    /// ADR-268 — 자기 `width` 를 auto 로 둔 폭 축 intrinsic `(min, max)` (content-box). row definite
    /// item 의 §4.5 content size suggestion 이 소비한다 (`flex_layout_with_definite_floor`).
    ///
    /// 측정 방법은 `measure_intrinsic_width` 와 같다 (센티넬 available 의 가상 solve 2회). 다른 것은
    /// 둘이다. (1) 캐시 키가 `max(subtree_gen, viewport_gen)` — 서브트리 밖 편집은 HIT,
    /// viewport 기준 변화는 MISS. (2) 자기 `width` 를
    /// 잠시 비운다. `with_measure_pass` 의 스냅샷은 `NodeStyle` 을 담지 않으므로 저장 · 복원은 여기서
    /// 직접 한다 (`measure_intrinsic_height` 선례). `update_style` 은 쓰지 않는다 — 세대를 올려 자기
    /// 캐시를 스스로 무효화한다. `min-width` 는 후보 조건상 auto 이고 `max-width` 는 남겨 solve 의
    /// clamp 가 §4.5 「확정 max 로 clamp」 를 그대로 한다. 자기 `intrinsic_w` (자기 폭 포함 뜻) 도
    /// 꺼내 두고 되돌린다.
    fn measure_intrinsic_content_width(&mut self, handle: usize) -> Option<(f32, f32)> {
        let node = self.get(handle)?;
        let gen = node.subtree_gen.max(self.viewport_gen);
        if let Some((g, min_w, max_w)) = node.intrinsic_content_w {
            if g == gen {
                return Some((min_w, max_w));
            }
        }
        let node = self.get_mut(handle)?;
        let saved_width = Rc::make_mut(&mut node.style).width.take();
        let saved_intrinsic_w = node.intrinsic_w.take();
        let result = self.solve_min_max_content(handle);
        if let Some(node) = self.get_mut(handle) {
            Rc::make_mut(&mut node.style).width = saved_width;
            node.intrinsic_w = saved_intrinsic_w;
            node.intrinsic_content_w = Some((gen, result.0, result.1));
        }
        Some(result)
    }

    /// ADR-268 1-b — 커널을 돌리고, row definite 컨테이너 item 중 **§4.5 floor 가 결과를 바꿀 수 있는**
    /// 것 (`flex::definite_item_floor_may_bind` — floor 없는 결과 main < specified) 만 재서 슬롯 19 에
    /// 넣고 다시 돌린다. 흔한 경우 (후보 없음) 는 커널 1회 · 추가 solve 0 이다.
    ///
    /// 판정을 커널 결과 위에 두는 이유: 1) 단계는 nowrap row 의 auto 컨테이너 item 을 (0, 0) 으로
    /// 미루고 실제 크기는 2-b 가 넣으므로, 그 합으로 미리 고르면 뒤에 오는 auto 형제를 0 으로 본다
    /// (리뷰 Round 1 H1 — `(f-sib)`). 행이 안 줄어도 `flex-basis: 0` 의 hypothetical clamp 가 auto
    /// min 을 쓴다 (`(f-basis0)`). floor 는 올라가기만 하고 item 마다 한 번만 재므로 item 수 안에서
    /// 끝난다 — 한 item 이 floor 에 걸리면 줄어든 여유가 형제로 넘어가 형제가 새로 후보가 될 수 있다.
    fn flex_layout_with_definite_floor(
        &mut self,
        children: &[usize],
        data: &mut [f32],
        floor_measured: &mut [bool],
        is_row: bool,
        kernel: &dyn Fn(&[f32]) -> Box<[f32]>,
    ) -> Box<[f32]> {
        let mut out = kernel(data);
        if !is_row {
            return out;
        }
        loop {
            let mut floored = false;
            for (i, &c) in children.iter().enumerate() {
                if floor_measured[i] || !flex::definite_item_floor_may_bind(data, &out, i) {
                    continue;
                }
                floor_measured[i] = true;
                let Some(n) = self.get(c) else { continue };
                if n.children.is_empty()
                    || n.style.content_min_width.is_some()
                    || size_is_intrinsic_keyword(n.style.width.as_deref())
                {
                    // 자식 없는 상자 · 텍스트 leaf (ADR-165 스칼라) · 키워드 폭 (ADR-268 R5) 은 대상 아님.
                    // 길이 단위는 묻지 않는다 — `%` · `vw` · `rem` · `calc()` 도 definite main 이면
                    // floor 를 받는다 (D-NEW-1, Blink `flex_layout_algorithm.cc` specified size
                    // suggestion). 풀리지 않는 폭 (auto · indefinite `%`) 은 판정이 이미 거른다.
                    continue;
                }
                let Some((min_w, _)) = self.measure_intrinsic_content_width(c) else { continue };
                if min_w > 0.0 {
                    data[i * flex::FLEX_FIELD_COUNT + 19] = min_w; // content-box (2-b 와 같은 공간)
                    floored = true;
                }
                // min-content 0 이면 floor = min(specified, 0) = 0 — 결과가 그대로라 다시 돌리지 않는다.
            }
            if !floored {
                return out;
            }
            out = kernel(data);
        }
    }

    /// 측정 모드에서 **자식**을 푸는 진입점 (ADR-169 Phase 4 / G4).
    ///
    /// 컨테이너 자식은 서브트리를 다시 풀지 않고 **캐시된 intrinsic 을 소비**한다.
    /// 값은 `solve_node(c, 센티넬, ...)` 와 동일하다 — `measure_intrinsic_width` 가
    /// 바로 그 호출의 결과를 캐시하기 때문이다. 다른 것은 **횟수**뿐이다:
    /// 재귀 solve 면 노드마다 서브트리를 훑어 깊이에 겹치지만, 캐시 소비면 노드당
    /// 1회로 끝난다 (Taffy `compute_intrinsic` / Blink `ComputeMinMaxSizes` 형태).
    ///
    /// cross 는 `0.0` 으로 둔다 — 측정 모드의 반환값 중 **폭만** 소비되고, nowrap
    /// 컨테이너에서 cross 는 주축 결과에 영향을 주지 않는다. wrap 컨테이너는 라인
    /// 분할이 cross 에 걸리므로 호출부에서 이 경로를 쓰지 않는다.
    ///
    /// grid 자식은 `measure_intrinsic_width` 가 `None` 이라 자동으로 기존 재귀
    /// 경로로 떨어진다 (§컨테이너 intrinsic 이연).
    /// A column flex item's fit-content width (`(fit, own inline pad/border)`) when its max-content
    /// overflows the column's available width — an auto-width item with an intrinsic width only
    /// (`None` = it fits, or its width is not auto: solved as before).
    fn column_item_overflow_fit(&mut self, c: usize, avail_w: f32) -> Option<(f32, f32)> {
        let n = self.get(c)?;
        let w_auto = matches!(n.style.width.as_deref(), None | Some("auto"));
        if !w_auto || (n.children.is_empty() && n.style.content_max_width.is_none()) {
            return None;
        }
        let (min_w, max_w) = self.measure_intrinsic_width(c)?;
        let n = self.get(c)?;
        let ctx = self.ctx_for(avail_w);
        let pbh = axis_pad_border(&n.style, &ctx, true);
        let avail_content = auto_content_avail_w(&n.style, &ctx, avail_w, pbh);
        (max_w > avail_content + 0.01).then(|| (max_w.min(min_w.max(avail_content)), pbh))
    }

    fn solve_child_intrinsic_aware(&mut self, c: usize, sw: f32, sh: f32) -> (f32, f32) {
        if let Some(mode) = intrinsic_mode(sw) {
            let is_container = self.get(c).map(|n| !n.children.is_empty()).unwrap_or(false);
            if is_container {
                if let Some((min_w, max_w)) = self.measure_intrinsic_width(c) {
                    return (
                        match mode {
                            IntrinsicMode::Min => min_w,
                            IntrinsicMode::Max => max_w,
                        },
                        0.0,
                    );
                }
            }
        }
        self.solve_node(c, sw, sh)
    }

    /// block 컨테이너의 자식 1개 solve — atomic inline(line item) 이고 폭 auto 면
    /// **shrink-to-fit** (CSS 2.1 §10.3.9: used width = min(max-content,
    /// max(min-content, available − margin − pad/border))).
    ///
    /// ADR-923 Phase 3 (r6 관찰 → Chrome 실측 ib-shrink-to-fit-wrap ·
    /// ib-fit-under-min-content · ib-pct-child-shrink): 종전엔 부모의 definite
    /// available 로 1회 solve 한 content 폭을 그대로 써 wrap flex(80×2, avail 100)가
    /// fit-content 100 대신 80 이 되고, available < min-content 에서 floor 없이
    /// 잘리고, percentage 자식이 부모 available 기준으로 선해소됐다. fit 확정 후 그
    /// 폭으로 재-solve — wrap·percentage 가 fit 기준으로 재해소되고, used width 는
    /// content bbox 가 아니라 fit 자체다 (§10.3.9 used value). 재-solve 전
    /// `mark_subtree_dirty` 필수 (측정 pass clean 캐시 함정).
    fn solve_block_child(&mut self, c: usize, sw: f32, sh: f32) -> (f32, f32) {
        let (atomic, w_auto, has_children, cstyle) = match self.get(c) {
            Some(n) => (
                display::is_atomic_inline_level(display::parse_display(
                    n.style.display.as_deref(),
                )),
                matches!(n.style.width.as_deref(), None | Some("auto")),
                !n.children.is_empty(),
                n.style.clone(),
            ),
            None => return self.solve_child_intrinsic_aware(c, sw, sh),
        };
        // 텍스트 leaf (측정 스칼라) 도 같은 fit — Blink inline-level `kFitContent` (C-NEW-8).
        if sw >= 0.0 && atomic && w_auto && (has_children || cstyle.content_max_width.is_some()) {
            if let Some((min_w, max_w)) = self.measure_intrinsic_width(c) {
                let ctx = self.ctx_for(sw);
                let pbh = axis_pad_border(&cstyle, &ctx, true);
                let margins = resolve_dimension(cstyle.margin_left.as_deref(), &ctx)
                    + resolve_dimension(cstyle.margin_right.as_deref(), &ctx);
                let avail_content = (sw - margins - pbh).max(0.0);
                let fit = max_w.min(min_w.max(avail_content));
                self.mark_subtree_dirty(c);
                let (_, h) = self.solve_node(c, fit + pbh, sh);
                return (fit, h);
            }
        }
        self.solve_child_intrinsic_aware(c, sw, sh)
    }

    /// 노드의 **실효** display 이원 구조 (ADR-923 Phase 1): 자기 style 의 CSS 값 1개를
    /// `display::parse_display` 로 읽고, 부모가 flex/grid 컨테이너면 `display::blockify`
    /// (outer=block, inner 유지 — CSS Display 3 §2.7; ADR-923 Phase 5 부터 blockify 는 엔진만
    /// 한다). 부모가 block 이면 outer 그대로 — `write_block_item` 이 outer 로 line
    /// item 을 판정한다. root(부모 없음) 는 자기 값 그대로.
    fn effective_display(&self, handle: usize) -> Display {
        let Some(node) = self.get(handle) else {
            return display::parse_display(None);
        };
        let own = display::parse_display(node.style.display.as_deref());
        let parent_is_flex_or_grid = self
            .layout_parent(handle)
            .and_then(|p| self.get(p))
            .map(|p| {
                matches!(
                    classify_container_display(p.style.display.as_deref()),
                    ContainerDisplay::Flex | ContainerDisplay::Grid
                )
            })
            .unwrap_or(false);
        if parent_is_flex_or_grid { display::blockify(own) } else { own }
    }

    /// 노드 하나를 solve — 자식을 먼저 재귀 solve 한 뒤 display 별로 배치.
    /// 반환: (content_width, content_height) — 부모 intrinsic 도출용.
    fn solve_node(&mut self, handle: usize, avail_w: f32, avail_h: f32) -> (f32, f32) {
        self.solve_visits = self.solve_visits.wrapping_add(1);
        // ADR-206: definite 입력은 **skip 판정보다 먼저** 거둔다 — skip 이 HIT 해도 남겨두면
        // 다음 무관한 호출 (측정 pass 등) 에 새어 들어간다.
        let definite_h_in = self.get_mut(handle).and_then(|n| n.definite_h.take());
        let Some(node) = self.get(handle) else {
            return (0.0, 0.0);
        };

        // 증분 skip: 서브트리가 전부 clean 이면 **직전 반환값**(`last_solved`)을 재사용.
        //
        // **`layout` 을 돌려주면 안 된다** (2026-07-28): `solve_*` 가 저장한 값은 배치
        // 단계에서 **부모가 border-box 로 덮어쓴다**. auto 축의 반환 계약은 content-box
        // 이므로 skip 이 `layout` 을 돌려주면 부모가 pad+border 를 다시 더해 skip 마다
        // 그만큼 부풀어 오른다. 반환값을 따로 들고 있어야 skip 이 멱등이다.
        //
        // **available 도 키다** (2026-07-28): 저장된 layout 은 *그때 받은 available*
        // 에서만 유효하다. 노드가 **재부모화**되면 자기 style/children 은 그대로라
        // 서브트리가 clean 인데 부모가 주는 available 은 달라진다 — 게이트가
        // dirty 만 보면 직전 부모 밑에서 계산된 크기를 그대로 돌려준다 (라이브:
        // 레이어 이동/undo 뒤 크기가 이전 부모 기준으로 눌러앉음). root-level
        // `last_compute` 비교로는 못 잡는다 — 같은 root·같은 available 이기 때문.
        //
        // NOTE(진단): 이 게이트가 병인일 때의 증상 서명 — 다른 곳으로 진단하지 말 것.
        //   ① "편집한 요소가 아니라 **무관한 형제**가 변한다" — 편집 대상은 dirty 라
        //      skip 되지 않는다. 원인을 찾을 때 편집한 쪽을 보면 길을 잃는다.
        //   ② "**새로고침하면 정상**으로 돌아온다" — 전체 재빌드가 캐시를 버리는 것.
        //      store/canonical 데이터 문제가 **아니다** (스냅샷 diff 로 1분 안에 배제).
        //   ③ padding 0 요소는 무증상이라 "특정 컴포넌트만 이상하다" 로 잘못 귀속된다.
        //   상세: .claude/rules/layout-engine.md §"증분 skip 의 키는 dirty 와 available 둘이다"
        //
        // ADR-183: 판정은 `skip_decision` **단일 함수**가 내리고 게이트와 트레이스가
        // 그것을 공유한다 — 트레이스 쪽에 조건을 복제하면 게이트를 고칠 때 explain 만
        // 옛 조건을 보고해 거짓 안심을 준다 (R2). `subtree_has_dirty` 는 O(1) 요약
        // 게이트지만 클로저로 넘겨 **기존 단축 평가를 보존**한다 (last_solved 가
        // 없으면 요약 판정도 호출하지 않는다).
        let (skip_reason, skip_prev) = Self::skip_decision(
            node,
            || self.subtree_has_dirty(handle),
            avail_w,
            avail_h,
            definite_h_in,
        );
        if let Some(prev) = skip_prev {
            if self.measure_depth == 0 && node.settled.is_some() {
                if let Some(settled) = self.get_mut(handle).and_then(|n| n.settled.as_mut()) {
                    settled.1 = false;
                }
                self.settled_hits.push(handle);
            }
            if self.trace.is_some() {
                self.trace_push(handle, || TraceEvent::IncrementalSkip {
                    reason: skip_reason,
                    avail: (avail_w, avail_h),
                });
            }
            return prev;
        }

        // `display: contents` 자식은 상자가 없다 — 그 자식들이 이 노드의 자식 자리에 선다
        // (CSS-DISPLAY-3 §2.5). 상자는 배치 뒤 `settle_contents_children` 이 보고용으로 준다.
        let children = self.box_children(handle);
        // ADR-923 Phase 1: display 이원 계약 — 자기 solver 는 **inner** 로 고른다. 부모가
        // flex/grid 컨테이너면 blockify (outer=block, inner 유지 — CSS Display 3 §2.7).
        let display = container_display_of(self.effective_display(handle));
        // 이 solve 가 쓰는 available 을 기록 — 위 게이트의 두 번째 키. 첫 borrow 가
        // 끝난 지점에서 한 번만 쓴다 (재-borrow 추가 없이).
        let measuring = self.measure_depth != 0;
        if let Some(n) = self.get_mut(handle) {
            if !measuring {
                n.stretched = None;
                n.settled = None;
            }
            n.inline_fragments.clear();
            n.last_avail = Some((avail_w, avail_h));
            n.last_definite_h = definite_h_in;
        }
        // MISS 사유 기록 — HIT 는 위에서 이미 남기고 반환했다.
        if self.trace.is_some() {
            self.trace_push(handle, || TraceEvent::IncrementalSkip {
                reason: skip_reason,
                avail: (avail_w, avail_h),
            });
        }
        // display:none 자식은 layout 비참여 (CSS: 박스 미생성 — 크기/흐름/gap 전부 제외).
        // zero layout 을 기록해 get_layouts_batch 완전성은 유지한다 (tree_golden N9).
        //
        // position:absolute/fixed 자식도 **in-flow 에서 제외**한다 (CSS: out-of-flow —
        //   컨테이너 크기/형제 배치/gap 에 기여하지 않음). 흐름 배치가 끝나 컨테이너
        //   크기가 확정된 뒤 `place_absolute_children` 이 inset/margin 으로 배치한다.
        let mut abs_children: Vec<usize> = Vec::new();
        let children: Vec<usize> = {
            let mut flow = Vec::with_capacity(children.len());
            for &c in &children {
                let Some(cn) = self.get(c) else { continue };
                if cn.style.display.as_deref() == Some("none") {
                    self.zero_subtree_layout(c);
                    continue;
                }
                if is_out_of_flow(cn.style.position.as_deref()) {
                    abs_children.push(c);
                } else {
                    flow.push(c);
                }
            }
            flow
        };

        // 명시 크기(있으면) — auto 는 아래에서 content 로 채움.
        let (mut explicit_w, mut explicit_h) = self.resolve_self_size(handle, avail_w, avail_h);
        // ADR-206: 부모 배치가 이 축을 확정했으면 (stretch · grid area · post-flexing main) 그 used
        // 값이 곧 명시 높이 자리다 — 아래 min/max clamp · 자식 `%` base · flex/grid definite
        // 게이트가 전부 이 값을 본다. 자기 style 에 명시 높이가 있으면 그쪽이 이긴다 (stretch 는
        // auto 크기에만 — CSS-ALIGN-3 §4.1). 0 은 "확정 0" 이 아니라 미확정으로 둔다 (0 의 % 는 0).
        let h_from_definite = explicit_h <= 0.0 && definite_h_in.is_some_and(|d| d > 0.0);
        if h_from_definite {
            explicit_h = definite_h_in.unwrap_or(0.0);
        }

        // 컨테이너 자신의 intrinsic 키워드 폭 해소 (CSS-SIZING-3 §5 — ADR-170 군집 B).
        //
        // 종전엔 키워드가 부모 intake 의 `CONTENT` 센티넬로만 처리되어, 소비되는 값이
        // **일반 solve 의 content bounding box** (auto 자식 stretch 포함) 였다. 자식이
        // 확정 폭이면 우연히 min==max==bbox 라 정합이었지만, 측정 스칼라 leaf 는
        // stretch 된 폭이 bbox 를 밀어 올려 `width:min-content` 가 부모 폭 전체가 됐다
        // (실측 dom 50 / eng 300). 올바른 값은 측정 모드 재실행이 내는 min/max-content 다.
        //
        // - leaf 는 `resolve_leaf_intrinsic_width` 가 스칼라로 자체 해소 — 여기는 컨테이너만.
        // - grid 는 `solve_grid` 의 `inline_intrinsic` 이 §12.5 트랙 경로로 자체 처리한다.
        //   여기서 선해소해 definite 로 넘기면 `fr` 이 확정 폭을 재분배해 §12.7.1 의
        //   freeze 계약이 무너진다 (`1fr 1fr`/min-content 40·30 → 35·35) — grid 제외.
        // - 측정 패스 안에서는 measure 재진입 대신 **키워드가 요구하는 모드로 센티넬을
        //   고정**한다 (§5.2 — `width:min-content` 상자의 max-content 기여도 min-content).
        //   fit-content 는 측정 컨텍스트에서 현재 모드 값과 같으므로 무변경.
        //
        // **박스 계약 (2026-09-18)**: `measure_intrinsic_width` 의 mn/mx 는 auto 폭 solve 의 반환이라
        //   **content-box** 다. 해소값은 자기 pad/border 를 더해 border-box `explicit_w` 로 내부를
        //   배치하고, 부모에게는 auto 축과 같이 **content-box 로 보고**한다 (`keyword_content_w`).
        //   종전엔 content 값을 border-box 자리에 그대로 넣어 내부 content 가 pad 만큼 모자랐고,
        //   flex 3.5 가 그 item 을 px 로 덮어 다시 풀면 border-box 가 content 슬롯에 실려 padding
        //   이 두 번 더해졌다 (실측 flex row > `width:fit-content` + padding 10 → 80 / Chrome 60,
        //   grid 부모는 기여에서 pad 가 빠져 40). 키워드 폭 leaf (`resolve_leaf_intrinsic_width`)
        //   도 같은 계약으로 content-box 를 보고한다.
        let mut avail_w = avail_w;
        let mut keyword_content_w = false;
        if explicit_w <= 0.0
            && !children.is_empty()
            && display != ContainerDisplay::Grid
        {
            if let Some(kw) = self.width_intrinsic_keyword(handle, avail_w) {
                match intrinsic_mode(avail_w) {
                    None => {
                        if let Some((mn, mx)) = self.measure_intrinsic_width(handle) {
                            let ctx = self.ctx_for(avail_w);
                            let own_pb_h = self
                                .get(handle)
                                .map(|n| axis_pad_border(&n.style, &ctx, true))
                                .unwrap_or(0.0);
                            let resolved = if kw == MIN_CONTENT {
                                mn
                            } else if kw == MAX_CONTENT {
                                mx
                            } else if avail_w >= 0.0 {
                                // fit-content = clamp(min-content, stretch-fit, max-content).
                                // stretch-fit = available − margin − pad/border (mn/mx 와 같은
                                // content-box 산술).
                                let m = self
                                    .get(handle)
                                    .map(|n| {
                                        resolve_signed(n.style.margin_left.as_deref(), &ctx)
                                            + resolve_signed(n.style.margin_right.as_deref(), &ctx)
                                    })
                                    .unwrap_or(0.0);
                                (avail_w - m - own_pb_h).clamp(mn, mx)
                            } else {
                                // avail indefinite → max-content (CSS-SIZING-3 §5).
                                mx
                            };
                            if resolved > 0.0 {
                                explicit_w = resolved + own_pb_h;
                                keyword_content_w = true;
                            }
                        }
                    }
                    Some(mode) => {
                        let want = if kw == MIN_CONTENT {
                            IntrinsicMode::Min
                        } else if kw == MAX_CONTENT {
                            IntrinsicMode::Max
                        } else {
                            mode
                        };
                        if want != mode {
                            avail_w = match want {
                                IntrinsicMode::Min => MIN_CONTENT_AVAIL,
                                IntrinsicMode::Max => MAX_CONTENT_AVAIL,
                            };
                        }
                    }
                }
            }
        }
        // ── used size = clamp(명시/stretch, min-*, max-*) — ADR-170 군집 A ──
        //
        // CSS-SIZING-3 §5.1: used size 는 min/max clamp **뒤**의 값이고 내부 배치·파생의
        // 입력이다. 기존 규칙 (layout-engine.md §"컨테이너의 used size 는 clamp 뒤의 값")
        // 은 flex main/cross + grid block 3축만 덮었다 — 인라인 축은 clamp 가 부모 intake
        // (block.rs `clamp_size` / flex.rs off 10·12) 에만 걸려, **상자만 clamp 되고
        // 자식들은 clamp 이전 폭 기준으로 배치**됐다 (실측 `w=120px+minW200`: 상자 200 /
        // 자식 120 · `w=auto+maxW60`: 상자 60 / 자식 300).
        // 필요한 값을 **borrow 한 번**으로 해소 — NodeStyle 전체 clone 은 solve_node
        // 가 노드마다 도는 hot path 라 bench 회귀를 만든다 (Option<String> 50필드 힙 복제).
        let ctx_w_own = self.ctx_for(avail_w);
        let ctx_h_own = self.ctx_for(avail_h);
        let (
            own_min_w,
            own_max_w,
            own_min_h,
            own_max_h,
            own_margin_h,
            own_aspect,
            own_min_h_absent,
            own_overflow_y_visible,
        ) = match self.get(handle) {
            Some(node) => {
                let s = &node.style;
                (
                    resolve_dimension_opt(s.min_width.as_deref(), &ctx_w_own),
                    resolve_dimension_opt(s.max_width.as_deref(), &ctx_w_own),
                    resolve_dimension_opt(s.min_height.as_deref(), &ctx_h_own),
                    resolve_dimension_opt(s.max_height.as_deref(), &ctx_h_own),
                    resolve_signed(s.margin_left.as_deref(), &ctx_w_own)
                        + resolve_signed(s.margin_right.as_deref(), &ctx_w_own),
                    s.aspect_ratio.filter(|r| *r > 0.0),
                    s.min_height.is_none(),
                    s.overflow_y
                        .as_deref()
                        .map(|o| o.eq_ignore_ascii_case("visible"))
                        .unwrap_or(true),
                )
            }
            None => (None, None, None, None, 0.0, None, true, true),
        };
        // ADR-224 Ratio — 아래 stretch 승격 / aspect 전송이 **스타일에 없는** used 치수를 explicit 로
        // 굳힌 축. leaf 는 이 축을 content-box 로 보고해야 한다 (부모 커널이 pad/border 를 다시
        // 더한다 — 종전엔 border-box 그대로 보고해 `w200 + ratio 2` Button 이 110 (Chrome 100)).
        let mut derived_w = false;
        let mut derived_h = false;
        if explicit_w > 0.0 {
            // 명시 폭 (키워드 해소값 포함) — max 먼저, min 이 이긴다 (CSS §5.1).
            let before = explicit_w;
            if let Some(mx) = own_max_w {
                explicit_w = explicit_w.min(mx);
            }
            if let Some(mn) = own_min_w {
                explicit_w = explicit_w.max(mn);
            }
            // ADR-183 #2 — **바인딩했을 때만** 기록한다. clamp 선언은 있는데 값이 안
            // 바뀐 경우까지 남기면 판독자가 "clamp 탓" 으로 잘못 몰린다.
            if self.trace.is_some() && explicit_w != before {
                let bound = if explicit_w < before { ClampBound::Max } else { ClampBound::Min };
                let to = explicit_w;
                self.trace_push(handle, || TraceEvent::UsedSizeClamp {
                    axis: Axis::Inline,
                    bound,
                    from: before,
                    to,
                });
            }
        } else if (!children.is_empty() || own_aspect.is_some() && explicit_h <= 0.0)
            && intrinsic_mode(avail_w).is_none()
            && avail_w >= 0.0
        {
            // auto 폭 + block-level stretch 문맥: 잠정 used = avail − margins. definite
            // 승격 조건 둘 — ① clamp 가 실제로 **바인딩** (군집 A) ② aspect 의 w→h 전송이
            // stretch 폭을 입력으로 요구 (군집 F — §5 preferred size 가 stretch 로 정해지고
            // 그 값이 전송 입력이다. 실측 `ratio 2` + 양축 auto: Chrome h=150=300/2, 종전
            // 엔진은 전송 자체가 안 돌아 h=content 50). 비바인딩·비aspect 면 기존 auto 경로
            // 유지 (flex item main 등 stretch 가 아닌 문맥에서 폭을 강제하지 않기 위함).
            // 부모가 block 일 때만 — flex/grid item 의 used 크기는 그 커널 소관이다.
            // aspect 의 h→w 전송이 예정된 상자는 제외 (전송값이 stretch 를 이긴다 — §5).
            //
            // **leaf 는 ② 만 진입한다** (2026-09-07, Taffy 대조 B6 — Chrome 300×150, 종전 0):
            // 자식 없는 상자의 ① 은 block.rs 의 stretch+clamp 가 담당하므로 여기서 승격하면
            // 이중이다. ② 는 전송 입력이 stretch 폭이라 leaf 도 여기서 잡아야 한다 —
            // 전송값은 아래 aspect 블록이 explicit_h 로 굳힌다 (leaf 는 content 하한 없음).
            let aspect_needs_w = own_aspect.is_some() && explicit_h <= 0.0;
            if own_min_w.is_some() || own_max_w.is_some() || aspect_needs_w {
                let parent_is_block = self
                    .layout_parent(handle)
                    .and_then(|p| self.get(p))
                    .map(|p| {
                        classify_container_display(p.style.display.as_deref())
                            == ContainerDisplay::Block
                    })
                    .unwrap_or(false);
                let aspect_transfers_w = own_aspect.is_some() && explicit_h > 0.0;
                if parent_is_block && !aspect_transfers_w {
                    let tentative = avail_w - own_margin_h;
                    let mut clamped = tentative;
                    if let Some(mx) = own_max_w {
                        clamped = clamped.min(mx);
                    }
                    if let Some(mn) = own_min_w {
                        clamped = clamped.max(mn);
                    }
                    if (clamped != tentative || aspect_needs_w) && clamped > 0.0 {
                        explicit_w = clamped;
                        derived_w = true;
                    }
                }
            }
        }
        // 블록 축 — 명시 높이의 clamp. 자식 `%` base (`child_containing_h`) / grid definite
        // 게이트 / flex main 이 이 값을 소비한다 (flex 3.6 재-clamp 는 멱등).
        if explicit_h > 0.0 {
            let before = explicit_h;
            if let Some(mx) = own_max_h {
                explicit_h = explicit_h.min(mx);
            }
            if let Some(mn) = own_min_h {
                explicit_h = explicit_h.max(mn);
            }
            if self.trace.is_some() && explicit_h != before {
                let bound = if explicit_h < before { ClampBound::Max } else { ClampBound::Min };
                let to = explicit_h;
                self.trace_push(handle, || TraceEvent::UsedSizeClamp {
                    axis: Axis::Block,
                    bound,
                    from: before,
                    to,
                });
            }
        }

        // E15: aspect-ratio — 한 축만 명시되고 다른 축이 auto 면 ratio 로 파생 (CSS §4).
        //   ratio = width / height → height = width/ratio, width = height*ratio.
        //   군집 A clamp **뒤**에 돈다 — 파생 입력은 used size 다 (군집 G).
        //
        //   w→h 전송은 CSS-SIZING-4 §5.2.2 자동 최소의 대상이다: ratio-의존 축의
        //   min-size = content (min-height 미지정 + overflow visible). 그래서 자식 보유
        //   상자는 전송값을 explicit 로 굳히지 않고 dispatch 뒤 content 와 max 한다
        //   (실측 `w:120px + maxW60 + ratio 2`: 전송 30 < 내용 50 → Chrome 50).
        let mut aspect_h_floor: Option<f32> = None;
        if let Some(ratio) = own_aspect {
            {
                if explicit_w > 0.0 && explicit_h <= 0.0 {
                    let transferred = explicit_w / ratio;
                    let floor_applies =
                        !children.is_empty() && own_min_h_absent && own_overflow_y_visible;
                    if floor_applies {
                        aspect_h_floor = Some(transferred);
                    } else {
                        explicit_h = transferred;
                        derived_h = true;
                    }
                } else if explicit_h > 0.0 && explicit_w <= 0.0 {
                    // stretch 로 확정된 cross (ADR-206 definite 입력) 도 전송 입력이다 — Chrome 실측
                    // (2026-09-07): `row h200` 의 stretch item `ratio 1` + width auto → 200×200
                    // (종전 엔진 폭 40 = content). 명시 폭이 있으면 stretch 가 aspect 를 이기고
                    // (control: `w100 ratio 1` → 100×200) 여기 오지 않는다.
                    explicit_w = explicit_h * ratio;
                    derived_w = true;
                }
            }
        }

        // ADR-206: aspect 전송값은 dispatch 동안 자식 `%` 의 containing block 높이다 (§5.2.2 —
        // 상자는 auto 로 풀어 내용 하한을 받되, `%` base 는 전송값. Chrome B6c 75 / 내용 초과 275).
        if aspect_h_floor.is_some() {
            if let Some(n) = self.get_mut(handle) {
                n.pct_base_h = aspect_h_floor;
            }
        }

        // 재계산마다 hoisted margin 리셋 (E3). solve_block 만 nonzero 로 채우고,
        // flex/grid/leaf 는 0 유지 — display 가 block→flex 로 바뀌어도 stale escaped 잔존 없음.
        if let Some(n) = self.get_mut(handle) {
            n.escaped_mt = block::MarginSet::ZERO;
            n.escaped_mb = block::MarginSet::ZERO;
            n.self_collapsing = false;
        }

        // leaf(=in-flow 자식 없음): 자기 크기만. absolute 자식만 있는 경우도 여기 해당 —
        //   컨테이너 크기는 absolute 자식에 영향받지 않으므로(out-of-flow) 그대로 확정한 뒤
        //   absolute 배치만 수행한다.
        if children.is_empty() {
            // ADR-165: 폭 intrinsic — width auto/센티넬을 공급 스칼라로 해석 (스칼라
            // 부재 시 explicit_w 그대로 = 기존 동작). 반환 w 는 부모 content 슬롯
            // (content_main/cross, content_w) 의 제안값이 된다.
            let (w, w_box) = if derived_w && explicit_w > 0.0 {
                // 스타일에 없는 used 폭 (stretch 승격 · aspect h→w 전송) — border-box 는 자기 layout,
                // 보고는 content-box (ADR-224 Ratio — `resolve_leaf_intrinsic_width` 는 스타일 width
                // 를 보므로 auto 로 읽어 스칼라를 돌려주고 전송값을 버린다).
                let pb = self
                    .get(handle)
                    .map(|n| axis_pad_border(&n.style, &self.ctx_for(avail_w), true))
                    .unwrap_or(0.0);
                ((explicit_w - pb).max(0.0), explicit_w)
            } else {
                self.resolve_leaf_intrinsic_width(handle, explicit_w, avail_w)
            };
            // 측정값은 auto 축의 content 제안만 제공한다. 부모 stretch/grow와
            // 명시 height/aspect-ratio 해석 결과를 고정 치수로 덮어쓰지 않는다.
            let (h, h_box) = self
                .get(handle)
                .map(|n| {
                    let raw = n.style.height.as_deref().unwrap_or("auto");
                    // Percentage height는 containing block 높이가 indefinite면 auto로 계산된다.
                    // `resolve_self_size`가 해소하지 못한 경우에만 측정 content scalar를 사용한다.
                    // definite 부모에서는 explicit_h가 양수이므로 authored percentage가 그대로 이긴다.
                    let unresolved_height =
                        resolve_dimension_opt(Some(raw), &self.ctx_for(avail_h)).is_none();
                    match n.style.content_height {
                        Some(content) if unresolved_height && explicit_h <= 0.0 => {
                            let content = content.max(0.0);
                            let padding = axis_pad_border(&n.style, &self.ctx_for(avail_w), false);
                            (content, content + padding)
                        }
                        _ if derived_h && explicit_h > 0.0 => {
                            // aspect w→h 전송값 (border-box) — 보고는 content-box (위 derived_w 와 동일).
                            let padding = axis_pad_border(&n.style, &self.ctx_for(avail_w), false);
                            ((explicit_h - padding).max(0.0), explicit_h)
                        }
                        _ => (explicit_h, explicit_h),
                    }
                })
                .unwrap_or((explicit_h, explicit_h));
            // ADR-923 Phase 2: leaf baseline = TS 측정 스칼라(`leafBaseline`, content-box
            // 상단 기준 첫 줄 baseline) + 자기 padding/border-top (border-box 좌표 승격).
            // 원천 없으면 센티널 — 경계/부모 intake 가 height(bottom) 로 폴백 (§10.8.1).
            let baseline = match self.get(handle).and_then(|n| n.style.leaf_baseline) {
                Some(lb) => {
                    let style = self.get(handle).map(|n| n.style.clone()).unwrap_or_default();
                    let ctx = self.ctx_for(avail_w);
                    pad_border_start(&style, &ctx, false) + lb.max(0.0)
                }
                None => BASELINE_NONE,
            };
            // §8.3.1 self-collapsing (leaf 판정 — r10h1/r10m1): block-level 여부는 부모 intake
            // 가 본다. 상하 pad/border 0 · height auto/0 · min-height 0 · BFC 아님 · **line box
            // 없음** = 텍스트 측정 스칼라(`leaf_baseline`) 부재 — 텍스트 leaf 는 height:0 이어도
            // line box 가 있어 margin 이 관통하지 않는다 (Chrome text-leaf-height-zero-has-line-
            // box b.y 60). absolute 자식만 있는 컨테이너도 이 경로다 (abs-only-height-zero b.y 40).
            let leaf_self_collapsing = {
                let lstyle = self.get(handle).map(|n| n.style.clone()).unwrap_or_default();
                let ctx = self.ctx_for(avail_w);
                let min_h = resolve_dimension_opt(lstyle.min_height.as_deref(), &self.ctx_for(avail_h))
                    .unwrap_or(0.0);
                !node_establishes_bfc(&lstyle)
                    && axis_pad_border(&lstyle, &ctx, false) == 0.0
                    && h <= 0.0
                    && min_h <= 0.0
                    && lstyle.leaf_baseline.is_none()
            };
            if let Some(n) = self.get_mut(handle) {
                n.layout = NodeLayout { x: 0.0, y: 0.0, width: w_box, height: h_box, baseline };
                n.self_collapsing = leaf_self_collapsing;
                n.dirty = false;
                n.subtree_dirty = false;
            }
            if !abs_children.is_empty() && !self.absolutes_placed_by_ancestor(handle) {
                self.place_absolute_children(handle, &abs_children, w_box, h_box, avail_w);
                self.leaf_absolute_cbs.push((handle, w_box, h_box, avail_w));
            }
            self.settle_contents_children(handle);
            self.place_static_descendant_absolutes(handle, w_box, h_box, avail_w);
            if let Some(n) = self.get_mut(handle) {
                n.last_solved = Some((w, h));
            }
            return (w, h);
        }

        // display 별 dispatch — 자식을 먼저 solve → flat f32 → 커널 → 위치 배치.
        let (mut cw, mut ch) = match display {
            ContainerDisplay::Flex => {
                self.solve_flex(handle, &children, explicit_w, explicit_h, avail_w, avail_h)
            }
            ContainerDisplay::Block => {
                self.solve_block(handle, &children, explicit_w, explicit_h, avail_w, avail_h)
            }
            ContainerDisplay::Grid => {
                self.solve_grid(handle, &children, explicit_w, explicit_h, avail_w, avail_h)
            }
        };
        // A preferred ratio transfers a block-axis minimum to an intrinsic inline size.
        // Keep definite widths authoritative and cap the transfer by max-width; min-width wins.
        // Re-enter at the settled border-box width so centered children use the same box.
        if explicit_w <= 0.0 {
            if let (Some(ratio), Some(min_h)) = (own_aspect, own_min_h) {
                let mut floor = min_h * ratio;
                if let Some(max_w) = own_max_w {
                    floor = floor.min(max_w);
                }
                if let Some(min_w) = own_min_w {
                    floor = floor.max(min_w);
                }
                let own_pb = self
                    .get(handle)
                    .map(|n| axis_pad_border(&n.style, &ctx_w_own, true))
                    .unwrap_or(0.0);
                if floor > cw + own_pb && floor > 0.0 {
                    for &child in &children {
                        self.mark_subtree_dirty(child);
                    }
                    let (_, settled_h) = match display {
                        ContainerDisplay::Flex => self.solve_flex(
                            handle, &children, floor, explicit_h, avail_w, avail_h,
                        ),
                        ContainerDisplay::Block => self.solve_block(
                            handle, &children, floor, explicit_h, avail_w, avail_h,
                        ),
                        ContainerDisplay::Grid => self.solve_grid(
                            handle, &children, floor, explicit_h, avail_w, avail_h,
                        ),
                    };
                    cw = floor - own_pb;
                    ch = settled_h;
                }
            }
        }
        // 키워드 폭 컨테이너의 보고는 auto 축과 같은 content-box (위 박스 계약). 자기 layout 은
        // solver 가 border-box 로 두고 부모가 다시 덮어쓴다 — 보고값만 바꾼다. clamp 가 바인딩했으면
        // `explicit_w` 가 그 뒤 값이라 "used = clamp 뒤 값" 계약과도 같다.
        if keyword_content_w {
            let own_pb_h = self
                .get(handle)
                .map(|n| axis_pad_border(&n.style, &self.ctx_for(avail_w), true))
                .unwrap_or(0.0);
            cw = (cw - own_pb_h).max(0.0);
        }

        // aspect w→h 전송의 content 하한 (§5.2.2 — 위 파생 블록 참조): used h =
        // max(전송값, content). dispatch 는 h=auto 로 돌아 ch = content extent 다.
        if aspect_h_floor.is_some() {
            if let Some(n) = self.get_mut(handle) {
                n.pct_base_h = None;
            }
        }
        if let Some(t) = aspect_h_floor {
            if t > ch {
                ch = t;
                if let Some(n) = self.get_mut(handle) {
                    n.layout.height = ch;
                    // used 높이가 0 이 아니므로 self-collapsing 이 아니다 (§8.3.1 은 height 0 한정)
                    // — 이 플래그를 남기면 block intake 가 코드 2 로 보내 높이를 0 으로 되돌린다
                    // (실측: `ratio 2` + 내용 0 상자가 150 대신 0).
                    n.self_collapsing = false;
                }
            }
        }

        // E10: position:relative 자식은 in-flow 배치 후 자기 box 만 inset 만큼 시각 이동.
        //   형제 위치·컨테이너 크기(cw/ch)에는 영향 없음(CSS §9.4.3 relative 계약) — 이미
        //   배치된 자식 layout 만 옮긴다. 자식 subtree 좌표는 부모 상대라 조상 누적
        //   (get_layouts_batch 소비처)이 함께 이동시킨다.
        self.apply_relative_offsets(&children, avail_w, ch);

        // out-of-flow 자식 배치 — 컨테이너 크기 확정 후 (containing block 이 필요). 넘기는 크기는
        //   border-box: solver 반환은 명시 축이면 border-box, auto · 키워드 축이면 content-box 라 그 축만
        //   padding/border 를 더한다 (종전 반환값 그대로 넘겨 auto 높이 컨테이너의 `top: 50%` 가 padding
        //   만큼 위로 갔다 — ADR-234 3d).
        let (box_w, box_h) = {
            let ctx = self.ctx_for(avail_w);
            let style = self.get(handle).map(|n| n.style.clone()).unwrap_or_default();
            let w_content = explicit_w <= 0.0 || keyword_content_w;
            let h_content = explicit_h <= 0.0;
            (
                if w_content { cw + axis_pad_border(&style, &ctx, true) } else { cw },
                if h_content { ch + axis_pad_border(&style, &ctx, false) } else { ch },
            )
        };
        if !abs_children.is_empty() && !self.absolutes_placed_by_ancestor(handle) {
            self.place_absolute_children(handle, &abs_children, box_w, box_h, avail_w);
        }
        self.settle_contents_children(handle);
        self.place_static_descendant_absolutes(handle, box_w, box_h, avail_w);
        if let Some(n) = self.get_mut(handle) {
            n.last_solved = Some((cw, ch));
        }
        (cw, ch)
    }

    /// `handle` 의 상자 자식 — `display: contents` 자식은 그 자식들로 (재귀) 펼친다
    /// (CSS-DISPLAY-3 §2.5: contents 요소는 상자를 만들지 않고 자식이 부모의 자식 자리에 선다).
    fn box_children(&self, handle: usize) -> Vec<usize> {
        let mut out = Vec::new();
        if let Some(n) = self.get(handle) {
            for &c in &n.children {
                self.push_box_child(c, &mut out);
            }
        }
        out
    }

    fn push_box_child(&self, c: usize, out: &mut Vec<usize>) {
        match self.get(c) {
            Some(cn) if style_is_contents(&cn.style) => {
                for &k in &cn.children {
                    self.push_box_child(k, out);
                }
            }
            Some(_) => out.push(c),
            None => {}
        }
    }

    /// 배치에 쓰는 부모 — `display: contents` 조상은 상자가 없어 건너뛴다 (blockify · block 부모 ·
    /// flex/grid item 판정이 실제로 자기를 배치하는 상자를 보게).
    fn layout_parent(&self, handle: usize) -> Option<usize> {
        let mut p = self.get(handle)?.parent;
        while let Some(h) = p {
            let n = self.get(h)?;
            if !style_is_contents(&n.style) {
                return Some(h);
            }
            p = n.parent;
        }
        None
    }

    /// 배치가 끝난 `handle` 의 `display: contents` 자식에 보고용 상자를 준다 — 펼쳐 배치된 자손의
    /// 합집합 (자기 좌표 = `handle` 기준), 그 자식들은 그 상자 기준 좌표로 옮긴다. 소비자가 노드
    /// 트리를 따라 부모 좌표를 더하므로 화면 위치는 그대로다. contents 노드는 solve 되지 않으므로
    /// dirty 도 여기서 걷는다.
    fn settle_contents_children(&mut self, handle: usize) {
        let kids = match self.get(handle) {
            Some(n) => n.children.clone(),
            None => return,
        };
        for c in kids {
            if self.get(c).is_some_and(|n| style_is_contents(&n.style)) {
                self.settle_contents(c);
            }
        }
    }

    /// contents 노드 `c` 의 상자 `(x0, y0, x1, y1)` (배치 부모 좌표). 상자 자손이 없으면 None.
    fn settle_contents(&mut self, c: usize) -> Option<(f32, f32, f32, f32)> {
        let kids = self.get(c).map(|n| n.children.clone()).unwrap_or_default();
        let mut bbox: Option<(f32, f32, f32, f32)> = None;
        let mut placed: Vec<usize> = Vec::with_capacity(kids.len());
        for &k in &kids {
            let Some(kn) = self.get(k) else { continue };
            let rect = if style_is_contents(&kn.style) {
                self.settle_contents(k)
            } else if kn.style.display.as_deref() == Some("none") || style_is_fixed(&kn.style) {
                // fixed의 최종 배치는 뒤의 viewport 단계가 소유한다. 초기/이전 상자를
                // contents 보고용 경계에 합치거나 여기서 부모 좌표로 재기준화하지 않는다.
                None
            } else {
                let l = kn.layout;
                Some((l.x, l.y, l.x + l.width, l.y + l.height))
            };
            if let Some((x0, y0, x1, y1)) = rect {
                placed.push(k);
                bbox = Some(match bbox {
                    Some((a, b, c2, d)) => (a.min(x0), b.min(y0), c2.max(x1), d.max(y1)),
                    None => (x0, y0, x1, y1),
                });
            }
        }
        let (x0, y0, x1, y1) = bbox.unwrap_or((0.0, 0.0, 0.0, 0.0));
        for k in placed {
            if let Some(n) = self.get_mut(k) {
                n.layout.x -= x0;
                n.layout.y -= y0;
            }
        }
        if let Some(n) = self.get_mut(c) {
            n.layout = NodeLayout { x: x0, y: y0, width: x1 - x0, height: y1 - y0, baseline: BASELINE_NONE };
            n.dirty = false;
            n.subtree_dirty = false;
        }
        bbox
    }

    /// E10: `position:relative` 자식에 inset 시각 offset 적용.
    ///
    /// relative 는 in-flow 로 배치돼(형제·컨테이너 크기 불변) 자기 box 만 top/left/right/bottom
    /// 만큼 이동한다(CSS §9.4.3). solve_flex/block/grid 가 이미 배치한 자식 layout 을 옮기며,
    /// 자식 subtree 좌표는 부모 상대라 조상 누적(get_layouts_batch)이 함께 이동시킨다.
    ///
    /// left 우선(있으면 right 무시) / top 우선 — LTR 근사. % inset 은 containing block 크기
    /// 기준(라이브 편집 경로는 px 만 송신 — % offset 은 fixture 밖 근사).
    fn apply_relative_offsets(&mut self, flow_children: &[usize], avail_w: f32, container_h: f32) {
        for &c in flow_children {
            let Some(cn) = self.get(c) else { continue };
            if cn.style.position.as_deref() != Some("relative") {
                continue;
            }
            let cstyle = cn.style.clone();
            let ctx_x = self.ctx_for(avail_w);
            let ctx_y = self.ctx_for(container_h);
            let left = resolve_inset(cstyle.inset_left.as_deref(), &ctx_x);
            let right = resolve_inset(cstyle.inset_right.as_deref(), &ctx_x);
            let top = resolve_inset(cstyle.inset_top.as_deref(), &ctx_y);
            let bottom = resolve_inset(cstyle.inset_bottom.as_deref(), &ctx_y);
            let dx = match (left, right) {
                (Some(l), _) => l,
                (None, Some(r)) => -r,
                (None, None) => 0.0,
            };
            let dy = match (top, bottom) {
                (Some(t), _) => t,
                (None, Some(b)) => -b,
                (None, None) => 0.0,
            };
            if dx != 0.0 || dy != 0.0 {
                if let Some(n) = self.get_mut(c) {
                    n.layout.x += dx;
                    n.layout.y += dy;
                }
            }
        }
    }

    /// `position: static` 을 명시한 `handle` 의 absolute 자식을 positioned 조상이 놓는가 — 위로
    /// 명시 static 만 지나 처음 만나는 조상이 positioned 면 그 조상의 `place_static_descendant_absolutes`
    /// 가 containing block 으로 놓는다 (그 walk 도 명시 static 만 내려간다). 그때 흐름 부모가 자기
    /// 상자로 먼저 풀어 두지 않는다. **Why (2026-11-21)**: page body 가 프레임 (relative) + 내용
    /// (명시 static) 두 상자가 된 뒤 (5f0335963) 내용의 absolute 자식이 계산마다 내용 상자 · 프레임
    /// 두 available 로 풀려 한 칸 skip 캐시를 번갈아 덮었다 — 편집 1회가 absolute 자식 전부를 두 번
    /// 다시 풀었다 (600 요소 편집 9,076 → 18,076 solve).
    fn absolutes_placed_by_ancestor(&self, handle: usize) -> bool {
        let explicit_static =
            |n: &TreeNode| n.style.position.as_deref().map(str::trim) == Some("static");
        if !self.get(handle).is_some_and(explicit_static) {
            return false;
        }
        let mut cursor = self.get(handle).and_then(|n| n.parent);
        while let Some(parent) = cursor.and_then(|p| self.get(p)) {
            if !explicit_static(parent) {
                return style_is_positioned(parent.style.position.as_deref());
            }
            cursor = parent.parent;
        }
        false
    }

    /// `position:absolute|fixed` 자식 배치 (CSS out-of-flow).
    ///
    /// **containing block**: 가장 가까운 positioned 조상의 **padding box**. 본 엔진은
    /// 기본으로 **직계 부모를 containing block 으로 간주**한다 (catalog 는 흐름 상자에 position 을
    /// 싣지 않는다 — `relative` 가 기본 흐름 상자). 부모가 `position: static` 을 **명시**하면 그
    /// absolute 자식은 가장 가까운 positioned 조상이 다시 놓는다 (`place_static_descendant_absolutes`
    /// — ADR-164 재개, ADR-256 G5 예제 12).
    ///
    /// 좌표계: 형제 in-flow 자식과 동일하게 **부모 border-box 원점 기준 상대 좌표**를
    /// 기록한다(`solve_flex/block/grid` 의 `x + off_x` 와 같은 공간).
    ///
    /// 해석 규칙 (E11/ADR-156 P4.5 — `resolve_abs_axis`):
    /// - 양측 inset + 크기 auto → **stretch** / 양측 inset + definite + margin auto →
    ///   잉여 분배(센터링). 한쪽 inset → 그 기준 배치 (음수 inset·margin 허용).
    /// - 양측 auto → static 위치 유지. `width/height` auto → 자식 solve 결과(content).
    ///
    /// **의도적 미지원 (ADR-164 Phase 2 확정, 2026-07-25)** — Phase 0 실측
    /// (docs/adr/design/164-...-breakdown.md §7 0-3, 실사용 0건) 근거로 종결:
    /// - **containing block 조상 체인** — 2026-10-12 재개 (ADR-256 G5 예제 12: 작성자가
    ///   SliderFill 을 frame 으로 감싸면 positioned ancestor 2단). `position: static` 을 명시한
    ///   부모에 한해 조상 체인을 탄다 (catalog 가 부품을 감싼 layout frame 에만 싣는다 —
    ///   `catalogStaticPartFrame`). 위치 미지정 부모는 종전대로 직계 부모 (노드 `placement` 좌표).
    /// - **`fixed`**: 부모 기준 임시 배치는 생략하고 `compute_layout` 끝의
    ///   `place_fixed_boxes` 에서 page viewport 기준으로 한 번 배치한다.
    ///   sticky 는 in-flow 배치 + `sticky_constraints` (ADR-267).
    /// 부모가 leaf 의 used 크기를 정한 뒤 (block stretch · flex/grid stretch) 그 크기가 absolute
    /// 자식을 놓을 때 쓴 containing block 과 다르면, 자식을 used 크기로 다시 놓는다 (CSS 2 §10.1 —
    /// containing block = used padding box). 얕은 노드부터 — 다시 놓은 상자가 자기 absolute
    /// 자식의 containing block 이기도 하다. 같은 handle 은 마지막 기록만 본다.
    fn resettle_leaf_absolutes(&mut self) {
        let mut pending: Vec<(usize, f32, f32, f32)> = Vec::new();
        for entry in std::mem::take(&mut self.leaf_absolute_cbs).into_iter().rev() {
            if !pending.iter().any(|p| p.0 == entry.0) {
                pending.push(entry);
            }
        }
        let depth = |tree: &Self, mut h: usize| {
            let mut d = 0usize;
            while let Some(p) = tree.get(h).and_then(|n| n.parent) {
                d += 1;
                h = p;
            }
            d
        };
        pending.sort_by_key(|entry| depth(self, entry.0));
        for (handle, cb_w, cb_h, avail_w) in pending {
            // `position: static` 을 명시한 부모의 absolute 자식은 가장 가까운 positioned 조상이 놓는다
            //   (`place_static_descendant_absolutes`) — 그 부모 크기로 다시 놓지 않는다.
            let Some((w, h)) = self
                .get(handle)
                .filter(|n| n.style.position.as_deref().map(str::trim) != Some("static"))
                .map(|n| (n.layout.width, n.layout.height))
            else {
                continue;
            };
            if (w - cb_w).abs() <= 0.01 && (h - cb_h).abs() <= 0.01 {
                continue;
            }
            let abs: Vec<usize> = self
                .get(handle)
                .map(|n| n.children.clone())
                .unwrap_or_default()
                .into_iter()
                .filter(|&c| {
                    self.get(c).is_some_and(|cn| {
                        cn.style.display.as_deref() != Some("none")
                            && is_out_of_flow(cn.style.position.as_deref())
                    })
                })
                .collect();
            if abs.is_empty() {
                continue;
            }
            self.place_absolute_children(handle, &abs, w, h, avail_w);
            self.place_static_descendant_absolutes(handle, w, h, avail_w);
        }
        self.leaf_absolute_cbs.clear();
    }

    fn place_absolute_children(
        &mut self,
        handle: usize,
        abs_children: &[usize],
        container_w: f32,
        container_h: f32,
        avail_w: f32,
    ) {
        self.place_absolutes_in(handle, handle, abs_children, container_w, container_h, avail_w, (0.0, 0.0), true);
    }

    /// `place_absolute_children` 의 일반형 — containing block 은 `cb_owner` (border-box
    /// `container_w × container_h`), 흐름 (static position) 과 기록 좌표는 직계 부모 `flow_parent` 기준.
    /// `shift` = `flow_parent` border-box 원점의 `cb_owner` border-box 안 위치 (같으면 0).
    /// `cb_borders` = containing block 이 `cb_owner` 의 padding box (absolute). false = `container_w ×
    /// container_h` 그대로 `cb_owner` border-box 원점에서 (fixed 의 viewport — ADR-275 Phase 7).
    #[allow(clippy::too_many_arguments)]
    fn place_absolutes_in(
        &mut self,
        flow_parent: usize,
        cb_owner: usize,
        abs_children: &[usize],
        container_w: f32,
        container_h: f32,
        avail_w: f32,
        shift: (f32, f32),
        cb_borders: bool,
    ) {
        let handle = flow_parent;
        let style = self.get(cb_owner).map(|n| n.style.clone()).unwrap_or_default();
        let flow_style = self.get(flow_parent).map(|n| n.style.clone()).unwrap_or_default();
        let parent_ctx = self.ctx_for(avail_w);

        // containing block = 부모 padding box (CSS 2 §10.1) — 원점은 border 안쪽 (padding 포함), 크기는
        //   border-box − border. static position 만 content 원점 (padding+border) 에서 시작한다.
        //   종전엔 원점 · 크기를 content box 로 잡아 padding 있는 부모의 inset 이 padding 만큼 밀렸다
        //   (ADR-234 3d: ListBoxItem icon `left: 12px` 가 padding-left 34 위로 46).
        // static position 은 흐름 부모의 content 원점 (containing block 좌표로 옮겨 쓴다).
        let pb_start_x = pad_border_start(&flow_style, &parent_ctx, true) + shift.0;
        let pb_start_y = pad_border_start(&flow_style, &parent_ctx, false) + shift.1;
        let border = |v: Option<&str>| if cb_borders { resolve_border(v, &parent_ctx) } else { 0.0 };
        let border_start_x = border(style.border_left.as_deref());
        let border_start_y = border(style.border_top.as_deref());
        let border_total_x = border_start_x + border(style.border_right.as_deref());
        let border_total_y = border_start_y + border(style.border_bottom.as_deref());
        // container_w/h = border-box (호출부 계약).
        let cb_w = (container_w - border_total_x).max(0.0);
        let cb_h = (container_h - border_total_y).max(0.0);

        // flex · grid 부모의 static position 은 흐름 누적이 아니라 부모 content box 안의 정렬 자리다.
        let flow_box = if flow_parent == cb_owner && cb_borders {
            (container_w, container_h)
        } else {
            self.get(flow_parent).map(|n| (n.layout.width, n.layout.height)).unwrap_or_default()
        };
        // grid 가 스스로 containing block 이면 `auto` 라인의 영역은 padding box 다 (css-grid-1 §9.1).
        let in_padding_box = flow_parent == cb_owner
            && cb_borders
            && matches!(flow_style.display.as_deref().map(str::trim), Some("grid") | Some("inline-grid"));
        let (static_start, static_size) = if in_padding_box {
            ((border_start_x, border_start_y), (cb_w, cb_h))
        } else {
            (
                (pb_start_x, pb_start_y),
                (
                    (flow_box.0 - axis_pad_border(&flow_style, &parent_ctx, true)).max(0.0),
                    (flow_box.1 - axis_pad_border(&flow_style, &parent_ctx, false)).max(0.0),
                ),
            )
        };

        // static position (E11 ②) — inset 무지정 시 정상 흐름 위치를 유지한다.
        //   block 흐름 근사: static_y = 문서 순서상 선행 in-flow 형제들의 누적 하단,
        //   static_x = content 원점(pb_start_x). display:none/out-of-flow 는 흐름 비참여.
        let all_children = self
            .get(handle)
            .map(|n| n.children.clone())
            .unwrap_or_default();
        let mut static_pos: Vec<(usize, f32, f32)> = Vec::new();
        let mut flow_bottom = pb_start_y;
        for &ch in &all_children {
            let Some(cnode) = self.get(ch) else { continue };
            if cnode.style.display.as_deref() == Some("none") {
                continue;
            }
            if is_out_of_flow(cnode.style.position.as_deref()) {
                static_pos.push((ch, pb_start_x, flow_bottom));
            } else {
                let l = cnode.layout;
                flow_bottom = (l.y + shift.1 + l.height).max(flow_bottom);
            }
        }

        for &c in abs_children {
            // fixed는 viewport 단계에서만 배치한다. 부모 기준 임시 solve는 최종 캐시를
            // 덮어쓰며, in-flow의 크기에도 기여하지 않는다.
            if cb_borders && self.get(c).is_some_and(|n| style_is_fixed(&n.style)) { continue; }
            let fixed_gen = (!cb_borders && self.measure_depth == 0)
                .then(|| self.get(c).map(|n| n.subtree_gen.max(self.viewport_gen))).flatten();
            let cached_size = fixed_gen.and_then(|gen| self.get(c)?.fixed_size
                .filter(|&(g, w, h, _, _)| g == gen && w == cb_w && h == cb_h)
                .map(|(_, _, _, w, h)| (w, h)));
            // 자식 solve — available = containing block (%/auto 해석 기준).
            //
            // **auto 폭 컨테이너는 shrink-to-fit** (CSS 2.1 §10.3.7 — left · right 가 동시에 지정되지 않으면
            //   used width = min(max-content, max(min-content, 가용 폭))). 종전엔 containing block 폭으로 한 번
            //   solve 해 그 안의 `%` 자식 (Disclosure 헤더 `width:100%`) 이 containing block 에 풀리고, block
            //   컨테이너는 텍스트 자식까지 가용 폭으로 퍼져 absolute Disclosure · frame 이 페이지 폭 1920 이
            //   됐다 (Chrome: 내용 폭 168 — 사용자 신고 2026-09-24). fit 확정 뒤 그 폭으로 다시 solve 한다
            //   (`solve_block_child` 의 atomic inline shrink-to-fit 과 같은 순서 · 재-solve 전 dirty 필수).
            let (mut w, mut h) = if let Some(size) = cached_size {
                size
            } else {
                match self.absolute_shrink_to_fit_width(c, cb_w) {
                    Some(fit_border_box) => {
                        // 측정은 with_measure_pass가 복원한다. fixed의 같은 최종 제약은
                        // solve_node의 dirty/available 게이트로 clean 본문을 재사용한다.
                        if cb_borders || self.get(c).is_none_or(|n| n.last_avail != Some((fit_border_box, cb_h))) {
                            self.mark_subtree_dirty(c);
                        }
                        self.solve_node(c, fit_border_box, cb_h)
                    }
                    None => self.solve_node(c, cb_w, cb_h),
                }
            };

            let cstyle = self.get(c).map(|n| n.style.clone()).unwrap_or_default();
            let child_is_container = self
                .get(c)
                .map(|node| !node.children.is_empty())
                .unwrap_or(false);
            // inset % 는 containing block 기준 (CSS) — 축별 ctx.
            let ctx_x = self.ctx_for(cb_w);
            let ctx_y = self.ctx_for(cb_h);

            // 명시 크기 유무 — 명시 길이는 solve 반환 대신 스타일 값, 아니면 아래에서 border-box 로 복원.
            let has_w = resolve_dimension_opt(cstyle.width.as_deref(), &ctx_x).is_some();
            let has_h = resolve_dimension_opt(cstyle.height.as_deref(), &ctx_y).is_some();
            // 자기 정렬 (`justify-self` 가로 · `align-self` 세로) — 양쪽 inset 일 때만 inset 영역 안에서
            //   적용된다 (css-position-3 §4.3). 한쪽만이면 그 inset 기준 배치라 정렬이 없다.
            let both = |a: Option<&str>, b: Option<&str>| {
                let set = |v: Option<&str>| v.is_some_and(|s| !s.trim().eq_ignore_ascii_case("auto"));
                set(a) && set(b)
            };
            let align_x = parse_abs_self_align(cstyle.justify_self.as_deref())
                .filter(|_| both(cstyle.inset_left.as_deref(), cstyle.inset_right.as_deref()));
            let align_y = parse_abs_self_align(cstyle.align_self.as_deref())
                .filter(|_| both(cstyle.inset_top.as_deref(), cstyle.inset_bottom.as_deref()));
            // 크기가 정해졌는가 — 늘이기 제외 판정 (`resolve_abs_axis` · 늘이기 재solve) 에만 쓴다.
            //   명시 길이 ∨ 키워드 크기 (`fit-content` 는 auto 가 아니라 늘이지 않는다 — CSS 2 §10.3.7,
            //   ADR-275 F10) ∨ stretch 아닌 자기 정렬 (auto 크기 = fit-content). padding · border 가산 /
            //   leaf layout 읽기는 위 `has_w/h` (명시 길이) 그대로 — 키워드 크기의 solve 반환은
            //   content-box 다 (리뷰 r1 H2 · F14).
            let size_fixed_w = has_w || size_is_intrinsic_keyword(cstyle.width.as_deref()) || align_x.is_some();
            let size_fixed_h = has_h || size_is_intrinsic_keyword(cstyle.height.as_deref()) || align_y.is_some();
            let ew = resolve_dimension(cstyle.width.as_deref(), &ctx_x);
            let eh = resolve_dimension(cstyle.height.as_deref(), &ctx_y);
            if ew > 0.0 {
                w = ew;
            }
            if eh > 0.0 {
                h = eh;
            }

            // solve_* 는 auto 크기 컨테이너의 content-box를 부모 배치 커널에 반환한다.
            // 일반 flow에서는 그 커널이 padding/border를 더해 border-box를 기록하지만,
            // absolute 자식은 이 경로에서 직접 layout을 기록하므로 같은 변환이 필요하다.
            //
            // leaf 도 auto 축은 **content-box** 로 보고한다 (2026-09-18 박스 계약 — `contentHeight`
            // 스칼라 · `resolve_leaf_intrinsic_width` · aspect 전송값). 자기 layout 은 border-box
            // (`w_box`/`h_box`) 로 이미 적혀 있으므로 그 값을 읽는다 — 스칼라 없이 auto 인 축은
            // layout == 반환값이라 무변경. 종전 "leaf 반환은 이미 border-box" 가정은 absolute Button
            // 높이를 20 (Chrome 30) 으로 냈다 (ADR-224 §6.1 live).
            if cached_size.is_some() {
                // 최종 크기는 이미 border-box다. padding/border를 다시 더하지 않는다.
            } else if child_is_container {
                if !has_w {
                    w += axis_pad_border(&cstyle, &ctx_x, true);
                }
                if !has_h {
                    h += axis_pad_border(&cstyle, &ctx_y, false);
                }
            } else if let Some(leaf) = self.get(c).map(|n| n.layout) {
                if !has_w {
                    w = leaf.width;
                }
                if !has_h {
                    h = leaf.height;
                }
            }

            let left = resolve_inset(cstyle.inset_left.as_deref(), &ctx_x);
            let right = resolve_inset(cstyle.inset_right.as_deref(), &ctx_x);
            let top = resolve_inset(cstyle.inset_top.as_deref(), &ctx_y);
            let bottom = resolve_inset(cstyle.inset_bottom.as_deref(), &ctx_y);

            // margin — auto 는 잉여 공간 흡수(E11 ③) 대상이라 별도 감지, 그 외 음수 허용
            // (translate(-50%) 에뮬레이션 채널).
            let ml_auto = cstyle.margin_left.as_deref() == Some("auto");
            let mr_auto = cstyle.margin_right.as_deref() == Some("auto");
            let mt_auto = cstyle.margin_top.as_deref() == Some("auto");
            let mb_auto = cstyle.margin_bottom.as_deref() == Some("auto");
            let ml = if ml_auto {
                0.0
            } else {
                resolve_signed(cstyle.margin_left.as_deref(), &ctx_x)
            };
            let mr = if mr_auto {
                0.0
            } else {
                resolve_signed(cstyle.margin_right.as_deref(), &ctx_x)
            };
            let mt = if mt_auto {
                0.0
            } else {
                resolve_signed(cstyle.margin_top.as_deref(), &ctx_y)
            };
            let mb = if mb_auto {
                0.0
            } else {
                resolve_signed(cstyle.margin_bottom.as_deref(), &ctx_y)
            };

            let aligned_static = static_alignment(&flow_style, &cstyle);
            let (sx, sy) = match aligned_static {
                Some(_) => static_start,
                None => static_pos
                    .iter()
                    .find(|&&(h, _, _)| h == c)
                    .map(|&(_, x, y)| (x, y))
                    .unwrap_or((pb_start_x, pb_start_y)),
            };

            // 축별 배치 — x/y 대칭 (stretch / margin auto / static 을 한 함수로).
            // min/max 는 containing block 기준 (%) — used size 는 clamp 뒤 값이다
            // (CSS §10.4 / §10.7 — 2026-09-07 Taffy 대조 B4·B4c, Chrome 100 vs 종전 300/400).
            let min_w = resolve_dimension_opt(cstyle.min_width.as_deref(), &ctx_x);
            let max_w = resolve_dimension_opt(cstyle.max_width.as_deref(), &ctx_x);
            let min_h = resolve_dimension_opt(cstyle.min_height.as_deref(), &ctx_y);
            let max_h = resolve_dimension_opt(cstyle.max_height.as_deref(), &ctx_y);
            let (x, nw) = resolve_abs_axis(
                border_start_x, cb_w, left, right, w, size_fixed_w, (min_w, max_w), ml, mr, ml_auto,
                mr_auto, sx, align_x, true,
            );
            let (y, nh) = resolve_abs_axis(
                border_start_y, cb_h, top, bottom, h, size_fixed_h, (min_h, max_h), mt, mb, mt_auto,
                mb_auto, sy, align_y, false,
            );
            // 정렬 자리는 used size 가 정해진 뒤에 나온다 (넘치면 음수 — flex · grid 의 위치 정렬과 같다).
            let (x, y) = match aligned_static {
                Some((fx, fy)) => (
                    if left.is_none() && right.is_none() {
                        x + fx * (static_size.0 - nw - ml - mr)
                    } else {
                        x
                    },
                    if top.is_none() && bottom.is_none() {
                        y + fy * (static_size.1 - nh - mt - mb)
                    } else {
                        y
                    },
                ),
                None => (x, y),
            };

            // 늘이기 (양측 inset · auto 축) 로 상자가 solve 결과와 달라졌으면, 늘어난 크기를 고정한 채
            //   상자를 다시 푼다 — in-flow 자식이 그 크기 안에 배치된다 (Blink `out_of_flow_layout_part.cc`
            //   — 늘인 크기를 고정 available 로 자식 배치). 종전엔 absolute 자식만 다시 놓아 in-flow 자식은
            //   늘이기 전 (containing block 폭 · 내용 높이) 결과가 남았다 (Chromium 재대조 B-NEW-1 — `left ·
            //   right` 10 안 `width:100%` 자식 200 / Chrome 180). 고정은 이 solve 동안의 명시 크기 (border-box)
            //   로 하고 원래 style 로 되돌린다 — 다음 pass 의 증분 skip 은 같은 크기를 돌려준다.
            let stretch_w = !size_fixed_w && (nw - w).abs() > 0.01;
            let stretch_h = !size_fixed_h && (nh - h).abs() > 0.01;
            let stretched = stretch_w || stretch_h;
            if child_is_container && stretched {
                if let Some(original) = self.get(c).map(|n| n.style.clone()) {
                    if let Some(n) = self.get_mut(c) {
                        let fixed = Rc::make_mut(&mut n.style);
                        if stretch_w {
                            fixed.width = Some(format!("{nw}px"));
                        }
                        if stretch_h {
                            fixed.height = Some(format!("{nh}px"));
                        }
                    }
                    self.mark_subtree_dirty(c);
                    self.solve_node(c, cb_w, cb_h);
                    if let Some(n) = self.get_mut(c) {
                        n.style = original;
                        // (자기 폭을 포함하는 측정 캐시는 고정 크기로 잰 값일 수 있다.)
                        n.intrinsic_w = None;
                    }
                }
            }
            if let Some(n) = self.get_mut(c) {
                // out-of-flow: baseline 은 부모 전파에 참여하지 않지만 자식 자신의
                // 값(자기 solve 기록)은 보존한다 (ADR-923 Phase 2).
                let baseline = n.layout.baseline;
                n.layout = NodeLayout { x: x - shift.0, y: y - shift.1, width: nw, height: nh, baseline };
                n.dirty = false;
                n.subtree_dirty = false;
                if let Some(gen) = fixed_gen { n.fixed_size = Some((gen, cb_w, cb_h, nw, nh)); }
            }
            // 늘어난 상자는 자기 absolute 자식의 containing block 이기도 하다 (CSS 2 §10.1 — used size
            //   뒤). 위 재-solve 가 놓았지만, 위치 미지정 자손 체인 (static 부모) 까지 다시 놓는다.
            //   종전 결함: ADR-256 Phase 7 판독 M1 (react-aria Slider 예제의 `.track` 안 SliderFill).
            if child_is_container && stretched {
                let grand: Vec<usize> = self
                    .get(c)
                    .map(|n| n.children.clone())
                    .unwrap_or_default()
                    .into_iter()
                    .filter(|&g| {
                        self.get(g).is_some_and(|gn| {
                            gn.style.display.as_deref() != Some("none")
                                && is_out_of_flow(gn.style.position.as_deref())
                        })
                    })
                    .collect();
                if !grand.is_empty() {
                    self.place_absolute_children(c, &grand, nw, nh, cb_w);
                }
                self.place_static_descendant_absolutes(c, nw, nh, cb_w);
            }
        }
    }

    /// 같은 서브트리 세대의 요약은 재사용한다. 처음/구조 변경 때만 하위 요약을 모은다.
    fn fixed_subtree_count(&mut self, handle: usize) -> usize {
        let Some(node) = self.get(handle) else { return 0 };
        let gen = node.subtree_gen;
        if let Some((cached_gen, count)) = node.fixed_subtree {
            if gen == cached_gen { return count; }
        }
        let mut count = usize::from(style_is_fixed(&node.style));
        let children = node.children.clone();
        for child in children { count += self.fixed_subtree_count(child); }
        if let Some(node) = self.get_mut(handle) { node.fixed_subtree = Some((gen, count)); }
        count
    }

    /// ADR-275 Phase 7 (사용자 결정 6, 2026-10-20) — `position: fixed` 상자를 viewport 기준으로 다시
    /// 놓는다. viewport = page root (compute root 의 직계 자식 — catalog 의 `catalog:root` 아래 page
    /// body. 직계 부모가 compute root 면 그 root) 의 border-box 원점 + `set_viewport` 크기 (없으면 page
    /// root 크기). page 가 저작 높이로 화면보다 길어도 viewport 는 스크롤 0 의 화면 하나다 (Preview iframe).
    /// 크기 · `%` · inset 은 viewport 기준, 기록 좌표는 종전대로 직계 부모 border-box 기준
    /// (`place_absolutes_in` shift). 정상 배치가 끝난 뒤 돈다 — 위치가 page 안 조상 좌표의 합이라서.
    /// 미지원: transform · filter 조상 (CSS 는 그 조상을 containing block 으로 삼는다 — 저작 입력 없음).
    fn place_fixed_boxes(&mut self, root: usize) {
        self.fixed_subtree_count(root);
        // (node, page root, node 의 border-box 원점의 page root 안 위치)
        let mut stack: Vec<(usize, usize, f32, f32)> = vec![(root, root, 0.0, 0.0)];
        while let Some((node, page, off_x, off_y)) = stack.pop() {
            let Some(n) = self.get(node) else { continue };
            if n.style.display.as_deref() == Some("none") {
                continue;
            }
            let children = n.children.clone();
            let fixed: Vec<usize> = children
                .iter()
                .copied()
                .filter(|&c| {
                    self.get(c).is_some_and(|cn| {
                        cn.style.display.as_deref() != Some("none") && style_is_fixed(&cn.style)
                    })
                })
                .collect();
            if !fixed.is_empty() {
                let (vw, vh) = self.viewport.unwrap_or_else(|| {
                    self.get(page).map(|p| (p.layout.width, p.layout.height)).unwrap_or((0.0, 0.0))
                });
                self.place_absolutes_in(node, page, &fixed, vw, vh, vw, (off_x, off_y), false);
            }
            for &c in children.iter().rev() {
                let Some(cn) = self.get(c) else { continue };
                if cn.fixed_subtree.is_some_and(|(_, count)| count == 0) { continue; }
                if node == root {
                    stack.push((c, c, 0.0, 0.0));
                } else {
                    stack.push((c, page, off_x + cn.layout.x, off_y + cn.layout.y));
                }
            }
        }
    }

    /// ADR-164 재개 (ADR-256 G5 예제 12): `handle` 이 positioned (`relative` · `absolute` · `fixed` ·
    /// `sticky`) 이면, `position: static` 을 명시한 흐름 자손 (작성자가 부품을 감싼 layout frame) 의
    /// absolute 자식을 `handle` 의 padding box 기준으로 다시 놓는다 (CSS 2 §10.1 — nearest positioned
    /// ancestor). 자손 탐색은 positioned 자손 · display:none · 위치 미지정 부모에서 멈춘다 — 위치를
    /// 명시하지 않은 부모의 absolute 자식은 종전대로 그 부모 기준 (노드 `placement` 좌표).
    /// `container_w × container_h` = `handle` 의 border-box.
    fn place_static_descendant_absolutes(
        &mut self,
        handle: usize,
        container_w: f32,
        container_h: f32,
        avail_w: f32,
    ) {
        let positioned = self
            .get(handle)
            .is_some_and(|n| style_is_positioned(n.style.position.as_deref()));
        if !positioned {
            return;
        }
        let mut stack: Vec<(usize, f32, f32)> = self
            .get(handle)
            .map(|n| n.children.clone())
            .unwrap_or_default()
            .into_iter()
            .filter_map(|c| self.get(c).map(|cn| (c, cn.layout.x, cn.layout.y)))
            .collect();
        while let Some((node, off_x, off_y)) = stack.pop() {
            let Some(n) = self.get(node) else { continue };
            if n.style.display.as_deref() == Some("none")
                || n.style.position.as_deref().map(str::trim) != Some("static")
            {
                continue;
            }
            let children = n.children.clone();
            let mut abs: Vec<usize> = Vec::new();
            for &c in &children {
                let Some(cn) = self.get(c) else { continue };
                if cn.style.display.as_deref() == Some("none") {
                    continue;
                }
                if is_out_of_flow(cn.style.position.as_deref()) {
                    abs.push(c);
                } else {
                    stack.push((c, off_x + cn.layout.x, off_y + cn.layout.y));
                }
            }
            if !abs.is_empty() {
                self.place_absolutes_in(
                    node,
                    handle,
                    &abs,
                    container_w,
                    container_h,
                    avail_w,
                    (off_x, off_y),
                    true,
                );
            }
        }
    }

    /// absolute 자식의 shrink-to-fit border-box 폭 (CSS 2.1 §10.3.7). 폭이 auto 인 **컨테이너** 이고 left ·
    /// right 가 동시에 지정되지 않았을 때만 — 둘 다 지정이면 stretch (`resolve_abs_axis`), 명시 폭 · leaf
    /// (측정 스칼라가 폭을 정한다) 는 종전 경로. 가용 폭 = containing block − 지정된 inset − margin.
    fn absolute_shrink_to_fit_width(&mut self, c: usize, cb_w: f32) -> Option<f32> {
        let (cstyle, has_children) = {
            let n = self.get(c)?;
            (n.style.clone(), !n.children.is_empty())
        };
        if !has_children || !matches!(cstyle.width.as_deref(), None | Some("auto")) {
            return None;
        }
        let set = |v: Option<&str>| v.map(|s| s.trim() != "auto").unwrap_or(false);
        let left_set = set(cstyle.inset_left.as_deref());
        let right_set = set(cstyle.inset_right.as_deref());
        // 양쪽 inset 이면 늘이기 — 단 자기 정렬이 stretch 가 아니면 inset 영역 안의 fit-content
        //   (css-position-3 §4.3 · ADR-275 A4).
        if left_set && right_set && parse_abs_self_align(cstyle.justify_self.as_deref()).is_none() {
            return None;
        }
        let cache_gen = if style_is_fixed(&cstyle) && self.measure_depth == 0 {
            let node = self.get(c)?;
            let gen = node.subtree_gen.max(self.viewport_gen);
            if let Some((cached_gen, cached_cb, fit)) = node.fixed_fit {
                if gen == cached_gen && cb_w == cached_cb { return Some(fit); }
            }
            Some(gen)
        } else { None };
        let ctx = self.ctx_for(cb_w);
        let (min_w, max_w) = self.measure_intrinsic_width(c)?;
        let pbh = axis_pad_border(&cstyle, &ctx, true);
        let margin = |v: Option<&str>| {
            if v == Some("auto") { 0.0 } else { resolve_signed(v, &ctx) }
        };
        let margins = margin(cstyle.margin_left.as_deref()) + margin(cstyle.margin_right.as_deref());
        let inset = |set: bool, v: Option<&str>| if set { resolve_inset(v, &ctx).unwrap_or(0.0) } else { 0.0 };
        let insets = inset(left_set, cstyle.inset_left.as_deref()) + inset(right_set, cstyle.inset_right.as_deref());
        let avail_content = (cb_w - insets - margins - pbh).max(0.0);
        let fit = max_w.min(min_w.max(avail_content));
        let fit = fit + pbh;
        if let Some(gen) = cache_gen {
            if let Some(node) = self.get_mut(c) { node.fixed_fit = Some((gen, cb_w, fit)); }
        }
        Some(fit)
    }

    /// flex 컨테이너 solve — 자식 재귀 → `flex.rs` 배치 → 컨테이너 크기 도출.
    fn solve_flex(
        &mut self,
        handle: usize,
        children: &[usize],
        explicit_w: f32,
        explicit_h: f32,
        avail_w: f32,
        avail_h: f32,
    ) -> (f32, f32) {
        // 컨테이너 스타일에서 flex 파라미터 추출.
        let style = self.get(handle).map(|n| n.style.clone()).unwrap_or_default();
        let direction = parse_flex_direction(style.flex_direction.as_deref());
        let is_row = direction == flex::DIR_ROW;
        let justify = parse_justify_content(style.justify_content.as_deref());
        let align_items = parse_align_items(style.align_items.as_deref());
        let align_content = parse_align_content(style.align_content.as_deref());
        let wrap = parse_flex_wrap(style.flex_wrap.as_deref());

        let parent_ctx = self.ctx_for(avail_w);
        // 컨테이너 자신의 pad_border (% 는 부모 available 기준 — CSS containing block).
        let own_pb_h = axis_pad_border(&style, &parent_ctx, true);
        let own_pb_v = axis_pad_border(&style, &parent_ctx, false);
        let off_x = pad_border_start(&style, &parent_ctx, true);
        let off_y = pad_border_start(&style, &parent_ctx, false);

        // 자식 available = 컨테이너 content box. explicit(border-box) 이면 감산,
        // auto stretch 이면 상속 available 에서 **자기 inline margin** 과 pad/border 를 감산
        // (`auto_content_avail_w`). 음수 available 은 indefinite 센티넬 — 감산 없이 보존.
        let child_avail_w = if explicit_w > 0.0 {
            spec_to_content(explicit_w, own_pb_h)
        } else {
            auto_content_avail_w(&style, &parent_ctx, avail_w, own_pb_h)
        };
        // `explicit_h` 0 은 "미지정" 센티넬이라, 높이가 **확정 0** 인 컨테이너 (저작 `0px` ·
        //   부모 flex 분배/stretch 가 0 으로 확정한 used 값) 는 따로 판정한다. 그 column main 은
        //   definite 0 이고 자식은 그 안에서 줄어든다 (CSS-FLEXBOX-1 §9.8 — 실측: `height:
        //   fit-content` + overflow hidden 인 Card preview 가 0 으로 눌리면 안의 `height:200px`
        //   Image 도 0, 종전 엔진은 indefinite 로 풀어 200 을 유지).
        let zero_h_definite = self.definite_zero_height
            && explicit_h <= 0.0
            && self.height_is_definite_zero(handle, avail_h);
        let child_avail_h = if explicit_h > 0.0 {
            spec_to_content(explicit_h, own_pb_v)
        } else if zero_h_definite {
            0.0
        } else if avail_h >= 0.0 {
            (avail_h - own_pb_v).max(0.0)
        } else {
            avail_h
        };
        // 자식이 percent **height** 를 해소하는 containing block 높이 — 컨테이너 height 가
        //   **명시 definite** 일 때만 실축, auto 면 INDEFINITE (CSS §10.5). `child_avail_h` 는
        //   부모가 내려준 available 이라 auto 여도 양수라, 자식 재귀 solve 에 그대로 내리면
        //   자식이 `height:50%` 를 **상속 available** 로 해소한다. `solve_block` 의 동명
        //   게이트와 같은 규칙이고 flex 에만 빠져 있었다 (2026-07-27).
        //   축 무관 — 블록 축에는 stretch 가 없어 row/column 어느 쪽 cross 든 동일하다.
        //   ADR-206: aspect 전송값 (`pct_base_h`) 이 있으면 그 content 높이가 `%` base 다 — 컨테이너
        //   자신은 여전히 auto (cross_definite_self 불변, stretch 없음).
        let pct_base_h = self.get(handle).and_then(|n| n.pct_base_h);
        let child_containing_h = if explicit_h > 0.0 {
            child_avail_h
        } else if let Some(b) = pct_base_h {
            spec_to_content(b, own_pb_v).max(0.0)
        } else {
            INDEFINITE_AVAIL
        };
        // 자식 write / gap 해석 ctx 는 content 폭 기준 (자식 % 의 containing block).
        let ctx = self.ctx_for(child_avail_w);
        let gap_row = resolve_gap(style.row_gap.as_deref(), &ctx);
        let gap_col = resolve_gap(style.column_gap.as_deref(), &ctx);
        // main/cross gap 매핑 (row → main=column_gap, cross=row_gap).
        let (gap_main, gap_cross) =
            if is_row { (gap_col, gap_row) } else { (gap_row, gap_col) };

        // **cross 축 `%` 기준 = 컨테이너 자신의 cross 가 definite 일 때만 available**.
        //
        // CSS §10.2: `%` 크기는 containing block 의 해당 축이 **content 에 의존(shrink-to-fit)**
        // 이면 `auto` 로 푼다 — 그 축 크기가 아직 자식으로부터 도출되는 중이라 참조할 확정값이 없다.
        //
        // definite 판정 2가지 (둘 중 하나면 definite):
        //   (a) 자신이 그 축에 **명시 크기** 보유 (`explicit_*`)
        //   (b) **부모가 그 축의 definite available 을 내려줌** (`avail_* >= 0`) — block 부모의
        //       block-level 자식은 부모 폭으로 **stretch** 되므로 width 가 확정이다. 반대로
        //       shrink-wrap 하는 부모(예: flex `align-items:flex-start` 의 cross)는 자식에게
        //       **INDEFINITE_AVAIL(음수)** 를 내려보내 "네 크기는 네 콘텐츠가 정한다" 를 알린다.
        //
        // **Why (DatePicker, 2026-07-14)**:
        //   - shrink-wrap 부모: `body(flex column, align-items:flex-start) > DatePicker(width 미지정)
        //     > SelectTrigger(width:100%)`. 자식의 100% 를 상속 available(350)로 풀면 trigger 가
        //     350 → shrink-to-fit 이어야 할 DatePicker 가 그걸 감싸며 350 으로 팽창(DOM 113.1).
        //   - stretch 부모: `body(block) > DatePicker(width 미지정) > SelectTrigger(width:100%)`.
        //     여기선 DatePicker 가 block-level 이라 **390 으로 stretch** → trigger 100% = 390 이
        //     정답이다(DOM 390). (a) 만 보면 이 케이스가 indefinite 로 오판돼 trigger 가 160 으로
        //     수축한다 — (b) 가 그 구분을 담당.
        //
        // main 축(`ctx`/`main_ctx`) 과 padding/margin/gap 은 **기존 그대로** available 기준 —
        //   available 자체를 죽이면 shrink-to-fit 의 상한과 main 축 배치가 무너진다
        //   (초기 시도에서 SelectValue width 0 회귀). 바뀌는 건 **cross 축 `%` 해석뿐**.
        //
        // **(b) 는 인라인 축 전용이다 (2026-07-27)**: 위 DatePicker 근거는 전부 **폭** 이야기다
        //   — block 레벨 stretch 는 인라인 축에만 적용된다. 블록 축에서 `height:auto` 는
        //   "내용 크기" 라, 부모가 definite available 을 내려줘도 **높이는 확정되지 않는다**
        //   (CSS §10.5: percentage height 는 containing block 높이가 definite 일 때만 해소).
        //   `solve_block` 의 `child_containing_h` 게이트(`explicit_h > 0.0`)와 같은 규칙이고,
        //   flex cross 축에만 빠져 있었다.
        //
        //   실측(2026-07-27 CSS 정합 sweep): `flex(row, width:300, height 미지정)` 안의
        //   `height:50%` 자식이 상속 available 600 의 절반인 **300** 으로 해소 (DOM 은 0 —
        //   `%` → auto → 내용 없음). 컨테이너도 그만큼 부풀었다.
        let cross_definite_self = if is_row {
            explicit_h > 0.0
        } else {
            explicit_w > 0.0 || avail_w >= 0.0
        };
        let cross_ctx = if cross_definite_self {
            self.ctx_for(if is_row { child_avail_h } else { child_avail_w })
        } else if is_row && pct_base_h.is_some() {
            self.ctx_for(child_containing_h) // ADR-206 aspect 전송값이 `%` base
        } else {
            self.ctx_for(INDEFINITE_AVAIL)
        };

        // 1) 자식 재귀 solve → 각 자식 content 크기 확보.
        //
        // **cross 를 stretch 하지 않는 컨테이너는 auto-cross 자식에게 indefinite cross
        //   available 을 내린다.** `align-items` 가 stretch(기본값)면 auto-cross 자식은 컨테이너
        //   cross 로 늘어나므로 containing block 이 확정이다. flex-start/center/end 면 그 자식은
        //   **shrink-to-fit** — 자기 콘텐츠가 크기를 정하므로, 그 자식이 **컨테이너**일 때 그
        //   안쪽 `%` cross 가 참조할 확정 basis 가 없다(CSS §10.2 → `%` → auto). 이 신호가 자식의
        //   `cross_definite_self` 규칙 (b)(`avail_* >= 0`) 로 전달된다.
        //
        //   **단, cross 를 명시한 자식은 예외 (2026-07-14)**: `align-items` 는 *auto-cross 자식을
        //   늘릴지*만 정할 뿐, **cross 를 명시한 자식에는 아무 영향이 없다**. 그런 자식의 cross 는
        //   `align-items` 와 무관하게 **확정**이다. 이 예외가 없으면 `align-items:flex-start` 인
        //   컨테이너 밑에서 `width:100%` 로 폭이 확정된 자식(SelectTrigger)까지 indefinite 를 받아
        //   → 그 자식의 main(row=width) 이 indefinite → **flex grow 분배가 통째로 skip**
        //   (flex.rs Step 0 early return) → `flex:1`(basis 0%) 인 DateInput 이 **폭 0 으로 붕괴**
        //   했다 (DOM 은 grow 로 308). 반대로 예외를 자식별이 아니라 컨테이너 전체로 넓히면
        //   (cross_definite_self 로 판정) width 미지정 DatePicker 가 shrink-to-fit 을 잃고
        //   available(350)로 팽창한다 — 그래서 **자식별 판정**이어야 한다.
        //
        //   **주의 — 축을 정확히**: row 컨테이너의 cross 는 **height**, column 은 **width**.
        //   초기 시도가 이걸 `%` 해석 컨텍스트와 뒤섞어(`align-items:center` row trigger 가
        //   자식에게 indefinite height 를 내려 SelectValue 가 0) 회귀를 냈다. 여기서 내리는 건
        //   **available 뿐**이고, `%` 해석은 위 `cross_ctx` 가 별도로 담당한다.
        //   **stretch 판정은 자식별** (2026-09-17): `align-self` 가 컨테이너 `align-items` 를
        //   override 한다 (§8.3). `align-items:center` 컨테이너 밑의 `align-self:stretch` 자식은
        //   cross 가 확정이고, 반대로 `align-items:stretch` 밑의 `align-self:center` 자식은
        //   shrink-to-fit 이다. 종전엔 컨테이너 값만 봐서 전자가 indefinite 를 받았고 — 그 자식이
        //   row 컨테이너면 main(=width) 이 indefinite → Step 0 early return → 손자 `flex:1 1 0%`
        //   (Size Mode Fill) 가 **폭 0** 으로 붕괴했다 (body column align-items:center >
        //   Section align-self:stretch > frame×2 가 캔버스에서 2×2). cross 축 auto margin 은
        //   stretch 를 무효화한다 (§8.1) — `flex_item_stretches_cross` 가 같이 본다.
        let child_cross_solve = |c: usize| -> (f32, f32) {
            let Some(n) = self.get(c) else {
                return (child_avail_w, child_containing_h);
            };
            if flex_item_stretches_cross(&n.style, align_items, is_row) {
                return (child_avail_w, child_containing_h);
            }
            // 자식이 cross 를 **명시**했으면 align-items 와 무관하게 확정 → available 유지.
            // intrinsic 키워드 (`fit-content` 포함) 도 명시다 (2026-10-13 — Chrome oracle): `fit-content`
            // 는 clamp(min, **available**, max) 이고 자기 `%` min/max 는 containing block 폭 기준이다.
            // 종전엔 `fit-content` 를 auto 처럼 indefinite 로 내려 `max-width: 100%` 가 풀리지 않았고,
            // 상자만 부모 커널이 clamp 해 자식은 clamp 이전 폭에 놓였다 (column 175 > fit-content 내용 238
            // + `max-width: 100%` → 상자 175 / 자식 238, Chrome 175 / 175).
            let cross_raw = if is_row {
                n.style.height.as_deref()
            } else {
                n.style.width.as_deref()
            };
            let child_cross_explicit = cross_raw
                .map(|v| {
                    let t = v.trim();
                    !t.is_empty() && !t.eq_ignore_ascii_case("auto")
                })
                .unwrap_or(false);
            if child_cross_explicit {
                (child_avail_w, child_containing_h)
            } else if is_row {
                (child_avail_w, INDEFINITE_AVAIL) // row → cross = height
            } else if intrinsic_mode(child_avail_w).is_some() {
                // 측정 중이면 모드를 그대로 내린다 (2026-12-29): 기여의 min-content 는 자식의
                //   min-content 다. indefinite 로 바꾸면 자식이 max-content 로 답해, column 안의
                //   글자가 줄지 않았다 (좁은 row 안 Checkbox: Chrome 91 / 엔진 206).
                (child_avail_w, child_containing_h)
            } else {
                (INDEFINITE_AVAIL, child_containing_h) // column → cross = width
            }
        };
        let mut child_solves: Vec<(f32, f32)> = children.iter().map(|&c| child_cross_solve(c)).collect();
        let mut child_sizes: Vec<(f32, f32)> = Vec::with_capacity(children.len());
        let wraps = matches!(style.flex_wrap.as_deref(), Some("wrap") | Some("wrap-reverse"));

        // ADR-206 (a) — **단일 라인 row 컨테이너의 definite cross** 는 커널 전에 stretch item 의
        //   used cross 를 안다 (§9.4 step 8: 라인 cross = 컨테이너 inner cross · step 11: item =
        //   라인 − margin). 그 값을 `definite_h` 로 넣어 **1차 solve 부터** 손자 `%` 와 중첩 stretch
        //   가 확정을 본다 — 재-solve 0 (G3). min/max 는 item 의 `solve_node` 가 clamp 한다.
        //   wrap 은 라인 분할 뒤에야 알고, 컨테이너 cross 가 auto 면 (min/max 로 확정되는 3.7
        //   포함) 커널 뒤 (b) 가 맡는다. column 의 cross(=width) 는 §백분율 (b) 인라인 축 규칙으로
        //   이미 확정 — 여기서는 블록 축 (row cross) 만.
        let stretch_definite: Vec<Option<f32>> = children
            .iter()
            .map(|&c| {
                if !is_row || wraps || !cross_definite_self || child_containing_h < 0.0 {
                    return None;
                }
                let n = self.get(c)?;
                if !flex_item_stretches_block_cross(&n.style, align_items) {
                    return None;
                }
                let m = resolve_signed(n.style.margin_top.as_deref(), &ctx)
                    + resolve_signed(n.style.margin_bottom.as_deref(), &ctx);
                Some((child_containing_h - m).max(0.0))
            })
            .collect();

        // **step 1 중복 제거** (ADR-169 Phase 4 / G4). 아래 2-b 가 intrinsic 으로 덮어쓸
        // item 은 여기서 available 로 푸는 solve 의 **주축 결과가 버려진다**. 그런데도 풀면
        // 3.5 가 used size 로 한 번 더 풀어 레벨당 solve 가 2회 — 중첩 깊이에 2^d 다
        // (실측: depth 12 가 47 µs → 36.5 ms). 그 item 은 여기서 건너뛰고 3.5 의 단일
        // solve 에 맡긴다. 판정식은 2-b 와 동일해야 한다 — `data[off+1] == AUTO` 는
        // `resolve_dimension_opt(main_raw, main_ctx).is_none()` 과 같고, row 에서
        // `main_ctx == ctx` 다 (아래 main_ctx 정의).
        let mut deferred_to_resolve = vec![false; children.len()];
        for (i, &c) in children.iter().enumerate() {
            if !is_row || wraps {
                break; // column 은 2-b 대상이 아니고, wrap 은 라인 분할이 cross 에 걸린다
            }
            let Some(n) = self.get(c) else { continue };
            if n.children.is_empty() || n.style.content_min_width.is_some() {
                continue;
            }
            if resolve_dimension_opt(n.style.width.as_deref(), &ctx).is_some() {
                continue; // main 명시 — content 슬롯 미소비
            }
            deferred_to_resolve[i] = true;
        }

        for (i, &c) in children.iter().enumerate() {
            if deferred_to_resolve[i] {
                // 주축은 2-b 가, cross 는 3.5 가 채운다 (3.5 는 아래에서 강제 적용).
                child_sizes.push((0.0, 0.0));
                continue;
            }
            let (sw, sh) = child_solves[i];
            // wrap 컨테이너는 라인 분할이 cross 에 걸려 cross 를 0 으로 둘 수 없다 —
            // 그 경우만 기존 재귀 solve 를 유지한다.
            let definite = stretch_definite[i]; // ADR-206 (a)
            if definite.is_some() {
                if let Some(n) = self.get_mut(c) {
                    n.definite_h = definite;
                }
            }
            // 2026-11-15 (S2 toggle label wrap) — a column item that does not stretch has an auto
            //   cross size of **fit-content** (CSS-FLEXBOX §9.4 step 7 → css-sizing fit-content:
            //   min(max-content, max(min-content, available))). It is solved with an indefinite cross
            //   available (its `%` cross has no basis — kept), which is its max-content; when that
            //   overflows the column's available width it is solved once at the clamped width instead
            //   (as `solve_block_child`'s shrink-to-fit), so its children lay out there (a toggle's row:
            //   its label wraps — Chrome 204 / text 178, the engine 298 before).
            let fit = if !is_row && !wraps && sw == INDEFINITE_AVAIL && child_avail_w >= 0.0 {
                self.column_item_overflow_fit(c, child_avail_w)
            } else {
                None
            };
            let cs = if let Some((fit, pbh)) = fit {
                self.mark_subtree_dirty(c);
                // (3.5 재-solve 도 이 폭에서 — 높이가 줄면 indefinite 로 다시 풀려 글자가 도로 한 줄이 됐다:
                //  60 × 24 CheckboxGroup, Chrome 69.6 / 엔진 81.3.)
                child_solves[i].0 = fit + pbh;
                let (_, h) = self.solve_node(c, fit + pbh, sh);
                (fit, h)
            } else if wraps {
                self.solve_node(c, sw, sh)
            } else {
                self.solve_child_intrinsic_aware(c, sw, sh)
            };
            if definite.is_some() {
                if let Some(n) = self.get_mut(c) {
                    n.definite_h = None; // 측정 경로가 solve_node 를 안 탔으면 여기서 비운다
                }
            }
            child_sizes.push(cs);
        }

        // 2) 자식 → flex flat f32 (논리축 main/cross 변환).
        //    flex-basis / height 의 `%` 는 **main 축** 컨테이너 크기 기준 (column 이면 height).
        //    그 외 자식 % (width/padding 등) 는 inline 축(=width) 기준 → ctx 유지.
        //
        //    **column main 은 컨테이너 height 가 명시 definite 일 때만 실축** (E6/CSS §10.5):
        //    auto 높이 컨테이너의 percent 자식(height/basis %)은 참조할 확정 높이가 없어 auto 로
        //    푼다. child_avail_h 는 부모가 내려준 available 이라 auto 여도 양수일 수 있으므로
        //    (그대로 쓰면 percent 가 상속 available 기준으로 잘못 해소), explicit_h 게이트로
        //    indefinite 를 명시한다. row 는 main=width 라 ctx(폭) 그대로.
        let main_ctx = if is_row {
            ctx.clone()
        } else {
            self.ctx_for(child_containing_h) // explicit → child_avail_h · aspect 전송 · 아니면 INDEFINITE
        };
        let mut data = vec![0.0f32; children.len() * flex::FLEX_FIELD_COUNT];
        for (i, &c) in children.iter().enumerate() {
            let cstyle = self.get(c).map(|n| n.style.clone()).unwrap_or_default();
            let (cw, ch) = child_sizes[i];
            write_flex_item(
                &mut data,
                i,
                &cstyle,
                cw,
                ch,
                is_row,
                &ctx,
                &main_ctx,
                &cross_ctx,
                MarginAxisReverse {
                    main: flex_direction_is_reverse(style.flex_direction.as_deref()),
                    cross: flex_wrap_is_reverse(style.flex_wrap.as_deref()),
                },
                self.get(c).map(|n| n.layout.baseline).unwrap_or(BASELINE_NONE),
            );
        }

        // 2-b) **컨테이너 item 의 intrinsic 을 실측으로 교체** (ADR-169 Phase 2).
        //
        // 위 루프까지의 `content_main` 은 1) 단계가 **컨테이너 available 로 solve** 한
        // 결과다. 스스로 폭을 갖지 않고 늘어나기만 하는 내용(auto 폭 블록, `width:100%`)
        // 은 그 값이 곧 available 이라, 상한 근사가 base size 와 §4.5 floor 양쪽에
        // 들어간다. 여기서 두 채널을 **함께** 정확한 값으로 덮는다 — 한쪽만 고치면
        // floor 가 같이 커져 긴 텍스트 초과가 악화된다(G3, 부분 반영 금지).
        //
        // 적용 범위:
        // - `is_row` 한정. 측정 스칼라는 폭 축이고 column main(=height)은 height-for-width
        //   재줄바꿈이 얽힌 별도 축이다 (R6 — Phase 3 판정).
        // - **자식을 가진 item** 만. leaf 는 ADR-165 스칼라로 이미 정확하고, 그 채널을
        //   덮으면 폰트 측정 결과를 구조 집계로 갈아치우게 된다.
        // - main 이 `auto` 인 item 만. 명시 폭 item 은 `content_main` 을 소비하지 않는다.
        if is_row {
            for (i, &c) in children.iter().enumerate() {
                let off = i * flex::FLEX_FIELD_COUNT;
                if data[off + 1] != -1.0 {
                    // main 명시 — 여기서 재지 않는다. row definite 컨테이너의 §4.5 content 제안은
                    // ADR-268 — 2-b 가 아니라 커널 결과 기반 지연 floor
                    // (`flex_layout_with_definite_floor`) 가 서브트리 세대 캐시
                    // (`measure_intrinsic_content_width`) 로 floor 가 결과를 바꿀 수 있는 item 만 잰다.
                    // (ADR-204 Phase 1 은 여기서 전부 재 shrink 행 방문 수가 2N→4N 이었다.)
                    continue;
                }
                let is_container_item = self
                    .get(c)
                    .map(|n| !n.children.is_empty() && n.style.content_min_width.is_none())
                    .unwrap_or(false);
                if !is_container_item {
                    continue;
                }
                // grid 서브트리는 `None` — 측정 채널을 열지 않고 ADR-169 이전 경로를
                // 그대로 둔다 (Phase 3 / G5). 0 으로 붕괴시키는 것보다 낫다.
                let Some((min_w, max_w)) = self.measure_intrinsic_width(c) else {
                    continue;
                };
                // flex base size = max-content. intrinsic 키워드 main 은 그 키워드 (§9.2 3.E —
                //   `min-content` 는 min, `fit-content` 는 clamp(min, stretch-fit, max); intake 가
                //   AUTO 로 기록해 여기까지 온다).
                let kw = self
                    .get(c)
                    .and_then(|n| n.style.width.as_deref().map(str::trim))
                    .filter(|w| size_is_intrinsic_keyword(Some(w)))
                    .and_then(|w| resolve_css_size_value(w, &ctx));
                data[off + 13] = match kw {
                    Some(k) if k == MIN_CONTENT => min_w,
                    Some(k) if k == MAX_CONTENT => max_w,
                    Some(k) if k == FIT_CONTENT && child_avail_w >= 0.0 => {
                        // row: main margin = left(6)/right(4) · pad_border_main(7)
                        let stretch_fit = child_avail_w - data[off + 4] - data[off + 6] - data[off + 7];
                        stretch_fit.clamp(min_w, max_w)
                    }
                    // A nested flex item's contribution follows the measurement pass too.
                    // Keeping max-content here made a span containing text + icon unshrinkable.
                    _ if matches!(intrinsic_mode(avail_w), Some(IntrinsicMode::Min)) => min_w,
                    _ => max_w,
                };
                if min_w > 0.0 {
                    data[off + 19] = min_w; // §4.5 floor = 정확 min-content
                } else if data[off + 9] == -1.0 {
                    // min-content 가 **0** 인 경우. off 19 는 `0.0 = absent` 계약이라
                    // 그대로 쓰면 `content_main` fallback 으로 되돌아간다(= 상한이 하한).
                    // 사용자가 min 을 명시하지 않았을 때만, 같은 뜻을 **명시 min 0** 으로
                    // 적어 그 모호성을 피한다 — §4.5 의 조건을 tree.rs 가 재구현하지
                    // 않으면서 결과는 동일하다 (floor 0).
                    data[off + 9] = 0.0;
                }
            }
        }

        // 2-c) **column definite 컨테이너의 content 제안** (ADR-204 Phase 1 — §4.5 specified size
        // suggestion). 커널 절은 정확 스칼라(off 19) 가 있을 때만 definite item 에 floor 를 두고
        // (`content_main` 은 definite item 에서 자기 solved 크기라 제안이 아니다), column 의
        // off 19 는 종전에 항상 0 이었다. block 축 min-content 는 **그 폭에서의 내용 높이**라
        // 재줄바꿈이 없고 (row 의 2-pass 계약과 다르다 — R5), 위 1) 단계 solve 가 이미 자식을
        // 배치해 뒀으므로 가상 solve 없이 자식 layout 의 max bottom 을 읽으면 된다.
        //
        // 대상: 자식이 있고 · 주축(높이) definite · min-height auto · non-scrollable. leaf 는
        // 내용이 없거나 (빈 상자 → 제안 0 = floor 0, 종전과 같다) 텍스트라 (높이 = 내용) 제외.
        // 하한 근사: 자식 bottom margin 은 더하지 않는다 (floor 가 조금 낮은 쪽 — 보수적).
        if !is_row {
            for (i, &c) in children.iter().enumerate() {
                let off = i * flex::FLEX_FIELD_COUNT;
                let main_definite = data[off + 1] != -1.0 && data[off + 1] != flex::CONTENT;
                if !main_definite || data[off + 9] != -1.0 || data[off + 18] != 0.0 || data[off + 19] > 0.0 {
                    continue;
                }
                let Some(n) = self.get(c) else { continue };
                if n.children.is_empty() {
                    continue;
                }
                let kids = n.children.clone();
                let mut extent = 0.0f32;
                for k in kids {
                    if let Some(kn) = self.get(k) {
                        if is_out_of_flow(kn.style.position.as_deref()) {
                            continue;
                        }
                        extent = extent.max(kn.layout.y + kn.layout.height);
                    }
                }
                if extent > 0.0 {
                    // off 19 는 content-box (off 1 · off 9 와 같은 `spec_to_content` 공간 — 커널이
                    // pad_border 를 더한다). 자식 bottom 은 border-box 원점 기준이라 시작 쪽
                    // padding + border 를 빼면 content 높이다. (ADR-248 4e-10: 종전 `extent +
                    // pad_border` 는 floor 를 시작 edge + pad_border 만큼 부풀렸다 — padding 10 ·
                    // 자식 30 의 definite 120 column 이 CSS 50 대신 80.)
                    let start = pad_border_start(&n.style, &ctx, false);
                    data[off + 19] = (extent - start).max(0.0);
                }
            }
        }

        // 3) main/cross available.
        //
        // column main(=height)은 컨테이너 자신의 height 가 explicit 일 때만 definite.
        // height:auto 는 부모가 definite available 을 내려줘도 indefinite 다 —
        // 블록 레벨 stretch 는 인라인축(width)에만 적용되고, flex free space 는
        // definite main 에서만 산출된다(CSS §9.7). 상속 avail_h 를 그대로 main 으로
        // 넘기면 flexGrow 자식이 페이지 높이로 grow 한다(tree_golden N7, live Tabs
        // 844/1024 발산). row main(=width)은 auto 여도 블록 레벨 stretch 로 definite
        // → 상속 available 유지.
        let (mut avail_main, avail_cross) = if is_row {
            (child_avail_w, child_avail_h)
        } else {
            let main_h = if explicit_h > 0.0 || zero_h_definite { child_avail_h } else { -1.0 };
            (main_h, child_avail_w)
        };

        // cross definite 판정 = `cross_definite_self` 와 동일 (ADR-170 군집 E).
        // column 의 cross(=width)는 명시가 없어도 **block-level stretch 로 확정**된다
        // (`avail_w >= 0` — §백분율 크기의 (b) 인라인 축 규칙). 종전엔 explicit 만 봐서
        // 정합 available 을 받은 auto 폭 컨테이너의 라인 cross 가 content 로 떨어졌고,
        // §9.4 step 11 stretch 가 auto-cross 스칼라 leaf 를 라인(=content 90)까지만
        // 늘렸다 (실측 dom 300 / eng 90). row 의 cross(=height)는 블록 축이라 명시만 확정.
        let mut cross_definite = cross_definite_self;
        let mut avail_cross = avail_cross;

        // ADR-183 #3 — §4.5 floor. `data` 가 2-b 의 실측 교체까지 끝난 **이 지점**이
        // 커널이 실제로 보는 입력이다. 그 앞에서 읽으면 상한 근사가 찍혀 판독이 틀린다.
        // 조건 판정은 커널과 같은 `flex::resolve_auto_min_main` 이 소유한다 (§4-4a).
        if self.trace.is_some() {
            for i in 0..children.len() {
                if let (floor, Some(source)) = flex::resolve_auto_min_main(&data, i, is_row) {
                    self.trace_push(handle, || TraceEvent::AutoMinFloor { item: i, source, floor });
                }
            }
        }

        // ADR-268 — row definite item 의 §4.5 floor 는 2-b 가 아니라 커널 결과로 판정한다 (2-b 의
        // `continue` 그대로). item 마다 한 번만 재고, 아래 3.5 · 3.6 · 3.7 재실행도 같은 기록을 쓴다.
        let mut floor_measured = if is_row { vec![false; children.len()] } else { Vec::new() };
        // 커널 호출 — 재실행마다 바뀌는 것은 available 두 축과 cross 확정 여부뿐이다.
        let kernel = move |d: &[f32], avail_main, avail_cross, cross_definite| {
            flex::flex_layout(
                d, avail_main, avail_cross, direction, justify, align_items, align_content, wrap, gap_main,
                gap_cross, cross_definite,
            )
        };
        let mut out = self.flex_layout_with_definite_floor(
            children,
            &mut data,
            &mut floor_measured,
            is_row,
            &|d| kernel(d, avail_main, avail_cross, cross_definite),
        );

        // 3.5 ↔ 3.6 순환 (2026-09-17): 3.6 이 컨테이너 auto main 을 min/max 로 clamp 해 **used main
        //   이 바뀌면** 3.5 를 한 번 더 돈다. 종전엔 3.5 → 3.6 한 방향이라, `column + minHeight`
        //   (당시 production body 가 정확히 이 형태 — `fullTreeLayout.ts` Step 1.5 viewport minHeight 주입)
        //   안의 `flex:1` 자식 컨테이너는 3.6 커널 재실행으로 **상자만** min 까지 늘고, 그 안 손자는
        //   indefinite cross 로 굳은 1차 solve 그대로였다 → 손자 `align-self:stretch` 가 높이 0
        //   (Chrome: body(column, minHeight 844) > section(flex:1, row) > frame(stretch) = 844 /
        //   구 엔진 0). 2차 3.5 는 `avail_main` 이 clamp 된 used 라 column_definite 가 서고
        //   (§9.8 2항 — clamp 뒤 used main 은 definite), 3.6 은 base == used 라 재실행 없이 끝난다.
        // (item 이 3.5 에서 다시 풀린 main — 두 번째 바퀴의 비교 기준은 1차 solve 가 아니라 이 값이다.)
        let mut relaid_main: Vec<Option<f32>> = vec![None; children.len()];
        let mut main_clamp_pass: u8 = 0;
        let mut clamped_auto_main: Option<f32> = None;
        loop {
        // 3.5) **flex item 재-solve** — used main size 로 자식 내용 재배치 (CSS §9.9).
        //
        // 자식 subtree 는 3-1) 에서 **분배 전 available**(child_avail_w/h) 로 solve 됐다.
        // grow/shrink 로 자식의 최종(used) main 크기가 그와 달라지면, 자식 내부의 wrap /
        // `%` / auto height 는 **틀린 폭 기준**으로 굳는다 — CSS 는 used size 로 내용을
        // 다시 배치한다.
        //
        // **Why (TagGroup labelPosition="side", 2026-07-14)**: TagList(flex:1) 가 분배 전
        //   폭 350 으로 solve 되어 칩이 350 기준 1줄로 wrap → 분배 후 실제 폭은 278 인데
        //   칩 배치는 350 기준 그대로 → **칩이 한 줄로 나열되며 TagGroup 영역을 벗어남**
        //   (DOM 은 278 에서 2줄). 재-solve 로 content_main/cross 를 갱신 후 flex 재배치.
        //
        // 대상: (a) 컨테이너(자식 보유) — leaf 는 내용 재배치가 없어 무의미.
        //       (b) main 축 explicit 없음 — 명시 크기면 내용도 그 크기 기준으로 이미 정확.
        //       (c) used main 이 solve available 과 유의미하게 다름.
        // 재-solve 는 **1회만** (수렴 가정 — 재배치가 다시 폭을 바꾸지는 않는다).
        {
            const RESOLVE_EPS: f32 = 0.5;
            let mut changed = false;
            for (i, &c) in children.iter().enumerate() {
                let off = i * 4;
                let (used_w, used_h) = (out[off + 2], out[off + 3]);
                let used_main = if is_row { used_w } else { used_h };

                let Some(cn) = self.get(c) else { continue };
                if cn.children.is_empty() {
                    continue; // leaf — 재배치할 내용 없음
                }
                let cstyle = cn.style.clone();

                // 자식이 **실제로 내용을 배치할 때 쓴 main 크기**:
                //   main explicit → 그 값(border-box) / auto → 상속 available.
                // `used_main`(flex 분배 결과, border-box) 이 이와 다르면 내용이 틀린 폭
                //   기준으로 굳은 것 — explicit 이어도 shrink 로 줄어들 수 있다.
                let main_raw = if is_row {
                    cstyle.width.as_deref()
                } else {
                    cstyle.height.as_deref()
                };
                // main 축 `%` 는 main_ctx (E6) — column 이면 height 기준.
                //
                // auto-main fallback 은 **자식이 실제로 solve 된 main available** 이다
                // (ADR-170 군집 C). 그 available 이 indefinite 였으면 자식은 content
                // 크기로 배치된 것 — 기준을 `child_avail_h`(음수 센티넬) 로 잡으면
                // used(=content) 와 항상 달라 불필요한 재-solve 가 발생하고, 그 재-solve
                // 가 used_main 을 **상속 available 로** 내려 자식의 `%` main 이 컨테이너
                // content 크기에 풀린다 (CSS §10.5 위반 — 실측 `column height:auto` 안
                // `h=50%` 상자가 content 50 의 절반 25 로 붕괴, 내부까지 25 기준 재배치).
                //
                // 폭이 intrinsic 키워드인 컨테이너는 available 이 아니라 **키워드가 해소된 폭** 으로
                // 배치됐다 (`explicit_w`, 보고는 content-box). available 을 기준으로 두면 wrap 줄에서
                // 최소 폭 (100) 보다 좁게 줄어든 item (60) 이 「used 60 = available 60」 으로 읽혀 안쪽이
                // 100 에 남는다 (FilterBar · EventCalendar 의 버튼 글자가 상자 밖으로 나갔다).
                let keyword_width = is_row && self.width_intrinsic_keyword(c, child_solves[i].0).is_some();
                let laid_out_main = relaid_main[i]
                    .or_else(|| resolve_dimension_opt(main_raw, &main_ctx))
                    .unwrap_or_else(|| {
                        if keyword_width {
                            return child_sizes[i].0 + data[i * flex::FLEX_FIELD_COUNT + 7];
                        }
                        let (cs_w, cs_h) = child_solves[i];
                        let solved_avail = if is_row { cs_w } else { cs_h };
                        if solved_avail >= 0.0 {
                            solved_avail
                        } else if is_row {
                            child_sizes[i].0
                        } else {
                            child_sizes[i].1
                        }
                    });
                // step 1 을 건너뛴 item 은 **아직 한 번도 배치되지 않았다** — 비교 없이
                // 무조건 여기서 푼다 (이게 그 item 의 유일한 실 solve 다).
                let main_changed =
                    deferred_to_resolve[i] || (used_main - laid_out_main).abs() > RESOLVE_EPS;
                // ADR-206 (c) — definite 컨테이너의 **post-flexing main 은 definite** 다 (§9.8 2항,
                //   grow 든 아니든). column 이면 main = height 라 손자 `%` 높이가 이 값을 base 로
                //   삼는다 — 소비자 (`%` 블록 크기 자손) 가 있는 item 만 다시 푼다 (used == content
                //   인 item 을 전부 다시 풀면 column 중첩 깊이에 2^d). row 의 main 은 width 라
                //   인라인 축 규칙으로 이미 확정 — 해당 없음.
                let column_definite = !is_row && avail_main >= 0.0;
                //   자기 정렬 소비자 (row-flex item 의 align-items 등 — `container_places_children_by_block_size`)
                //   도 포함 — 1차 solve 는 이 item 의 cross 를 모른 채 (explicit_h 0) 풀었다.
                let column_definite_consumer = column_definite
                    && (self.definite_consumer_flags(c).0
                        || self
                            .get(c)
                            .is_some_and(|n| !n.children.is_empty() && container_places_children_by_block_size(&n.style)));
                if !main_changed && !column_definite_consumer {
                    continue; // 분배로 안 바뀜 — 재배치 불필요
                }
                let definite_for_resolve = if is_row {
                    stretch_definite[i]
                } else if column_definite {
                    Some(used_main)
                } else {
                    None
                };

                // ADR-183 #6 — 3.5 재-solve 발생. 이 재-solve 는 `used_main` 을 상속
                // available 로 내려주므로, 자식의 미해소 `%` 가 여기서 다시 풀린다
                // (§flex item 재-solve — `%` 의 세 번째 누수 경로). 백분율 발산을 볼 때
                // 게이트가 아니라 이 줄이 원인인지 먼저 갈라야 한다.
                if self.trace.is_some() {
                    self.trace_push(handle, || TraceEvent::FlexItemResolve {
                        item: i,
                        used_main,
                        prev_avail: laid_out_main,
                    });
                }

                // used main 으로 재-solve → 새 content 크기.
                //   1차 solve 가 subtree 를 clean 으로 만들었으므로(`solve_*` 말미의
                //   `dirty=false`), 그대로 부르면 증분 skip 이 **stale 캐시**를 돌려준다.
                //   재-solve 전에 subtree 를 dirty 로 되돌린다.
                //
                //   explicit main 자식은 `solve_node` 가 자기 스타일의 명시값을 우선하므로
                //   available 만 바꿔선 안 된다 — 명시 main 을 **used 값으로 덮어써** 재-solve
                //   한 뒤 원복한다(스타일 원본 보존).
                //
                //   override 대상은 auto 가 아닌 **모든** main 스타일이다 (ADR-170 군집 C
                //   잔여). "해소된 값" 만 대상이면 main_ctx 에서 못 푼 `%` 가 남고, 그
                //   `%` 는 재-solve 의 상속 available(=used_main) 에 다시 풀린다 — 실측
                //   `h=50%+maxH40`: 컨테이너가 clamp 한 used 40 에 50% 가 풀려 20 으로
                //   붕괴 (CSS 는 % → auto → content 50 → clamp 40).
                //
                //   intrinsic 키워드 (min/max/fit-content) main 도 used 값으로 덮는다 — flex item 의
                //   used main 은 분배 결과이지 키워드의 재해소가 아니다 (R8-d: `fit-content` + grow +
                //   overflow hidden 이 leftover 40 으로 눌린다). 단 intake 는 키워드를 AUTO 로 기록해
                //   커널이 content 슬롯 (content-box) 을 소비하므로, px 로 덮은 재-solve 가 돌려주는
                //   border-box 는 아래에서 pad/border 를 빼서 싣는다 (2026-09-18 박스 계약 — 종전엔
                //   그대로 실어 padding 이 두 번 더해졌다: Tooltip 80 / Chrome 60).
                // Row의 used main은 이미 border-box 폭이다. auto로 다시 풀면 자기 margin을
                // available에서 재차 빼므로, 이 배치 동안 확정 폭으로 전달한다.
                let overridden = is_row
                    || main_raw
                        .map(|v| {
                            let t = v.trim();
                            !t.is_empty() && !t.eq_ignore_ascii_case("auto")
                        })
                        .unwrap_or(false);
                // 키워드뿐 아니라 미해소 %도 intake에서는 content-box였다.
                let intrinsic_main = overridden && resolve_dimension_opt(main_raw, &main_ctx).is_none();
                let saved_main = if is_row {
                    cstyle.width.clone()
                } else {
                    cstyle.height.clone()
                };
                // 재배치의 available은 item의 used 크기다. % min/max의 containing
                // block은 여전히 부모이므로 이 호출 동안 원래 문맥에서 해소한다.
                let (saved_min, saved_max) = if is_row {
                    (cstyle.min_width.clone(), cstyle.max_width.clone())
                } else {
                    (cstyle.min_height.clone(), cstyle.max_height.clone())
                };
                let resolve_constraint = |value: &Option<String>| {
                    if value.as_deref().is_some_and(|v| v.contains('%')) {
                        resolve_dimension_opt(value.as_deref(), &main_ctx)
                            .map(|v| format!("{v}px"))
                    } else {
                        value.clone()
                    }
                };
                // 되돌릴 값은 위에서 챙겼다 — 꺼내 둔 handle 을 놓아야 아래 쓰기가 style 값 전체를
                // 복사하지 않는다 (이 재-solve 는 nowrap row 의 auto 폭 컨테이너 item 마다 돈다).
                drop(cstyle);
                if let Some(n) = self.get_mut(c) {
                    let style = Rc::make_mut(&mut n.style);
                    if is_row {
                        if overridden {
                            style.width = Some(format!("{used_main}px"));
                        }
                        style.min_width = resolve_constraint(&saved_min);
                        style.max_width = resolve_constraint(&saved_max);
                    } else {
                        if overridden {
                            style.height = Some(format!("{used_main}px"));
                        }
                        style.min_height = resolve_constraint(&saved_min);
                        style.max_height = resolve_constraint(&saved_max);
                    }
                }
                self.mark_subtree_dirty(c);
                relaid_main[i] = Some(used_main);
                // cross available 은 1차 solve 와 동일 규칙 (자식별 — 위 child_solve_cross).
                let (cs_w, cs_h) = child_solves[i];
                let (re_w, re_h) = if is_row {
                    self.solve_node_definite(c, used_main, cs_h, definite_for_resolve)
                } else {
                    self.solve_node_definite(c, cs_w, used_main, definite_for_resolve)
                };

                if let Some(n) = self.get_mut(c) {
                    // 되돌린 style 의 결과가 아니다 — 덮은 px 로 푼 반환값은 border-box 라, 남기면 다음
                    // 계산의 증분 skip 이 그것을 내용 폭으로 읽어 padding 을 또 더한다 (row → column 으로
                    // 바꾼 fit-content 그룹의 항목 50 이 74 — 새로고침하면 사라졌다).
                    if intrinsic_main {
                        n.last_solved = None;
                    }
                    let style = Rc::make_mut(&mut n.style);
                    if is_row {
                        if overridden {
                            style.width = saved_main;
                        }
                        style.min_width = saved_min;
                        style.max_width = saved_max;
                    } else {
                        if overridden {
                            style.height = saved_main;
                        }
                        style.min_height = saved_min;
                        style.max_height = saved_max;
                    }
                }

                // flex 입력의 content 슬롯 갱신 (13=content_main, 14=content_cross).
                //   ADR-206: column 에서 definite 로 다시 푼 item 의 반환 높이는 used 값 자체라
                //   content 제안이 아니다 — flex base size 는 여전히 1차 content (Chrome 도 base
                //   size 는 `%`→auto 의 content 기여). 슬롯을 두고 커널을 다시 돌리지 않는다.
                if main_changed && !(definite_for_resolve.is_some() && !is_row) {
                    let d_off = i * flex::FLEX_FIELD_COUNT;
                    let (new_cm, new_cc) = if is_row { (re_w, re_h) } else { (re_h, re_w) };
                    // 키워드 main 은 px 로 덮여 border-box 로 돌아온다 → content 슬롯은 content-box.
                    let new_cm = if intrinsic_main {
                        (new_cm - data[d_off + 7]).max(0.0)
                    } else {
                        new_cm
                    };
                    // Reflow at the allocated width determines cross size, not a new flex
                    // basis. Feeding the shrunk width back redistributes space a second time
                    // and leaves descendants laid out at a different width from their item.
                    if !is_row {
                        data[d_off + 13] = new_cm;
                    }
                    data[d_off + 14] = new_cc;
                    changed = true;
                }
            }

            if changed {
                out = self.flex_layout_with_definite_floor(
                    children,
                    &mut data,
                    &mut floor_measured,
                    is_row,
                    &|d| kernel(d, avail_main, avail_cross, cross_definite),
                );
            }
        }

        // 3.6) **컨테이너 main 을 자기 min/max 로 clamp 한 뒤 재분배** (CSS-FLEXBOX-1 §9.4→§9.7).
        //
        // 컨테이너의 **used** main size = (명시 크기 또는 내용 크기) 를 자기 min/max 로 clamp 한
        // 값이고, flexible length 는 **그 used 값**에 대해 풀린다. 엔진은 clamp 를 배치 **뒤에만**
        // 걸고 있었다 — root 는 `fixup_root_self_size`, flex item 은 `flex.rs` off 10·12, grid
        // 트랙은 `track_contribution`. 셋 다 "이미 배치된 결과의 상자만" 늘리고 줄이므로, 안쪽
        // 분배는 clamp 이전 값 기준으로 굳는다.
        //
        // 실측(2026-07-28, Chrome 대조):
        // - `column + minHeight:400` 안의 `flexGrow:1` 자식 → DOM **340** / 구 엔진 **0**
        //   (미결정 main 은 여유가 없어 grow 가 no-op → 컨테이너만 min 으로 부풀었다)
        // - `column + maxHeight:200` 안의 `height:100px` 자식 3개 → DOM **67**씩 / 구 엔진 100씩
        //   (used main 200 에 대한 음수 여유 → shrink 가 돌아야 한다)
        //
        // **auto-main item 은 이 재분배로 찌그러지지 않는다** — §4.5 automatic minimum size 가
        // min-content floor 를 걸기 때문이다. ListBox 형태(`maxHeight:300` + auto 높이 행)는
        // clamp 후에도 행이 100 을 유지하고 넘쳐 스크롤한다(실측 DOM·엔진 동형). 압축되는 것은
        // 위 두 번째 줄처럼 **주축 크기를 명시한** item 뿐이며, 그게 CSS 결과다.
        // main 축이 auto 일 때의 used main size — 아래 4) 컨테이너 크기가 이 값을 쓴다.
        // (main 이 명시면 그 값이 used 라 여기서 건드리지 않는다.)
        let mut main_clamp_changed = false;
        if !children.is_empty() {
            let ctx_main = self.ctx_for(if is_row { avail_w } else { avail_h });
            let (min_raw, max_raw) = if is_row {
                (style.min_width.as_deref(), style.max_width.as_deref())
            } else {
                (style.min_height.as_deref(), style.max_height.as_deref())
            };
            let min_main = resolve_dimension_opt(min_raw, &ctx_main);
            let max_main = resolve_dimension_opt(max_raw, &ctx_main);
            if min_main.is_some() || max_main.is_some() {
                let own_pb_main = if is_row { own_pb_h } else { own_pb_v };
                // 기준값: main 이 확정이면 그 값, 미결정이면 방금 배치한 내용 extent.
                let base_main = if avail_main >= 0.0 {
                    avail_main
                } else {
                    // (margin-box — 마지막 item 의 끝 margin 도 내용이다, 4) 와 같다.)
                    let (right, bottom) = flex_margin_box_extent(&out, &data, children.len());
                    if is_row { right } else { bottom }
                };
                let mut used = base_main;
                if let Some(mn) = min_main {
                    used = used.max(spec_to_content(mn, own_pb_main));
                }
                if let Some(mx) = max_main {
                    used = used.min(spec_to_content(mx, own_pb_main));
                }
                let used = used.max(0.0);
                let main_is_auto = if is_row { explicit_w <= 0.0 } else { explicit_h <= 0.0 };
                if main_is_auto {
                    clamped_auto_main = Some(used);
                }
                if (used - base_main).abs() > 0.5 {
                    avail_main = used;
                    main_clamp_changed = true;
                    out = self.flex_layout_with_definite_floor(
                        children,
                        &mut data,
                        &mut floor_measured,
                        is_row,
                        &|d| kernel(d, avail_main, avail_cross, cross_definite),
                    );
                }
            }
        }

        if main_clamp_changed && main_clamp_pass == 0 {
            main_clamp_pass += 1;
            continue; // clamp 된 used main 으로 3.5 재-solve 1회
        }
        break;
        }

        // 3.7) **교차축도 같다** — min/max clamp 가 cross 를 확정으로 만든다 (§9.4 step 8).
        //
        // 라인의 outer cross size 는 컨테이너의 inner cross size **그 자체**이고(step 8),
        // `align-items:stretch` 는 그 라인을 채운다. 그런데 "컨테이너 cross 가 확정인가" 를
        // `explicit_*` 만으로 판정하면 `min-height` 로 확정된 컨테이너가 미확정으로 남아,
        // 자식이 **내용 크기(0)** 로 접힌다.
        //
        // 실측(2026-07-28): `row + minHeight:400` 안의 높이 미지정 자식이 Chrome 400 / 구
        // 엔진 **0**. 프레임 row 페이지의 슬롯이 정확히 이 형태다.
        //
        // **`height:%` 자식은 여기서 살아나지 않는다** — 해소 불가 백분율은 Chrome 도 0 이고
        // (실측), 그건 `%` 해석 컨텍스트(`cross_ctx`) 소관이라 건드리지 않는다. 여기서 바뀌는
        // 것은 **cross 를 명시하지 않은** 자식의 stretch 대상 크기뿐이다.
        // 최종 상자도 이 cross 크기를 유지한다. 중앙 정렬된 자식의 끝점만 쓰면
        // min-height 32 / 내용 18의 상자를 25로 보고해 absolute 100%도 짧아진다.
        let mut clamped_auto_cross = None;
        if !cross_definite && !children.is_empty() {
            let ctx_cross_size = self.ctx_for(if is_row { avail_h } else { avail_w });
            let (min_raw, max_raw) = if is_row {
                (style.min_height.as_deref(), style.max_height.as_deref())
            } else {
                (style.min_width.as_deref(), style.max_width.as_deref())
            };
            let min_cross = resolve_dimension_opt(min_raw, &ctx_cross_size);
            let max_cross = resolve_dimension_opt(max_raw, &ctx_cross_size);
            if min_cross.is_some() || max_cross.is_some() {
                let own_pb_cross = if is_row { own_pb_v } else { own_pb_h };
                let (right, bottom) = flex_margin_box_extent(&out, &data, children.len());
                let content_cross = if is_row { bottom } else { right };
                let mut used = content_cross;
                if let Some(mn) = min_cross {
                    used = used.max(spec_to_content(mn, own_pb_cross));
                }
                if let Some(mx) = max_cross {
                    used = used.min(spec_to_content(mx, own_pb_cross));
                }
                let used = used.max(0.0);
                if (used - content_cross).abs() > 0.5 {
                    avail_cross = used;
                    clamped_auto_cross = Some(used);
                    cross_definite = true;
                    out = self.flex_layout_with_definite_floor(
                        children,
                        &mut data,
                        &mut floor_measured,
                        is_row,
                        &|d| kernel(d, avail_main, avail_cross, cross_definite),
                    );
                }
            }
        }

        // ADR-206 (b) — **커널 뒤에야 아는 definite cross**: multi-line (라인 cross = 분배 뒤 값,
        //   Chrome W3 50 · W4 57.5) 과 3.7 이 min/max 로 확정한 cross (Chrome `minHeight 400` 안
        //   손자 `h50%` = 200). (a) 가 이미 같은 값을 넣은 item 은 건너뛰고, 소비자 (`%` 또는 중첩
        //   컨테이너 자손) 가 있는 stretch item 만 used cross 로 다시 푼다. 커널은 다시 돌리지
        //   않는다 — item 의 상자는 `out` 이 정하고, 재-solve 는 그 안의 배치만 바꾼다.
        // 컨테이너 cross 가 auto 여도 같다 (2026-12-29 — §9.4 step 11: 늘어난 item 은 그 used cross 를
        //   definite 로 보고 내용을 다시 배치한다). 옆 item 이 더 높은 row 에서 늘어난 Tag group 의 목록이
        //   남는 높이를 받지 않았다 (Chrome 278 / 엔진 72). 여기서 바로 풀면 바깥이 다시 풀 때마다 안쪽도
        //   다시 풀려 중첩 깊이에 2^d 다 — 이 재배치는 row 자신의 크기를 바꾸지 않으므로 적어 두고
        //   compute 끝에 바깥부터 한 번씩 푼다 (`settle_stretched_items`). 1차 배치 높이와 같으면 그대로다.
        if is_row && (cross_definite || self.measure_depth == 0) && !children.is_empty() {
            for (i, &c) in children.iter().enumerate() {
                let off = i * 4;
                let used_cross = out[off + 3];
                if stretch_definite[i].is_some_and(|d| (d - used_cross).abs() <= 0.5) {
                    continue;
                }
                let Some(n) = self.get(c) else { continue };
                if n.children.is_empty()
                    || used_cross <= 0.0
                    || !flex_item_stretches_block_cross(&n.style, align_items)
                {
                    continue;
                }
                if !cross_definite {
                    let d_off = i * flex::FLEX_FIELD_COUNT;
                    let laid_out = data[d_off + 14] + data[d_off + 8]; // content cross + pad/border
                    if (laid_out - used_cross).abs() <= 0.5 {
                        continue;
                    }
                }
                // 자손 소비자 (`%` · 중첩 stretch) 또는 **자기 정렬** (align-items center 등) 이
                //   used cross 를 쓴다 — 둘 다 없으면 다시 풀어도 결과가 같다.
                if !self.places_children_by_block_size(c) && !self.definite_consumer_flags(c).1 {
                    continue;
                }
                let used_w = out[off + 2];
                if self.trace.is_some() {
                    self.trace_push(handle, || TraceEvent::FlexItemResolve {
                        item: i,
                        used_main: used_w,
                        prev_avail: used_cross,
                    });
                }
                if cross_definite {
                    self.solve_stretched(c, used_w, used_cross, child_containing_h);
                } else {
                    let used = (used_w, used_cross, child_containing_h);
                    if let Some(n) = self.get_mut(c) {
                        if let Some((at, confirmed)) = n.settled.as_mut() {
                            if *at == used {
                                *confirmed = true;
                                n.stretched = None;
                                continue;
                            }
                        }
                        n.stretched = Some(used);
                    }
                    self.stretched_items.push(c);
                }
            }
        }

        // 3.8) ~~main 축 margin:auto 후처리~~ — **flex 커널로 이관** (2026-07-27).
        //   구 구현은 tree.rs 가 flex_layout 출력 좌표를 통째로 다시 깔던 **단일 라인
        //   근사**라, wrap 컨테이너에서는 흡수 자체가 일어나지 않았다(실측: 250 폭 2줄
        //   에서 `marginLeft:auto` 아이템 x = 100, CSS 는 150). 흡수는 라인의 여유를
        //   알아야 하므로 라인을 소유한 `flex.rs::place_line_main_axis` 가 제자리다.
        //   cross 축 auto margin(§9.6 step 13/14)도 같은 이유로 커널이 소유한다 —
        //   두 축을 다른 층에 두면 정렬 무효화 규칙이 한쪽에만 걸린다.
        //   ⚠️ 여기에 auto margin 후처리를 재도입하지 말 것 (커널 흡수와 이중 적용).

        // 3.9) **reverse 반사** (E8/ADR-156 P4). row/column-reverse 는 main 축, wrap-reverse
        //   는 cross 축을 반사한다. CSS 의 reverse 는 해당 축의 start/end 를 뒤집는 것이라
        //   **정방향 배치의 순수 기하 반사**로 정확히 재현된다 (justify/gap/free-space/align
        //   전부 최종 좌표에 이미 녹아 있어 반사가 일괄 처리). flex.rs 커널·golden 계약을
        //   건드리지 않아 R2(flex 계약 파손) 회피.
        //
        //   반사 정의역: 물리축이 definite 컨테이너 크기를 가지면 그 크기, auto(indefinite)면
        //   정방향 content extent(= 배치 최댓값) — auto 축은 컨테이너가 content 로 축소되므로
        //   content extent 반사 = 순수 순서 반전(bbox 보존).
        let main_reverse = flex_direction_is_reverse(style.flex_direction.as_deref());
        let cross_reverse = flex_wrap_is_reverse(style.flex_wrap.as_deref());
        if main_reverse || cross_reverse {
            // 물리축 매핑: row → main=x/cross=y, column → main=y/cross=x.
            let reflect_x = if is_row { main_reverse } else { cross_reverse };
            let reflect_y = if is_row { cross_reverse } else { main_reverse };
            // 각 물리축의 definite 크기 (없으면 None → content extent 사용).
            let (x_size, y_size) = if is_row {
                (
                    if avail_main >= 0.0 { Some(avail_main) } else { None },
                    if cross_definite { Some(avail_cross) } else { None },
                )
            } else {
                (
                    if cross_definite { Some(avail_cross) } else { None },
                    if avail_main >= 0.0 { Some(avail_main) } else { None },
                )
            };
            // content extent 는 **margin-box** (아래 4) 와 같은 값) — border-box 로 반사하면
            // end margin 이 반대편에서 사라진다.
            let (cmax_x, cmax_y) = flex_margin_box_extent(&out, &data, children.len());
            let ext_x = x_size.unwrap_or(cmax_x);
            let ext_y = y_size.unwrap_or(cmax_y);
            for i in 0..children.len() {
                let off = i * 4;
                if reflect_x {
                    out[off] = ext_x - out[off] - out[off + 2];
                }
                if reflect_y {
                    out[off + 1] = ext_y - out[off + 1] - out[off + 3];
                }
            }
        }

        // 4) 자식 위치 반영 + bounding box 로 컨테이너 content 크기 도출.
        //    bounding box 는 offset 전 좌표 기준(컨테이너 content 크기), 저장은 offset 후
        //    (자식 화면 좌표는 padding 안쪽) — 섞으면 컨테이너 크기에 padding 이중 반영.
        // auto 축의 content 크기는 자식 **margin-box** 의 extent 다 (§9.2 step 3·§9.4 step 8·
        // §9.9 — 라인 main 은 outer main 합, 라인 cross 는 outer cross 최댓값). 종전 border-box
        // bbox 는 end margin (right/bottom) 을 빼먹었다 — row auto 높이 + `marginBottom:30` 자식
        // Chrome 80 / 엔진 50, shrink-to-fit row 의 `marginRight:20` 65 / 45 (2026-09-20 양축
        // sweep). 반사 (3.9) 뒤 좌표라 물리 end margin 은 반사 여부로 고른다.
        let (max_right, max_bottom) = if main_reverse || cross_reverse {
            let reflect_x = if is_row { main_reverse } else { cross_reverse };
            let reflect_y = if is_row { cross_reverse } else { main_reverse };
            flex_margin_box_extent_reflected(&out, &data, children.len(), reflect_x, reflect_y)
        } else {
            flex_margin_box_extent(&out, &data, children.len())
        };
        // ADR-923 Phase 3: wrap row 컨테이너의 min-content 측정용 — 최대 item outer 기여
        // (css-flexbox-1 §9.9: wrap 의 min-content main 은 합산이 아니라 최대 item).
        let min_wrap_measure =
            is_row && wraps && matches!(intrinsic_mode(avail_w), Some(IntrinsicMode::Min));
        let mut max_item_outer: f32 = 0.0;
        // flex 컨테이너 baseline (Flexbox §8.5) — 고르는 item 은 커널이 정하고, 원천이 없으면
        // 그 item 의 border-box 아래 모서리로 합성한다 (item 이 없는 컨테이너만 원천 없음).
        let baseline_item = flex::container_baseline_item(
            &data,
            avail_main,
            direction,
            wrap,
            align_items,
            gap_main,
            flex_direction_is_reverse(style.flex_direction.as_deref()),
        );
        let mut first_item_baseline: f32 = BASELINE_NONE;
        for (i, &c) in children.iter().enumerate() {
            let off = i * 4;
            let (x, y, w, h) = (out[off], out[off + 1], out[off + 2], out[off + 3]);
            if min_wrap_measure {
                let cst = self.get(c).map(|n| n.style.clone()).unwrap_or_default();
                let outer = w
                    + resolve_dimension(cst.margin_left.as_deref(), &parent_ctx)
                    + resolve_dimension(cst.margin_right.as_deref(), &parent_ctx);
                max_item_outer = max_item_outer.max(outer);
            }
            if let Some(n) = self.get_mut(c) {
                let child_baseline = n.layout.baseline;
                n.layout =
                    NodeLayout { x: x + off_x, y: y + off_y, width: w, height: h, baseline: child_baseline };
                if baseline_item == Some(i) {
                    let inner = if child_baseline >= 0.0 { child_baseline } else { h };
                    first_item_baseline = y + off_y + inner;
                }
            }
        }

        // 컨테이너 크기: 명시 있으면 명시, 없으면 자식 bounding box.
        //   단 main 축은 3.6 이 min/max clamp 한 **used main size** 가 있으면 그 값 — 분배를
        //   그 크기에 대해 돌렸으므로 상자도 같은 값이어야 한다(`minHeight` 로 커진 컨테이너의
        //   내용이 60 이어도 상자는 400).
        let auto_main_w = if is_row { clamped_auto_main } else { None };
        let auto_main_h = if is_row { None } else { clamped_auto_main };
        let container_w = if explicit_w > 0.0 {
            explicit_w
        } else if min_wrap_measure {
            // 측정 pass 는 센티널 available 로 단일 라인 배치라 max_right 가 합산이 된다
            // — Min 모드의 wrap 컨테이너만 최대 item outer 로 대체 (§9.9. 실측:
            // 80×2 wrap 의 min-content 는 160 이 아니라 80 — adr923_p3_inline_shrink_to_fit).
            max_item_outer
        } else {
            auto_main_w
                .or(if is_row { None } else { clamped_auto_cross })
                .unwrap_or(max_right)
        };
        let container_h = if explicit_h > 0.0 {
            explicit_h
        } else if zero_h_definite {
            0.0
        } else {
            auto_main_h
                .or(if is_row { clamped_auto_cross } else { None })
                .unwrap_or(max_bottom)
        };

        // 5) **shrink-to-fit 확정 뒤 재-solve** (block 과 동일 규칙 — `shrink_to_fit_settled`).
        //   row 는 확정 main 이 생겨 grow/shrink 가 비로소 돌고(§4.5 floor 가 과압축을 막는다),
        //   column 은 cross 가 확정이라 자식 `%` 폭이 해소된다. 실측(2026-07-28): `align-items`
        //   non-stretch 아래 `width:50%` 자식이 Chrome 60 / 구 엔진 120.
        let inline_shrink_to_fit =
            explicit_w <= 0.0 && avail_w == INDEFINITE_AVAIL && !children.is_empty();
        if let Some(settled) = shrink_to_fit_settled(
            inline_shrink_to_fit,
            container_w,
            own_pb_h,
            resolve_dimension_opt(style.min_width.as_deref(), &parent_ctx),
            resolve_dimension_opt(style.max_width.as_deref(), &parent_ctx),
        ) {
            for &c in children {
                self.mark_subtree_dirty(c);
            }
            // ADR-183 #4 — shrink-to-fit 확정 뒤 재진입 (CSS-SIZING-3 §5.1). 이 줄이
            // 있으면 자식의 `%` 가 확정 폭에 다시 해소된 것이고, 없으면 1차 pass 의
            // `auto` 해석이 최종값이다 — 둘을 구분 못 하면 폭 발산의 원인을 못 좁힌다.
            self.trace_push(handle, || TraceEvent::ShrinkToFitReentry {
                axis: Axis::Inline,
                settled,
            });
            let (_, h2) = self.solve_flex(handle, children, settled, explicit_h, avail_w, avail_h);
            // auto 축 반환은 content-box 계약 — 단 min/max clamp 가 바인딩했으면 used
            // size 는 clamp 뒤 값이다 (군집 A — 1차 content 유지 계약은 `%` 재해소 한정).
            let report_w = if (settled - own_pb_h - container_w).abs() > f32::EPSILON {
                settled - own_pb_h
            } else {
                container_w
            };
            if let Some(n) = self.get_mut(handle) {
                n.layout.width = report_w;
            }
            return (report_w, h2);
        }

        if let Some(n) = self.get_mut(handle) {
            n.layout = NodeLayout {
                x: 0.0,
                y: 0.0,
                width: container_w,
                height: container_h,
                baseline: first_item_baseline,
            };
            n.dirty = false;
            n.subtree_dirty = false;
        }
        (container_w, container_h)
    }

    /// inline 흐름 판정 — 자식이 전부 inline-level 이고 그중 텍스트 leaf 가 하나 이상이면
    /// `solve_inline` 이 줄을 나눈다 (직계 pure inline text + atomic inline 만).
    fn has_inline_text_flow(&self, children: &[usize]) -> bool {
        !children.is_empty()
            && children.iter().all(|&c| {
                self.get(c)
                    .map(|n| {
                        let d = crate::display::parse_display(n.style.display.as_deref());
                        d.outer == crate::display::OuterDisplay::Inline
                            && (d.inner != crate::display::InnerDisplay::Flow
                                || n.style.inline_text.is_some())
                    })
                    .unwrap_or(false)
            })
            && children.iter().any(|&c| {
                self.get(c)
                    .map(|n| n.style.inline_text.is_some())
                    .unwrap_or(false)
            })
    }

    fn solve_inline(
        &mut self,
        handle: usize,
        children: &[usize],
        explicit_w: f32,
        explicit_h: f32,
        avail_w: f32,
        avail_h: f32,
    ) -> (f32, f32) {
        use crate::inline::{self, InlineItem};
        let style = self.get(handle).unwrap().style.clone();
        let ctx = self.ctx_for(avail_w);
        let pb_w = axis_pad_border(&style, &ctx, true);
        let pb_h = axis_pad_border(&style, &ctx, false);
        let off_x = pad_border_start(&style, &ctx, true);
        let off_y = pad_border_start(&style, &ctx, false);
        let available = if explicit_w > 0.0 {
            spec_to_content(explicit_w, pb_w)
        } else if intrinsic_mode(avail_w) == Some(IntrinsicMode::Min) {
            0.0
        } else if avail_w < 0.0 {
            f32::INFINITY
        } else {
            auto_content_avail_w(&style, &ctx, avail_w, pb_w)
        };
        // Children keep the caller's sentinel: an indefinite or min/max-content pass must reach
        // atomic inlines as such, or their `%` sizes resolve against INFINITY or 0.
        let child_avail = if explicit_w > 0.0 {
            spec_to_content(explicit_w, pb_w)
        } else {
            auto_content_avail_w(&style, &ctx, avail_w, pb_w)
        };
        let child_ctx = self.ctx_for(child_avail);
        let mut items = Vec::new();
        // Atomic inline margins (left, top) — the line places the margin box (CSS 2 §10.8).
        let mut atom_margins = Vec::new();
        for &child in children {
            let (width, height) = self.solve_node(child, child_avail, avail_h);
            let pad_w = self.child_auto_inline_pad_border(child, child_avail);
            let pad_h = self.child_auto_block_pad_border(child, child_avail, avail_h);
            let node = self.get(child).unwrap();
            if node.style.inline_text.is_some() {
                atom_margins.push((0.0, 0.0));
                items.push(InlineItem {
                    text: node.style.inline_text.clone(),
                    width,
                    height,
                    baseline: node.layout.resolved_baseline(),
                    middle: node.style.vertical_align.as_deref() == Some("middle"),
                });
                continue;
            }
            // solve_node returns content-box on auto axes (ledger §26); the line needs the margin box.
            let (box_w, box_h) = (width + pad_w, height + pad_h);
            let s = &node.style;
            let ml = resolve_signed(s.margin_left.as_deref(), &child_ctx);
            let mr = resolve_signed(s.margin_right.as_deref(), &child_ctx);
            let mt = resolve_signed(s.margin_top.as_deref(), &child_ctx);
            let mb = resolve_signed(s.margin_bottom.as_deref(), &child_ctx);
            let baseline = if node.layout.baseline >= 0.0 {
                node.layout.baseline
            } else {
                box_h
            };
            atom_margins.push((ml, mt));
            items.push(InlineItem {
                text: None,
                width: (box_w + ml + mr).max(0.0),
                height: (box_h + mt + mb).max(0.0),
                baseline: mt + baseline,
                middle: s.vertical_align.as_deref() == Some("middle"),
            });
            // Border-box size for the placement below; the fragment carries the margin box.
            self.get_mut(child).unwrap().layout = NodeLayout {
                x: 0.0,
                y: 0.0,
                width: box_w,
                height: box_h,
                baseline,
            };
        }
        let result = inline::layout(
            &items,
            available,
            style.line_height.unwrap_or(0.0),
            style.strut_baseline.unwrap_or(0.0),
            style.strut_x_height.unwrap_or(0.0),
        );
        for (index, &child) in children.iter().enumerate() {
            let fragments = &result.fragments[index];
            let node = self.get_mut(child).unwrap();
            if fragments.is_empty() {
                node.layout = NodeLayout::ZERO;
                node.inline_fragments.clear();
                continue;
            }
            let x = fragments.iter().map(|f| f.x).fold(f32::INFINITY, f32::min);
            let y = fragments.iter().map(|f| f.y).fold(f32::INFINITY, f32::min);
            let right = fragments.iter().map(|f| f.x + f.width).fold(0.0, f32::max);
            let bottom = fragments.iter().map(|f| f.y + f.height).fold(0.0, f32::max);
            if items[index].text.is_none() {
                let (ml, mt) = atom_margins[index];
                node.layout.x = x + ml + off_x;
                node.layout.y = y + mt + off_y;
                node.inline_fragments.clear();
                continue;
            }
            node.layout = NodeLayout {
                x: x + off_x,
                y: y + off_y,
                width: right - x,
                height: bottom - y,
                baseline: fragments[0].y - y + fragments[0].baseline,
            };
            node.inline_fragments = if items[index].text.is_some() {
                fragments
                    .iter()
                    .map(|fragment| {
                        let mut f = fragment.clone();
                        f.x -= x;
                        f.y -= y;
                        f
                    })
                    .collect()
            } else {
                Vec::new()
            };
        }
        let width = if explicit_w > 0.0 {
            explicit_w
        } else {
            result.width
        };
        let height = if explicit_h > 0.0 {
            explicit_h
        } else {
            result.height
        };
        self.get_mut(handle).unwrap().layout = NodeLayout {
            x: 0.0,
            y: 0.0,
            width: if explicit_w > 0.0 {
                width
            } else {
                width + pb_w
            },
            height: if explicit_h > 0.0 {
                height
            } else {
                height + pb_h
            },
            baseline: off_y + result.baseline,
        };
        // Like the block/flex/grid solvers, a completed inline solve must clear both flags.
        // Otherwise the next edit stops dirty propagation here and a clean grandparent skips it.
        let node = self.get_mut(handle).unwrap();
        node.dirty = false;
        node.subtree_dirty = false;
        (width, height)
    }

    /// block 컨테이너 solve — 자식 재귀 → `block.rs`(`block_layout`) → 컨테이너 크기 도출.
    ///
    /// block 은 flex 와 달리 논리축 변환이 없다(항상 물리 vertical stacking). 자식을
    /// 먼저 solve 해 content_w/h 를 확보하고, 21필드 flat f32(물리축)로 직렬화해
    /// `block_layout` 에 넘긴다. auto width 자식은 컨테이너 폭으로 stretch(block.rs
    /// 내부), 그 stretch 폭은 자식 solve 시점엔 모르므로 solve 는 content 만 산출하고
    /// 최종 폭은 block.rs 가 결정 → 반영 후 bounding box 로 컨테이너 크기 도출.
    ///
    /// margin collapse/inline-block line box/BFC through-collapse 는 block.rs 내부가
    /// 처리한다. 단위 3-a 는 부모-자식 margin collapse 를 미전파(`can_collapse_*=false`,
    /// BFC 격리 가정) — 부모로의 collapse 전파는 tree.rs 레벨 metadata 배선이 필요한
    /// 별도 단위. 여기서는 컨테이너 내부 물리 stacking 만 검증한다.
    fn solve_block(
        &mut self,
        handle: usize,
        children: &[usize],
        explicit_w: f32,
        explicit_h: f32,
        avail_w: f32,
        avail_h: f32,
    ) -> (f32, f32) {
        if self.has_inline_text_flow(children) {
            return self.solve_inline(handle, children, explicit_w, explicit_h, avail_w, avail_h);
        }
        let parent_ctx = self.ctx_for(avail_w);
        let style = self.get(handle).map(|n| n.style.clone()).unwrap_or_default();
        // 컨테이너 자신의 pad_border (% 는 부모 available 기준 — CSS containing block).
        let own_pb_h = axis_pad_border(&style, &parent_ctx, true);
        let own_pb_v = axis_pad_border(&style, &parent_ctx, false);
        let off_x = pad_border_start(&style, &parent_ctx, true);
        let off_y = pad_border_start(&style, &parent_ctx, false);

        // 자식 available = 컨테이너 content box. explicit(border-box) 이면 감산,
        // auto stretch 이면 상속 available 에서 **자기 inline margin** 과 pad/border 를 감산
        // (`auto_content_avail_w`). 음수 available 은 indefinite 센티넬 — 감산 없이 보존.
        let child_avail_w = if explicit_w > 0.0 {
            spec_to_content(explicit_w, own_pb_h)
        } else {
            auto_content_avail_w(&style, &parent_ctx, avail_w, own_pb_h)
        };
        let child_avail_h = if explicit_h > 0.0 {
            spec_to_content(explicit_h, own_pb_v)
        } else if avail_h >= 0.0 {
            (avail_h - own_pb_v).max(0.0)
        } else {
            avail_h
        };
        // 자식 write / gap 해석 ctx 는 content 폭 기준 (자식 % 의 containing block).
        let ctx = self.ctx_for(child_avail_w);
        // 자식이 percent height 를 해소하는 containing block 높이 (E6) — 컨테이너 height 가
        // **명시 definite** 일 때만 실축, auto 면 INDEFINITE (CSS §10.5). child_avail_h 는
        // auto 여도 부모 available 로 양수라, 그대로 내리면 자식이 height:50% 를 상속
        // available 로 잘못 해소한다(E6 auto-parent PH-1/FP-1: leaf 의 resolve_self_size 가
        // avail_h 기준으로 250 을 냄). height_ctx(write_block_item) 와 solve_node(leaf 자기
        // 크기) **양 경로**에 같은 게이트를 적용해야 percent height 가 일관되게 auto 가 된다.
        //   ADR-206: aspect 전송값 (`pct_base_h`) 은 상자가 auto 여도 `%` base 다 (§5.2.2, Chrome B6c).
        let child_containing_h = if explicit_h > 0.0 {
            child_avail_h
        } else if let Some(b) = self.get(handle).and_then(|n| n.pct_base_h) {
            spec_to_content(b, own_pb_v).max(0.0)
        } else {
            INDEFINITE_AVAIL
        };
        let height_ctx = self.ctx_for(child_containing_h);

        // 1) 자식 재귀 solve → content 크기 확보. auto 컨테이너면 avail_h=INDEFINITE 를 내려
        //    자식 percent height 가 auto 로 해소되게 한다 (위 게이트와 동일 근거).
        let mut child_sizes: Vec<(f32, f32)> = Vec::with_capacity(children.len());
        for &c in children {
            let cs = self.solve_block_child(c, child_avail_w, child_containing_h);
            child_sizes.push(cs);
        }

        // 부모-자식 마진 상쇄 차단 판정 (E3/E17/ADR-156 P4).
        //   CSS 2.1 §8.3.1: 첫 자식 top margin 은 부모에 top padding/border 가 없고 부모가
        //   BFC 를 확립하지 않을 때만 부모와 상쇄해 밖으로 탈출한다. 마지막 자식 bottom 도 대칭.
        //   차단 요인: ① overflow≠visible (BFC, E17) ② top/bottom padding·border
        //   ③ 이 block 이 flex/grid **item** (부모가 flex/grid → item 은 BFC).
        //   ④ display flow-root / inline-block (CSS-DISPLAY-3 §2.1 — Taffy 대조 ⑧, B8)
        let creates_bfc = overflow_creates_bfc(&style) || display_creates_bfc(&style);
        // block `align-content` 가 normal 이 아니면 (start 포함) 자식 margin 은 컨테이너 안에 남는다
        // — Chrome 실측 (2026-09-07): h200 start > child mt20 → child y 20 (normal 은 탈출 0) ·
        // auto 높이 center > child mt20 h50 → blk h 70, child mb30 → blk h 80. 정렬 대상 "내용
        // 묶음" 이 margin box 라 collapse 가 열리지 않는다 (CSS-ALIGN-3 §6.1 block 컨테이너).
        let block_align = parse_block_align_content(style.align_content.as_deref());
        let align_contains_margins = block_align.is_some();
        let parent_is_flex_or_grid = self
            .layout_parent(handle)
            .and_then(|p| self.get(p))
            .map(|p| {
                matches!(
                    classify_container_display(p.style.display.as_deref()),
                    ContainerDisplay::Flex | ContainerDisplay::Grid
                )
            })
            .unwrap_or(false);
        let block_is_bfc = creates_bfc || parent_is_flex_or_grid;
        let can_collapse_top = !block_is_bfc && !align_contains_margins && off_y == 0.0; // off_y = padding_top+border_top
        let bottom_barrier = pad_border_end(&style, &parent_ctx, false);
        // r11m1 — §8.3.1 adjoining: "bottom margin of a last in-flow child and bottom margin of
        // its parent if the parent has 'auto' computed height" (padding/border 0 · BFC 아님 은
        // 종전 조건). 명시 height (0 포함 — height:0 은 auto 가 아니다) 면 마지막 자식 margin 은
        // 부모 안에 남는다 (Chrome parent-explicit-height-bottom-margin-contained b.y 50 / 종전
        // 70 · height:0 0 / 종전 20). `min-height: 0` 은 adjoining 조건이 아니라 self-collapsing
        // 조건 — min/max-height 는 아래 flow_bottom 확정 뒤 **바인딩 여부**로 판정한다. top
        // 조건에는 height 가 없다 (parent-explicit-height-top-margin-still-collapses p.y 30).
        // height 판정 ctx 는 `resolve_self_size`(explicit_h) 와 같은 avail_h. min/max-height 도
        // 세로 축이라 같은 ctx — 부모가 auto 면 avail_h 는 INDEFINITE 라 percentage 는 None → 0
        // (§10.7: containing block 높이 미명시 시 percentage min-height 는 0). 종전 `parent_ctx`
        // (avail_w) 는 50% 를 폭 기준 150 으로 풀어 바인딩으로 오판 (r12m1 — Chrome b.y 40 / 35).
        let own_height_ctx = self.ctx_for(avail_h);
        let own_height_is_auto =
            resolve_dimension_opt(style.height.as_deref(), &own_height_ctx).is_none();
        let own_min_h =
            resolve_dimension_opt(style.min_height.as_deref(), &own_height_ctx).unwrap_or(0.0);
        let can_collapse_bottom =
            !block_is_bfc && !align_contains_margins && bottom_barrier == 0.0 && own_height_is_auto;

        // 2) 자식 → block flat f32 (FIELD_COUNT=21 필드, 물리축).
        let measuring = intrinsic_mode(avail_w).is_some();
        let mut data = vec![0.0f32; children.len() * block::FIELD_COUNT];
        for (i, &c) in children.iter().enumerate() {
            let cstyle = self.get(c).map(|n| n.style.clone()).unwrap_or_default();
            let (cw, ch) = child_sizes[i];
            // ADR-923 Phase 2: 자식 solve 가 기록한 baseline (border-top 기준, 센티널 보존).
            // Phase 3 (r7 관찰 → Chrome 실측 ib-overflow-hidden-baseline): **scroll
            // container** 인 atomic inline 은 내부 line box 와 무관하게 bottom margin edge
            // 가 baseline — 센티널로 강제해 intake 의 margin-edge 폴백을 태운다. 규범:
            // css-align-3 §9.1 "a block container that is a block-axis scroll container
            // always has a last baseline set … block-end margin edge" (CSS 2.1 §10.8.1
            // "overflow other than visible" 문면을 scroll container 로 갱신한 조항 — r9l1).
            // clip 은 scroll container 가 아니라 제외 (r8 Chrome 실측 ib-overflow-clip-
            // baseline: last line box baseline 유지 — Codex r8 과제6 반증).
            // flex · grid 컨테이너는 이 조항 밖이다 (블록 컨테이너만) — 자기 첫 item 의 baseline 을
            // border-box 안으로 당겨 쓴다 (§9.1, Chrome 실측 2026-12-30: 낮게 자른 inline-flex DropZone).
            let child_baseline = if is_scroll_container(&cstyle) {
                match classify_container_display(cstyle.display.as_deref()) {
                    ContainerDisplay::Block => BASELINE_NONE,
                    _ => self
                        .get(c)
                        .map(|n| n.layout.baseline)
                        .map(|b| if b == BASELINE_NONE { b } else { b.clamp(0.0, ch.max(0.0)) })
                        .unwrap_or(BASELINE_NONE),
                }
            } else {
                self.get(c).map(|n| n.layout.baseline).unwrap_or(BASELINE_NONE)
            };
            write_block_item(&mut data, i, &cstyle, cw, ch, child_baseline, &ctx, &height_ctx);
            let off = i * block::FIELD_COUNT;
            // **인라인 available 이 미결정이면 auto 폭 block-level 자식은 fit-content 다.**
            //
            // block.rs 의 auto 는 `available - margin` stretch 인데, available 이 음수 센티넬
            // 이면 폭이 음수가 되어 컨테이너가 0 으로 붕괴한다. CSS 상 "늘어날 available 이
            // 없는" 상태의 기여는 stretch 가 아니라 content 이므로 FIT_CONTENT(=content_w
            // 슬롯 소비)가 정의에 맞는 해석이다.
            //
            // ADR-169 Phase 1 이 **측정 패스**(`-2`/`-3`)에만 걸어 뒀는데, `INDEFINITE_AVAIL`
            // (`-1`)도 같은 상태다 — flex 컨테이너의 `align-items` 가 non-stretch 면 auto-cross
            // 자식이 shrink-to-fit 이라 그 센티넬을 받는다(§Container Align). 실측(2026-07-28):
            // `column + align-items:center` 안의 block 컨테이너에서 `width:100%` 자식이 폭
            // **-1**, 컨테이너 **0** (DOM 은 둘 다 120). 라이브에서는 catalog 의 `width:100%`
            // 계열(B22 Text 등)을 품은 컴포넌트가 12~48px 로 접혔다.
            if (measuring || child_avail_w < 0.0) && data[off + 1] == -1.0 {
                data[off + 1] = flex::CONTENT;
            }
            // 자식이 자기 자식 상쇄로 hoisted margin 을 보유하면 자기 style margin 과 collapse
            //   해 상쇄 chain 을 잇는다 (E3 전파). 자식이 BFC 확립 시 형제 관통 상쇄 차단 flag.
            let (ch_esc_mt, ch_esc_mb, ch_bfc, ch_self_collapsing) = self
                .get(c)
                .map(|n| (n.escaped_mt, n.escaped_mb, node_establishes_bfc(&n.style), n.self_collapsing))
                .unwrap_or((block::MarginSet::ZERO, block::MarginSet::ZERO, false, false));
            // r10m2 — own margin 과 탈출 chain 은 한 adjoining 집합: 슬롯 3/5 = 양수 성분,
            // 19/20 = 음수 성분 (block.rs `MarginSet::of(3).with(19)`). 이항 collapse 로 값만
            // 넘기면 손자 음수 margin 이 wrapper·형제 양수와 결합 순서에 따라 갈린다
            // (Chrome mixed-sign-chain-hoisted-through-wrapper g.y 20 / 종전 35).
            let mt = block::MarginSet::of(data[off + 3]).join(ch_esc_mt);
            data[off + 3] = mt.pos;
            data[off + 19] = mt.neg;
            let mb = block::MarginSet::of(data[off + 5]).join(ch_esc_mb);
            data[off + 5] = mb.pos;
            data[off + 20] = mb.neg;
            if ch_bfc {
                data[off + 7] = 1.0; // bfc_flag — block.rs 미소비 (r9), 프로토콜 호환 잔존
            }
            // self-collapsing 코드 2 — **단일 원천** = 자식 solve 가 남긴 플래그 (solve_block
            // 재귀 판정 또는 solve_node leaf 경로 — r10h1/r10m1). intake 는 판정하지 않는다.
            if data[off] == 0.0 && ch_self_collapsing {
                data[off] = 2.0;
            }
        }

        // 3) block_layout — 부모-자식 collapse 활성 (차단 요인 없을 때). metadata
        //    (firstChildMarginTop/lastChildMarginBottom) 로 탈출 margin 을 회수한다.
        // ADR-923 Phase 3: 컨테이너 line-height(px) = strut (§10.8 — Chrome 실측
        // strut-short/tall). None = strut 없음 (TS 는 "normal" 을 보내지 않는다 — 그
        // gap 의 공급 채널은 S4/Phase 5 판정).
        let strut_line_height = style.line_height.unwrap_or(-1.0);
        // 2026-09-26: strut ascent (TS 가 컨테이너 폰트로 잰 A + half-leading) — 없으면 lh/2 근사.
        let strut_ascent = style.strut_baseline.unwrap_or(-1.0);
        // 2026-11-02: 컨테이너 x-height — middle 의 중심 (baseline 위 x-height/2). 없으면 0.
        let strut_x_height = style.strut_x_height.unwrap_or(-1.0);
        let out = block::block_layout_with_strut(
            &data,
            child_avail_w,
            child_avail_h,
            can_collapse_top,
            can_collapse_bottom,
            0.0,
            strut_line_height,
            strut_ascent,
            strut_x_height,
        );
        let meta_off = children.len() * 4;
        // 탈출한 top margin — block.rs 는 첫 자식을 여전히 y=escaped_top 에 배치하고 이 값을
        //   metadata 로 보고한다. 상쇄된 margin 은 컨테이너 **밖**으로 나가므로 자식 y 에서
        //   빼 컨테이너 content 원점(y=0)에 맞추고, 컨테이너 밖으로 hoist 한다.
        let escaped_top = out[meta_off];
        let escaped_bottom = out[meta_off + 1];
        // r10m2 — meta 4/5 = 음수 성분 → 집합 복원 (부모 intake 가 own margin 과 합친다).
        let escaped_top_set =
            block::MarginSet { pos: escaped_top - out[meta_off + 4], neg: out[meta_off + 4] };
        let escaped_bottom_set =
            block::MarginSet { pos: escaped_bottom - out[meta_off + 5], neg: out[meta_off + 5] };

        // block `align-content` (CSS-ALIGN-3 §6.1, Chrome 123+ — Taffy 대조 ⑧, B5): in-flow 내용
        // 묶음 (margin box 포함 = block.rs in-flow bottom) 을 content box 의 여유 공간에 정렬한다.
        // 여유 = used content 높이 − 내용. 명시 height 면 content box, auto 면 min/max-height 가
        // 만든 값 (Chrome min-height 200 center > h50 → y 75). 여유가 음수면 기본은 safe (start)
        // — `unsafe` 접두만 음수 허용 (Chrome h100 center > h150 → 0 · unsafe → −25).
        let align_offset = match block_align {
            Some((factor, allow_overflow)) => {
                let content_extent = (out[meta_off + 3] - out[meta_off]).max(0.0);
                let used_content = if explicit_h > 0.0 {
                    child_avail_h
                } else {
                    let mut used = content_extent.max(spec_to_content(own_min_h, own_pb_v));
                    if let Some(mx) = resolve_dimension_opt(style.max_height.as_deref(), &own_height_ctx)
                    {
                        used = used.min(spec_to_content(mx, own_pb_v));
                    }
                    used
                };
                let free = used_content - content_extent;
                if free < 0.0 && !allow_overflow {
                    0.0
                } else {
                    free * factor
                }
            }
            None => 0.0,
        };

        // 4) 자식 위치 반영 + bounding box 로 컨테이너 content 크기 도출.
        //    bounding box 는 offset 전 좌표 기준(컨테이너 content 크기), 저장은 offset 후
        //    (자식 화면 좌표는 padding 안쪽) — 섞으면 컨테이너 크기에 padding 이중 반영.
        let mut max_right: f32 = 0.0;
        // ADR-923 Phase 2: block 컨테이너 baseline = 마지막 in-flow line box(정확값은
        // 아래 block.rs meta), line box 가 마지막이 아니면 마지막 baseline 원천 보유
        // 자식의 baseline (CSS 2.1 §10.8.1 "last in-flow line box" 의 중첩 전파 근사).
        let mut last_inflow_baseline: f32 = BASELINE_NONE;
        for (i, &c) in children.iter().enumerate() {
            let off = i * 4;
            let (mut x, y, w, h) =
                (out[off], out[off + 1] - escaped_top + align_offset, out[off + 2], out[off + 3]);
            // E4: 가로 margin:auto → content box 잉여 공간 분배 (ADR-156 Phase 5, CSS §10.3.3).
            //   both auto = 중앙, left auto = 우측 정렬. auto width 자식은 free 0 이라 무영향.
            let cstyle = self.get(c).map(|n| n.style.clone()).unwrap_or_default();
            let ml_auto = cstyle.margin_left.as_deref() == Some("auto");
            let mr_auto = cstyle.margin_right.as_deref() == Some("auto");
            if ml_auto || mr_auto {
                let free = (child_avail_w - w).max(0.0);
                x = if ml_auto && mr_auto {
                    free / 2.0
                } else if ml_auto {
                    free
                } else {
                    x
                };
            }
            // shrink-to-fit 폭은 자식 **margin-box** 의 max-content (CSS 2.1 §10.3.5 / CSS-SIZING-3
            // §5.1) — x 는 margin-left 를 이미 품고 있으니 margin-right 만 더한다. `%`/auto 는 0
            // (intrinsic 기여의 백분율 = 0, §5.2.1). 종전 border-box 는 flex item 블록 안 자식
            // `marginRight:20` 이 Chrome 65 / 엔진 45 (2026-09-20 양축 sweep).
            let m_right = match cstyle.margin_right.as_deref().map(str::trim) {
                Some(t) if t.ends_with('%') || t.eq_ignore_ascii_case("auto") => 0.0,
                v => resolve_signed(v, &self.ctx_for(0.0)),
            };
            max_right = max_right.max(x + w + m_right);
            if let Some(n) = self.get_mut(c) {
                let child_baseline = n.layout.baseline;
                n.layout =
                    NodeLayout { x: x + off_x, y: y + off_y, width: w, height: h, baseline: child_baseline };
                let code = data[i * block::FIELD_COUNT];
                if code == 1.0 {
                    // atomic inline-level: line box 참여 — 원천 없어도 bottom 폴백이 곧
                    // baseline 이다. 근사 후보 = item y + 해소값; 마지막 자식이 line box 면
                    // 아래 meta 정확값(top/middle/bottom 정렬 반영)이 이 근사를 덮는다.
                    let resolved = if child_baseline >= 0.0 { child_baseline } else { h };
                    last_inflow_baseline = y + off_y + resolved;
                } else if child_baseline >= 0.0 {
                    last_inflow_baseline = y + off_y + child_baseline;
                }
            }
        }

        // ADR-923 Phase 2: 마지막 자식이 line box 참여자면 block.rs meta 의 마지막
        // line box baseline(content-box y, escape 전 좌표)이 정확값 — off_y/escape 보정.
        let last_line_baseline = out[meta_off + 2];
        let last_child_is_line_item = !children.is_empty()
            && data[(children.len() - 1) * block::FIELD_COUNT] == 1.0;
        let container_baseline = if last_child_is_line_item && last_line_baseline >= 0.0 {
            off_y + (last_line_baseline - escaped_top + align_offset)
        } else {
            last_inflow_baseline
        };

        // 컨테이너 크기: 명시 있으면 명시. 높이는 block.rs meta **in-flow bottom** 단독
        // (CSS 2.1 §10.6.3 — 마지막 line box(strut/valign 초과분 포함, r8h2) 또는 마지막
        // in-flow block 의 bottom border/margin edge). 자식 rect bbox 는 쓰지 않는다 —
        // 꼬리 self-collapsing box 의 rect(y=as-if-border 자리, h 0) 와 음수 bottom margin
        // 이 bbox 에선 auto height 를 부풀린다 (r9m2 — Chrome trailing-empty-block-escape
        // root 10, bbox 면 30).
        let flow_bottom = out[meta_off + 3] - escaped_top;
        // r11m1 — min/max-height 가 **바인딩**되면 (used block-size ≠ strut 제외 intrinsic) 마지막
        // 자식의 bottom margin strut 은 부모 밖으로 전파되지 않는다 — Blink 모델, Chrome 실측:
        // min-height:30 (content 20 < 30 < strut 포함 40) p.h 30 · b.y 45 (포함-후-clamp 모델이면
        // 55) · max-height:10 b.y 25 · min-height:100 b.y 115 / 미바인딩 min-height:10 은 접힘
        // 유지 b.y 40 (종전 min_h > 0 일괄 포함은 55 로 발산). 사용 높이는 부모 intake 의
        // `clamp_size`(슬롯 12/13, content-box) 가 확정하므로 여기선 strut 만 지운다 — 자식 margin
        // edge 는 상자 안 overflow. 비교는 슬롯과 같은 content-box.
        let flow_content = flow_bottom.max(0.0);
        let own_max_h_content =
            resolve_dimension_opt(style.max_height.as_deref(), &own_height_ctx)
                .map(|mx| spec_to_content(mx, own_pb_v));
        let min_max_binds = spec_to_content(own_min_h, own_pb_v) > flow_content
            || own_max_h_content.is_some_and(|mx| mx < flow_content);
        let escaped_bottom_set = if can_collapse_bottom && min_max_binds {
            block::MarginSet::ZERO
        } else {
            escaped_bottom_set
        };
        let container_w = if explicit_w > 0.0 { explicit_w } else { max_right };
        // auto height 는 0 하한 (r10m3 — 음수 margin 으로 in-flow bottom 이 content 원점 위로
        // 올라가도 used height 는 음수가 아니다: Chrome negative-top-margin-padded root.h 2).
        let container_h = if explicit_h > 0.0 {
            explicit_h
        } else if own_height_is_auto {
            flow_bottom.max(0.0)
        } else {
            // 명시 height:0 은 auto 가 아니다 (r11m1 인접) — used content 0. min-height clamp 와
            // padding 은 auto 와 같은 경로 (부모 intake `clamp_size` / root fixup) 가 적용한다.
            0.0
        };

        // 5) **shrink-to-fit 확정 뒤 재-solve** — `%` 재해소 + auto 폭 자식 stretch 복원.
        //   실측(2026-07-28): 폭 120 으로 확정된 shrink-to-fit block 안에서 `width:50%` 자식이
        //   Chrome 60 / 구 엔진 120, `marginLeft:10%` 자식이 x=147/w=108 vs x=135/w=120.
        let inline_shrink_to_fit =
            explicit_w <= 0.0 && avail_w == INDEFINITE_AVAIL && !children.is_empty();
        if let Some(settled) = shrink_to_fit_settled(
            inline_shrink_to_fit,
            container_w,
            own_pb_h,
            resolve_dimension_opt(style.min_width.as_deref(), &parent_ctx),
            resolve_dimension_opt(style.max_width.as_deref(), &parent_ctx),
        ) {
            for &c in children {
                self.mark_subtree_dirty(c);
            }
            self.trace_push(handle, || TraceEvent::ShrinkToFitReentry {
                axis: Axis::Inline,
                settled,
            });
            let (_, h2) = self.solve_block(handle, children, settled, explicit_h, avail_w, avail_h);
            // auto 축 반환은 content-box 계약 — min/max clamp 바인딩 시 used = clamp 뒤 값.
            let report_w = if (settled - own_pb_h - container_w).abs() > f32::EPSILON {
                settled - own_pb_h
            } else {
                container_w
            };
            if let Some(n) = self.get_mut(handle) {
                n.layout.width = report_w;
            }
            return (report_w, h2);
        }

        let all_children_collapse_through =
            (0..children.len()).all(|i| data[i * block::FIELD_COUNT] == 2.0);
        if let Some(n) = self.get_mut(handle) {
            n.layout = NodeLayout {
                x: 0.0,
                y: 0.0,
                width: container_w,
                height: container_h,
                baseline: container_baseline,
            };
            n.escaped_mt = escaped_top_set;
            n.escaped_mb = escaped_bottom_set;
            // §8.3.1 self-collapsing 판정 (struct doc) — in-flow 자식 **전부** 관통(코드 2;
            // line box 는 코드 1 이라 자동 제외), height auto/0, 상하 pad/border 0, min-height 0,
            // BFC 아님. in-flow bottom ≤ 0 은 근거가 아니다 — 음수 margin 으로 bottom 이 0 이하로
            // 내려가도 내용 있는 자식이 있으면 self-collapsing 이 아니다 (r10m3 인접, Chrome
            // negative-flow-bottom-not-self-collapsing b.y 60). 부모 intake 가 코드 2 로 읽는다.
            n.self_collapsing = !block_is_bfc
                && off_y == 0.0
                && bottom_barrier == 0.0
                && all_children_collapse_through
                && explicit_h <= 0.0
                && own_min_h <= 0.0;
            n.dirty = false;
            n.subtree_dirty = false;
        }
        (container_w, container_h)
    }

    /// grid 컨테이너 solve — `grid.rs`(`grid_layout`) 로 트랙 산술 셀 배치.
    ///
    /// grid 는 flex/block 과 계약이 근본적으로 다르다. 자식 flat f32 를 안 받고
    /// `template_cols/rows/areas` + `placement_spec` **문자열**만 받아 트랙을
    /// 산술로 계산해 셀 bounds 를 낸다(자식 크기 = 트랙 크기, intrinsic track 미측정).
    ///
    /// tree.rs 어댑터 역할:
    /// (1) `grid_template_columns: Vec<String>` (track array) → space-join 문자열,
    /// (2) 자식 `grid_column_start`+`end` → grid.rs `parse_grid_line` 결합 형식
    ///     `"{start} / {end}"` 재조립 (NodeStyle 은 taffy_bridge 처럼 start/end 분리),
    /// (3) 자식들을 `area_name|grid_column|grid_row` 파이프 형식(개행 구분) 직렬화.
    ///
    /// 셀 bounds 를 받은 뒤 각 자식을 셀 크기로 재귀 solve(자식이 grid 셀 안 flex/
    /// block 컨테이너일 수 있음) → 셀 좌표를 자식 위치로 반영.
    ///
    /// **implicit auto row (2026-07-04, seam C-1)**: `gridTemplateRows` 미명시 +
    /// 전부 auto-placement 이면, grid.rs 하드코딩 fallback(100) 대신 자식을 먼저
    /// solve 해 intrinsic content height 를 얻고 row-major(row = i / col_count) 별
    /// max 를 px 트랙으로 주입한 뒤 grid.rs 호출 → CSS implicit auto row 동작.
    /// (명시 row 안의 auto track intrinsic, 명시 placement 케이스는 여전히 미측정.)
    fn solve_grid(
        &mut self,
        handle: usize,
        children: &[usize],
        explicit_w: f32,
        explicit_h: f32,
        avail_w: f32,
        avail_h: f32,
    ) -> (f32, f32) {
        let masonry = self
            .get(handle)
            .map(|n| is_masonry_rows(n.style.grid_template_rows.as_deref()) && n.masonry_lanes.is_none())
            .unwrap_or(false);
        if masonry {
            return self.solve_grid_masonry(handle, children, explicit_w, explicit_h, avail_w, avail_h);
        }
        self.solve_grid_tracks(handle, children, explicit_w, explicit_h, avail_w, avail_h)
    }

    /// waterfall — `grid-template-rows: masonry` (CSS-GRID-3 masonry 축, RAC `WaterfallLayout` ·
    /// S2 CardView `layout="waterfall"`). 열은 grid 트랙 그대로, 행 축에는 트랙이 없다: 자식은
    /// 순서대로 **가장 짧은 열** (1px 안 동률이면 왼쪽) 아래에 쌓인다. 구현은 트랙 pass 두 번 —
    /// (1) 순환 배치 (열 i % n · 1행 · align start) 로 열 폭에서의 높이를 재고, (2) 그 높이로
    /// 정한 열에 다시 놓은 뒤 (열 폭이 다를 때만), 각 자식을 그 열의 누적 높이만큼 내린다.
    /// 컨테이너 블록 크기 = 가장 긴 열. DOM 은 같은 규칙을 `catalogWaterfallPlacement` 가 한다.
    fn solve_grid_masonry(
        &mut self,
        handle: usize,
        children: &[usize],
        explicit_w: f32,
        explicit_h: f32,
        avail_w: f32,
        avail_h: f32,
    ) -> (f32, f32) {
        let set_lanes = |tree: &mut Self, lanes: Option<Vec<usize>>| {
            if let Some(n) = tree.get_mut(handle) {
                n.masonry_lanes = lanes;
            }
        };
        set_lanes(self, Some(Vec::new()));
        let (mut w, mut h) =
            self.solve_grid_tracks(handle, children, explicit_w, explicit_h, avail_w, avail_h);
        let cols = self.get(handle).map(|n| n.masonry_cols).unwrap_or(1).max(1);
        let style = self.get(handle).map(|n| n.style.clone()).unwrap_or_default();
        let parent_ctx = self.ctx_for(avail_w);
        let off_y = pad_border_start(&style, &parent_ctx, false);
        let own_pb_v = axis_pad_border(&style, &parent_ctx, false);
        let row_gap = resolve_gap(style.row_gap.as_deref(), &self.ctx_for(w));
        // 자식 margin box 의 (top margin, 상자 높이, bottom margin).
        let extents = |tree: &Self| -> Vec<(f32, f32, f32)> {
            children
                .iter()
                .map(|&c| {
                    tree.get(c)
                        .map(|n| {
                            let m = GridItemMargin::resolve(&n.style, &tree.ctx_for(n.layout.width));
                            (m.top, n.layout.height, m.bottom)
                        })
                        .unwrap_or((0.0, 0.0, 0.0))
                })
                .collect()
        };
        let lanes = masonry_lanes(&extents(self), cols, row_gap);
        let round_robin: Vec<usize> = (0..children.len()).map(|i| i % cols).collect();
        if lanes != round_robin {
            for &c in children {
                self.mark_subtree_dirty(c);
            }
            set_lanes(self, Some(lanes.clone()));
            (w, h) =
                self.solve_grid_tracks(handle, children, explicit_w, explicit_h, avail_w, avail_h);
        }
        set_lanes(self, None);
        let sizes = extents(self);
        let mut lane_h = vec![0.0_f32; cols];
        for (i, &c) in children.iter().enumerate() {
            let lane = lanes[i].min(cols - 1);
            let (mt, bh, mb) = sizes[i];
            if let Some(n) = self.get_mut(c) {
                n.layout.y = off_y + lane_h[lane] + mt;
            }
            lane_h[lane] += mt + bh + mb + row_gap;
        }
        if explicit_h <= 0.0 {
            let content = if children.is_empty() {
                0.0
            } else {
                (lane_h.iter().copied().fold(0.0_f32, f32::max) - row_gap).max(0.0)
            };
            let ctx_h = self.ctx_for(avail_h);
            let mut used = content;
            if let Some(mn) = resolve_dimension_opt(style.min_height.as_deref(), &ctx_h) {
                used = used.max(spec_to_content(mn, own_pb_v));
            }
            if let Some(mx) = resolve_dimension_opt(style.max_height.as_deref(), &ctx_h) {
                used = used.min(spec_to_content(mx, own_pb_v));
            }
            h = used.max(0.0);
            if let Some(n) = self.get_mut(handle) {
                n.layout.height = h;
            }
        }
        (w, h)
    }

    /// grid 트랙 배치 (`solve_grid` 본체 — waterfall 의 트랙 pass 이기도 하다).
    fn solve_grid_tracks(
        &mut self,
        handle: usize,
        children: &[usize],
        explicit_w: f32,
        explicit_h: f32,
        avail_w: f32,
        avail_h: f32,
    ) -> (f32, f32) {
        let style = self.get(handle).map(|n| n.style.clone()).unwrap_or_default();
        let parent_ctx = self.ctx_for(avail_w);
        let own_pb_h = axis_pad_border(&style, &parent_ctx, true);
        let own_pb_v = axis_pad_border(&style, &parent_ctx, false);
        let off_x = pad_border_start(&style, &parent_ctx, true);
        let off_y = pad_border_start(&style, &parent_ctx, false);

        // 트랙 available = content box (explicit=border-box 감산 / 상속은 자기 inline margin 과
        // pad/border 감산 — `auto_content_avail_w`).
        let mut container_w = if explicit_w > 0.0 {
            spec_to_content(explicit_w, own_pb_h)
        } else {
            auto_content_avail_w(&style, &parent_ctx, avail_w, own_pb_h)
        };
        let container_h = if explicit_h > 0.0 {
            spec_to_content(explicit_h, own_pb_v)
        } else if avail_h >= 0.0 {
            (avail_h - own_pb_v).max(0.0)
        } else {
            avail_h
        };
        let ctx_w = self.ctx_for(container_w);

        // gap.
        let col_gap = resolve_gap(style.column_gap.as_deref(), &ctx_w);
        let row_gap = resolve_gap(style.row_gap.as_deref(), &ctx_w);

        // (1) track array → space-join 문자열.
        let template_cols = join_tracks(style.grid_template_columns.as_deref());
        let mut template_rows = join_tracks(style.grid_template_rows.as_deref());
        // waterfall 트랙 pass: 행 트랙 없음 — 자식은 모두 1행 (`solve_grid_masonry`).
        let masonry_lanes = self.get(handle).and_then(|n| n.masonry_lanes.clone());
        let masonry = masonry_lanes.is_some();
        if masonry {
            template_rows = String::new();
        }

        // (2)+(3) 자식 placement 직렬화 (area_name|grid_column|grid_row 개행 구분).
        // 라인 이름 (`[a] 1fr [b]`, CSS-GRID-1 §7.2.1 — upstream 대조 ⑥) 은 여기서 번호로 푼다:
        // grid.rs 는 트랙 토큰만 보고 (`tokenize_template` 이 이름을 뗀다) 배치는 숫자 라인이다.
        let (_, col_line_names) = grid::tokenize_template_with_line_names(&template_cols);
        let (_, row_line_names) = grid::tokenize_template_with_line_names(&template_rows);
        let mut placement_spec =
            self.build_grid_placement_spec(children, &col_line_names, &row_line_names);

        // 자식 → 셀 매핑은 **grid.rs 의 실제 배치**로 구한다. 트랙 sizing 은 "어느 자식이
        // 어느 트랙에 있는가" 를 알아야 하는데, `i / col_count` 근사는 CSS §8.5 커서 규칙
        // (definite column 이 커서보다 왼쪽이면 다음 행)을 모른다 — 측정한 행과 배치된 행이
        // 갈리면 컨테이너 크기가 어긋난다 (실측: definite-column 자식 2개가 CSS 는 2행인데
        // 근사는 1행 → DOM 400 / 근사 200).
        let flow_column = style
            .grid_auto_flow
            .as_deref()
            .map(|f| f.contains("column"))
            .unwrap_or(false);
        // **명시 토큰은 정수 `repeat()` 를 펼친 목록**이다 — 아래 트랙 sizing 은 토큰 하나를
        // 트랙 하나로 세므로 `repeat(2, 40px)` 이 한 토큰으로 남으면 두 행이 하나로 접힌다
        // (ADR-206 G10). auto-fill/auto-fit 은 컨테이너 크기가 있어야 펼쳐져 토큰으로 남고,
        // 그 경우 트랙 수만 `parse_tracks` 로 센다 (auto-repeat 자체는 scope 밖 ⑥).
        // auto-fill / auto-fit 은 컨테이너 크기가 definite 면 여기서 §7.2.3.2 반복 수로 펼친다
        // (upstream 대조 ⑥ — `expand_auto_repeat_tokens`). 미결정 축에서만 토큰으로 남는다.
        let (explicit_col_tokens, col_auto_repeat): (Vec<String>, Option<grid::AutoRepeatRange>) = {
            let raw = grid::expand_repeat_tokens(&grid::tokenize_template(&template_cols));
            if container_w > 0.0 {
                grid::expand_auto_repeat_tokens(&raw, container_w, col_gap)
            } else {
                (raw, None)
            }
        };
        let col_has_auto_repeat = explicit_col_tokens.iter().any(|t| t.starts_with("repeat("));
        let mut explicit_col_count = if col_has_auto_repeat {
            grid::parse_tracks(&template_cols, container_w, col_gap).len()
        } else {
            explicit_col_tokens.len()
        };
        let mut explicit_col_tokens = explicit_col_tokens;
        let explicit_row_tokens: Vec<String> = {
            let raw = grid::expand_repeat_tokens(&grid::tokenize_template(&template_rows));
            if explicit_h > 0.0 && container_h > 0.0 {
                grid::expand_auto_repeat_tokens(&raw, container_h, row_gap).0
            } else {
                raw
            }
        };
        if let Some(lanes) = &masonry_lanes {
            let cols = explicit_col_count.max(1);
            if let Some(n) = self.get_mut(handle) {
                n.masonry_cols = cols;
            }
            placement_spec = (0..children.len())
                .map(|i| {
                    let lane = lanes.get(i).copied().unwrap_or(i % cols).min(cols - 1);
                    format!("|{} / {}|1 / 2", lane + 1, lane + 2)
                })
                .collect::<Vec<_>>()
                .join("\n");
        }
        let mut placed_cells = grid::resolve_child_cells(
            &placement_spec,
            children.len(),
            "",
            explicit_col_count,
            explicit_row_tokens.len(),
            flow_column,
        );

        // ── auto-fit 빈 트랙 collapse (CSS-GRID-1 §7.2.3.2, upstream 대조 ⑥ — Taffy #1035) ──
        // 배치 뒤 auto-fit 반복 구간에서 아무 item 도 안 지나는 트랙은 0 이 되고 **gutter 도
        // 없어진다** (Chrome gap 20 · 2 item → 290/290, b.x 310). 토큰을 지우고 배치 인덱스를
        // 당긴 뒤 placement 를 **숫자 라인으로 다시 쓴다** — 마지막 `grid_layout` 이 같은 배치를
        // 재현하게 (명시 `grid-column-start: 3` 도 앞 빈 트랙이 사라져 x 0, w 600).
        if let Some(range) = col_auto_repeat.filter(|r| r.is_auto_fit && r.len > 0) {
            let mut occupied = vec![false; explicit_col_tokens.len()];
            for p in &placed_cells {
                for c in p.1..(p.1 + p.3) {
                    if c < occupied.len() {
                        occupied[c] = true;
                    }
                }
            }
            let removed: Vec<usize> = (range.start..range.start + range.len)
                .filter(|&c| c < occupied.len() && !occupied[c])
                .collect();
            if !removed.is_empty() {
                let removed_before = |c: usize| removed.iter().filter(|&&r| r < c).count();
                for p in placed_cells.iter_mut() {
                    let end = p.1 + p.3;
                    let new_start = p.1 - removed_before(p.1);
                    let new_end = end - removed_before(end);
                    p.1 = new_start;
                    p.3 = (new_end - new_start).max(1);
                }
                explicit_col_tokens = explicit_col_tokens
                    .iter()
                    .enumerate()
                    .filter(|(c, _)| !removed.contains(c))
                    .map(|(_, t)| t.clone())
                    .collect();
                explicit_col_count = explicit_col_tokens.len();
                placement_spec = placed_cells
                    .iter()
                    .map(|p| {
                        format!("|{} / {}|{} / {}", p.1 + 1, p.1 + 1 + p.3, p.0 + 1, p.0 + 1 + p.2)
                    })
                    .collect::<Vec<_>>()
                    .join("\n");
            }
        }

        // ── 암묵 열 (ADR-206 ② · ④, CSS-GRID-1 §7.6) ──
        // 명시 열 뒤에 배치가 쓰는 만큼 암묵 열을 붙인다 — template 이 없으면 암묵 열 1개,
        // `span 3` 이 2열을 넘으면 3열. 크기는 `grid-auto-columns` 토큰 순환 (기본 `auto` →
        // 아래 기여 측정 + §12.8 stretch 로 정폭 grid 에서 컨테이너를 채운다). 종전엔 이 합성이
        // `inline_intrinsic` (auto 폭) 분기 안에만 있어 정폭 grid 는 grid.rs 폴백 100 셀로
        // 떨어졌다 (G12: Chrome 400 / 엔진 100). 행 축의 암묵 행 생성과 같은 규칙이다.
        let auto_col_tokens: Vec<String> = style
            .grid_auto_columns
            .as_deref()
            .map(|v| {
                v.iter()
                    .map(|t| t.trim().to_string())
                    .filter(|t| !t.is_empty())
                    .collect()
            })
            .filter(|v: &Vec<String>| !v.is_empty())
            .unwrap_or_else(|| vec!["auto".to_string()]);
        let needed_cols = placed_cells
            .iter()
            .map(|p| p.1 + p.3)
            .max()
            .unwrap_or(0)
            .max(explicit_col_count)
            .max(1);
        let mut template_cols = if col_has_auto_repeat {
            template_cols
        } else {
            let mut toks = explicit_col_tokens.clone();
            for i in 0..needed_cols.saturating_sub(explicit_col_count) {
                toks.push(auto_col_tokens[i % auto_col_tokens.len()].clone());
            }
            toks.join(" ")
        };


        // ── 인라인 축이 미결정이면 트랙을 **기여로 세운다** (CSS-GRID-1 §12.5–§12.7.1) ──
        //
        // 세 진입이 같은 상태다: 측정 모드 센티넬(`measure_intrinsic_width` 재실행) /
        // `width` 가 intrinsic 키워드 / 상속 available 자체가 indefinite. 어느 쪽이든
        // "나눠 줄 여유" 가 없으므로 available 을 분배하는 평소 경로가 성립하지 않는다 —
        // `resolve_grid_tracks` 2단계가 음수 available 에서 `fr_size = 0` 을 내 **fr·auto
        // 트랙이 통째로 붕괴**하던 자리다 (ADR-169 이 grid 축을 이연한 사유).
        //
        // 여기서 트랙을 px 로 확정하고 `container_w` 를 그 합으로 세우면, 아래 경로는
        // definite 컨테이너를 받은 것과 똑같이 돈다 — §12.8 stretch 도 auto 토큰이 남지
        // 않아 자연히 no-op 이다(여유가 없으니 정답).
        let inline_intrinsic = intrinsic_mode(avail_w).or_else(|| {
            // **explicit 폭이 있으면 definite 경로다** — 키워드여도 재진입 2차 pass 는
            //   settled(확정) 폭을 받으므로 intrinsic 재측정이 그 폭을 덮으면 안 된다
            //   (ADR-170 — 재진입이 원본 토큰으로 §12.5→§12.6→§12.7.1→§12.8 을 다시 돈다).
            if explicit_w > 0.0 {
                return None;
            }
            match style.width.as_deref().map(str::trim) {
                Some(w) if w.eq_ignore_ascii_case("min-content") => Some(IntrinsicMode::Min),
                Some(w) if w.eq_ignore_ascii_case("max-content") => Some(IntrinsicMode::Max),
                // `fit-content` = clamp(min, stretch-fit, max) — 상한 쪽부터 구하고
                //   아래에서 available 로 clamp 한다.
                Some(w) if w.eq_ignore_ascii_case("fit-content") => Some(IntrinsicMode::Max),
                _ => {
                    // 상속 available 도 미결정 → shrink-to-fit = max-content.
                    if avail_w >= 0.0 { None } else { Some(IntrinsicMode::Max) }
                }
            }
        });

        if let Some(mode) = inline_intrinsic {
            // 열 목록 = 명시 ++ 암묵 (위에서 합성) — template 없는 grid 도 암묵 `auto` 열
            // 1개를 가지므로 여기서 `container_w` 가 미결정 센티넬(`-1`) 로 남지 않는다
            // (실측: `align-items:center` 아래 template 없는 grid 의 폭 -1 / DOM 120).
            let toks: Vec<String> = grid::tokenize_template(&template_cols);
            if !toks.is_empty() {
                let col_count = toks.len();
                let mut col_min = vec![0.0f32; col_count];
                let mut col_max = vec![0.0f32; col_count];
                // min 자리가 `auto` 인 트랙의 base — 정해진 폭 경로 (아래) 와 같은 최소 기여다.
                let mut col_minimum = vec![0.0f32; col_count];
                for (i, &c) in children.iter().enumerate() {
                    let col = placed_cells.get(i).map(|p| p.1).unwrap_or(i % col_count);
                    let fixed_max = toks.get(col).and_then(|t| track_fixed_max(t, 0.0));
                    let (mn, mx) =
                        self.col_contribution(c, container_w, container_h, fixed_max);
                    if col < col_count {
                        let minimum = self.col_minimum_contribution(c, mn, 0.0);
                        col_minimum[col] = col_minimum[col].max(minimum);
                        col_min[col] = col_min[col].max(mn);
                        col_max[col] = col_max[col].max(mx);
                    }
                }
                let sizes = grid_intrinsic_track_sizes(&toks, &col_minimum, &col_min, &col_max, mode);
                let sum: f32 = sizes.iter().sum::<f32>()
                    + col_gap * (col_count as f32 - 1.0).max(0.0);
                // `fit-content` 는 stretch-fit(=상속 available)으로 한 번 더 clamp 한다.
                let is_fit_content = style
                    .width
                    .as_deref()
                    .map(|w| w.trim().eq_ignore_ascii_case("fit-content"))
                    .unwrap_or(false);
                container_w = if is_fit_content && avail_w >= 0.0 {
                    sum.min((avail_w - own_pb_h).max(0.0))
                } else {
                    sum
                };
                template_cols = sizes
                    .iter()
                    .map(|s| format!("{s}px"))
                    .collect::<Vec<_>>()
                    .join(" ");
            }
        }

        // ── 열 트랙을 **먼저** 확정한다 (CSS-GRID-1 §12.1 step 1 → step 2) ──
        //
        // 행 기여는 "그 grid area 폭에서의 내용 높이" 다 (§12.5 — 블록 축 기여는 인라인 축이
        // 정해진 뒤). 종전엔 행을 열보다 먼저, 자식을 **컨테이너 폭**으로 solve 해 쟀다 — 2열
        // grid 의 wrap 자식이 컨테이너 400 에서 1줄 (40) 로 재져 Chrome 80 / 엔진 40, 블록 축
        // `%` margin/padding 도 기준이 없어 0 이었다 (2026-09-20 양축 sweep). 열이 먼저 서면
        // 각 자식의 area 폭이 나오고 행은 그 폭으로 잰다.
        // auto **column** intrinsic 측정 (row 와 대칭). `gridTemplateColumns:"1fr auto"`
        // 에서 auto col 은 CSS 상 그 col 자식들의 max content width. grid.rs 는 auto 를 1fr
        // 로 근사(available 분배)하므로, 측정 없이는 auto col 이 1fr 과 available 을 나눠 가져
        // content 보다 크게(ProgressBar value: CSS 29 vs 근사 168) → col 폭 발산 + 배치 밀림.
        // 자식 gridColumnStart(1-based line)로 col 결정, auto 토큰 col 만 max intrinsic width
        // 로 치환(1fr/px/% col 보존). placement 없는 자식은 col-major fallback.
        // §12.8 stretch 대상 인덱스 — 측정으로 `{n}px` 가 되기 **전에** 어느 트랙이 auto
        // 였는지 기록해 둔다. 치환 후에는 토큰만으로 구분할 수 없다.
        let mut col_auto_idx: Vec<usize> = Vec::new();
        let col_tokens: Vec<String> = grid::tokenize_template(&template_cols);
        let has_intrinsic_col = col_tokens.iter().any(|t| track_needs_contribution(t));
        let template_cols = if has_intrinsic_col && !children.is_empty() {
            // row-major auto-placement: gridColumnStart 미명시 자식 i 의 col = i % col_count.
            let col_count = col_tokens.len().max(1);
            // 트랙별 (min-content, max-content) 기여 — 그 열 자식들의 최댓값.
            let mut col_min: Vec<f32> = vec![0.0; col_tokens.len()];
            let mut col_max: Vec<f32> = vec![0.0; col_tokens.len()];
            // min 자리가 `auto` 인 트랙의 base (§12.5 minimum contribution).
            let mut col_minimum: Vec<f32> = vec![0.0; col_tokens.len()];
            // 여러 열을 걸친 아이템은 시작 열 하나의 기여가 아니다 (§12.5.1) — 아래에서 따로.
            let mut col_spanning_min: Vec<(usize, usize, f32)> = Vec::new();
            let mut col_spanning_max: Vec<(usize, usize, f32)> = Vec::new();
            let mut col_spanning_minimum: Vec<(usize, usize, f32)> = Vec::new();
            for (i, &c) in children.iter().enumerate() {
                let col = placed_cells.get(i).map(|p| p.1).unwrap_or(i % col_count);
                let col_span = placed_cells.get(i).map_or(1, |p| p.3.max(1));
                let fixed_max = col_tokens
                    .get(col)
                    .and_then(|t| track_fixed_max(t, container_w));
                let (mn, mx) =
                    self.col_contribution(c, container_w, container_h, fixed_max);
                let minimum = self.col_minimum_contribution(c, mn, container_w);
                if col_span > 1 {
                    col_spanning_minimum.push((col, col_span, minimum));
                    col_spanning_min.push((col, col_span, mn));
                    col_spanning_max.push((col, col_span, mx));
                } else if col < col_min.len() {
                    col_minimum[col] = col_minimum[col].max(minimum);
                    col_min[col] = col_min[col].max(mn);
                    col_max[col] = col_max[col].max(mx);
                }
            }
            spread_spanning_contributions(
                &col_tokens,
                &mut col_minimum,
                &col_spanning_minimum,
                col_gap,
            );
            spread_spanning_contributions(&col_tokens, &mut col_min, &col_spanning_min, col_gap);
            spread_spanning_contributions(&col_tokens, &mut col_max, &col_spanning_max, col_gap);
            col_auto_idx = col_tokens
                .iter()
                .enumerate()
                .filter(|(_, t)| track_max_sizing_is_auto(t))
                .map(|(c, _)| c)
                .collect();
            col_tokens
                .iter()
                .enumerate()
                .map(|(cidx, tok)| {
                    let mn = col_min.get(cidx).copied().unwrap_or(0.0);
                    let mx = col_max.get(cidx).copied().unwrap_or(0.0);
                    // min 자리가 `auto` 인 트랙만 최소 기여를 읽는다 (행과 같다). 상한이 `min-content` 면
                    // 그 상한이 내용 기여라 base 도 그대로 둔다.
                    let sizing = split_track_sizing(tok);
                    let min = if sizing.0 == SizingFn::Auto && sizing.1 != SizingFn::MinContent {
                        col_minimum.get(cidx).copied().unwrap_or(0.0).min(mn)
                    } else {
                        mn
                    };
                    resolve_track_with_contribution(tok, min, mx)
                })
                .collect::<Vec<_>>()
                .join(" ")
        } else {
            template_cols
        };

        // CSS-GRID-1 §12.8 "Stretch auto Tracks" — 남는 여유를 auto 트랙에 균등 분배.
        //
        // **definite 판정은 `explicit_*` 하나**로 아래 `align_content` 게이트와 같은 근거다:
        // 여유는 definite size 에서만 생기고(CSS-ALIGN-3 §4.4), 상속 available 을 여유로
        // 보면 없는 공간을 나눠 넣는다. 실측 확인 — `height:auto` 그리드는 stretch 없음,
        // flex row 안의 `width:auto` 그리드도 없음(shrink-to-fit, DOM 80).
        //
        // **가로축을 `explicit_w > 0.0` 으로 좁힌 이유**: block-level `width:auto` 그리드는
        // CSS 상 stretch-fit 이라 인라인 크기가 definite 인데, 엔진에는 그걸 구분하는 신호가
        // 없다. 같은 자리에서 `1fr` 이 이미 그 구분 없이 상속 available 로 해소되어 DOM 80
        // vs 엔진 400 으로 어긋나 있다 — **`auto` 와 무관한 별개 축**이라 여기서 같이 풀지
        // 않는다. 좁힌 게이트는 그 축을 건드리지 않고, `auto` 트랙이 우연히 맞던 경우
        // (flex item 그리드)를 깨지도 않는다. `gridItemBox.browser.test.ts` 의 스냅샷이 고정.
        // **인라인 축은 stretch-fit 도 definite** 다 — block-level `width:auto` 박스는 CSS 상
        //   containing block 을 채우므로(§10.3.3) 나눠 줄 여유가 있다. 그 구분은 이제 위
        //   `inline_intrinsic` 이 준다: shrink-to-fit(flex item / 측정 모드 / 키워드)이면
        //   `Some`, 그 외에 상속 available 이 확정이면 stretch-fit 이다.
        //   블록 축(`align_content`)에는 이 완화를 주지 않는다 — `height:auto` 는 내용 크기라
        //   진짜 미결정이다 (§여유가 없는 것과 음수인 것은 다르다).
        let inline_definite = explicit_w > 0.0 || (inline_intrinsic.is_none() && avail_w >= 0.0);
        let mut col_tracks: Vec<String> = grid::tokenize_template(&template_cols);
        let template_cols =
            if inline_definite && distribution_allows_stretch(style.justify_content.as_deref()) {
                stretch_auto_tracks(&mut col_tracks, &col_auto_idx, container_w, col_gap);
                col_tracks.join(" ")
            } else {
                template_cols
            };

        // ── 행 트랙 sizing (블록 축) — 트랙 목록의 소유자는 tree.rs 다 ──
        //
        // grid.rs 는 **자식을 모른다**. `auto` 를 1fr 로 근사(available 분배)하므로 측정 없이는
        // `height:auto` 컨테이너에서 auto row 가 상속 available 을 나눠 가져 폭발(availH>0)
        // 하거나 0 으로 붕괴(availH<0)한다. 그래서 여기서 자식 기여로 행을 px 로 확정해 넘긴다.
        // 토큰화는 grid.rs 와 **같은 함수**를 쓴다 — `split_whitespace` 는 `minmax(50px, 80px)`
        // 처럼 내부에 공백이 있는 토큰을 두 조각으로 쪼갠다.
        //
        // **행 목록 = 명시 토큰 ++ 암묵 토큰**. 암묵 행의 크기는 `grid-auto-rows` 가 정하고
        // (기본 `auto`, 값이 여러 개면 첫 암묵 행부터 순환), 자식이 쓰는 최대 row 까지 만든다.
        // 종전엔 명시 토큰이 하나라도 있으면 암묵 행을 아예 만들지 않아 grid.rs 의
        // `cell_bounds_for_child` 가 범위 밖 트랙을 0 으로 읽었다 — 자식이 같은 y 에 겹치고
        // 컨테이너도 그만큼 짧아진다 (실측 `30px` 1행 + 자식 3개: DOM 70 / 엔진 50, k2 가 k1 위).
        //
        // **블록 축이 미결정이면 전 토큰을 기여로 세운다** (§12.5–§12.7.1, 인라인 축과 동형).
        // `1fr`/`%` 는 나눠 줄 여유가 없으니 content 크기가 되어야 하는데 종전 경로는 그 둘을
        // 상속 available 로 풀었다. 미결정 축에서는 이 확정 결과가 곧 컨테이너 높이다(`final_h`).
        let auto_row_tokens: Vec<String> = style
            .grid_auto_rows
            .as_deref()
            .map(|v| {
                v.iter()
                    .map(|t| t.trim().to_string())
                    .filter(|t| !t.is_empty())
                    .collect()
            })
            .filter(|v: &Vec<String>| !v.is_empty())
            .unwrap_or_else(|| vec!["auto".to_string()]);
        let child_rows: Vec<usize> = placed_cells.iter().map(|p| p.0).collect();
        // 암묵 행은 flow 와 무관하게 배치가 쓰는 만큼 생긴다 (span 끝까지) — col-flow 도
        // 명시 행이 없으면 암묵 행 1개다 (ADR-206 G11: 종전 row_count 0 → 컨테이너 높이 0).
        let row_count = placed_cells
            .iter()
            .map(|p| p.0 + p.2)
            .max()
            .unwrap_or(0)
            .max(explicit_row_tokens.len());
        let row_tokens: Vec<String> = (0..row_count)
            .map(|r| match explicit_row_tokens.get(r) {
                Some(t) => t.clone(),
                None => auto_row_tokens
                    [(r - explicit_row_tokens.len()) % auto_row_tokens.len()]
                .clone(),
            })
            .collect();

        let block_indefinite = explicit_h <= 0.0;
        let needs_row_measure =
            block_indefinite || row_tokens.iter().any(|t| track_needs_contribution(t));

        // 행별 content 기여. **블록 축은 min-content == max-content** 로 둔다 — 높이는 폭이
        // 정해진 뒤의 내용 크기 하나뿐이라 두 값이 갈리지 않는다 (인라인 축과 다른 점).
        // 최소 기여만 다르다 — 명시 `min-height` 는 내용보다 작을 수 있다 (`row_minimum_contribution`).
        let mut row_intrinsic: Vec<f32> = vec![0.0; row_count];
        let mut row_minimum: Vec<f32> = vec![0.0; row_count];
        // 미결정 축 전용 — 한 행 아이템의 기여만 (`row_spanning` 은 따로 §12.5.1 · §12.7.1).
        let mut row_single: Vec<f32> = vec![0.0; row_count];
        let mut row_spanning: Vec<(usize, usize, f32)> = Vec::new();
        let mut row_minimum_spanning: Vec<(usize, usize, f32)> = Vec::new();
        if needs_row_measure && !children.is_empty() {
            // 열은 확정됐으니 placement 만으로 area 폭이 나온다 — 행 템플릿은 아직 미확정이라
            // 가배치 (y/h 는 버린다). 커널 호출은 자식을 모르므로 비용이 트랙 수에 비례한다.
            let area_bounds = grid::grid_layout(
                &template_cols,
                &template_rows,
                "",
                &placement_spec,
                children.len() as u32,
                container_w,
                container_h.max(0.0),
                col_gap,
                row_gap,
                "",
                "",
                style.grid_auto_flow.as_deref().unwrap_or(""),
                &join_tracks(style.grid_auto_columns.as_deref()),
                &join_tracks(style.grid_auto_rows.as_deref()),
            );
            for (i, &c) in children.iter().enumerate() {
                let row = child_rows[i];
                // 내용이 정하는 행을 재는 동안 area 높이는 미결정이다 — 아이템의 `height: 100%` 는 auto 로
                // 계산한다 (CSS-GRID-1 §6.6 순환). 상속 available 을 내리면 그 값이 행 높이가 된다 (옆 라벨
                // TagGroup 의 목록이 page 높이 1080 — parity `gridWrapFlexItem`). 확정된 행은 배치 pass 가 셀로 푼다.
                // 그 높이를 읽지 않는 아이템은 배치와 같은 값으로 잰다 — 다르면 배치 pass 가 증분 skip 을 못 써
                // 편집마다 page 전체를 두 번 푼다 (perf-ratchet `edit` solveVisits 976 → 1891).
                let area_h = if (block_indefinite
                    || row_tokens.get(row).is_some_and(|t| track_needs_contribution(t)))
                    && self.reads_area_height(c)
                {
                    INDEFINITE_AVAIL
                } else {
                    container_h
                };
                let area_w = area_bounds.get(i * 4 + 2).copied().unwrap_or(container_w);
                let (cw, ch) = match self.grid_row_measure_hit(c, area_w, area_h) {
                    Some(measured) => measured,
                    None => {
                        let measured = self.solve_node(c, area_w, area_h);
                        if self.measure_depth == 0 {
                            let viewport_gen = self.viewport_gen;
                            if let Some(n) = self.get_mut(c) {
                                n.grid_row_measure = Some((
                                    n.subtree_gen.max(viewport_gen),
                                    area_w,
                                    area_h,
                                    measured.0,
                                    measured.1,
                                ));
                            }
                        }
                        measured
                    }
                };
                // auto 높이의 solve 반환은 content-box — 행 기여는 border-box 라 pad/border 를
                // 더한다 (인라인 축 `col_contribution` 과 대칭. 실측: padded 컨테이너 행 20 / 40).
                let ch = ch + self.child_auto_block_pad_border(c, area_w, area_h);
                // §6.6 — 고정 max 트랙만 span 하는 auto-height 아이템의 최소 기여 clamp.
                let fixed_max = row_tokens
                    .get(row)
                    .and_then(|t| track_fixed_max(t, container_h));
                let ch = self.clamp_auto_min_contribution(c, ch, fixed_max, false);
                let (_, ch) = self.track_contribution(c, cw, ch, area_w, area_h);
                // §12.5 기여는 **outer size(margin-box)** — `col_contribution` 과 대칭으로 세로
                // margin 을 clamp **뒤**에 더한다 (min/max-height 는 border-box 대상). 종전엔 안
                // 더해 auto 행 + `margin:10px` 자식의 컨테이너가 Chrome 60 / 엔진 40 이었다
                // (2026-09-20). 블록 축 `%` margin 은 area 폭 기준 — 열이 먼저 서서 순환이 아니다
                // (Chrome 2열 400 + `margin:5%` → 10 · 트랙 60).
                let ch = ch + self.child_block_margin(c, area_w);
                let span = placed_cells.get(i).map_or(1, |p| p.2.max(1));
                let minimum = self.row_minimum_contribution(c, ch, area_w, area_h);
                if span == 1 && row < row_intrinsic.len() {
                    row_intrinsic[row] = row_intrinsic[row].max(ch);
                    row_minimum[row] = row_minimum[row].max(minimum);
                }
                if span > 1 {
                    row_spanning.push((row, span, ch));
                    row_minimum_spanning.push((row, span, minimum));
                } else if row < row_single.len() {
                    row_single[row] = row_single[row].max(ch);
                }
            }
        }

        let row_auto_idx: Vec<usize> = row_tokens
            .iter()
            .enumerate()
            .filter(|(_, t)| track_max_sizing_is_auto(t))
            .map(|(r, _)| r)
            .collect();

        // 블록 축 트랙 extent — 미결정 축에서는 이것이 곧 컨테이너 높이다.
        let mut row_extent: Option<f32> = None;
        template_rows = if block_indefinite {
            let mut sizes = grid_intrinsic_track_sizes(
                &row_tokens,
                &row_single,
                &row_single,
                &row_single,
                IntrinsicMode::Max,
            );
            grow_tracks_for_spanning_items(&row_tokens, &mut sizes, &row_spanning, row_gap);
            row_extent =
                Some(sizes.iter().sum::<f32>() + row_gap * (row_count as f32 - 1.0).max(0.0));
            sizes
                .iter()
                .map(|s| format!("{s}px"))
                .collect::<Vec<_>>()
                .join(" ")
        } else {
            // definite 축 — content 기반 토큰만 측정값으로 해소, px/fr/% 는 원본 유지
            // (그 뒤 §12.8 stretch 가 auto 트랙에 여유를 분배한다). 여러 행을 걸친 아이템은
            // 시작 행 하나의 기여가 아니다 (§12.5.1).
            spread_spanning_contributions(&row_tokens, &mut row_intrinsic, &row_spanning, row_gap);
            spread_spanning_contributions(
                &row_tokens,
                &mut row_minimum,
                &row_minimum_spanning,
                row_gap,
            );
            row_tokens
                .iter()
                .enumerate()
                .map(|(r, tok)| {
                    let h = row_intrinsic.get(r).copied().unwrap_or(0.0);
                    // min 자리가 `auto` 인 트랙만 최소 기여를 읽는다 (`min-content` 는 내용 기여).
                    let min = if split_track_sizing(tok).0 == SizingFn::Auto {
                        row_minimum.get(r).copied().unwrap_or(0.0).min(h)
                    } else {
                        h
                    };
                    resolve_track_with_contribution(tok, min, h)
                })
                .collect::<Vec<_>>()
                .join(" ")
        };

        let mut row_tracks: Vec<String> = grid::tokenize_template(&template_rows);
        if explicit_h > 0.0 && distribution_allows_stretch(style.align_content.as_deref()) {
            stretch_auto_tracks(&mut row_tracks, &row_auto_idx, container_h, row_gap);
            template_rows = row_tracks.join(" ");
        }

        // ADR-183 #7 — 커널에 넘어가는 **확정 트랙**. 여기까지 오면 §12.5 기여로 세운
        // base 에 §12.6/§12.7.1 이 얹히고 §12.8 stretch 까지 반영된 값이다. 트랙 폭을
        // 자식 폭으로 역추정하면 틀린다 (빈 트랙·넘치는 자식) — 그래서 그 값을 직접 남긴다.
        if self.trace.is_some() {
            let cols = parse_track_px(&col_tracks);
            let rows = parse_track_px(&row_tracks);
            let stretched_cols =
                inline_definite && distribution_allows_stretch(style.justify_content.as_deref());
            self.trace_push(handle, || TraceEvent::GridTrackResolve {
                stage: if stretched_cols { TrackStage::AutoStretch } else { TrackStage::Contribution },
                axis: Axis::Inline,
                tracks: cols,
            });
            let stretched_rows =
                explicit_h > 0.0 && distribution_allows_stretch(style.align_content.as_deref());
            self.trace_push(handle, || TraceEvent::GridTrackResolve {
                stage: if stretched_rows { TrackStage::AutoStretch } else { TrackStage::Contribution },
                axis: Axis::Block,
                tracks: rows,
            });
        }

        // grid_layout — 셀 bounds flat [x,y,w,h,...].
        // justify-content/align-content (E12) — 고정 트랙이 컨테이너보다 작을 때 트랙셋 정렬.
        let justify_content = style.justify_content.as_deref().unwrap_or("");
        // `align-content` 는 **block 축이 definite** 일 때만 여유를 분배한다 — 여유 공간은
        //   definite size 에서만 생긴다(CSS-ALIGN-3 §4.4 / CSS-GRID-1 §10.5). `height:auto`
        //   그리드는 트랙 sizing 을 위해 **상속 available** 을 `container_h` 로 쓰는데, 그걸
        //   그대로 여유로 보면 **없는 공간**을 트랙 사이에 나눠 넣는다.
        //
        // **Why (2026-07-27 CSS 정합 sweep)**: `height:auto` + `align-content:center` 그리드에서
        //   상속 600 을 기준으로 (600-70)/2 = 265 만큼 트랙이 아래로 밀리고 컨테이너 높이가
        //   70 → 335 로 폭주했다 (`space-between` 은 560/600). flex 의 미결정 main 센티넬
        //   (`place_line_main_axis`) 과 **같은 병인**이다. 인라인 축(`justify-content`)은
        //   block 레벨 stretch 로 폭이 늘 definite 이라 대상 아님 — shrink-to-fit 그리드가
        //   생기면 그때 같은 판정을 붙인다.
        let align_content = if explicit_h > 0.0 {
            style.align_content.as_deref().unwrap_or("")
        } else {
            ""
        };
        // grid-auto-flow/columns/rows (E14). auto_columns/rows 는 track array → space-join.
        let auto_flow = style.grid_auto_flow.as_deref().unwrap_or("");
        let auto_columns = join_tracks(style.grid_auto_columns.as_deref());
        let auto_rows = join_tracks(style.grid_auto_rows.as_deref());
        // 미결정 블록 축에서는 트랙 extent 가 곧 컨테이너 크기다 — 상속 available 을 넘기면
        // `track_distribution` 이 없는 여유를 트랙 사이에 나눠 넣는다.
        let grid_container_h = row_extent.unwrap_or(container_h);
        let bounds = grid::grid_layout(
            &template_cols,
            &template_rows,
            "", // template_areas 미사용 (NodeStyle 에 없음 — Skia 경로는 숫자 line)
            &placement_spec,
            children.len() as u32,
            container_w,
            grid_container_h,
            col_gap,
            row_gap,
            justify_content,
            align_content,
            auto_flow,
            &auto_columns,
            &auto_rows,
        );

        // 셀 좌표 반영 + 각 자식을 셀 크기로 재귀 solve.
        // bounding box 는 offset 전 좌표 기준(컨테이너 content 크기), 저장은 offset 후
        // (자식 화면 좌표는 padding 안쪽) — 섞으면 컨테이너 크기에 padding 이중 반영.
        //
        // E2 (ADR-156 Phase 3, 옵션 3-b): align-items/align-self **세로 배치**. 자식 height 가
        //   확정(explicit)이거나 align≠stretch 면 자식을 셀 안에서 start/center/end 로 배치하고
        //   자식 실제 height 를 쓴다(stretch 기본은 셀 채움 유지). **width(justify)는 stretch 유지**
        //   — 당시 JS DFS(fullTreeLayout, 2026-10-05 삭제) 가 grid 자식 폭을 트랙 폭으로 강제했으므로 엔진이 justify 를
        //   더해도 live 에서 이중 적용/무효가 되어 §Residual (옵션 3-b 계약).
        let grid_align_items = grid_align_items_code(style.align_items.as_deref());
        let grid_justify_items = parse_justify_items(style.justify_items.as_deref());
        let mut max_right: f32 = 0.0;
        // ADR-923 Phase 2 (r7m1 수정): grid 컨테이너 baseline = **placement row-major
        // 첫** item (CSS-ALIGN-3 §9.3 first-baseline set = 첫 row 기준).
        // children source 순서 첫 item 은 명시 placement 가 순서를 뒤집으면
        // (row2 item 이 source 앞) 다른 row 의 baseline 을 냈다 — 후보 정렬 키 =
        // 셀 (y, x) (offset 전 좌표; 같은 row 는 같은 트랙 y 라 f32 동등 비교 안전).
        let mut first_item_baseline: f32 = BASELINE_NONE;
        let mut first_item_key: (f32, f32) = (f32::INFINITY, f32::INFINITY);
        for (i, &c) in children.iter().enumerate() {
            let off = i * 4;
            let (x, y, w, h) = (bounds[off], bounds[off + 1], bounds[off + 2], bounds[off + 3]);
            // 자식을 셀 크기로 재귀 solve → 자식 실제 크기(explicit/content) 회수.
            //
            // 측정 pass (열 기여 · 행 높이) 가 같은 자식을 **컨테이너 크기**로 먼저 풀었어도 서브트리를
            // 되살리지 (`mark_subtree_dirty`) 않는다 — 증분 skip 의 키는 dirty 와 available ·
            // definite 높이라 (`skip_decision`), 셀 크기가 다르면 자식이 AvailChanged 로 다시 풀리고
            // 손자는 받는 available 이 바뀐 만큼만 다시 풀린다. **Why (2026-11-21)**: 2026-07-27
            // (`cbe049ee9`) 의 되살리기는 skip 키가 dirty 뿐이던 때의 처방이었다 (available 키는 다음 날
            // 추가) — page 프레임이 내용만큼 (`fit-content`, 8ec1eed18) 이 된 뒤로 셀 높이 ≠ 컨테이너
            // 높이가 늘 성립해, page 안 편집 하나가 그 page 서브트리 전체를 다시 풀었다 (nested-flex
            // 600 요소 편집 1회 73 → 1,734 solve). `240px 1fr` 칸의 `width:100%` 자식 (07-27 증상) 은
            // `grid_cell_percent_child_resolves_against_the_cell` 이 잠근다.
            // ADR-206 — **grid area 는 definite** (CSS-GRID-1 §6.6): 블록 축 stretch 대상 (align
            //   stretch · height auto · auto margin 없음) 이면 used height = 셀 − margin 이고 그
            //   값이 손자 `%` 의 base 다 (Chrome B1d 100 · auto row 50). 명시/키워드 높이는 stretch
            //   대상이 아니라 종전대로.
            let grid_definite_h = {
                let pre = self.get(c).map(|n| n.style.clone()).unwrap_or_default();
                let stretch_h = !masonry
                    && grid_block_align(pre.align_self.as_deref(), grid_align_items) == 0
                    && resolve_dimension_opt(pre.height.as_deref(), &self.ctx_for(h)).is_none()
                    && !size_is_intrinsic_keyword(pre.height.as_deref())
                    && !is_auto_margin(pre.margin_top.as_deref())
                    && !is_auto_margin(pre.margin_bottom.as_deref());
                if stretch_h && h > 0.0 {
                    let m = GridItemMargin::resolve(&pre, &self.ctx_for(w));
                    Some((h - m.top - m.bottom).max(0.0))
                } else {
                    None
                }
            };
            let (cw, ch) = self.solve_node_definite(c, w, h, grid_definite_h);
            let cstyle = self.get(c).map(|n| n.style.clone()).unwrap_or_default();
            // 자식 **명시(definite) 크기** 여부 — stretch 하 explicit dimension respect 판정에 쓴다.
            //   auto · 미설정 · intrinsic 키워드는 아니다 (키워드는 아래 `*_is_keyword`). percentage ·
            //   calc 는 셀 (w, h) 기준으로 풀리므로 명시다 (CSS grid area 는 definite).
            //   명시 크기 여부는 「풀린 값이 있다」 로 가른다 — 0 (`0` · `0px` · `0%`) 도 명시다. 풀린
            //   값 `> 0` 으로 가르면 0 이 auto 로 보여 셀까지 늘어난다. **Why (2026-11-27)**: value 0
            //   (S2 기본) 인 ProgressBar · Meter 의 Fill (`width: 0%`, 트랙 grid) 이 Canvas 에서만 꽉 찼다
            //   (parity `gridItemZeroSize`).
            let child_ew_definite =
                resolve_dimension_opt(cstyle.width.as_deref(), &self.ctx_for(w)).is_some();
            let child_eh_definite =
                resolve_dimension_opt(cstyle.height.as_deref(), &self.ctx_for(h)).is_some();
            // **intrinsic 키워드도 "크기가 auto 가 아니다"** — CSS-ALIGN-3 §4.1 은 stretch 를
            //   "the item's size in that axis is `auto`" 일 때로 한정한다. `fit-content` /
            //   `min-content` / `max-content` 는 auto 가 아니므로 stretch 대상이 아닌데,
            //   `resolve_self_size` 는 이들을 길이로 풀 수 없어 0(=미설정)을 돌려준다.
            //   그래서 명시 px 는 존중받는데 키워드만 셀 폭으로 늘어났다 — 실측(트랙 150,
            //   내용 min 40 / max 120): `fit-content` DOM 120 / 엔진 150, `min-content`
            //   DOM 40 / 엔진 150. 같은 자식이 flex 부모에서는 120·40 으로 정상이라
            //   **grid 축 하나**의 비대칭이었다.
            let ew_is_keyword = size_is_intrinsic_keyword(cstyle.width.as_deref());
            let eh_is_keyword = size_is_intrinsic_keyword(cstyle.height.as_deref());
            // (waterfall: 자식은 자기 높이 — 열 안에서 쌓인다.)
            let align = if masonry {
                1
            } else {
                grid_block_align(cstyle.align_self.as_deref(), grid_align_items)
            };
            // 세로(block) 배치 코드 결정 (ADR-156 옵션 3-a 세로축 — §Residual "align:stretch
            //   explicit-height" 해소):
            //   - align≠stretch → 그 정렬 코드(start/center/end) + 자식 실제 height.
            //   - align==stretch **인데 자식이 explicit height** → CSS 는 stretch 를 무효화하고
            //     explicit height 를 유지 + start(top) 정렬 (definite size 가 stretch 를 이김).
            //   - align==stretch + auto height → 셀 채움(h) (기본 stretch — auto-height 자식만).
            //   live grid(ProgressBar/Meter/Slider)는 각 auto row 를 자식 intrinsic 으로 sizing
            //   → 자식 explicit height == 셀 height → free=0 → 무회귀. row 안에 키 큰 형제가 있어
            //   짧은 explicit 자식이 셀보다 작을 때만 top 정렬로 갈린다(CSS 정합).
            //
            // margin 은 **양축 모두** 그리드 영역 안에서 소비된다 (CSS-GRID §10.1 — 영역이
            //   containing block, §10.2 — auto margin 이 정렬보다 먼저 여유를 흡수). `%` 는
            //   양축 다 영역의 **인라인** 크기 기준(CSS §8.3)이라 ctx 는 셀 폭 하나다.
            let mctx = self.ctx_for(w);
            let hctx = self.ctx_for(h);
            let margin = GridItemMargin::resolve(&cstyle, &mctx);
            // auto · intrinsic 키워드 높이의 solve 반환은 content-box — 배치 높이는 border-box (인라인
            // 축과 대칭). 키워드는 stretch 억제 (`explicit`) 에만 관여한다 (2026-09-18 박스 계약).
            // 명시 크기는 border-box 라 padding + border 아래로 내려가지 않는다 (CSS box-sizing —
            //   `height: 0` + border 2 는 2).
            let ch_box = if child_eh_definite {
                ch.max(axis_pad_border(&cstyle, &mctx, false))
            } else {
                ch + axis_pad_border(&cstyle, &mctx, false)
            };
            let (fy, fh) = place_grid_axis(GridAxisInput {
                cell_pos: y,
                cell_size: h,
                real_size: ch_box,
                explicit: child_eh_definite || eh_is_keyword,
                align,
                m_start: margin.top,
                m_end: margin.bottom,
                m_start_auto: margin.top_auto,
                m_end_auto: margin.bottom_auto,
                min: resolve_dimension_opt(cstyle.min_height.as_deref(), &hctx),
                max: resolve_dimension_opt(cstyle.max_height.as_deref(), &hctx),
            });
            // E2 justify(가로) — grid_block_align(세로) 대칭 (ADR-156 옵션 3-a). justify≠stretch
            //   이고 자식이 실제 width(cw>0, explicit/content)를 가지면 셀 안 start/center/end 로
            //   배치. `cw>0` 가드: auto-width 자식(cw=0, 콘텐츠 폭 미지정)은 stretch 로 셀을 채워
            //   0 붕괴 방지(intrinsic shrink-to-fit justify 는 JS 협업 필요 — §Residual). 기본
            //   stretch 는 셀 폭 채움 유지. **컨테이너 auto-width(max_right)는 셀 우변 x+w 기준
            //   유지** — 트랙 extent 이 컨테이너 폭이지 자식 배치가 아님(CSS grid 계약).
            //
            // **가로축도 explicit dimension 이 stretch 를 이긴다** (세로축 `block_align` 과
            //   동형 — CSS-ALIGN-3 §4.1 "stretch … only if the item's size in that axis is
            //   auto"). 종전엔 `justify == 0`(기본 stretch/normal) 이면 명시 width 를 무시하고
            //   셀 폭을 그대로 썼다 — `width:40px` grid item 이 150 트랙에서 150 이 되는 식.
            //   `%`/min-max clamp 도 같이 삼켜졌다(50% → 150, maxWidth:60 → 150).
            let justify = grid_inline_justify(cstyle.justify_self.as_deref(), grid_justify_items);
            // auto · intrinsic 키워드 폭의 solve 반환은 content-box (leaf 스칼라 · 컨테이너 공통) —
            // 배치 폭은 border-box 라 pad/border 를 더한다 (종전: padded 컨테이너 `justify-items:start`
            // 가 padding 만큼 좁았다, 실측 50 / 70 · 키워드 컨테이너는 pad 가 빠져 40 / 60).
            let cw_box = if child_ew_definite {
                cw.max(axis_pad_border(&cstyle, &mctx, true))
            } else {
                cw + axis_pad_border(&cstyle, &mctx, true)
            };
            let (fx, fw) = place_grid_axis(GridAxisInput {
                cell_pos: x,
                cell_size: w,
                real_size: cw_box,
                explicit: child_ew_definite || ew_is_keyword,
                align: justify,
                m_start: margin.left,
                m_end: margin.right,
                m_start_auto: margin.left_auto,
                m_end_auto: margin.right_auto,
                min: resolve_dimension_opt(cstyle.min_width.as_deref(), &mctx),
                max: resolve_dimension_opt(cstyle.max_width.as_deref(), &mctx),
            });
            max_right = max_right.max(x + w);
            if let Some(n) = self.get_mut(c) {
                let child_baseline = n.layout.baseline;
                n.layout = NodeLayout {
                    x: fx + off_x,
                    y: fy + off_y,
                    width: fw,
                    height: fh,
                    baseline: child_baseline,
                };
                if y < first_item_key.0 || (y == first_item_key.0 && x < first_item_key.1) {
                    first_item_key = (y, x);
                    // 원천 없는 item 은 border-box 아래 모서리로 합성 (flex 와 같다).
                    let inner = if child_baseline >= 0.0 { child_baseline } else { fh };
                    first_item_baseline = fy + off_y + inner;
                }
            }
        }

        // 컨테이너 크기: 명시 있으면 명시, 없으면 셀 bounding box.
        //
        // **intrinsic 경로는 트랙 extent** 를 쓴다 — 셀 bounding box 는 자식이 **점유한**
        // 칸까지만이라 빈 트랙이 빠진다. CSS 는 빈 트랙도 자리를 차지한다 (실측
        // `1fr 1fr` + 자식 1개 / max-content → DOM 240, 점유 셀 기준이면 120).
        // definite 경로의 `max_right` 는 기존 계약 그대로 둔다.
        let final_w = if explicit_w > 0.0 {
            explicit_w
        } else if inline_intrinsic.is_some() {
            // auto 축 반환은 **content-box** — 부모 커널이 자식의 pad_border 를 더한다.
            // 여기서 더하면 이중 계산이다 (실측 padding 10 grid: DOM 140 / 구 엔진 160).
            container_w
        } else {
            max_right
        };
        // **블록 크기도 트랙 extent** 다 (CSS-GRID §11.1) — 셀 bounding box 가 아니다.
        // 셀 bbox 는 (a) 빈 트랙을 빼먹고 (b) 트랙보다 큰 자식을 따라 늘어난다. CSS 는 둘 다
        // 아니다 — 넘치는 자식은 흘러넘치고(실측 30px 행 + 100px 자식 → DOM 30), 자식 없는
        // 트랙도 자리를 차지한다(실측 `30px 40px` + 자식 1개 → DOM 70). 자식 margin 도
        // 컨테이너를 늘리지 않는다(실측 marginBottom:50 → DOM 30).
        let final_h = if explicit_h > 0.0 {
            explicit_h
        } else {
            row_extent.unwrap_or(0.0)
        };

        // **인라인 축도 shrink-to-fit 확정 뒤 재-solve** (block/flex 와 동일 — CSS-SIZING-3 §5.1).
        //
        // 판정은 `inline_intrinsic` 이다 — `width: max-content` 처럼 **키워드**로 shrink-to-fit
        // 인 경우 상속 available 은 definite 라 block/flex 의 게이트로는 안 잡힌다.
        // 블록 축 clamp 재진입보다 **먼저** 둔다 (CSS 도 인라인 축이 먼저 확정된다).
        //
        // **재진입은 원본 토큰으로 §12.5→§12.6→§12.7.1→§12.8 을 다시 돈다** (2026-07-28 —
        // 구 freeze 제거). 종전엔 px 로 확정한 트랙을 얼려 넘겼는데, 그건 `fr` 이 확정 폭을
        // 재분배하던 결함(§12.7.1 base 부재)의 우회였다. 이제 단독 `fr` 이 `minmax({기여}px,
        // fr)` 로 공급되어 freeze-restart 가 같은 결과를 **알고리즘으로** 낸다 (`1fr 1fr`/
        // min-content 70 → hf 35 → base 40 freeze → 40·30). freeze 를 걷어내면 clamp 로
        // 커진 컨테이너의 §12.8 auto 트랙 stretch 와 줄어든 컨테이너의 min-content floor 재계산이
        // 함께 살아난다 (실측 `w=min-content+minW200`: Chrome 트랙 130/70 / freeze 는 90/30).
        // 2차 pass 는 `explicit_w > 0` 이라 `inline_intrinsic` 게이트가 닫혀 1회로 끝난다.
        //
        // 행은 얼리지 않는다 — 폭이 바뀌면 높이는 다시 재는 것이 맞다(height-for-width).
        let inline_shrink_to_fit = explicit_w <= 0.0
            && inline_intrinsic.is_some()
            && intrinsic_mode(avail_w).is_none()
            && !children.is_empty();
        if let Some(settled) = shrink_to_fit_settled(
            inline_shrink_to_fit,
            final_w,
            own_pb_h,
            resolve_dimension_opt(style.min_width.as_deref(), &parent_ctx),
            resolve_dimension_opt(style.max_width.as_deref(), &parent_ctx),
        ) {
            // **암묵 열(명시 template 없음)만 예외로 1차 pass 의 합성 px 트랙을 얹는다** —
            // 재-run 할 원본 토큰 자체가 없어 definite 경로가 grid.rs 기본 트랙(100)으로
            // 떨어진다. 명시 토큰이 있으면 그대로 재-run (위 주석의 §12.5~§12.8 재계산).
            let implicit_cols = style
                .grid_template_columns
                .as_deref()
                .map(|v| v.is_empty())
                .unwrap_or(true);
            let saved_cols = style.grid_template_columns.clone();
            if implicit_cols {
                let synthesized: Vec<String> =
                    template_cols.split_whitespace().map(String::from).collect();
                if !synthesized.is_empty() {
                    if let Some(n) = self.get_mut(handle) {
                        Rc::make_mut(&mut n.style).grid_template_columns = Some(synthesized);
                    }
                }
            }
            for &c in children {
                self.mark_subtree_dirty(c);
            }
            self.trace_push(handle, || TraceEvent::ShrinkToFitReentry {
                axis: Axis::Inline,
                settled,
            });
            let (_, h2) = self.solve_grid(handle, children, settled, explicit_h, avail_w, avail_h);
            // min/max clamp 바인딩 시 used = clamp 뒤 값 (군집 A — content-box 계약 유지).
            let report_w = if (settled - own_pb_h - final_w).abs() > f32::EPSILON {
                settled - own_pb_h
            } else {
                final_w
            };
            if let Some(n) = self.get_mut(handle) {
                if implicit_cols {
                    Rc::make_mut(&mut n.style).grid_template_columns = saved_cols;
                }
                n.layout.width = report_w;
            }
            return (report_w, h2);
        }

        // **블록 축도 min/max clamp 뒤가 used size** (flex 3.6/3.7 과 같은 규칙).
        //
        // grid 는 트랙 sizing 자체가 definite 여부에 매달려 있다 — `1fr` 행, `align-content`,
        // §12.8 auto 트랙 stretch 셋 다 `explicit_h > 0.0` 게이트다. 그래서 clamp 된 크기로
        // **한 번 다시 푸는** 것이 유일하게 온전한 반영이고, 그때는 게이트가 자연히 열린다.
        //
        // 실측(2026-07-28): `minHeight:400` + `rows: 60px 1fr` 이 Chrome 60/340 / 구 엔진
        // 60/60. `height` 를 주던 시절엔 우연히 맞았지만, body 를 `min-height` 로 옮기면
        // 그 우연이 사라진다.
        //
        // 재진입은 1회로 끝난다 — 두 번째 호출은 `explicit_h > 0.0` 이라 이 분기를 건너뛴다.
        // 재진입 전 자식 subtree 를 dirty 로 되돌린다: 1차 pass 가 자식을 clean 으로 만들어
        // (`solve_*` 말미 `dirty=false`) 그대로 부르면 증분 skip 이 stale 캐시를 돌려준다.
        if explicit_h <= 0.0 {
            let ctx_h = self.ctx_for(avail_h);
            let min_h = resolve_dimension_opt(style.min_height.as_deref(), &ctx_h);
            let max_h = resolve_dimension_opt(style.max_height.as_deref(), &ctx_h);
            if min_h.is_some() || max_h.is_some() {
                let mut used = final_h;
                if let Some(mn) = min_h {
                    used = used.max(spec_to_content(mn, own_pb_v));
                }
                if let Some(mx) = max_h {
                    used = used.min(spec_to_content(mx, own_pb_v));
                }
                let used = used.max(0.0);
                if (used - final_h).abs() > 0.5 {
                    for &c in children {
                        self.mark_subtree_dirty(c);
                    }
                    let (w, h) = self.solve_grid(
                        handle,
                        children,
                        explicit_w,
                        used + own_pb_v,
                        avail_w,
                        avail_h,
                    );
                    // The re-solve takes the clamped size as an explicit (border-box) height and
                    // returns it so; this box's own height is auto, so it answers content-box like
                    // the unclamped path (§26 — the parent adds its padding · border). Returning the
                    // border-box counted them twice: `min-height: 32px` + padding 7/7 over shorter
                    // content gave 46 (Chrome 32 — S2 MenuItem grid, 2026-11-18).
                    let content_h = (h - own_pb_v).max(0.0);
                    if let Some(n) = self.get_mut(handle) {
                        n.layout.height = content_h;
                    }
                    return (w, content_h);
                }
            }
        }

        if let Some(n) = self.get_mut(handle) {
            n.layout = NodeLayout {
                x: 0.0,
                y: 0.0,
                width: final_w,
                height: final_h,
                baseline: first_item_baseline,
            };
            n.dirty = false;
            n.subtree_dirty = false;
        }
        (final_w, final_h)
    }

    /// 자식들의 grid placement 를 grid.rs `parse_placements` 파이프 형식으로 직렬화.
    ///
    /// 자식당 한 줄 `area_name|grid_column|grid_row` (개행 구분). NodeStyle 은
    /// gridArea 이름 필드가 없으므로 area_name 은 항상 빈 문자열. grid_column/row 는
    /// `grid_column_start`+`grid_column_end` 를 grid.rs `parse_grid_line` 결합 형식
    /// (`"{start} / {end}"`)으로 재조립 — start 만 있으면 start 만, 둘 다 없으면 빈
    /// 문자열(auto-placement). placement 가 하나도 없으면 빈 문자열 반환(전부 auto).
    fn build_grid_placement_spec(
        &self,
        children: &[usize],
        col_line_names: &[(String, usize)],
        row_line_names: &[(String, usize)],
    ) -> String {
        let mut lines: Vec<String> = Vec::with_capacity(children.len());
        let mut any_placement = false;
        // 라인 이름 → 번호 (`b` · `x 2`). 없는 이름은 auto 로 (암묵 이름 생성 미대상).
        let named = |v: Option<&str>, names: &[(String, usize)]| -> Option<String> {
            let v = v?;
            match grid::resolve_line_name(v, names) {
                Some(line) => Some(line.to_string()),
                None if v.trim().parse::<i32>().is_err()
                    && !v.trim_start().starts_with("span")
                    && !v.trim().eq_ignore_ascii_case("auto")
                    && !v.trim().is_empty() =>
                {
                    None
                }
                None => Some(v.to_string()),
            }
        };
        for &c in children {
            let cstyle = self.get(c).map(|n| n.style.clone()).unwrap_or_default();
            let cs = named(cstyle.grid_column_start.as_deref(), col_line_names);
            let ce = named(cstyle.grid_column_end.as_deref(), col_line_names);
            let rs = named(cstyle.grid_row_start.as_deref(), row_line_names);
            let re = named(cstyle.grid_row_end.as_deref(), row_line_names);
            let grid_column = combine_grid_line(cs.as_deref(), ce.as_deref());
            let grid_row = combine_grid_line(rs.as_deref(), re.as_deref());
            if !grid_column.is_empty() || !grid_row.is_empty() {
                any_placement = true;
            }
            // area_name 항상 빈 문자열 (NodeStyle 에 gridArea 이름 없음).
            lines.push(format!("|{grid_column}|{grid_row}"));
        }
        if any_placement {
            lines.join("\n")
        } else {
            String::new() // 전부 auto → placement_spec 비움 (grid.rs auto-placement)
        }
    }

    /// vw/vh 기준 viewport 설정 (border-box page 크기). 값이 바뀌면 다음
    /// `compute_layout` 의 증분 skip 과 viewport 의존 intrinsic 캐시를 무효화한다.
    pub fn set_viewport(&mut self, width: f32, height: f32) {
        let next = Some((width, height));
        if self.viewport != next {
            self.viewport = next;
            // 기존 intrinsic_w 는 전역 세대, content intrinsic 은 서브트리/환경 세대를 본다.
            // 문서 mutation 이 없어도 50vw/50vh 자손의 측정값이 바뀐다 (ADR-268 LOW 수리).
            self.mutation_gen += 1;
            self.viewport_gen = self.mutation_gen;
            self.last_compute = None;
        }
    }

    /// % 기준 컨텍스트 (container_size = avail) + vw/vh 기준 viewport.
    ///
    /// 음수 available (indefinite · intrinsic 측정 센티넬) 은 `%` 기준이 없다 — `%` 는 풀리지 않고
    /// (None) auto 로 간다 (Blink: 풀 수 없는 `%` = `kIndefiniteSize`). 종전엔 센티넬을 그대로
    /// 기준으로 써 `100% × −3 = −3` 이 `MIN_CONTENT` 키워드 상수와 같아졌다 (Chromium 재대조 C-NEW-2).
    fn ctx_for(&self, avail: f32) -> CssValueContext {
        CssValueContext {
            parent_size: None,
            container_size: (avail >= 0.0).then_some(avail),
            viewport_width: self.viewport.map(|v| v.0),
            viewport_height: self.viewport.map(|v| v.1),
            root_font_size: None,
            device_pixel_ratio: self.device_pixel_ratio,
        }
    }

    /// 배치가 이 노드 자신의 padding · border `%` 를 푼 기준 — `solve_*` 의
    /// `parent_ctx = ctx_for(avail_w)` 와 같은 available (`last_avail`). 배치 전이면 자기 폭.
    fn used_box_ctx(&self, n: &TreeNode) -> CssValueContext {
        self.ctx_for(n.last_avail.map_or(n.layout.width, |(w, _)| w))
    }

    /// 노드 명시 크기(width/height) 해결. auto/미설정/음수 센티넬은 0.
    ///
    /// 반환값은 border-box (specified 그대로) — leaf 최종 layout 크기. px/percent
    /// 무관하게 동일 경로(`resolve_dimension`→`resolve_css_size_value`)를 거쳐
    /// "해석된 px" 가 곧 border-box 값이다 — 이 함수 자체는 pad_border 를 감산하지
    /// 않는다(자신의 padding 은 자신의 outer 크기에 영향 없음, CSS 계약과 동일).
    /// 컨테이너가 *자식에게 넘기는 available* 감산은 `spec_to_content` 가 별도 담당.
    /// 높이가 **확정 0** 인가 — `resolve_self_size` 의 0 (미지정과 같은 값) 을 가른다. 저작
    /// 길이가 0 으로 풀리거나 (`0px`), auto/키워드 높이에 부모 배치가 definite 0 을 내렸을 때
    /// (post-flexing main · stretch — `definite_h`, 이 solve 동안 `last_definite_h`). 양수
    /// `min-height` 가 있으면 used 값이 0 이 아니므로 아니다.
    fn height_is_definite_zero(&self, handle: usize, avail_h: f32) -> bool {
        let Some(node) = self.get(handle) else {
            return false;
        };
        let ctx = self.ctx_for(avail_h);
        if resolve_dimension_opt(node.style.min_height.as_deref(), &ctx).is_some_and(|m| m > 0.0) {
            return false;
        }
        let authored_zero = node
            .style
            .height
            .as_deref()
            .map(str::trim)
            .filter(|raw| !raw.is_empty() && !raw.eq_ignore_ascii_case("auto"))
            .and_then(|raw| resolve_css_size_value(raw, &ctx))
            .is_some_and(|v| v == 0.0);
        authored_zero || node.last_definite_h == Some(0.0)
    }

    fn resolve_self_size(&self, handle: usize, avail_w: f32, avail_h: f32) -> (f32, f32) {
        let Some(node) = self.get(handle) else {
            return (0.0, 0.0);
        };
        let ctx_w = self.ctx_for(avail_w);
        let ctx_h = self.ctx_for(avail_h);
        let w = resolve_dimension(node.style.width.as_deref(), &ctx_w);
        let h = resolve_dimension(node.style.height.as_deref(), &ctx_h);
        (w, h)
    }

    /// 노드의 `width` 가 intrinsic 키워드(min/max/fit-content)면 해당 센티넬 반환.
    ///
    /// 컨테이너 키워드 폭 해소 (solve_node — ADR-170 군집 B) 의 판정 전용. 명시
    /// px/% 나 auto/미설정은 `None`.
    fn width_intrinsic_keyword(&self, handle: usize, avail_w: f32) -> Option<f32> {
        let node = self.get(handle)?;
        let raw = node.style.width.as_deref().map(str::trim).filter(|s| !s.is_empty())?;
        if raw.eq_ignore_ascii_case("auto") {
            return None;
        }
        let v = resolve_css_size_value(raw, &self.ctx_for(avail_w))?;
        (v == MIN_CONTENT || v == MAX_CONTENT || v == FIT_CONTENT).then_some(v)
    }

    /// leaf 폭 intrinsic 해석 (ADR-165 — CSS-SIZING-3 §5).
    ///
    /// TS 가 공급한 측정 스칼라(`content_min_width`=최장 단어 / `content_max_width`=
    /// 단일줄, content-box px)로 width 키워드를 해석한다. 스칼라 부재 시 `explicit_w`
    /// 그대로 (기존 동작 — TS 폭 주입 의존 leaf 무영향). 반환은 border-box.
    ///
    /// - `auto`: max-content 를 content 제안값으로 반환 — 부모 content 슬롯
    ///   (flex basis fallback / block shrink-to-fit) 소비용. block-level stretch·
    ///   flex 최종 크기는 부모 배치가 소유하므로 이 값이 최종 폭을 강제하지 않는다.
    /// - `fit-content`: `clamp(min-content, stretch-fit, max-content)` —
    ///   stretch-fit = avail − margins (avail indefinite 면 max-content).
    /// - `min-content` / `max-content`: 해당 스칼라.
    /// - 명시 크기(px/%/…): `explicit_w` 그대로 (기존 경로).
    ///
    /// 반환 `(부모에게 보고할 값, 자기 layout 의 border-box 폭)`. **auto 폭과 intrinsic 키워드 폭은
    /// content-box 로 보고한다** — 컨테이너의 반환 계약과 같다 (`solve_flex` "auto 축 반환은
    /// content-box" · `solve_node` 키워드 블록). 부모 커널 셋 (flex `border_main` · block
    /// `content_w + pad_border_h` · grid 기여) 이 자기가 pad/border 를 더하므로, 종전처럼 border-box
    /// 를 보고하면 좌우 padding 이 **두 번** 더해졌다 (Taffy #1018 · pipeline 실측 `paddingLeft 12`
    /// Text: Chrome 94.4 / 엔진 107). 명시 크기 (px/%) 만 border-box 그대로.
    fn resolve_leaf_intrinsic_width(
        &self,
        handle: usize,
        explicit_w: f32,
        avail_w: f32,
    ) -> (f32, f32) {
        let Some(node) = self.get(handle) else {
            return (explicit_w, explicit_w);
        };
        let s = &node.style;
        let (min_raw, max_raw) = (s.content_min_width, s.content_max_width);
        if min_raw.is_none() && max_raw.is_none() {
            return (explicit_w, explicit_w);
        }
        // 한쪽만 공급되면 다른 쪽으로 보정 (min ≤ max 불변식 유지).
        let min_c = min_raw.or(max_raw).unwrap_or(0.0).max(0.0);
        let max_c = max_raw.or(min_raw).unwrap_or(0.0).max(min_c);
        let ctx = self.ctx_for(avail_w);
        let pad_border_h = axis_pad_border(s, &ctx, true);
        let raw = s.width.as_deref().map(str::trim).unwrap_or("");
        // 키워드는 **문자열** 로 판정한다. `%` 는 측정 모드 available 센티넬 (−2 · −3) 을 기준으로
        // 풀리면 그 값이 `FIT_CONTENT` · `MIN_CONTENT` 센티넬과 같아진다 (ADR-234 Phase 3 실측 — max-content
        // 측정 중 `width:100%` 텍스트가 min-content 를 보고). 키워드가 아닌 음수는 기준 없는 백분율
        // (순환 백분율, CSS-SIZING-3 §5.2.1c) 이라 auto 로 본다.
        let sentinel = if raw.is_empty() || raw.eq_ignore_ascii_case("auto") {
            None
        } else if size_is_intrinsic_keyword(Some(raw)) {
            resolve_css_size_value(raw, &ctx)
        } else {
            resolve_css_size_value(raw, &ctx).filter(|n| *n >= 0.0)
        };
        // 키워드도 auto 와 같이 **content-box 로 보고** — 자기 layout 만 border-box (2026-09-18 박스
        // 계약, solve_node 키워드 블록과 동일). 부모 커널 (flex content 슬롯 · block content_w · grid
        // 기여 `child_auto_inline_pad_border`) 이 pad/border 를 더한다.
        let bb = |content: f32| (content, content + pad_border_h);
        match sentinel {
            // 명시 크기 — 기존 경로 그대로.
            Some(n) if n >= 0.0 => (explicit_w, explicit_w),
            Some(n) if n == MIN_CONTENT => bb(min_c),
            Some(n) if n == MAX_CONTENT => bb(max_c),
            Some(n) if n == FIT_CONTENT => {
                let m_l = resolve_signed(s.margin_left.as_deref(), &ctx);
                let m_r = resolve_signed(s.margin_right.as_deref(), &ctx);
                // (미정은 음수 센티넬 — 0 은 확정이다: 폭 0 칸의 글자는 min-content 로 접힌다.)
                let stretch_fit = if avail_w >= 0.0 {
                    (avail_w - m_l - m_r - pad_border_h).max(0.0)
                } else {
                    // avail indefinite → max-content (CSS-SIZING-3 §5).
                    // 측정 모드에서는 그 모드의 값이 stretch-fit 자리를 대신한다
                    // (min-content 측정 중인 `fit-content` 상자는 min-content 로 접힌다).
                    match intrinsic_mode(avail_w) {
                        Some(IntrinsicMode::Min) => min_c,
                        _ => max_c,
                    }
                };
                bb(stretch_fit.clamp(min_c, max_c))
            }
            // auto (None) / 해석 불가 — content 제안값 = max-content, **content-box 로 보고**.
            //   단 min-content 측정 패스에서는 min-content 를 낸다 (ADR-169 Phase 1).
            //   컨테이너는 이 leaf 값을 기존 집계 경로 그대로 합/최대로 모으므로,
            //   모드 분기는 **leaf 한 곳**에만 있으면 서브트리 전체에 전파된다.
            _ if intrinsic_mode(avail_w) == Some(IntrinsicMode::Min) => {
                (min_c, min_c + pad_border_h)
            }
            _ => (max_c, max_c + pad_border_h),
        }
    }

    // ── 결과 수집 (taffy_bridge.rs get_layouts_batch 대응) ──

    /// 여러 노드의 레이아웃을 flat `[x0,y0,w0,h0,b0, x1,y1,w1,h1,b1, ...]` 로 수집
    /// (ADR-923 Phase 2 — handle 당 **5값**, b = baseline). 무효 handle 은 `[0,0,0,0,0]`.
    ///
    /// baseline 은 경계 계약값으로 해소해 내보낸다 — 원천 없으면 height(bottom 폴백,
    /// CSS 2.1 §10.8.1). 내부 센티널(`BASELINE_NONE`)은 경계를 넘지 않는다.
    pub fn get_layouts_batch(&self, handles: &[usize]) -> Vec<f32> {
        let mut out = Vec::with_capacity(handles.len() * 5);
        for &h in handles {
            let l = self.get(h).map(|n| n.layout).unwrap_or(NodeLayout::ZERO);
            out.extend_from_slice(&[l.x, l.y, l.width, l.height, l.resolved_baseline()]);
        }
        out
    }

    pub fn inline_fragments(&self, handle: usize) -> &[crate::inline::InlineFragment] {
        self.get(handle).map(|n| n.inline_fragments.as_slice()).unwrap_or(&[])
    }

    pub fn inline_fragments_json(&self, handles: &[usize]) -> String {
        let data: Vec<_> = handles.iter().filter_map(|&h| {
            let fragments = self.inline_fragments(h);
            if fragments.is_empty() { None } else { Some((h, fragments)) }
        }).collect();
        serde_json::to_string(&data).expect("inline fragments")
    }

    /// 단일 노드 레이아웃 조회 (진단/테스트용).
    pub fn get_layout(&self, handle: usize) -> NodeLayout {
        self.get(handle).map(|n| n.layout).unwrap_or(NodeLayout::ZERO)
    }

    /// ADR-267 — `position: sticky` 상자의 constraints (Blink
    /// `LayoutBoxModelObject::ComputeStickyPositionConstraints`, SHA 33688427 :548-718).
    /// `compute_layout` 뒤에 읽는다 — 배치 결과와 style 의 함수라 레이아웃 경로를 건드리지 않는다
    /// (sticky 상자는 in-flow 그대로, `get_layouts_batch` 출력 불변).
    ///
    /// - scroll container: 가장 가까운 `is_scroll_container` 조상 (`hidden · scroll · auto`, `clip`
    ///   제외). 없으면 root — viewport 를 scrollport 로 쓴다 (`set_viewport`).
    /// - 좌표: scroll container border-box 원점, 스크롤 0. constraining rect = scrollport − padding.
    /// - containing block = 부모. 부모가 scroll container 자신이면 scrollable overflow rect
    ///   (padding box ∪ 자손 extent + 끝 padding — Canvas 스크롤 범위와 같은 extent), 아니면 padding
    ///   box. 둘 다 그 상자의 padding 을 빼고 (:610-611) sticky 상자의 margin 을 뺀다 (:612-625).
    /// - inset: auto 는 None. 넷 다 None 이면 constraints 없음 (붙지 않는다). 한 축 양쪽이 있고
    ///   scrollport 가 모자라면 끝 inset (right · bottom) 을 줄인다 (:686-695).
    /// - `%`: scroll container · 부모의 padding 은 배치가 쓴 used 값 (`used_box_ctx` — Blink
    ///   `PaddingOutsets`), sticky 상자의 margin 은 부모 content 폭 기준 (:618 `ContentLogicalWidth`).
    ///
    /// 미지원: sticky 안의 sticky (Blink 의 조상 sticky offset) — catalog 입력에 없다.
    pub fn sticky_constraints(&self, handle: usize) -> Option<StickyConstraints> {
        let node = self.get(handle)?;
        if node.style.position.as_deref().map(str::trim) != Some("sticky") {
            return None;
        }
        if node.style.display.as_deref().map(str::trim) == Some("none") {
            return None;
        }
        // inset 이 전부 auto 면 붙지 않는다 — 조상 순회 전에 끝낸다 (값 해석은 constraining 폭이
        // 필요하지만 auto 판정은 문자열만 본다).
        let is_auto = |v: &Option<String>| {
            v.as_deref().map(str::trim).is_none_or(|v| v.is_empty() || v.eq_ignore_ascii_case("auto"))
        };
        let st = &node.style;
        if [&st.inset_left, &st.inset_right, &st.inset_top, &st.inset_bottom].into_iter().all(is_auto) {
            return None;
        }
        let parent = node.parent?;
        // 조상 체인 — scroll container 를 찾으며 sticky 상자의 그 원점 기준 위치를 누적한다.
        let mut offset = (node.layout.x, node.layout.y);
        let mut owner = None;
        let mut cursor = Some(parent);
        while let Some(h) = cursor {
            let n = self.get(h)?;
            if is_scroll_container(&n.style) {
                owner = Some(h);
                break;
            }
            // owner 가 없으면 root (가장 바깥 조상) 원점 — root 자신의 x/y 는 더하지 않는다.
            if n.parent.is_none() {
                break;
            }
            offset.0 += n.layout.x;
            offset.1 += n.layout.y;
            cursor = n.parent;
        }
        let constraining = match owner {
            Some(o) => {
                let origin_node = self.get(o)?;
                let ctx = self.used_box_ctx(origin_node);
                let s = &origin_node.style;
                let l = origin_node.layout;
                let x = pad_border_start(s, &ctx, true);
                let y = pad_border_start(s, &ctx, false);
                StickyRect {
                    x,
                    y,
                    width: (l.width - x - pad_border_end(s, &ctx, true)).max(0.0),
                    height: (l.height - y - pad_border_end(s, &ctx, false)).max(0.0),
                }
            }
            None => {
                let c = self.ctx_for(0.0);
                StickyRect { x: 0.0, y: 0.0, width: c.vw(), height: c.vh() }
            }
        };
        let sticky = StickyRect {
            x: offset.0,
            y: offset.1,
            width: node.layout.width,
            height: node.layout.height,
        };
        let s = &node.style;
        let hctx = self.ctx_for(constraining.width);
        let vctx = self.ctx_for(constraining.height);
        let inset_left = resolve_inset(s.inset_left.as_deref(), &hctx);
        let mut inset_right = resolve_inset(s.inset_right.as_deref(), &hctx);
        let inset_top = resolve_inset(s.inset_top.as_deref(), &vctx);
        let mut inset_bottom = resolve_inset(s.inset_bottom.as_deref(), &vctx);
        if inset_left.is_none() && inset_right.is_none() && inset_top.is_none() && inset_bottom.is_none() {
            return None;
        }
        // containing block (= 부모) 의 그 원점 기준 위치.
        let parent_node = self.get(parent)?;
        let parent_at = (offset.0 - node.layout.x, offset.1 - node.layout.y);
        let ps = &parent_node.style;
        let pl = parent_node.layout;
        // 부모 padding 은 배치가 쓴 used 값 (Blink `PaddingOutsets` :611).
        let pctx = self.used_box_ctx(parent_node);
        let (pb_left, pb_top) = (pad_border_start(ps, &pctx, true), pad_border_start(ps, &pctx, false));
        let (pb_right, pb_bottom) = (pad_border_end(ps, &pctx, true), pad_border_end(ps, &pctx, false));
        let (mut right, mut bottom) = if owner == Some(parent) {
            // scrollable overflow rect − padding — 자손 extent (border box, 스스로 clip 하는 상자에서
            // 멈춤) 와 content box 끝 중 큰 쪽.
            let (ex, ey) = self.scroll_extent(parent);
            ((pl.width - pb_right).max(ex), (pl.height - pb_bottom).max(ey))
        } else {
            (pl.width - pb_right, pl.height - pb_bottom)
        };
        // sticky margin 의 % 는 부모 content 폭 기준 — 두 축 모두 (Blink :618
        // `sticky_container->ContentLogicalWidth()`).
        let mctx = self.ctx_for((pl.width - pb_left - pb_right).max(0.0));
        let margin = |v: Option<&str>| resolve_signed(v, &mctx);
        let left = parent_at.0 + pb_left + margin(s.margin_left.as_deref());
        let top_edge = parent_at.1 + pb_top + margin(s.margin_top.as_deref());
        right += parent_at.0 - margin(s.margin_right.as_deref());
        bottom += parent_at.1 - margin(s.margin_bottom.as_deref());
        let containing = StickyRect {
            x: left,
            y: top_edge,
            width: (right - left).max(0.0),
            height: (bottom - top_edge).max(0.0),
        };
        // 한 축 양쪽 inset 인데 scrollport 가 모자라면 끝 inset 을 줄인다 (음수 가능).
        if let (Some(l), Some(r)) = (inset_left, inset_right) {
            let free = constraining.width - l - r - sticky.width;
            if free < 0.0 {
                inset_right = Some(r + free);
            }
        }
        if let (Some(t), Some(b)) = (inset_top, inset_bottom) {
            let free = constraining.height - t - b - sticky.height;
            if free < 0.0 {
                inset_bottom = Some(b + free);
            }
        }
        Some(StickyConstraints {
            owner,
            constraining,
            sticky,
            containing,
            top: inset_top,
            right: inset_right,
            bottom: inset_bottom,
            left: inset_left,
        })
    }

    /// scroll container 의 자손 extent (border box 의 먼 가장자리, 그 상자 원점 기준) — Canvas
    /// `catalogScrollExtent` 와 같은 내려가기: 스스로 clip 하는 (`visible` 이 아닌 overflow) 상자에서
    /// 멈춘다.
    fn scroll_extent(&self, handle: usize) -> (f32, f32) {
        let mut right = 0.0f32;
        let mut bottom = 0.0f32;
        let mut stack: Vec<(usize, f32, f32, usize)> = self
            .get(handle)
            .map(|n| n.children.iter().map(|&c| (c, 0.0, 0.0, 0)).collect())
            .unwrap_or_default();
        while let Some((h, x, y, depth)) = stack.pop() {
            let Some(n) = self.get(h) else { continue };
            let left = x + n.layout.x;
            let top = y + n.layout.y;
            right = right.max(left + n.layout.width);
            bottom = bottom.max(top + n.layout.height);
            let clips = [n.style.overflow_x.as_deref(), n.style.overflow_y.as_deref()]
                .iter()
                .any(|v| matches!(v.map(str::trim), Some(o) if !o.is_empty() && o != "visible"));
            if depth >= 32 || clips {
                continue;
            }
            for &c in &n.children {
                stack.push((c, left, top, depth + 1));
            }
        }
        (right, bottom)
    }

    /// `sticky_constraints` JSON (wasm 경계) — 없으면 `null`. (`serde_json::json!` 대신 `format!` —
    /// 매크로가 wasm 을 18 KB 키웠다.)
    pub fn sticky_constraints_json(&self, handle: usize) -> String {
        let Some(c) = self.sticky_constraints(handle) else {
            return "null".to_string();
        };
        let rect = |r: &StickyRect| {
            format!(r#"{{"x":{},"y":{},"width":{},"height":{}}}"#, r.x, r.y, r.width, r.height)
        };
        let inset = |v: Option<f32>| v.map_or_else(|| "null".to_string(), |v| v.to_string());
        let owner = c.owner.map_or_else(|| "null".to_string(), |h| h.to_string());
        format!(
            r#"{{"owner":{},"constrainingRect":{},"stickyRect":{},"containingBlockRect":{},"top":{},"right":{},"bottom":{},"left":{}}}"#,
            owner,
            rect(&c.constraining),
            rect(&c.sticky),
            rect(&c.containing),
            inset(c.top),
            inset(c.right),
            inset(c.bottom),
            inset(c.left),
        )
    }
}

/// dimension 값 해결 — 명시 크기(px/%/vw/calc…)면 그 값, auto/미설정/음수면 0.
///
/// auto/intrinsic(fit/min/max-content 센티넬) 은 0 — solve 가 content 로 채운다.
fn resolve_dimension(value: Option<&str>, ctx: &CssValueContext) -> f32 {
    match value {
        Some(v) => {
            let trimmed = v.trim();
            if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("auto") {
                return 0.0;
            }
            match resolve_css_size_value(trimmed, ctx) {
                // 음수 센티넬(fit/min/max-content)은 현재 0 (content 로 대체).
                Some(n) if n >= 0.0 => n,
                _ => 0.0,
            }
        }
        None => 0.0,
    }
}

// ─── display 분류 + CSS 키워드 → flex.rs u8 매핑 ──────────────────────
//
// flex.rs 는 순수 계산 커널이라 CSS 문자열 파싱을 하지 않는다(WASM 경계에서 JS 가
// u8 전달). tree.rs 가 그 경계 역할을 이어받아 CSS 키워드를 flex.rs 상수와
// 일치하는 u8 로 매핑한다. 상수 값은 flex.rs 정의와 동일해야 함(리터럴 대조).

/// 컨테이너 formatting context 분류.
///
/// 단위 2 는 Flex, 단위 3-a 는 Block, 단위 3-b 는 Grid 실배치. `_hasChildren`
/// 컨테이너의 CSS 기본 display 는 block 이므로(display 미설정 → block),
/// non-flex/non-grid 는 Block 으로 취급한다.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum ContainerDisplay {
    Flex,
    Block,
    Grid,
}

/// display 문자열 → 컨테이너 분류 — `display::parse_display(d).inner` 만 본다 (ADR-923
/// Phase 1). outer(inline/block) 는 **부모의 line item 판정** 몫이라 여기서 무관하다.
///
/// - inner Flex (flex/inline-flex) → Flex (단위 2)
/// - inner Grid (grid/inline-grid) → Grid (단위 3-b)
/// - inner Flow/FlowRoot/None (block/inline/inline-block/flow-root/none/list-item/미설정/
///   미인식 → `parse_display` block 폴백) → Block (단위 3-a)
///
/// display 미설정(None)이 Block 인 이유: CSS 초기 display 는 inline 이지만
/// composition 의 `_hasChildren` 컨테이너는 상단(displayAdapter)에서 blockify
/// 되어 내려온다 — tree.rs 는 순수화된 스타일을 받으므로 컨테이너=block 이 기본.
fn classify_container_display(display: Option<&str>) -> ContainerDisplay {
    container_display_of(display::parse_display(display))
}

/// [`Display`] 이원 구조 → 컨테이너 solver (inner 만).
fn container_display_of(d: Display) -> ContainerDisplay {
    match d.inner {
        InnerDisplay::Flex => ContainerDisplay::Flex,
        InnerDisplay::Grid => ContainerDisplay::Grid,
        InnerDisplay::Flow | InnerDisplay::FlowRoot | InnerDisplay::None => ContainerDisplay::Block,
    }
}

/// flex-direction → flex.rs DIR_ROW(0)/DIR_COLUMN(1). row-reverse/column-reverse
/// 는 축만 매핑 — reverse 는 배치 후 `solve_flex` 가 main 축 반사로 처리(E8).
fn parse_flex_direction(v: Option<&str>) -> u8 {
    match v.map(display::css_keyword).as_deref() {
        Some("column") | Some("column-reverse") => flex::DIR_COLUMN,
        _ => flex::DIR_ROW,
    }
}

/// flex-direction 이 `row-reverse`/`column-reverse` 인가 (E8/ADR-156 P4).
/// reverse 는 정방향 배치 결과를 main 축으로 반사해 구현한다 (순수 기하 — flex.rs
/// 커널·golden 계약 무변경). 반사 정의역은 컨테이너 definite main, auto 면 content extent.
fn flex_direction_is_reverse(v: Option<&str>) -> bool {
    matches!(
        v.map(display::css_keyword).as_deref(),
        Some("row-reverse") | Some("column-reverse")
    )
}

/// flex-wrap 이 `wrap-reverse` 인가 (E8). 라인 스택을 cross 축으로 반사 —
/// 라인 순서 반전 + 라인 내 align 방향 반전을 한 번에 처리한다 (CSS §5.2 cross-start/end 반전).
fn flex_wrap_is_reverse(v: Option<&str>) -> bool {
    matches!(
        v.map(display::css_keyword).as_deref(),
        Some("wrap-reverse")
    )
}

/// justify-content → flex.rs JUSTIFY_* (start=0/center=1/end=2/space-between=3/
/// space-around=4/space-evenly=5). flex.rs 상수와 리터럴 대조 일치.
fn parse_justify_content(v: Option<&str>) -> u8 {
    let lower = v.map(display::css_keyword).unwrap_or_default();
    let (kw, safe) = strip_overflow_position(&lower);
    let safe = safe == Some(true);
    match kw {
        // `safe` 접두 (upstream 대조 ⑦): 넘치면 start — flex.rs JUSTIFY_SAFE_*.
        "center" => if safe { 6 } else { 1 },
        "flex-end" | "end" | "right" => if safe { 7 } else { 2 },
        "space-between" => 3,
        "space-around" => 4,
        "space-evenly" => 5,
        // flex-start/start/left/normal/기타 → 0
        _ => 0,
    }
}

/// align-items → flex.rs ALIGN_* (stretch=0/start=1/center=2/end=3/baseline=4/safe center=5/
/// safe end=6). `self-start`/`self-end` 는 writing-mode 미지원이라 start/end 와 동치 (upstream 대조 ⑦).
fn parse_align_items(v: Option<&str>) -> u8 {
    let lower = v.map(display::css_keyword).unwrap_or_default();
    let (kw, safe) = strip_overflow_position(&lower);
    let safe = safe == Some(true);
    match kw {
        "flex-start" | "start" | "self-start" => 1,
        "center" => if safe { 5 } else { 2 },
        "flex-end" | "end" | "self-end" => if safe { 6 } else { 3 },
        "baseline" | "first baseline" | "last baseline" => 4,
        // stretch/normal/기타 → 0 (default stretch)
        _ => 0,
    }
}

/// grid 가 읽는 align-items 코드 — flex 전용 코드 (baseline · safe) 는 grid 의 0~3 계약으로 접는다
/// (baseline → start 근사, safe center/end → center/end; grid baseline 정렬은 미대상).
fn grid_align_items_code(v: Option<&str>) -> u8 {
    match parse_align_items(v) {
        4 => 1,
        5 => 2,
        6 => 3,
        c => c,
    }
}

/// align-self → flex.rs off-17 코드 (0=auto 상속 / 1=stretch / 2=start / 3=center / 4=end).
///
/// **0=auto 가 기본값**: `align-self:auto`(미지정 포함)는 컨테이너 `align-items` 상속(CSS).
/// flex.rs off 17 이 zero-init 이면 자동으로 auto 가 되므로, 미지정 자식은 항상 상속한다.
/// justify-self 는 flex item 에 무효(grid 전용, Phase 3) — 여기선 align-self 만 소비.
fn parse_align_self(v: Option<&str>) -> f32 {
    let lower = v.map(display::css_keyword).unwrap_or_default();
    let (kw, safe) = strip_overflow_position(&lower);
    let safe = safe == Some(true);
    match kw {
        "stretch" => 1.0,
        "flex-start" | "start" | "self-start" => 2.0,
        "center" => if safe { 6.0 } else { 3.0 },
        "flex-end" | "end" | "self-end" => if safe { 7.0 } else { 4.0 },
        "baseline" | "first baseline" | "last baseline" => 5.0,
        // auto/normal/미지정/기타 → 0 (컨테이너 align-items 상속)
        _ => 0.0,
    }
}

/// grid 블록축(행) 정렬 코드 — align-self(자식) → parse_align_items 코드(0=stretch/1=start/
/// 2=center/3=end), auto/미지정은 컨테이너 align-items 상속. E2(ADR-156 Phase 3, 옵션 3-b)
/// 의 세로 배치용 — justify(가로)는 JS DFS 폭 강제로 §Residual.
fn grid_block_align(align_self: Option<&str>, container: u8) -> u8 {
    match align_self.map(display::css_keyword).as_deref() {
        Some("stretch") => 0,
        Some("flex-start") | Some("start") | Some("self-start") => 1,
        Some("center") => 2,
        Some("flex-end") | Some("end") | Some("self-end") => 3,
        // auto/normal/미지정 → 컨테이너 align-items 상속
        _ => container,
    }
}

/// justify-items → grid 인라인축(열) 코드 (stretch=0/start=1/center=2/end=3).
/// `parse_align_items` 의 가로축 대칭. LTR 에서 left→start / right→end.
fn parse_justify_items(v: Option<&str>) -> u8 {
    match v.map(display::css_keyword).as_deref() {
        Some("flex-start") | Some("start") | Some("left") => 1,
        Some("center") => 2,
        Some("flex-end") | Some("end") | Some("right") => 3,
        // stretch/normal/기타 → 0 (default stretch)
        _ => 0,
    }
}

/// grid 인라인축(열) 정렬 코드 — justify-self(자식) → parse_justify_items 코드(0=stretch/
/// 1=start/2=center/3=end), auto/미지정은 컨테이너 justify-items 상속. E2(ADR-156 옵션 3-a)
/// 의 가로 배치용 — `grid_block_align`(세로) 대칭.
fn grid_inline_justify(justify_self: Option<&str>, container: u8) -> u8 {
    match justify_self
        .map(display::css_keyword)
        .as_deref()
    {
        Some("stretch") => 0,
        Some("flex-start") | Some("start") | Some("self-start") | Some("left") => 1,
        Some("center") => 2,
        Some("flex-end") | Some("end") | Some("self-end") | Some("right") => 3,
        // auto/normal/미지정 → 컨테이너 justify-items 상속
        _ => container,
    }
}

/// align-content → flex.rs ALIGN_CONTENT_* (stretch=0/start=1/center=2/end=3/
/// space-between=4/space-around=5).
fn parse_align_content(v: Option<&str>) -> u8 {
    let lower = v.map(display::css_keyword).unwrap_or_default();
    let (kw, safe) = strip_overflow_position(&lower);
    let safe = safe == Some(true);
    match kw {
        "flex-start" | "start" => 1,
        "center" => if safe { 6 } else { 2 },
        "flex-end" | "end" => if safe { 7 } else { 3 },
        "space-between" => 4,
        "space-around" => 5,
        // stretch/normal/기타 → 0
        _ => 0,
    }
}

/// `safe` / `unsafe` overflow 접두 분리 (CSS-ALIGN-3 §4.4). 반환 `(키워드, Some(safe?))` —
/// 접두 없으면 `None` (소비처가 기본 overflow 동작을 정한다).
fn strip_overflow_position(v: &str) -> (&str, Option<bool>) {
    let t = v.trim();
    if let Some(rest) = t.strip_prefix("safe ") {
        return (rest.trim_start(), Some(true));
    }
    if let Some(rest) = t.strip_prefix("unsafe ") {
        return (rest.trim_start(), Some(false));
    }
    (t, None)
}

/// block 컨테이너의 `align-content` (CSS-ALIGN-3 §6.1) → `(여유 배분 계수, 음수 허용)`.
/// `None` = normal (stretch · baseline · 미지정 · 미인식 — 정렬도 margin containment 도 없음).
/// 분배 키워드는 단일 묶음이라 폴백 (space-between → start · space-around/evenly → center).
/// 기본 overflow 는 safe (Chrome h100 center > h150 → 0) — `unsafe` 접두만 음수 허용.
fn parse_block_align_content(v: Option<&str>) -> Option<(f32, bool)> {
    let lower = display::css_keyword(v?);
    let (kw, safe) = strip_overflow_position(&lower);
    let factor = match kw {
        "start" | "flex-start" | "self-start" | "space-between" => 0.0,
        "center" | "space-around" | "space-evenly" => 0.5,
        "end" | "flex-end" | "self-end" => 1.0,
        _ => return None,
    };
    Some((factor, safe == Some(false)))
}

/// flex-wrap → flex.rs WRAP_NOWRAP(0)/WRAP_WRAP(1). wrap-reverse 는 wrap 로 정규화.
fn parse_flex_wrap(v: Option<&str>) -> u8 {
    match v.map(display::css_keyword).as_deref() {
        Some("wrap") | Some("wrap-reverse") => flex::WRAP_WRAP,
        _ => flex::WRAP_NOWRAP,
    }
}

/// gap 값 해결 (px/%/calc…). 미설정/auto/음수는 0.
fn resolve_gap(v: Option<&str>, ctx: &CssValueContext) -> f32 {
    resolve_dimension(v, ctx).max(0.0)
}

/// 축의 content-distribution 이 auto 트랙 stretch 를 허용하는가 (CSS-GRID-1 §12.8).
///
/// `normal`/`stretch`(및 미설정) 만 여유를 트랙에 넣는다. `start`/`center`/`end`/
/// `space-*` 는 트랙을 내용 크기로 두고 **트랙셋 전체**를 정렬한다 — Chrome 실측:
/// `auto auto` / 컨테이너 300 에서 기본은 트랙 150·150, `start` 는 40·40 후 좌측 정렬.
fn distribution_allows_stretch(v: Option<&str>) -> bool {
    matches!(v.unwrap_or("").trim(), "" | "normal" | "stretch")
}

/// CSS-GRID-1 §12.8 "Stretch auto Tracks" — 남는 **definite** 여유를 auto 트랙에 균등 분배.
///
/// `tracks` 는 intrinsic 측정이 끝난 토큰 배열(`auto` → `{측정값}px` 치환 후), `auto_idx`
/// 는 그 중 **원래 `auto` 였던** 인덱스다. 치환 후에는 토큰만 봐서 auto 였는지 알 수 없어
/// 인덱스를 따로 넘긴다.
///
/// 참여 조건은 "max 트랙 sizing 이 `auto`" 하나다 — px/%/`minmax(_,px)` 는 제외된다
/// (실측: `auto minmax(50px,80px)` 300 → auto 220 / minmax 80). `fr` 이 하나라도 있으면
/// 그것이 여유를 전부 흡수해 `free == 0` 이 되므로 **자동으로** no-op 이다 (실측:
/// `auto 1fr` → auto 는 content 40 유지). 넘칠 때(여유 음수)도 no-op — 트랙을 줄이지 않는다.
/// 트레이스용 — 확정 트랙 문자열을 px 수치로. 해소 불가 토큰(`1fr` 등이 남은 경우)은
/// `f32::NAN` 으로 남겨 "이 트랙은 아직 안 풀렸다" 를 판독자가 구분하게 한다.
/// 트레이스 게이트 안에서만 호출되므로 off 경로 비용 0.
fn parse_track_px(tracks: &[String]) -> Vec<f32> {
    tracks
        .iter()
        .map(|t| {
            t.trim()
                .strip_suffix("px")
                .and_then(|n| n.parse::<f32>().ok())
                .unwrap_or(f32::NAN)
        })
        .collect()
}

fn stretch_auto_tracks(tracks: &mut [String], auto_idx: &[usize], container: f32, gap: f32) {
    /// f32 누산 오차가 가짜 stretch 를 만들지 않게 하는 하한.
    const FREE_EPS: f32 = 0.01;

    if auto_idx.is_empty() || tracks.is_empty() || container <= 0.0 {
        return;
    }
    let resolved = grid::parse_tracks(&tracks.join(" "), container, gap);
    // `repeat(...)` 전개로 개수가 달라지면 auto_idx 대응이 깨진다 — 그때는 적용 보류.
    if resolved.len() != tracks.len() {
        return;
    }
    let used: f32 = resolved.iter().sum::<f32>() + gap * (tracks.len() as f32 - 1.0);
    let free = container - used;
    if free <= FREE_EPS {
        return;
    }
    let share = free / auto_idx.len() as f32;
    for &i in auto_idx {
        tracks[i] = format!("{}px", resolved[i] + share);
    }
}

// ── 트랙 sizing function ↔ content 기여 (CSS-GRID-1 §12.5) ──

/// 한 축의 트랙 sizing function. `<track-size>` 는 min·max 두 개로 분해된다
/// (`auto` = `minmax(auto, auto)`, `1fr` = `minmax(auto, 1fr)` 형태).
///
/// **`Definite` 는 원문 문자열을 그대로 들고 간다** — px/%/fr 의 해석은 grid.rs 가
/// 컨테이너 크기를 알고 하는 일이고, 여기서 미리 풀면 `%` 가 두 번 해석된다.
#[derive(Debug, Clone, PartialEq)]
enum SizingFn {
    /// px / % / fr — grid.rs 가 그대로 해석 (원문 보존).
    Definite(String),
    /// `auto`. **min 자리에서는 min-content, max 자리에서는 max-content** 다
    /// (CSS-GRID-1 §12.5 — 자동 최소 크기 / 최대 content 크기).
    Auto,
    MinContent,
    MaxContent,
    /// `fit-content(<len>)` — `minmax(auto, max-content)` 이되 상한을 인자로 clamp.
    FitContent(String),
}

impl SizingFn {
    fn parse(v: &str) -> SizingFn {
        let t = v.trim();
        if t.eq_ignore_ascii_case("auto") {
            SizingFn::Auto
        } else if t.eq_ignore_ascii_case("min-content") {
            SizingFn::MinContent
        } else if t.eq_ignore_ascii_case("max-content") {
            SizingFn::MaxContent
        } else if let Some(rest) = strip_fn_call(t, "fit-content") {
            SizingFn::FitContent(rest.trim().to_string())
        } else {
            SizingFn::Definite(t.to_string())
        }
    }

    /// content 기여를 소비하는가 — 아니면 측정 자체가 불필요하다.
    fn needs_contribution(&self) -> bool {
        !matches!(self, SizingFn::Definite(_))
    }
}

/// `name(...)` 형태면 괄호 안을 돌려준다. 아니면 `None`.
fn strip_fn_call<'a>(v: &'a str, name: &str) -> Option<&'a str> {
    let t = v.trim();
    let (head, rest) = t.split_at(t.find('(')?);
    if !head.trim().eq_ignore_ascii_case(name) {
        return None;
    }
    rest.strip_prefix('(')?.strip_suffix(')')
}

/// 트랙 토큰 → (min sizing, max sizing).
///
/// `minmax(a, b)` 는 그대로 분해하고, 단일 값 `x` 는 CSS 정의대로 펼친다:
/// `auto` → (auto, auto) / `1fr` → (auto, 1fr) / `min-content` → (min-content, min-content) /
/// `100px` → (100px, 100px) / `fit-content(L)` → (auto, fit-content(L)).
///
/// **`fr` 의 min 이 `auto`** 라는 점이 중요하다 — `1fr` 트랙은 자기 content 아래로
/// 줄지 않는다. 다만 본 엔진의 fr 분배(§12.7)는 그 하한을 아직 적용하지 않아,
/// 여기서도 `Definite` 로 넘겨 기존 동작을 보존한다 (§Residual).
fn split_track_sizing(token: &str) -> (SizingFn, SizingFn) {
    let t = token.trim();
    if let Some(inner) = strip_fn_call(t, "minmax") {
        let mut parts = split_top_level_comma(inner);
        let max = parts.pop().unwrap_or_else(|| "auto".to_string());
        let min = parts.pop().unwrap_or_else(|| "auto".to_string());
        return (SizingFn::parse(&min), SizingFn::parse(&max));
    }
    match SizingFn::parse(t) {
        // 단일 content 키워드는 min·max 양쪽에 같은 함수가 온다 → 트랙이 그 크기에 고정.
        SizingFn::MinContent => (SizingFn::MinContent, SizingFn::MinContent),
        SizingFn::MaxContent => (SizingFn::MaxContent, SizingFn::MaxContent),
        SizingFn::Auto => (SizingFn::Auto, SizingFn::Auto),
        f @ SizingFn::FitContent(_) => (SizingFn::Auto, f),
        d @ SizingFn::Definite(_) => {
            // 단독 `fr` = `minmax(auto, fr)` (CSS-GRID-1 §7.2.4) — min 자리는 자동
            // 최소(=min-content 기여)다 (ADR-170 군집 D). 종전엔 원문 유지라 기여
            // machinery 가 안 돌아 base 없는 순수 분배가 됐다 — `1fr 1fr`/120 에
            // 기여 90/30 이면 CSS 60→freeze 90 재시작으로 90/30 인데 엔진은 60/60.
            if let SizingFn::Definite(v) = &d {
                if parse_fr(v).is_some() {
                    return (SizingFn::Auto, d.clone());
                }
            }
            // px/% — 원문 유지.
            (d.clone(), d)
        }
    }
}

/// 괄호 depth 를 고려한 최상위 콤마 분리.
fn split_top_level_comma(v: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut depth = 0i32;
    let mut cur = String::new();
    for ch in v.chars() {
        match ch {
            '(' => {
                depth += 1;
                cur.push(ch);
            }
            ')' => {
                depth -= 1;
                cur.push(ch);
            }
            ',' if depth == 0 => out.push(std::mem::take(&mut cur)),
            _ => cur.push(ch),
        }
    }
    out.push(cur);
    out
}

/// 트랙이 content 측정을 요구하는가 (`auto`/`min-content`/`max-content`/`fit-content()`).
fn track_needs_contribution(token: &str) -> bool {
    let (mn, mx) = split_track_sizing(token);
    mn.needs_contribution() || mx.needs_contribution()
}

/// max 트랙 sizing 이 `auto` 인가 — CSS-GRID-1 §12.8 stretch 참여 조건.
///
/// `min-content`/`max-content`/`fit-content()`/`px`/`fr` 은 제외다. 실측:
/// `min-content min-content` / 컨테이너 500 → 40·40 그대로 (stretch 없음),
/// `fit-content(60px)` → 60 에서 멈춤.
fn track_max_sizing_is_auto(token: &str) -> bool {
    matches!(split_track_sizing(token).1, SizingFn::Auto)
}

/// content 기여 `(min_content, max_content)` 를 받아 트랙 토큰을 **definite 토큰**으로 해소.
///
/// 이 함수가 tree ↔ grid 층의 경계다 — 자식을 아는 tree 가 content 함수를 px 로 풀고,
/// grid.rs 는 확정된 트랙만 sizing 한다 (모듈 헤더의 "자식 intrinsic → 트랙 크기 도출은
/// 트리 레벨 책임" 계약과 같은 방향).
///
/// CSS-GRID-1 §12.4 "if the growth limit is less than the base size, increase the growth
/// limit to match" — 상한이 base 보다 작으면 base 로 끌어올린다. 그래서 `minmax(auto,80px)`
/// 은 내용이 120 이면 120 이 된다(실측 DOM 120, 상한이 밀려 올라감).
///
/// `mn` 은 이미 §6.6 자동 최소 크기 clamp 가 **아이템 단위로** 적용된 값이다
/// (`clamp_auto_min_contribution`) — 그 clamp 는 아이템의 선호 크기가 `auto` 처럼 동작할
/// 때만 걸려서, 트랙 토큰만 보고는 판정할 수 없다.
fn resolve_track_with_contribution(token: &str, mn: f32, mx: f32) -> String {
    let (min_fn, max_fn) = split_track_sizing(token);
    if !min_fn.needs_contribution() && !max_fn.needs_contribution() {
        return token.trim().to_string();
    }

    let base = match &min_fn {
        // min 자리의 `auto` = automatic minimum size (아이템 단위 clamp 반영 완료).
        SizingFn::Auto => Some(mn),
        SizingFn::MinContent => Some(mn),
        SizingFn::MaxContent => Some(mx),
        // `fit-content()` 는 min 자리에 올 수 없다(문법). 방어적으로 min-content 취급.
        SizingFn::FitContent(_) => Some(mn),
        SizingFn::Definite(_) => None,
    };

    let limit = match &max_fn {
        // max 자리의 `auto` = max-content (§12.8 stretch 는 그 뒤 별도 단계).
        SizingFn::Auto | SizingFn::MaxContent => Some(mx),
        SizingFn::MinContent => Some(mn),
        // clamp(min-content, L, max-content) — 실측 `fit-content(60)`→60 / `fit-content(200)`→120.
        SizingFn::FitContent(arg) => Some(parse_px(arg).map_or(mx, |l| l.clamp(mn.min(mx), mx))),
        SizingFn::Definite(_) => None,
    };

    match (base, limit) {
        (Some(b), Some(l)) => {
            let l = l.max(b); // §12.4 growth limit ≥ base
            if (l - b).abs() < 0.01 {
                format!("{b}px")
            } else {
                format!("minmax({b}px,{l}px)")
            }
        }
        // 한쪽만 content 기반 — 반대편은 원문(px/%/fr) 보존.
        (Some(b), None) => match &max_fn {
            SizingFn::Definite(d) => format!("minmax({b}px,{d})"),
            _ => format!("{b}px"),
        },
        (None, Some(l)) => match &min_fn {
            SizingFn::Definite(d) => format!("minmax({d},{l}px)"),
            _ => format!("{l}px"),
        },
        (None, None) => token.trim().to_string(),
    }
}

/// `"2fr"` → `Some(2.0)`. fr 이 아니면 `None`.
fn parse_fr(v: &str) -> Option<f32> {
    let n = v.trim().strip_suffix("fr")?.trim();
    let f = if n.is_empty() { 1.0 } else { n.parse::<f32>().ok()? };
    Some(if f == 0.0 { 1.0 } else { f })
}

/// intrinsic 제약 아래의 트랙 크기 (CSS-GRID-1 §12.5 + §12.6 + §12.7.1).
///
/// 컨테이너 인라인 크기가 아직 없는 상태 — `width: min-content` 류 키워드, 측정 모드
/// 센티넬, flex shrink-to-fit — 에서는 **나눠 줄 여유가 없다**. 각 트랙을 자식 기여로
/// 세우고, `fr` 은 여유를 못 받으므로 §12.7.1 "Find the Size of an fr" 로 편다.
///
/// | 트랙          | min-content 모드 | max-content 모드              |
/// | ------------- | ---------------- | ----------------------------- |
/// | `px`          | 그 값            | 그 값                         |
/// | `%`           | min-content 기여 | max-content 기여 (auto 동형)  |
/// | `auto`        | min-content 기여 | max-content 기여              |
/// | `min-content` | min-content      | min-content                   |
/// | `max-content` | max-content      | max-content                   |
/// | `fit-content` | min-content      | clamp(min, L, max)            |
/// | `minmax(a,b)` | a 의 base        | b 의 상한 (b 가 fr 이면 §12.7.1) |
/// | `fr`          | min-content 기여 | flex factor × used fraction   |
///
/// **`%` 는 auto 처럼 동작한다** — 백분율의 기준이 지금 구하려는 그 크기라 해소 불가
/// (실측 `50% auto` / max-content → 180 = 120+60, min-content → 70 = 40+30).
/// **min-content 모드에서 fr 은 펴지 않는다** — base 그대로다 (실측 `3fr 1fr` → 70).
///
/// 표의 `auto` · `fr` base 는 **최소 기여** (`col_minimum`) 다 — `min-width: 0` · scroll container 아이템은
/// 내용보다 작다. **Why (2026-12-31)**: 앱 헤더 (`1fr auto 1fr`) 의 min-content 가 끝 구역의 내용까지 더해
/// 593 이라 (Chrome 367) 태블릿 대시보드의 메뉴 열이 Canvas 에서만 175 로 줄었다 (Preview 240).
fn grid_intrinsic_track_sizes(
    tokens: &[String],
    col_minimum: &[f32],
    col_min: &[f32],
    col_max: &[f32],
    mode: IntrinsicMode,
) -> Vec<f32> {
    let mn = |i: usize| col_min.get(i).copied().unwrap_or(0.0);
    let mx = |i: usize| col_max.get(i).copied().unwrap_or(0.0);

    let mut base: Vec<f32> = Vec::with_capacity(tokens.len());
    let mut limit: Vec<f32> = Vec::with_capacity(tokens.len());
    let mut flex: Vec<Option<f32>> = Vec::with_capacity(tokens.len());

    for (i, tok) in tokens.iter().enumerate() {
        let (min_fn, max_fn) = split_track_sizing(tok);
        let b = match &min_fn {
            SizingFn::MaxContent => mx(i),
            // `auto`/`min-content`/`fit-content` + 해소 불가한 길이(%/fr) 는 전부 min-content.
            SizingFn::Definite(d) => parse_px(d).unwrap_or_else(|| mn(i)),
            SizingFn::Auto if max_fn != SizingFn::MinContent => {
                col_minimum.get(i).copied().unwrap_or(0.0).min(mn(i))
            }
            _ => mn(i),
        };
        let (l, f) = match &max_fn {
            SizingFn::MinContent => (mn(i), None),
            SizingFn::Auto | SizingFn::MaxContent => (mx(i), None),
            SizingFn::FitContent(arg) => (
                parse_px(arg).map_or(mx(i), |lim| lim.clamp(mn(i).min(mx(i)), mx(i))),
                None,
            ),
            SizingFn::Definite(d) => match parse_fr(d) {
                // flexible — 상한은 무한. §12.7.1 이 뒤에서 정한다.
                Some(fr) => (f32::INFINITY, Some(fr)),
                None => (parse_px(d).unwrap_or_else(|| mx(i)), None),
            },
        };
        base.push(b);
        limit.push(l.max(b)); // §12.4 — 상한은 base 아래로 못 내려간다
        flex.push(f);
    }

    if mode == IntrinsicMode::Min {
        return base;
    }

    // §12.7.1 "Find the Size of an fr" — 여유가 미결정일 때의 used flex fraction.
    //   후보 둘: (a) 각 flexible 트랙의 base ÷ flex factor (factor ≤ 1 이면 base 그대로),
    //   (b) 그 트랙을 지나는 아이템의 max-content 기여 ÷ Σfactor (Σ < 1 이면 1 로 본다).
    //   실측: `3fr 1fr`(기여 120·60) → uff 60 → 180·60 / `0.5fr 0.5fr` → uff 120 → 60·60.
    let mut uff: f32 = 0.0;
    for (i, f) in flex.iter().enumerate() {
        let Some(fr) = *f else { continue };
        uff = uff.max(if fr > 1.0 { base[i] / fr } else { base[i] });
        uff = uff.max(mx(i) / fr.max(1.0));
    }

    (0..tokens.len())
        .map(|i| match flex[i] {
            Some(fr) => base[i].max(fr * uff),
            None => limit[i],
        })
        .collect()
}

/// 여러 트랙을 걸친 아이템의 기여 — **정해진 축** (CSS-GRID-1 §12.5.1). `sizes` 는 한 트랙
/// 아이템만의 기여다. fr 트랙을 지나는 아이템은 기여하지 않는다 (§12.5 step 3 — fr 크기는
/// 여유 공간이 정한다). 지나지 않으면 걸친 트랙 + gap 보다 큰 만큼을 걸친 트랙에 균등 분배.
///
/// **Why (2026-10-16 사용자 보고 「grid 칸이 늘어난다」)**: 걸친 아이템을 시작 트랙 하나의
/// 기여로 넣어, `repeat(3, 1fr)` 600 grid 에서 폭 400 · `span 2` 아이템의 첫 열이 400 · 나머지
/// 100 / 100 이 됐다 (Chrome 200 · 200 · 200).
fn spread_spanning_contributions(
    tokens: &[String],
    sizes: &mut [f32],
    spanning: &[(usize, usize, f32)],
    gap: f32,
) {
    let n = sizes.len();
    let flex = |i: usize| {
        tokens.get(i).is_some_and(|t| match split_track_sizing(t).1 {
            SizingFn::Definite(d) => parse_fr(&d).is_some(),
            _ => false,
        })
    };
    let mut plain: Vec<&(usize, usize, f32)> = spanning
        .iter()
        .filter(|(s, span, _)| !((*s).min(n)..(s + span).min(n)).any(flex))
        .collect();
    plain.sort_by_key(|(_, span, _)| *span);
    for &&(start, span, contribution) in &plain {
        distribute_spanning_extra(tokens, sizes, start.min(n)..(start + span).min(n), contribution, gap);
    }
}

/// §12.5.1 — 걸친 트랙 + gap 보다 기여가 큰 만큼을 걸친 트랙 중 **content 크기 트랙** (min 자리가
/// 고정 길이가 아닌 트랙) 에만 균등 분배한다. 고정 트랙 (`2px`) 은 늘지 않는다 — S2 SelectBox
/// 가로 `min-content 2px min-content` 를 걸친 48 그림 → 46 · 2 (종전: 고정 행에도 나눠 24 · 2).
fn distribute_spanning_extra(
    tokens: &[String],
    sizes: &mut [f32],
    range: std::ops::Range<usize>,
    contribution: f32,
    gap: f32,
) {
    let count = range.len();
    if count == 0 {
        return;
    }
    let fixed = |i: usize| {
        tokens
            .get(i)
            .is_some_and(|t| matches!(split_track_sizing(t).0, SizingFn::Definite(_)))
    };
    // (A fixed track counts at its length, not its items' contributions — the definite axis keeps
    //  the contributions of a `2px` track's item in `sizes`.)
    let have: f32 = range
        .clone()
        .map(|i| {
            if fixed(i) {
                tokens.get(i).and_then(|t| parse_px(t)).unwrap_or(sizes[i])
            } else {
                sizes[i]
            }
        })
        .sum::<f32>()
        + gap * (count as f32 - 1.0);
    let extra = contribution - have;
    if extra <= 0.0 {
        return;
    }
    let content: Vec<usize> = range.filter(|&i| !fixed(i)).collect();
    for &i in &content {
        sizes[i] += extra / content.len() as f32;
    }
}

/// 여러 트랙을 걸친 아이템의 기여 (CSS-GRID-1 §12.5.1 · §12.7.1) — 미결정 축의 트랙 크기에.
///
/// `sizes` 는 한 트랙 아이템만으로 세운 값 (`grid_intrinsic_track_sizes`). 걸친 아이템은
/// - fr 트랙을 지나지 않으면 (§12.5.1): 걸친 트랙 + gap 이 기여보다 작을 때 모자란 만큼을 걸친
///   트랙에 균등 분배한다 (Chrome `auto auto` · gap 4 · 24 / 16 + 걸친 96 → 50 / 42).
/// - fr 트랙을 지나면 (§12.7.1): `(기여 − 고정 트랙 − gap) ÷ Σfr` 가 fr 크기 후보다 — 모든 fr
///   트랙이 같은 fr 크기로 다시 선다 (Chrome `1fr 1fr` · gap 4 + 걸친 96 → 46 / 46).
/// 종전엔 걸친 아이템을 시작 트랙 하나의 기여로 넣어 fr 크기가 아이템 전체 (96) 가 됐다 (196).
fn grow_tracks_for_spanning_items(
    tokens: &[String],
    sizes: &mut [f32],
    spanning: &[(usize, usize, f32)],
    gap: f32,
) {
    let flex: Vec<Option<f32>> = tokens
        .iter()
        .map(|t| match split_track_sizing(t).1 {
            SizingFn::Definite(d) => parse_fr(&d),
            _ => None,
        })
        .collect();
    let n = sizes.len();
    let crossed = |start: usize, span: usize| start.min(n)..(start + span).min(n);
    // §12.5.1 — fr 를 지나지 않는 아이템 (작은 span 부터).
    let mut plain: Vec<&(usize, usize, f32)> = spanning
        .iter()
        .filter(|(s, span, _)| crossed(*s, *span).all(|i| flex[i].is_none()))
        .collect();
    plain.sort_by_key(|(_, span, _)| *span);
    for &&(start, span, contribution) in &plain {
        distribute_spanning_extra(tokens, sizes, crossed(start, span), contribution, gap);
    }
    // §12.7.1 — fr 를 지나는 아이템: 지금 fr 크기와 아이템 후보 중 큰 값으로 fr 트랙을 다시 세운다.
    let mut fraction: f32 = 0.0;
    for (i, f) in flex.iter().enumerate() {
        if let Some(fr) = f {
            fraction = fraction.max(sizes[i] / fr.max(f32::EPSILON));
        }
    }
    let mut grew = false;
    for &(start, span, contribution) in spanning {
        let range = crossed(start, span);
        let factors: f32 = range.clone().filter_map(|i| flex[i]).sum();
        if factors <= 0.0 {
            continue;
        }
        let fixed: f32 = range.clone().filter(|&i| flex[i].is_none()).map(|i| sizes[i]).sum();
        let gaps = gap * (range.len() as f32 - 1.0).max(0.0);
        let candidate = (contribution - fixed - gaps).max(0.0) / factors.max(1.0);
        if candidate > fraction {
            fraction = candidate;
            grew = true;
        }
    }
    if grew {
        for (i, f) in flex.iter().enumerate() {
            if let Some(fr) = f {
                sizes[i] = sizes[i].max(fr * fraction);
            }
        }
    }
}

/// `"80px"` → `Some(80.0)`. px 이외(%/calc)는 `None` — 호출부가 폴백을 정한다.
fn parse_px(v: &str) -> Option<f32> {
    v.trim().strip_suffix("px")?.trim().parse::<f32>().ok()
}

/// **고정 길이**(px/%) 트랙 값 → px. `fr`/`auto`/`calc()` 등은 `None`.
///
/// CSS-GRID-1 이 말하는 "fixed track sizing function" 판정이자 그 값이다 —
/// §6.6 의 자동 최소 크기 clamp 대상을 가른다.
fn definite_track_len(v: &str, container: f32) -> Option<f32> {
    let t = v.trim();
    if let Some(px) = parse_px(t) {
        return Some(px);
    }
    let pct = t.strip_suffix('%')?.trim().parse::<f32>().ok()?;
    Some(pct / 100.0 * container)
}

/// §6.6 clamp 상한 — **min sizing 이 `auto`** 이고 max sizing 이 고정 길이일 때만.
///
/// §6.6 은 *자동* 최소 크기(=`min-width:auto` 해소)에 대한 규정이라, min 자리에 `min-content`
/// 를 **명시**하면 대상이 아니다. 실측이 갈라 준다 — 같은 상한 20px 에서
/// `minmax(auto,20px)` → 20 이지만 `minmax(min-content,20px)` → 40.
fn track_fixed_max(token: &str, container: f32) -> Option<f32> {
    let (min_fn, max_fn) = split_track_sizing(token);
    if min_fn != SizingFn::Auto {
        return None;
    }
    match max_fn {
        SizingFn::Definite(d) => definite_track_len(&d, container),
        _ => None,
    }
}

/// 아이템의 선호 크기가 CSS 상 "`auto` 처럼 동작"하는가.
///
/// 미설정 / `auto` / **백분율**(containing block 의존) / intrinsic 키워드가 해당한다.
/// 확정 길이(`90px`)면 최소 기여가 그 크기라 §6.6 clamp 대상이 아니다.
fn preferred_size_behaves_as_auto(v: Option<&str>) -> bool {
    let Some(t) = v.map(str::trim) else {
        return true;
    };
    if t.is_empty() || t.eq_ignore_ascii_case("auto") || t.ends_with('%') {
        return true;
    }
    // (`fit-content` 낱말은 트랙 함수 `fit-content(…)` 가 아니라 `SizingFn` 이 모른다.)
    if size_is_intrinsic_keyword(Some(t)) {
        return true;
    }
    matches!(
        SizingFn::parse(t),
        SizingFn::MinContent | SizingFn::MaxContent | SizingFn::FitContent(_)
    )
}

/// track array(`["1fr", "auto"]`) → space-join 문자열(`"1fr auto"`).
///
/// grid.rs `tokenize_template` 이 다시 최상위 토큰으로 분해하므로 join 만 한다.
/// 각 원소가 `repeat(...)`/`minmax(...)` 같은 복합 표현이어도 공백 없는 단일 토큰
/// 이라 join 후 재토큰화가 무손실(괄호 depth 기반 tokenize). 미설정/빈 배열은 "".
/// `grid-template-rows: masonry` — waterfall 축 (`solve_grid_masonry`).
fn is_masonry_rows(rows: Option<&[String]>) -> bool {
    matches!(rows, Some([only]) if only.trim().eq_ignore_ascii_case("masonry"))
}

/// waterfall lane — 자식 순서대로 가장 짧은 열 (1px 안 동률은 왼쪽 — 측정 sub-pixel 차이로
/// Canvas 와 DOM 이 다른 열을 고르지 않게). `extents` = (top margin, 상자 높이, bottom margin).
/// DOM 쪽 같은 규칙: `packages/shared/src/catalog/runtime/waterfall.ts`.
fn masonry_lanes(extents: &[(f32, f32, f32)], cols: usize, row_gap: f32) -> Vec<usize> {
    const TOLERANCE: f32 = 1.0;
    let mut lane_h = vec![0.0_f32; cols.max(1)];
    extents
        .iter()
        .map(|&(mt, h, mb)| {
            let min = lane_h.iter().copied().fold(f32::INFINITY, f32::min);
            let lane = lane_h.iter().position(|&v| v <= min + TOLERANCE).unwrap_or(0);
            lane_h[lane] += mt + h + mb + row_gap;
            lane
        })
        .collect()
}

fn join_tracks(tracks: Option<&[String]>) -> String {
    match tracks {
        Some(list) if !list.is_empty() => list.join(" "),
        _ => String::new(),
    }
}

/// grid line start/end 를 grid.rs `parse_grid_line` 결합 형식으로 재조립.
///
/// NodeStyle 은 taffy_bridge 처럼 start/end 를 분리된 단일 값으로 보유
/// (`"1"` / `"span 2"` / `"auto"`). grid.rs `parse_grid_line` 은 결합 형식
/// (`"1 / 3"`, `"1 / span 3"`, `"span 2"`) 을 파싱하므로 재조립:
/// - start+end 둘 다 유효 → `"{start} / {end}"`
/// - start 만 → `"{start}"` (parse_grid_line 이 (start, start+1))
/// - end 만 → `"{end}"` 를 end 로 쓸 방법 없음 → auto (빈 문자열)
/// - 둘 다 없음/auto → 빈 문자열 (auto-placement)
///
/// "auto" 는 명시 line 아님 → 없는 것으로 취급(빈 부분).
fn combine_grid_line(start: Option<&str>, end: Option<&str>) -> String {
    let s = normalize_grid_line_part(start);
    let e = normalize_grid_line_part(end);
    match (s, e) {
        (Some(s), Some(e)) => format!("{s} / {e}"),
        (Some(s), None) => s,
        // end 만 있으면 `auto / end` — `span N` 은 위치 auto 의 span, 숫자 end 는 그 앞 한 칸
        // (grid.rs `parse_axis_placement` 가 둘 다 푼다). 종전엔 auto 로 떨어져 `span 2` 가
        // 사라졌다 (ADR-206 Phase 2 — Chrome b.w 200 / 엔진 100).
        (None, Some(e)) => format!("auto / {e}"),
        (None, None) => String::new(),
    }
}

/// grid line 단일 값 정규화 — "auto"/미설정/빈 문자열은 None(명시 아님).
/// `"1"` / `"span 2"` / `"-1"` 같은 실 line 값만 Some 으로 통과.
fn normalize_grid_line_part(v: Option<&str>) -> Option<String> {
    let v = v?.trim();
    if v.is_empty() || v.eq_ignore_ascii_case("auto") {
        return None;
    }
    Some(v.to_string())
}

/// padding+border 한 축 합 (main 또는 cross).
///
/// direction 이 row 면 main=좌우(left+right), cross=상하(top+bottom).
/// column 이면 반대. padding + border 를 각각 해결해 합산.
fn axis_pad_border(style: &NodeStyle, ctx: &CssValueContext, is_main_horizontal: bool) -> f32 {
    let (a, b, ba, bb) = if is_main_horizontal {
        (
            style.padding_left.as_deref(),
            style.padding_right.as_deref(),
            style.border_left.as_deref(),
            style.border_right.as_deref(),
        )
    } else {
        (
            style.padding_top.as_deref(),
            style.padding_bottom.as_deref(),
            style.border_top.as_deref(),
            style.border_bottom.as_deref(),
        )
    };
    resolve_dimension(a, ctx)
        + resolve_dimension(b, ctx)
        + resolve_border(ba, ctx)
        + resolve_border(bb, ctx)
}

/// border 폭 — 길이를 풀고 device px 로 snap 한다 (`snap_line_width`, Blink `ClampLineWidth`).
/// border 를 읽는 곳은 전부 이 함수를 거친다 (padding 은 snap 하지 않는다).
fn resolve_border(value: Option<&str>, ctx: &CssValueContext) -> f32 {
    snap_line_width(resolve_dimension(value, ctx), ctx.device_pixel_ratio)
}

/// 좌표 offset 용 — padding+border 의 시작 성분 (horizontal → left, 아니면 top).
/// 자식 좌표는 부모 border-box 원점 기준이므로 content 원점으로 밀어야 한다
/// (Taffy layout location 과 동일 계약).
fn pad_border_start(style: &NodeStyle, ctx: &CssValueContext, horizontal: bool) -> f32 {
    let (p, b) = if horizontal {
        (style.padding_left.as_deref(), style.border_left.as_deref())
    } else {
        (style.padding_top.as_deref(), style.border_top.as_deref())
    };
    resolve_dimension(p, ctx) + resolve_border(b, ctx)
}

/// pad_border 의 **끝** 성분 (horizontal → right, 아니면 bottom). 마진 상쇄 차단
/// 판정(bottom barrier)에서 padding_bottom+border_bottom 을 읽는다 (E3/ADR-156 P4).
fn pad_border_end(style: &NodeStyle, ctx: &CssValueContext, horizontal: bool) -> f32 {
    let (p, b) = if horizontal {
        (style.padding_right.as_deref(), style.border_right.as_deref())
    } else {
        (style.padding_bottom.as_deref(), style.border_bottom.as_deref())
    };
    resolve_dimension(p, ctx) + resolve_border(b, ctx)
}

/// overflow 한 축의 값이 **scrollable value** (scroll/auto/hidden — css-overflow-3 §3.1
/// "cause the box to be a scroll container") 인가. `visible`/`clip`/미지정 = 아니다.
///
/// scroll container 판정의 **단일 술어** (ADR-923 P3 r9h1 — 종전 3곳이 따로 갈려 flex
/// 만 clip 을 scroll container 로 오판): ① BFC 생성 (CSS 2.1 §9.4.1) ② block container
/// last baseline 강제 (css-align-3 §9.1 "block-axis scroll container … block-end margin
/// edge") ③ flex §4.5 automatic minimum (non-scrollable 만 content floor). Chrome 실측
/// clip-no-bfc · ib-overflow-clip-baseline · flex-item-clip-auto-min 이 세 소비처의 clip
/// 제외를 각각 확증한다.
fn is_scrollable_overflow(v: Option<&str>) -> bool {
    matches!(v.map(display::css_keyword).as_deref(),
        Some(o) if !o.is_empty() && o != "visible" && o != "clip")
}

/// 이 노드가 scroll container 인가 — 한 축이라도 scrollable 이면 다른 축의 visible 은
/// auto 로 계산되므로 (css-overflow-3 §3.1 computed value) 양축 판정과 같다.
fn is_scroll_container(style: &NodeStyle) -> bool {
    is_scrollable_overflow(style.overflow_x.as_deref())
        || is_scrollable_overflow(style.overflow_y.as_deref())
}

/// scroll container 는 BFC 를 생성한다 (CSS 2.1 §9.4.1 — E17/ADR-156 P4). BFC 는
/// 부모-자식 마진 상쇄를 차단한다. `clip` 제외 (r8m2) — css-overflow-3
/// §valdef-overflow-clip: hidden 과 달리 새 formatting context 를 만들지 않는다
/// (Chrome 실측 clip-no-bfc: margin 관통 탈출).
fn overflow_creates_bfc(style: &NodeStyle) -> bool {
    is_scroll_container(style)
}

/// 이 노드가 새 BFC 를 확립하는가 — scroll container + flex/grid 컨테이너.
///
/// 소비처 (r10l3 정정): ① self-collapsing 판정 제외 (Blink 는 BFC 를 self-collapsing 으로
/// 보지 않는다 — `solve_node` leaf 경로 / `solve_block` 플래그) ② block.rs 슬롯 7
/// `bfc_flag` 는 **미소비** (r9 — BFC 자식 자신의 margin 도 형제·부모와 정상 collapse,
/// Chrome bfc-sibling-top-collapse). 자기 in-flow 자식과의 collapse 차단은 `solve_block`
/// 의 `can_collapse_*`(block_is_bfc) 가 한다 — 두 층이 같은 규칙을 막지 않는다.
fn node_establishes_bfc(style: &NodeStyle) -> bool {
    if overflow_creates_bfc(style) {
        return true;
    }
    // flex/grid 컨테이너 = inner ∈ {Flex, Grid} (outer 무관 — ADR-923 Phase 1 `display.rs` 배선).
    // flow-root (`display: flow-root` · `inline-block` = inline + flow-root) 도 BFC 다
    // (CSS-DISPLAY-3 §2.1 — Taffy 대조 ⑧, Chrome B8 fr h 50 / 종전 10).
    matches!(
        display::parse_display(style.display.as_deref()).inner,
        InnerDisplay::Flex | InnerDisplay::Grid
    ) || display_creates_bfc(style)
}

/// `display` 의 inner 가 flow-root 인가 — `flow-root` · `inline-block` — 또는 out-of-flow
/// (absolute/fixed, CSS 2.1 §9.4.1 "absolutely positioned elements … establish new BFC"). 자기
/// in-flow 자식과의 margin collapse 를 막는 BFC 원인 중 display·position 축 (scroll container 는
/// `overflow_creates_bfc`). abs 는 ⑧ live 대조군 (abs wrapper > plain > mt40) 이 드러낸 사각 —
/// Chrome abs h 50 / 종전 10.
fn display_creates_bfc(style: &NodeStyle) -> bool {
    matches!(display::parse_display(style.display.as_deref()).inner, InnerDisplay::FlowRoot)
        || is_out_of_flow(style.position.as_deref())
}

/// specified size(border-box, 전역 `* { box-sizing: border-box }` 계약) →
/// 커널 content 입력. pad_border 감산, 0 하한 (pad_border 초과 시 content 0 =
/// border-box 가 pad_border 로 floor — CSS 동일).
#[inline]
fn spec_to_content(v: f32, pad_border: f32) -> f32 {
    (v - pad_border).max(0.0)
}

/// 자식 스타일 + solve 된 content 크기 → flex.rs flat f32 (논리축 main/cross).
///
/// flex.rs 필드 계약(FLEX_FIELD_COUNT=23 — 슬롯 20~22 는 본문 주석): 0=flex_basis, 1=width(main),
/// 2=height(cross), 3-6=margin(top/right/bottom/left, 물리), 7=pad_border_main,
/// 8=pad_border_cross, 9=min_main, 10=max_main, 11=min_cross, 12=max_cross,
/// 13=content_main, 14=content_cross, 15=flex_grow, 16=flex_shrink,
/// 17=align_self, 18=overflow_main(0=non-scrollable/1=scroll container — ADR-164 §4.5, r9h1),
/// 19=content_min_main(0=absent — 정확 min-content, ADR-165 §4.5 floor 정밀화).
///
/// content_main/cross 는 자식 solve 결과(cw/ch)를 direction 으로 매핑. width/height
/// 명시(>0)면 그 값, 없으면 AUTO(-1) — flex.rs 가 content 로 fallback.
///
/// specified size(width/height, min/max 동일) = border-box — intake 에서
/// `spec_to_content` 로 pad_border 감산 후 flex.rs 에 content 값으로 전달한다.
///
/// `ctx` 는 cross 축(=자식 % 의 inline containing block) 기준, `main_ctx` 는 main 축
/// 기준이다. `flex-basis` 의 `%` 는 **main 축** 컨테이너 크기를 기준으로 해소해야 하므로
/// (column 이면 height) 별도 ctx 를 받는다.
#[allow(clippy::too_many_arguments)]
fn write_flex_item(
    data: &mut [f32],
    i: usize,
    cstyle: &NodeStyle,
    cw: f32,
    ch: f32,
    is_row: bool,
    ctx: &CssValueContext,
    main_ctx: &CssValueContext,
    cross_ctx: &CssValueContext,
    reverse: MarginAxisReverse,
    child_baseline: f32,
) {
    let off = i * flex::FLEX_FIELD_COUNT;
    // 슬롯 21 — cross 축 baseline + 1 (0 = absent → flex.rs 가 border-box 아래로 합성). row 만:
    // column 의 cross 는 인라인 축이라 baseline 정렬이 start 로 동작한다 (upstream 대조 ⑦).
    data[off + 21] = if is_row && child_baseline >= 0.0 { child_baseline + 1.0 } else { 0.0 };
    // 슬롯 22 — preferred aspect ratio 를 논리축 main/cross 로 (ADR-224 Ratio). 스타일 ratio 는
    // width/height 라 row 는 그대로, column 은 역수. 0 = 없음 (zero-init 계약).
    data[off + 22] = match cstyle.aspect_ratio {
        Some(r) if r > 0.0 => if is_row { r } else { 1.0 / r },
        _ => 0.0,
    };

    // 논리축 매핑: row → main=가로(width), cross=세로(height) / column → 반대.
    // main 축은 `resolve_dimension_opt`(fit-content→AUTO), cross 축은
    // `resolve_cross_dimension_opt`(fit-content→CONTENT 센티넬 보존 → flex.rs 가
    // content_cross 로 shrink-to-fit, stretch 안 함). Calendar(column, width:fit-content)
    // 의 width 는 cross 축이므로 CONTENT 로 통과되어 부모 폭 stretch 를 회피한다.
    //
    // cross 축 `%` 는 **`cross_ctx`** 로 푼다 — 컨테이너 자신의 cross 가 auto(콘텐츠 의존)
    // 면 indefinite 라 `%` → auto (CSS §10.2). `ctx`(=available) 로 풀면 shrink-to-fit
    // 컨테이너가 자식 `100%` 를 상속 available 로 키워 되레 팽창한다 (DatePicker 350 vs 113).
    let (main_raw, cross_raw) = if is_row {
        (cstyle.width.as_deref(), cstyle.height.as_deref())
    } else {
        (cstyle.height.as_deref(), cstyle.width.as_deref())
    };
    // main 축 `%` 는 **`main_ctx`** 로 푼다 (E6/ADR-156 P2) — column 이면 main=height 라
    // percent height 가 컨테이너 **높이** 기준이어야 한다. `ctx`(폭) 로 풀면 height:50% 가
    // 폭의 50% 로 잘못 해석된다. main_ctx 는 컨테이너 height 가 명시 definite 일 때만 실축을
    // 담고(auto 면 indefinite→auto), row 면 ctx(폭) 와 동일하다(main=width).
    let main_size = resolve_dimension_opt(main_raw, main_ctx);
    let cross_size = resolve_cross_dimension_opt(cross_raw, cross_ctx);
    let (content_main, content_cross) = if is_row { (cw, ch) } else { (ch, cw) };

    let pad_border_main = axis_pad_border(cstyle, ctx, is_row);
    let pad_border_cross = axis_pad_border(cstyle, ctx, !is_row);

    // specified size 는 border-box — 논리축별 pad_border 감산 (min/max 동일).
    // CONTENT 센티넬(fit-content)은 실 크기가 아니므로 spec_to_content 감산 제외 —
    // flex.rs 가 content_cross 로 해소한다(pad/border 는 content_cross 산출에 이미 반영).
    // flex-basis: 명시값(px/%/em…) → flex.rs 가 width 보다 우선 소비.
    //   `auto`(미지정 포함) 는 AUTO(-1), `content` 는 CONTENT(-2) 센티넬 → flex.rs 가
    //   width → content 순으로 fallback. `%` 는 main 축 기준(main_ctx).
    //   basis 도 specified size = border-box → pad_border 감산 후 content 값으로 전달.
    data[off] = resolve_flex_basis(cstyle.flex_basis.as_deref(), main_ctx)
        .map(|v| {
            if v == flex::CONTENT {
                flex::CONTENT
            } else {
                spec_to_content(v, pad_border_main)
            }
        })
        .unwrap_or(-1.0);
    data[off + 1] = main_size.map(|v| spec_to_content(v, pad_border_main)).unwrap_or(-1.0);
    data[off + 2] = match cross_size {
        Some(v) if v == flex::CONTENT => flex::CONTENT,
        Some(v) => spec_to_content(v, pad_border_cross),
        None => -1.0,
    };
    // margin 은 **부호 있는** 해석(E7/ADR-156 P4) — `resolve_signed` 는 음수를 보존한다.
    // `resolve_dimension` 은 `n >= 0.0` 필터로 음수를 0 으로 뭉개, `marginLeft:-20px` 형제
    // 당김(flex main cursor)·auto-width 확장(=avail - m)이 소실됐다 (BM-1/E7-flex).
    //
    // reverse 축은 여기서 **양쪽 margin 을 맞바꿔** 커널에 정방향 논리로 넘긴다.
    // 커널은 reverse 를 모르고(3.9 반사가 tree.rs 소관), 반사는 **위치만** 뒤집지
    // margin 이 아이템의 어느 쪽에 붙는지는 못 바꾼다. 예: `row-reverse` 의 main-start
    // 는 오른쪽이라 main-start margin = physical margin-right 인데, 그대로 넘기면
    // 커널이 margin-left 를 main-start 로 써서 반사 후 margin 이 반대편에 남는다
    // (실측 2026-07-27: row-reverse + marginLeft:20px → 240, CSS 260 — 정확히 margin
    // 만큼 반대쪽). auto margin 마스크도 같이 뒤집어야 흡수 쪽이 맞는다.
    let (m_top, m_right, m_bottom, m_left) = {
        let t = resolve_signed(cstyle.margin_top.as_deref(), ctx);
        let r = resolve_signed(cstyle.margin_right.as_deref(), ctx);
        let b = resolve_signed(cstyle.margin_bottom.as_deref(), ctx);
        let l = resolve_signed(cstyle.margin_left.as_deref(), ctx);
        let (t, b) = if reverse.vertical(is_row) { (b, t) } else { (t, b) };
        let (l, r) = if reverse.horizontal(is_row) { (r, l) } else { (l, r) };
        (t, r, b, l)
    };
    data[off + 3] = m_top;
    data[off + 4] = m_right;
    data[off + 5] = m_bottom;
    data[off + 6] = m_left;
    data[off + 7] = pad_border_main;
    data[off + 8] = pad_border_cross;
    // min/max 도 축별 ctx (E6) — main(column=minHeight/maxHeight)은 main_ctx, cross(row=
    // minHeight/maxHeight)는 cross_ctx. 폭 축(minWidth 등)은 두 ctx 모두 폭 기준이라 무변경.
    data[off + 9] = resolve_min_dimension(min_main_str(cstyle, is_row), main_ctx)
        .map(|v| spec_to_content(v, pad_border_main)).unwrap_or(-1.0);
    data[off + 10] = resolve_dimension_opt(max_main_str(cstyle, is_row), main_ctx)
        .map(|v| spec_to_content(v, pad_border_main)).unwrap_or(-1.0);
    data[off + 11] = resolve_dimension_opt(min_cross_str(cstyle, is_row), cross_ctx)
        .map(|v| spec_to_content(v, pad_border_cross)).unwrap_or(-1.0);
    data[off + 12] = resolve_dimension_opt(max_cross_str(cstyle, is_row), cross_ctx)
        .map(|v| spec_to_content(v, pad_border_cross)).unwrap_or(-1.0);
    data[off + 13] = content_main;
    data[off + 14] = content_cross;
    data[off + 15] = cstyle.flex_grow.unwrap_or(0.0).max(0.0);
    data[off + 16] = cstyle.flex_shrink.unwrap_or(1.0).max(0.0);
    // align_self (E1) — 0=auto(컨테이너 align-items 상속)/1~4 명시. flex item 은
    // justify_self 무효(grid 전용)라 여기선 align_self 만 소비.
    data[off + 17] = parse_align_self(cstyle.align_self.as_deref());
    // §4.5 automatic minimum (ADR-164) — **item 자신이** scroll container 인가 (부모 아님).
    // 한 축이 scrollable 이면 다른 축 visible 은 auto 로 계산되므로 양축 판정
    // (`is_scroll_container`). clip/visible/미지정 = 0 (zero-init 계약) → content floor
    // 유지 (r9h1 — Chrome 실측 flex-item-clip-auto-min 80 / hidden 대조군 60).
    data[off + 18] = if is_scroll_container(cstyle) { 1.0 } else { 0.0 };
    // §4.5 floor 의 정확 min-content (ADR-165) — 스칼라는 폭 축 측정값이므로 row 에서만
    // 존재 (column 의 main=height 는 height-for-width 재줄바꿈 영역 → 2-pass 잔존 계약).
    // content_main 과 같은 공간이어야 한다. 0 = absent → flex.rs 가 content_main(상한 근사) fallback.
    // ADR-204 Phase 2 — column 은 `content_min_height` (자식 없이 내용 크기를 아는 노드의 TS
    // 공급 — 측정 leaf 의 CSS `min-height: auto`). block 축은 재줄바꿈이 없어 폭 스칼라의 2-pass
    // 계약과 충돌하지 않는다. 두 축 모두 **content-box** — floor 는 off 9 (min) · off 1 (main) 과
    // 같이 `spec_to_content` 공간에서 집행되고 커널이 pad_border 를 한 번 더한다. (ADR-248 4e-10:
    // column 이 pad_border 를 미리 더해 floor 가 padding + border 만큼 부풀었다 — FileTrigger
    // content 17 · border 1 → 21, CSS 19.)
    data[off + 19] = if is_row {
        // row: content_main(=cw) 은 leaf 가 **content-box** 로 보고하므로 (⑨ 수리) 스칼라도
        // 같은 공간 — pad_border 를 더하지 않는다 (더하면 §4.5 floor 가 padding 만큼 부푼다).
        cstyle.content_min_width.map(|v| v.max(0.0)).unwrap_or(0.0)
    } else {
        cstyle.content_min_height.map(|v| v.max(0.0)).unwrap_or(0.0)
    };
    // §8.1 auto margin 마스크 — 값 자체는 `resolve_signed` 가 0 으로 주므로, "0 인가"
    // 로는 `margin: 0` 과 구분되지 않는다. 흡수/정렬 무효화 판정을 위해 별도 채널.
    let (a_top, a_right, a_bottom, a_left) = {
        let t = is_auto_margin(cstyle.margin_top.as_deref());
        let r = is_auto_margin(cstyle.margin_right.as_deref());
        let b = is_auto_margin(cstyle.margin_bottom.as_deref());
        let l = is_auto_margin(cstyle.margin_left.as_deref());
        let (t, b) = if reverse.vertical(is_row) { (b, t) } else { (t, b) };
        let (l, r) = if reverse.horizontal(is_row) { (r, l) } else { (l, r) };
        (t, r, b, l)
    };
    let mut auto_mask = 0u32;
    if a_top {
        auto_mask |= flex::MARGIN_AUTO_TOP;
    }
    if a_right {
        auto_mask |= flex::MARGIN_AUTO_RIGHT;
    }
    if a_bottom {
        auto_mask |= flex::MARGIN_AUTO_BOTTOM;
    }
    if a_left {
        auto_mask |= flex::MARGIN_AUTO_LEFT;
    }
    data[off + 20] = auto_mask as f32;
}

/// grid item 의 4방향 margin — 값 + `auto` 여부.
struct GridItemMargin {
    top: f32,
    right: f32,
    bottom: f32,
    left: f32,
    top_auto: bool,
    right_auto: bool,
    bottom_auto: bool,
    left_auto: bool,
}

impl GridItemMargin {
    fn resolve(cstyle: &NodeStyle, ctx: &CssValueContext) -> Self {
        Self {
            top: resolve_signed(cstyle.margin_top.as_deref(), ctx),
            right: resolve_signed(cstyle.margin_right.as_deref(), ctx),
            bottom: resolve_signed(cstyle.margin_bottom.as_deref(), ctx),
            left: resolve_signed(cstyle.margin_left.as_deref(), ctx),
            top_auto: is_auto_margin(cstyle.margin_top.as_deref()),
            right_auto: is_auto_margin(cstyle.margin_right.as_deref()),
            bottom_auto: is_auto_margin(cstyle.margin_bottom.as_deref()),
            left_auto: is_auto_margin(cstyle.margin_left.as_deref()),
        }
    }
}

/// `place_grid_axis` 입력 — 필드가 많아 구조체로 (clippy too_many_arguments).
struct GridAxisInput {
    /// 그리드 영역(셀)의 시작 좌표.
    cell_pos: f32,
    /// 그리드 영역의 크기.
    cell_size: f32,
    /// 자식 solve 결과 크기.
    real_size: f32,
    /// 자식이 이 축에 **명시(definite) 크기**를 갖는가 — stretch 를 무효화한다.
    explicit: bool,
    /// 0=stretch(기본) 1=start 2=center 3=end.
    align: u8,
    m_start: f32,
    m_end: f32,
    m_start_auto: bool,
    m_end_auto: bool,
    /// 자식 자신의 min/max — grid 는 이 축 제약을 아무도 적용해 주지 않는다.
    min: Option<f32>,
    max: Option<f32>,
}

/// grid item 한 축의 배치 — 그리드 영역 안에서 margin / 정렬 / auto margin 해소.
///
/// **두 축이 완전 대칭이라 한 함수로 둔다.** 축마다 따로 두면 한쪽에만 규칙이 붙는다 —
/// 실제로 그랬다: 세로축은 "explicit 크기가 stretch 를 이긴다"(ADR-156 옵션 3-a)를
/// 받았는데 가로축은 못 받아, `width:40px` grid item 이 150 트랙에서 **150** 이 됐다
/// (Chrome 40). `%`/min-max clamp 도 같이 삼켜졌다(50% → 150, maxWidth:60 → 150).
/// margin 은 양축 다 아예 소비되지 않았다.
///
/// 규칙 (CSS-GRID §10.1/§10.2 + CSS-ALIGN-3 §4.1):
/// 1. 영역에서 margin 을 뺀 것이 가용 공간 — stretch 는 그 크기를 채운다.
/// 2. stretch 는 **크기가 auto 일 때만** 적용된다 (명시 크기가 이긴다).
/// 3. auto margin 이 있으면 stretch 하지 않고, auto margin 이 여유를 균등 흡수하며
///    정렬 속성은 그 축에서 무효가 된다 (flex §8.1 과 동형).
fn place_grid_axis(i: GridAxisInput) -> (f32, f32) {
    let avail = (i.cell_size - i.m_start - i.m_end).max(0.0);
    let auto_count = i.m_start_auto as usize + i.m_end_auto as usize;

    // `real_size <= 0` = auto 크기 자식의 intrinsic 이 0 (콘텐츠 폭 미지정). CSS 는
    //   shrink-to-fit 으로 0 이지만, 엔진은 **0 붕괴 방지**로 셀을 채운다 — intrinsic
    //   shrink-to-fit 은 JS 협업이 필요한 별도 영역(ADR-156 §Residual). 이 폴백을
    //   빼면 빈 컨테이너가 캔버스에서 사라진다. 폴백은 auto 크기 자식만 — 명시 0 (`width: 0%`)
    //   은 CSS 그대로 0 이다 (2026-11-27, parity `gridItemZeroSize`).
    let stretch =
        (i.align == 0 && !i.explicit && auto_count == 0) || (!i.explicit && i.real_size <= 0.0);
    // 자식 자신의 min/max clamp — **stretch 든 아니든** 적용된다 (CSS §10.1: 그리드
    //   영역은 containing block 일 뿐, 자식의 min/max 를 무효화하지 않는다). block/flex
    //   부모에서는 각 커널이 이미 적용하는데 grid 만 통째로 빠져 있었다 (실측: block·flex
    //   10/10 정합, grid 5/5 발산 — `maxWidth:60` 자식이 트랙 150 을 그대로 먹는 식).
    let clamp = |v: f32| {
        let v = if let Some(mx) = i.max { v.min(mx) } else { v };
        if let Some(mn) = i.min { v.max(mn) } else { v }
    };
    if stretch {
        return (i.cell_pos + i.m_start, clamp(avail));
    }

    // **셀보다 큰 아이템은 넘친다** — 자르지 않는다 (Chrome 실측: 150 트랙 안의
    //   `width:300px` 는 300). 구 `.min(avail)` 클램프는 `min-width` 가 셀을 넘기는
    //   경우까지 삼켰다.
    let size = clamp(i.real_size);
    // 위치 정렬(center/end)은 **음수 여유를 그대로** 쓴다 (CSS-ALIGN-3 §4.2 기본 `unsafe`)
    //   — flex 축과 동일 규칙. auto margin 흡수는 음수에서 0 (흡수할 여유가 없다).
    //   Chrome 실측(셀 150 / 아이템 300): center x=-75, end x=-150.
    let free_raw = avail - size;
    let free = free_raw.max(0.0);
    let lead = if auto_count > 0 {
        let share = free / auto_count as f32;
        if i.m_start_auto { share } else { 0.0 }
    } else {
        match i.align {
            2 => free_raw / 2.0, // center
            3 => free_raw,       // end
            _ => 0.0,            // start(1) / stretch+explicit
        }
    };
    (i.cell_pos + i.m_start + lead, size)
}

/// 한 번의 solve 동안만 치환한 제약과 높이 측정 문맥. 저작 선언은 완료 뒤 복원한다.
struct IntrinsicConstraintRestore {
    handle: usize,
    min_width: Option<String>,
    max_width: Option<String>,
    min_height: Option<String>,
    max_height: Option<String>,
    containing_width: f32,
    measured_width: Option<f32>,
}

fn has_intrinsic_axis_constraint(style: &NodeStyle, horizontal: bool) -> bool {
    let (min, max) = if horizontal {
        (&style.min_width, &style.max_width)
    } else {
        (&style.min_height, &style.max_height)
    };
    size_is_intrinsic_keyword(min.as_deref()) || size_is_intrinsic_keyword(max.as_deref())
}

fn has_intrinsic_size_constraint(style: &NodeStyle) -> bool {
    has_intrinsic_axis_constraint(style, true) || has_intrinsic_axis_constraint(style, false)
}

/// CSS 2.1 §10.4 — max 먼저, 그다음 min (min 이 이긴다). 키워드·미지정 제약은 None 이라 건너뛴다.
fn clamp_width_to_constraints(style: &NodeStyle, ctx: &CssValueContext, width: f32) -> f32 {
    let mut w = width;
    if let Some(mx) = resolve_dimension_opt(style.max_width.as_deref(), ctx) {
        w = w.min(mx);
    }
    if let Some(mn) = resolve_dimension_opt(style.min_width.as_deref(), ctx) {
        w = w.max(mn);
    }
    w
}

fn materialized_constraint(value: &Option<String>, min: f32, max: f32, fit: f32) -> Option<String> {
    match value.as_deref().map(str::trim) {
        Some(v) if v.eq_ignore_ascii_case("min-content") => Some(format!("{min}px")),
        Some(v) if v.eq_ignore_ascii_case("max-content") => Some(format!("{max}px")),
        Some(v) if v.eq_ignore_ascii_case("fit-content") => Some(format!("{fit}px")),
        _ => value.clone(),
    }
}

/// intrinsic 키워드는 auto와 달리 align/justify-self stretch 대상에서 빠진다.
fn size_is_intrinsic_keyword(v: Option<&str>) -> bool {
    let Some(t) = v.map(str::trim) else {
        return false;
    };
    t.eq_ignore_ascii_case("min-content")
        || t.eq_ignore_ascii_case("max-content")
        || t.eq_ignore_ascii_case("fit-content")
}

/// ADR-206 — 블록 축 크기에 `%` 가 있는가 (definite containing block 높이의 소비자 판정).
fn style_has_pct_block_size(s: &NodeStyle) -> bool {
    [s.height.as_deref(), s.min_height.as_deref(), s.max_height.as_deref(), s.flex_basis.as_deref()]
        .into_iter()
        .flatten()
        .any(|v| v.trim().ends_with('%'))
}

/// ADR-206 — row 컨테이너의 item 이 cross(=height) 를 **stretch 로 받는가** (CSS-FLEXBOX-1 §9.4
/// step 11): align-self 가 stretch 로 해소되고 · height 가 auto 이고 · cross margin 에 auto 가 없다.
/// 이 셋이 만족하면 used cross = 라인 cross − margin 이고, 그 값은 definite 다 (§9.8).
/// 자식 있는 컨테이너가 **자기 블록 크기로 자식을 배치**하는가 — ADR-206 post-kernel 재-solve
/// ((b) row cross · (c) column main) 의 두 번째 소비자 축 (2026-09-19).
///
/// `definite_consumer_flags` 는 **자손** 의 `%` 블록 크기·중첩 stretch 만 세어, 컨테이너 자신의
/// 정렬이 빠져 있었다 — body `flex row · minHeight 844` 안의 `flex row · align-items:center`
/// frame 이 커널 뒤 794 로 stretch 되고도 다시 풀리지 않아 Button 이 상단 (y 20 / Chrome 382)
/// 에 남았다. definite 블록 크기가 자식 배치를 바꾸는 경우:
/// - flex row: cross = 블록. `align-items` 가 start 계열이 아니면 (기본 stretch 는 leaf 자식을
///   늘린다 · center/end/baseline 은 위치) · wrap 이면 `align-content` 도 (라인 분배).
/// - flex column: main = 블록. `justify-content` 가 start 계열이 아니면 (free space 분배).
/// - grid: `align-content` 가 start 계열이 아니면 (auto 행 §12.8 stretch · 라인 분배).
/// - block: `align-content` 가 normal 이 아니면 (§28 in-flow 묶음 정렬).
fn container_places_children_by_block_size(s: &NodeStyle) -> bool {
    match classify_container_display(s.display.as_deref()) {
        ContainerDisplay::Flex => {
            let is_row = parse_flex_direction(s.flex_direction.as_deref()) == flex::DIR_ROW;
            if is_row {
                let wraps = parse_flex_wrap(s.flex_wrap.as_deref()) == flex::WRAP_WRAP;
                parse_align_items(s.align_items.as_deref()) != 1
                    || (wraps && parse_align_content(s.align_content.as_deref()) != 1)
            } else {
                parse_justify_content(s.justify_content.as_deref()) != 0
            }
        }
        ContainerDisplay::Grid => parse_align_content(s.align_content.as_deref()) != 1,
        ContainerDisplay::Block => parse_block_align_content(s.align_content.as_deref()).is_some(),
    }
}

fn flex_item_stretches_block_cross(s: &NodeStyle, container_align_items: u8) -> bool {
    let align_self = parse_align_self(s.align_self.as_deref());
    let stretched = if align_self == 0.0 { container_align_items == 0 } else { align_self == 1.0 };
    if !stretched {
        return false;
    }
    if is_auto_margin(s.margin_top.as_deref()) || is_auto_margin(s.margin_bottom.as_deref()) {
        return false;
    }
    let h = s.height.as_deref().map(str::trim).unwrap_or("");
    h.is_empty() || h.eq_ignore_ascii_case("auto")
}

/// flex item 이 컨테이너 cross 축으로 stretch 되는가 — `flex_item_stretches_block_cross` 의
/// 축 일반화 (row → cross=height, column → cross=width). `align-self` 가 `align-items` 를
/// override 하고, cross 축 auto margin 과 명시 cross 크기는 stretch 를 무효화한다 (§8.1 · §9.4 step 11).
fn flex_item_stretches_cross(s: &NodeStyle, container_align_items: u8, is_row: bool) -> bool {
    if is_row {
        return flex_item_stretches_block_cross(s, container_align_items);
    }
    let align_self = parse_align_self(s.align_self.as_deref());
    let stretched = if align_self == 0.0 { container_align_items == 0 } else { align_self == 1.0 };
    if !stretched {
        return false;
    }
    if is_auto_margin(s.margin_left.as_deref()) || is_auto_margin(s.margin_right.as_deref()) {
        return false;
    }
    let w = s.width.as_deref().map(str::trim).unwrap_or("");
    w.is_empty() || w.eq_ignore_ascii_case("auto")
}

/// margin 값이 `auto` 인가 — 흡수 대상 판정(§8.1 / §10.3.3 / abspos §10.3.7).
#[inline]
fn is_auto_margin(v: Option<&str>) -> bool {
    v.map(|s| s.trim().eq_ignore_ascii_case("auto"))
        .unwrap_or(false)
}

/// flex 컨테이너의 축 반전 (`*-reverse`) — 어느 **물리** margin 쌍을 맞바꿀지 결정한다.
///
/// 논리축(main/cross) → 물리축(가로/세로) 매핑이 `is_row` 에 달려 있어, 호출부가
/// 직접 물리축을 계산하지 않도록 여기서 변환한다.
#[derive(Clone, Copy)]
struct MarginAxisReverse {
    /// `flex-direction: *-reverse` — main 축 반전.
    main: bool,
    /// `flex-wrap: wrap-reverse` — cross 축 반전.
    cross: bool,
}

impl MarginAxisReverse {
    /// 세로 쌍(top↔bottom)을 맞바꿔야 하는가 — row 면 cross 축, column 이면 main 축.
    #[inline]
    fn vertical(self, is_row: bool) -> bool {
        if is_row { self.cross } else { self.main }
    }
    /// 가로 쌍(left↔right)을 맞바꿔야 하는가 — row 면 main 축, column 이면 cross 축.
    #[inline]
    fn horizontal(self, is_row: bool) -> bool {
        if is_row { self.main } else { self.cross }
    }
}

/// 자식 스타일 + solve 된 content 크기 → block.rs flat f32 (21필드, 물리축).
///
/// block.rs 필드 계약(FIELD_COUNT=21 — r10m2): 0=display(0=block/1=atomic inline-level — inline-block ·
/// inline-flex · inline-grid, ADR-923 Phase 1/2=self-collapsing — 이 함수는 0/1 만 쓰고, 코드 2 는
/// solve_block intake 가 자식 solve 플래그로 발행, r10m1),
/// 1=width(AUTO=-1/FIT_CONTENT=-2), 2=height, 3-6=margin(t/r/b/l), 7=bfc_flag,
/// 8=pad_border_v, 9=pad_border_h, 10-13=min_w/max_w/min_h/max_h(AUTO=-1),
/// 14=content_w, 15=content_h, 16=vertical_align, 17=baseline, 18=line_height(AUTO=-1),
/// 19/20=margin top/bottom 음수 성분 (r10m2 — intake 가 채움).
///
/// 논리축 변환 없음(block 은 항상 물리 vertical stacking). content_w/h 는 자식 solve
/// 결과(cw/ch)를 그대로. width/height 명시(>0)면 그 값, 없으면 AUTO(-1) — block.rs 가
/// auto→stretch(width) / auto→content(height) 로 분기. min/max 미지정도 AUTO(-1).
///
/// vertical_align/baseline (ADR-923 Phase 2 배선): valign 은 style 키워드 → u8,
/// baseline 은 자식 solve 가 기록한 `NodeLayout.baseline` (센티널 <0 = 원천 없음 →
/// block.rs 가 bottom margin edge 로 해소 — CSS 2.1 §10.8.1 r8l1 정정). line_height
/// 슬롯 18 은 px 스칼라(AUTO=-1) 를 싣지만 **S4 text run 예약 — block.rs 미소비**
/// (실소비는 컨테이너 strut 경로. r8l1/r9l2 정정 — "미소비 해소" 가 아니다).
///
/// display 코드 2 (self-collapsing box, CSS 2.1 §8.3.1) 는 intake 가 여기서 판정한다
/// (r9m2 — 종전 "block.rs 사전 분류" 서술은 발행 주체가 없어 dead 였다).
///
/// specified size(width/height, min/max 동일) = border-box — intake 에서
/// `spec_to_content` 로 pad_border 감산 후 block.rs 에 content 값으로 전달한다.
// 8번째 인자(child_baseline)는 ADR-923 Phase 2 계약 — flat 슬롯 직렬화 함수라
// 구조체 묶음이 오히려 계약 가독성을 해친다 (block.rs 필드표와 1:1 대응 유지).
#[allow(clippy::too_many_arguments)]
fn write_block_item(
    data: &mut [f32],
    i: usize,
    cstyle: &NodeStyle,
    cw: f32,
    ch: f32,
    child_baseline: f32,
    ctx: &CssValueContext,
    height_ctx: &CssValueContext,
) {
    let off = i * block::FIELD_COUNT;

    // display (ADR-923 Phase 1 — `display.rs` 이원 계약): 자식의 **outer** 가 inline 이고
    // inner 가 flow-root/flex/grid 면 1 = block 부모의 line item (inline-block · inline-flex ·
    // inline-grid — CSS 2.1 §9.2.2 atomic inline-level box). 그 외 0 = block-level box
    // (block/flex/grid 자식은 이 컨테이너 안에선 block-level — CSS 표준). 순수 `inline`
    // (inner=flow) 은 S4(B 갈래) 까지 0 유지 (요소 단위 inline 혼합 미지원). 2(self-
    // collapsing) 는 아래 필드 확정 뒤 판정.
    let display_code: f32 = if display::is_atomic_inline_level(
        display::parse_display(cstyle.display.as_deref()),
    ) {
        1.0
    } else {
        0.0
    };

    // 명시 width/height (음수=미지정 → AUTO -1). fit-content 는 FIT_CONTENT(-2)
    // 센티넬 보존 — block.rs 가 shrink-to-fit(content 폭)으로 해소한다(필드표 §1/2).
    // resolve_dimension_opt 로 붕괴시키면 auto stretch 로 오처리 → block-level
    // Calendar(width:fit-content) 가 부모 폭 전체를 차지 (tree_golden N8).
    //
    // **height 의 `%` 는 `height_ctx`** (E6/ADR-156 P2) — 컨테이너 height 가 명시 definite
    // 일 때만 실축, auto 면 indefinite→auto (CSS §10.5). `ctx`(폭) 로 풀면 height:50% 가
    // 폭의 50% 로 잘못 해소된다(BP-1/2). width 는 그대로 ctx(폭).
    let mut expl_w = resolve_cross_dimension_opt(cstyle.width.as_deref(), ctx);
    let mut expl_h = resolve_cross_dimension_opt(cstyle.height.as_deref(), height_ctx);
    // E15: aspect-ratio 파생 (ADR-156 Phase 5) — **h→w 방향만**. 폭이 auto 면 파생 폭을
    //   definite 로 표기해 부모 block 이 stretch 하지 않게 한다 (auto -1 이면 컨테이너
    //   폭으로 팽창). w→h 방향은 여기서 파생하지 않는다 — 자식 solve 가 §5.2.2 자동
    //   최소(content 하한)를 반영한 높이를 content_h 슬롯으로 공급하고, height auto 는
    //   block.rs 가 content_h 로 해소한다 (ADR-170 군집 G — intake 파생이 그 값을
    //   explicit 로 덮으면 하한이 죽는다).
    if expl_w.is_none() {
        apply_aspect_to_dims(cstyle.aspect_ratio, &mut expl_w, &mut expl_h);
    }

    let pad_border_v = axis_pad_border(cstyle, ctx, false);
    let pad_border_h = axis_pad_border(cstyle, ctx, true);

    // specified size 는 border-box — 커널은 content 수학이므로 intake 에서 감산.
    // min/max 도 CSS box-sizing 적용 대상 (상수 shift 라 content 단계 clamp 와 등가).
    // FIT_CONTENT 센티넬은 실 크기가 아니므로 감산 제외하고 그대로 통과.
    data[off] = display_code;
    data[off + 1] = match expl_w {
        Some(v) if v == flex::CONTENT => v,
        Some(v) => spec_to_content(v, pad_border_h),
        None => -1.0,
    }; // width AUTO=-1 / FIT_CONTENT=-2
    data[off + 2] = match expl_h {
        Some(v) if v == flex::CONTENT => v,
        Some(v) => spec_to_content(v, pad_border_v),
        None => -1.0,
    }; // height AUTO=-1 / FIT_CONTENT=-2
    // margin 은 **부호 있는** 해석(E7/ADR-156 P4) — 음수 보존. block.rs `collapse_margins`
    // 는 mixed/음수를 정확히 처리하고, auto width 는 `available - m_left - m_right` 로 음수
    // margin 만큼 확장(E7-block b.w 320). `resolve_dimension` 음수 0-clamp 가 이를 막았다.
    data[off + 3] = resolve_signed(cstyle.margin_top.as_deref(), ctx);
    data[off + 4] = resolve_signed(cstyle.margin_right.as_deref(), ctx);
    data[off + 5] = resolve_signed(cstyle.margin_bottom.as_deref(), ctx);
    data[off + 6] = resolve_signed(cstyle.margin_left.as_deref(), ctx);
    data[off + 7] = 0.0; // bfc_flag — E3/E17 에서 solve_block 이 자식 BFC 판정 후 override
    data[off + 8] = pad_border_v; // pad_border_v (상하)
    data[off + 9] = pad_border_h; // pad_border_h (좌우)
    data[off + 10] = resolve_dimension_opt(cstyle.min_width.as_deref(), ctx)
        .map(|v| spec_to_content(v, pad_border_h)).unwrap_or(-1.0);
    data[off + 11] = resolve_dimension_opt(cstyle.max_width.as_deref(), ctx)
        .map(|v| spec_to_content(v, pad_border_h)).unwrap_or(-1.0);
    // min/max height 의 `%` 도 height_ctx (E6) — 컨테이너 높이 기준. min/max width 는 ctx(폭).
    data[off + 12] = resolve_dimension_opt(cstyle.min_height.as_deref(), height_ctx)
        .map(|v| spec_to_content(v, pad_border_v)).unwrap_or(-1.0);
    data[off + 13] = resolve_dimension_opt(cstyle.max_height.as_deref(), height_ctx)
        .map(|v| spec_to_content(v, pad_border_v)).unwrap_or(-1.0);
    data[off + 14] = cw; // content_w
    data[off + 15] = ch; // content_h
    // ADR-923 Phase 2 — 단위 3-a "미소비" 3 슬롯 해소: 실제 style/자식 solve 값 전달.
    data[off + 16] = vertical_align_code(cstyle.vertical_align.as_deref());
    data[off + 17] = child_baseline; // <0 = 원천 없음 → block.rs 가 bottom margin edge 로 해소 (P3 §10.8.1)
    data[off + 18] = cstyle.line_height.unwrap_or(-1.0); // px 스칼라, AUTO=-1 — S4 예약 (소비는 컨테이너 strut)

    // 19/20 = adjoining 집합 음수 성분 — solve_block intake 가 탈출 chain 과 합쳐 채운다 (r10m2).
    data[off + 19] = 0.0;
    data[off + 20] = 0.0;
    // self-collapsing(코드 2) 은 여기서 판정하지 않는다 — 자식 solve 가 남긴 플래그가 단일
    // 원천 (r9m2 이중 층 교훈 · r10h1 텍스트 line box · r10m1 absolute 자식). intake 참조.
}

/// vertical-align CSS 키워드 → block.rs u8 코드 (0=baseline 1=top 2=middle 3=bottom).
///
/// 미지원 키워드(sub/super/text-top/text-bottom/`<length>`)는 baseline(0) —
/// capability matrix seed(breakdown §2.2 S6) 대상이지 silent 확장 대상이 아니다.
fn vertical_align_code(v: Option<&str>) -> f32 {
    match v.map(str::trim) {
        Some(s) if s.eq_ignore_ascii_case("top") => 1.0,
        Some(s) if s.eq_ignore_ascii_case("middle") => 2.0,
        Some(s) if s.eq_ignore_ascii_case("bottom") => 3.0,
        _ => 0.0,
    }
}

/// min_width/height 중 main 축 (row → min_width).
fn min_main_str(s: &NodeStyle, is_row: bool) -> Option<&str> {
    if is_row { s.min_width.as_deref() } else { s.min_height.as_deref() }
}
fn max_main_str(s: &NodeStyle, is_row: bool) -> Option<&str> {
    if is_row { s.max_width.as_deref() } else { s.max_height.as_deref() }
}
fn min_cross_str(s: &NodeStyle, is_row: bool) -> Option<&str> {
    if is_row { s.min_height.as_deref() } else { s.min_width.as_deref() }
}
fn max_cross_str(s: &NodeStyle, is_row: bool) -> Option<&str> {
    if is_row { s.max_height.as_deref() } else { s.max_width.as_deref() }
}

/// resolve_dimension 의 Option 변형 — 미지정/auto 는 None(AUTO 센티넬용).
fn resolve_dimension_opt(value: Option<&str>, ctx: &CssValueContext) -> Option<f32> {
    let v = value?;
    let trimmed = v.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("auto") {
        return None;
    }
    match resolve_css_size_value(trimmed, ctx) {
        Some(n) if n >= 0.0 => Some(n),
        _ => None,
    }
}

/// min-width · min-height — 미지정 · `auto` 는 None (automatic minimum, §4.5). 값이 있는데 풀 수
/// 없는 `%` (indefinite 기준) 는 **0** 이다 — Blink `length_utils.cc:203-212` (kMin 의 `%` 기준
/// 크기 0). computed 값이 auto 가 아니라 automatic minimum 대상도 아니다 (Chromium 재대조 F10).
fn resolve_min_dimension(value: Option<&str>, ctx: &CssValueContext) -> Option<f32> {
    let trimmed = value?.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("auto") {
        return None;
    }
    match resolve_css_size_value(trimmed, ctx) {
        Some(n) if n >= 0.0 => Some(n),
        None if trimmed.contains('%') => Some(0.0),
        _ => None,
    }
}

/// `position` 이 out-of-flow(absolute/fixed)인가.
///
/// CSS: absolute/fixed 자식은 정상 흐름에서 빠져 컨테이너 크기·형제 배치·gap 에
/// 기여하지 않는다. static/relative/sticky 는 in-flow.
#[inline]
/// `display: contents` (CSS-DISPLAY-3 §2.5) — 상자를 만들지 않는 노드.
fn style_is_contents(style: &NodeStyle) -> bool {
    style.display.as_deref().is_some_and(|d| d.trim().eq_ignore_ascii_case("contents"))
}

/// `position: fixed` (ADR-275 Phase 7).
fn style_is_fixed(style: &NodeStyle) -> bool {
    style.position.as_deref().map(str::trim) == Some("fixed")
}

fn is_out_of_flow(position: Option<&str>) -> bool {
    matches!(position, Some("absolute") | Some("fixed"))
}

/// positioned box (CSS 2 §9.3.1 — `static` 이 아닌 position) — absolute 자손의 containing block 후보.
fn style_is_positioned(position: Option<&str>) -> bool {
    matches!(
        position.map(str::trim),
        Some("relative") | Some("absolute") | Some("fixed") | Some("sticky")
    )
}

/// 위치 없는 absolute 자식의 static position 정렬 — (가로, 세로) 여유의 앞쪽 몫 (0 시작 · 0.5 가운데 · 1 끝).
/// flex 는 혼자인 item 의 자리 (css-flexbox-1 §4.1), grid 는 content box 만 한 영역에 혼자인 item 의 자리
/// (css-grid-1 §9.2 — grid 가 containing block 이면 padding box, §9.1). 그 밖의 부모 (block 흐름) 는 `None` — 앞 형제 아래.
///
/// **Why (2026-12-31)**: 모든 부모를 block 으로 봐 페이지 Body (flex column) 의 absolute 제목이 Canvas 에서만
/// 마지막 Slot 아래로 갔다 (Preview 는 맨 위) — parity `absoluteStaticPosition`.
fn static_alignment(parent: &NodeStyle, child: &NodeStyle) -> Option<(f32, f32)> {
    let word = |v: Option<&str>| {
        v.map(|v| v.trim().to_ascii_lowercase()).filter(|v| !v.is_empty() && v != "auto")
    };
    // `reversed` = flex-start / flex-end 가 뒤집힌 축. start · end 는 뒤집히지 않는다.
    let share = |value: Option<String>, reversed: bool| -> f32 {
        let value = value.unwrap_or_default();
        let value = value.trim_start_matches("safe ").trim_start_matches("unsafe ").trim();
        let flip = |v: f32| if reversed { 1.0 - v } else { v };
        match value {
            "center" | "space-around" | "space-evenly" => 0.5,
            "end" | "self-end" | "right" => 1.0,
            "start" | "self-start" | "left" => 0.0,
            "flex-end" => flip(1.0),
            // normal · stretch · baseline · space-between = flex-start.
            _ => flip(0.0),
        }
    };
    let align = word(child.align_self.as_deref()).or_else(|| word(parent.align_items.as_deref()));
    match parent.display.as_deref().map(str::trim) {
        Some("flex") | Some("inline-flex") => {
            let direction = word(parent.flex_direction.as_deref()).unwrap_or_default();
            let main = share(word(parent.justify_content.as_deref()), direction.ends_with("-reverse"));
            let wrap = word(parent.flex_wrap.as_deref());
            let cross = share(align, wrap.as_deref() == Some("wrap-reverse"));
            Some(if direction.starts_with("column") { (cross, main) } else { (main, cross) })
        }
        Some("grid") | Some("inline-grid") => {
            let justify =
                word(child.justify_self.as_deref()).or_else(|| word(parent.justify_items.as_deref()));
            Some((share(justify, false), share(align, false)))
        }
        _ => None,
    }
}

/// absolute 배치 한 축의 (위치, 크기) 산출 (CSS §10.3.7 / §10.6.4 근사).
///
/// - 양측 inset + 크기 auto → **stretch**: size = cb − start − end − margins (E11 ①).
/// - 양측 inset + 크기 definite + margin auto → 잉여 공간 분배(중앙/한쪽) (E11 ③).
/// - 한쪽 inset → 그 기준 배치 (start 우선, end 는 역산).
/// - 양측 auto → **static position** 유지 (E11 ②).
///
/// `m_*_auto` 이면 해당 margin 은 잉여 흡수용이라 `m_*` 는 0 으로 전달된다.
///
/// `(min, max)` 는 used size 의 clamp (CSS §10.4 / §10.7): 명시 크기든 stretch 결과든 clamp 뒤
/// 값이 used size 이고, stretch 가 clamp 로 바뀌면 그 축은 over-constrained 가 되어 명시 크기
/// 분기 (margin auto 흡수 · start 우선) 를 **다시** 탄다 (§10.3.7 "재적용"). 2026-09-07
/// Taffy 대조 B4·B4c — Chrome 100 / x150·x0, 종전 엔진 300 / 400.
///
/// `align` = 자기 정렬 (양쪽 inset 일 때만 `Some`) — 크기가 정해진 뒤의 여유를 inset 영역 안에서
/// 나눈다. auto margin 이 먼저 흡수한다 (css-align-3 §8.1). 여유가 음수면 `unsafe` 만 그대로 두고,
/// 아니면 상자를 원래 containing block 안으로 당긴다 (시작 쪽 우선 — Chrome · WebKit 실측,
/// ADR-275 G0). `inline_axis` 는 양쪽 margin auto 의 음수 여유에만 쓴다 — 가로는 시작 margin 0
/// (LTR · CSS 2 §10.3.7), 세로는 같은 값 (§10.6.4) (ADR-275 F13, Chrome oracle).
#[allow(clippy::too_many_arguments)]
fn resolve_abs_axis(
    pb_start: f32,
    cb_size: f32,
    start: Option<f32>,
    end: Option<f32>,
    size: f32,
    has_explicit_size: bool,
    (min, max): (Option<f32>, Option<f32>),
    m_start: f32,
    m_end: f32,
    m_start_auto: bool,
    m_end_auto: bool,
    static_pos: f32,
    align: Option<(AbsSelfAlign, bool)>,
    inline_axis: bool,
) -> (f32, f32) {
    // max 먼저, min 이 이긴다 (CSS §5.1).
    let clamp = |v: f32| {
        let mut out = v;
        if let Some(mx) = max {
            out = out.min(mx);
        }
        if let Some(mn) = min {
            out = out.max(mn);
        }
        out
    };
    let size = clamp(size);
    match (start, end) {
        (Some(s), Some(e)) => {
            let stretched = (cb_size - s - e - m_start - m_end).max(0.0);
            let clamped = clamp(stretched);
            if !has_explicit_size && clamped == stretched {
                // ① stretch — 크기가 잉여 공간을 채운다.
                (pb_start + s + m_start, stretched)
            } else {
                // clamp 가 stretch 를 바꿨으면 그 값이 used size (§10.4 재적용) — 아래 분기의
                // `size` 로 흘린다.
                let size = if has_explicit_size { size } else { clamped };
                // 크기 definite + 양측 inset → over-constrained. margin auto 가 잉여를 흡수.
                let free = cb_size - s - e - size - m_start - m_end;
                let start_margin = if m_start_auto && m_end_auto {
                    // ③ 중앙 — 가로 음수 여유는 시작 margin 0 (F13).
                    if inline_axis && free < 0.0 { 0.0 } else { free / 2.0 }
                } else if m_start_auto {
                    free // 끝쪽 정렬
                } else if let (false, Some((kind, unsafe_))) = (m_end_auto, align) {
                    // ④ 자기 정렬 — inset 영역 안 여유를 나눈다.
                    let offset = match kind {
                        AbsSelfAlign::Start => 0.0,
                        AbsSelfAlign::Center => free / 2.0,
                        AbsSelfAlign::End => free,
                    };
                    let aligned = s + m_start + offset;
                    if free < 0.0 && !unsafe_ {
                        // safe — margin box 를 containing block 안으로 (넘치면 시작 쪽).
                        let outer = size + m_start + m_end;
                        let box_start = (aligned - m_start).min(cb_size - outer).max(0.0);
                        return (pb_start + box_start + m_start, size);
                    }
                    return (pb_start + aligned, size);
                } else {
                    // margin-end auto 흡수, 또는 over-constrained(end 무시) → 시작쪽 정렬.
                    m_start
                };
                (pb_start + s + start_margin, size)
            }
        }
        (Some(s), None) => (pb_start + s + m_start, size),
        (None, Some(e)) => (pb_start + cb_size - e - size - m_end, size),
        (None, None) => (static_pos + m_start, size), // ② static position
    }
}

/// absolute 상자의 자기 정렬 위치 (css-align-3 §6 — inset 영역 안).
#[derive(Clone, Copy, Debug, PartialEq)]
enum AbsSelfAlign {
    Start,
    Center,
    End,
}

/// `justify-self` · `align-self` → (정렬, `unsafe`). `auto` · `normal` · `stretch` · 미지정은 `None`
/// — absolute 의 `auto` 는 `normal` 이고 (css-align-3 §6.1), 크기 auto 면 늘인다. `safe` · 접두 없음은
/// 넘칠 때 containing block 안으로 당긴다 (Chrome · WebKit — ADR-275 G0). baseline 은 대체 정렬 start.
fn parse_abs_self_align(value: Option<&str>) -> Option<(AbsSelfAlign, bool)> {
    let v = display::css_keyword(value?);
    let (keyword, safe) = strip_overflow_position(&v);
    let kind = match keyword {
        "center" => AbsSelfAlign::Center,
        "start" | "flex-start" | "self-start" | "left" | "top" | "baseline" | "first baseline" => {
            AbsSelfAlign::Start
        }
        "end" | "flex-end" | "self-end" | "right" | "bottom" | "last baseline" => AbsSelfAlign::End,
        _ => return None,
    };
    Some((kind, safe == Some(false)))
}

/// inset(top/right/bottom/left) 해결 — **음수 허용**, auto/미지정은 None.
///
/// `resolve_dimension_opt` 와 달리 음수를 버리지 않는다. CSS 에서 `left:-10px` 은
/// 유효하며(컨테이닝 블록 밖으로 밀어냄), 0 으로 뭉개면 배치가 달라진다.
fn resolve_inset(value: Option<&str>, ctx: &CssValueContext) -> Option<f32> {
    let v = value?;
    let trimmed = v.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("auto") {
        return None;
    }
    resolve_css_size_value(trimmed, ctx)
}

/// margin 등 **부호 있는** 길이 해결 — 미지정/auto/해석불가는 0.
///
/// 음수 margin 은 CSS 유효값이며, absolute 배치에서 `translate(-50%, -50%)` 를
/// 에뮬레이션하는 채널이다 (예: SliderThumb `marginLeft: -thumbSize/2`).
#[inline]
fn resolve_signed(value: Option<&str>, ctx: &CssValueContext) -> f32 {
    resolve_inset(value, ctx).unwrap_or(0.0)
}

/// The content width an auto-width container lays its children in, from the available width its
/// parent passed (the parent's content box — the containing block): less its own inline margins
/// and padding/border (CSS 2 §10.3.3 · flex/grid stretch: `margin-left + border-box + margin-right =
/// containing block`). `auto` margins are 0 here, negative margins widen. Before (2026-10-13) the
/// margins were left in: a stretched box with `margin: 0 4px` laid its children 8 wider than itself
/// — `width: 100%` children overflowed it (the RAC reference ListBox item's label: 1873 vs Chrome
/// 1865). An indefinite (negative) available stays the sentinel.
fn auto_content_avail_w(
    style: &NodeStyle,
    parent_ctx: &CssValueContext,
    avail_w: f32,
    own_pb_h: f32,
) -> f32 {
    if avail_w < 0.0 {
        return avail_w;
    }
    let margins = resolve_signed(style.margin_left.as_deref(), parent_ctx)
        + resolve_signed(style.margin_right.as_deref(), parent_ctx);
    (avail_w - margins - own_pb_h).max(0.0)
}

/// flex 자식 배치 (`out` = [x,y,w,h]×n, 커널 정방향 좌표) 의 **margin-box** extent (max right, max
/// bottom). margin 은 `write_flex_item` 이 커널에 넘긴 값 (슬롯 4 = 논리 right, 5 = bottom — reverse
/// 축은 이미 맞바꿔져 있다) 이라 커널 좌표의 end 쪽과 일치한다. auto margin 은 0 으로 실려 있다.
fn flex_margin_box_extent(out: &[f32], data: &[f32], count: usize) -> (f32, f32) {
    let mut max_right: f32 = 0.0;
    let mut max_bottom: f32 = 0.0;
    for i in 0..count {
        let off = i * 4;
        let doff = i * flex::FLEX_FIELD_COUNT;
        max_right = max_right.max(out[off] + out[off + 2] + data[doff + 4]);
        max_bottom = max_bottom.max(out[off + 1] + out[off + 3] + data[doff + 5]);
    }
    (max_right, max_bottom)
}

/// 반사 (3.9) **뒤** 좌표용 — 반사된 축의 물리 end margin 은 커널의 start 쪽 슬롯 (6 = left,
/// 3 = top) 이다. 반사는 margin-box extent 를 보존하므로 값은 반사 전과 같다.
fn flex_margin_box_extent_reflected(
    out: &[f32],
    data: &[f32],
    count: usize,
    reflect_x: bool,
    reflect_y: bool,
) -> (f32, f32) {
    let mut max_right: f32 = 0.0;
    let mut max_bottom: f32 = 0.0;
    for i in 0..count {
        let off = i * 4;
        let doff = i * flex::FLEX_FIELD_COUNT;
        let m_end_x = if reflect_x { data[doff + 6] } else { data[doff + 4] };
        let m_end_y = if reflect_y { data[doff + 3] } else { data[doff + 5] };
        max_right = max_right.max(out[off] + out[off + 2] + m_end_x);
        max_bottom = max_bottom.max(out[off + 1] + out[off + 3] + m_end_y);
    }
    (max_right, max_bottom)
}

/// E15: aspect-ratio 파생 — 한 축만 definite 이고 다른 축이 auto(None)면 ratio 로 파생한다.
///
/// `ratio = width / height` → height = width/ratio, width = height*ratio. 파생 결과를 definite
/// 로 표기해 부모 배치 커널이 auto(stretch)로 오처리하지 않게 한다. FIT_CONTENT/음수 센티넬은
/// 실 크기가 아니므로 파생 제외(양수 definite 만 대상).
#[inline]
fn apply_aspect_to_dims(aspect_ratio: Option<f32>, w: &mut Option<f32>, h: &mut Option<f32>) {
    let Some(ratio) = aspect_ratio else { return };
    if ratio <= 0.0 {
        return;
    }
    match (*w, *h) {
        (Some(wv), None) if wv > 0.0 => *h = Some(wv / ratio),
        (None, Some(hv)) if hv > 0.0 => *w = Some(hv * ratio),
        _ => {}
    }
}

/// `resolve_dimension_opt` + fit-content 보존 변형. flex cross 축 + block 자식
/// width/height intake 에서 사용 (2026-07-13 block 확장 — tree_golden N8).
///
/// 일반 `resolve_dimension_opt` 은 fit-content(음수 센티넬)를 None(→AUTO)로 붕괴시켜
/// flex cross 축에서 stretch 로 오처리한다(Calendar width:fit-content 가 부모 폭 전체로
/// stretch). 본 변형은 intrinsic 키워드 3종(fit/min/max-content)을 `CONTENT`(-2) 센티넬로
/// 통과시켜 flex.rs `parse_item` 이 content_cross(shrink-to-fit)로, block.rs 가
/// content_w/h 로 해소하게 한다 (ADR-165 — min/max-content 확장).
///
/// leaf 는 `resolve_leaf_intrinsic_width` 가 키워드 의미론(min=최장 단어 / max=단일줄 /
/// fit=clamp)을 이미 자기 content 크기(cw)에 구웠으므로 CONTENT fallback 이 그대로 정확값.
/// 컨테이너는 content bounding box 로의 shrink-to-fit 근사 (컨테이너 intrinsic 정밀화는
/// 본 ADR 범위 밖 — stretch 오처리보다 명세에 가깝다).
fn resolve_cross_dimension_opt(value: Option<&str>, ctx: &CssValueContext) -> Option<f32> {
    let v = value?;
    let trimmed = v.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("auto") {
        return None;
    }
    match resolve_css_size_value(trimmed, ctx) {
        Some(n) if n >= 0.0 => Some(n),
        // intrinsic 키워드: flex cross 축은 content 로 shrink-to-fit (stretch 아님).
        Some(n) if n == FIT_CONTENT || n == MIN_CONTENT || n == MAX_CONTENT => {
            Some(flex::CONTENT)
        }
        // 미해소 `%` (컨테이너 cross 미결정 — `height:auto`/`min-height` 만) 는 **auto 처럼 크기가
        //   잡히되 stretch 는 아니다** (2026-09-19): computed 값이 `auto` 가 아니라 §9.4 step 11 의
        //   stretch 조건 (cross size property computes to auto) 을 만족하지 않는다. Chrome 실측 —
        //   `flex row · minHeight 844` 안 `height:100%` frame 이 내용 100 (stretch 794 아님).
        //   종전 None → AUTO 센티넬 → 커널 stretch → 794.
        _ if trimmed.ends_with('%') => Some(flex::CONTENT),
        _ => None,
    }
}

/// `flex-basis` 해소 — main 축 기준 ctx 를 받는다.
///
/// 반환: `Some(px)` = 명시 basis / `Some(flex::CONTENT)` = `content` 키워드 /
///       `None` = `auto`(미지정 포함) → 호출부가 AUTO(-1) 센티넬로 기록.
///
/// **Why (2026-07-14)**: `NodeStyle.flex_basis` 는 선언·역직렬화만 되고
/// `write_flex_item` 이 항상 AUTO(-1) 를 하드코딩해 **flex.rs 의 basis 해석
/// 우선순위(명시 basis → width → content)에 명시 basis 가 도달하지 못했다**
/// (`inset_*` 와 동형 silent failure — JS 는 정확히 보내고 Rust 가 안 읽음).
/// 사고: `flex:1`(basis 0%) 자식이 basis=content 로 fallback → 남은 공간을
/// 차지하지 못하고 자기 content 폭을 요구 → row-wrap 컨테이너에서 다음 줄로 밀림
/// (TagGroup `labelPosition="side"` 의 TagList).
fn resolve_flex_basis(value: Option<&str>, main_ctx: &CssValueContext) -> Option<f32> {
    let v = value?;
    let trimmed = v.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("auto") {
        return None;
    }
    // `content` 키워드 → flex.rs CONTENT 센티넬 (content_main 으로 해소).
    if trimmed.eq_ignore_ascii_case("content") {
        return Some(flex::CONTENT);
    }
    // **`%` basis 는 main 이 indefinite 면 `content` 로 취급** (CSS §9.2.3):
    //   containing block 의 main 이 content 의존(auto)이면 `%` 를 풀 확정값이 없다.
    //   `0%`(= `flex:1` 의 shorthand 전개) 를 그대로 0 으로 두면 grow 할 free space 도
    //   없어(indefinite) item 이 **폭 0 으로 붕괴**한다 — DatePicker 안 DateInput 이
    //   trigger(width auto) 에서 w=0 이 되던 회귀 (2026-07-14).
    //   CSS 는 이 경우 basis 를 content 로 보고 intrinsic 폭을 쓴다.
    let main_indefinite = main_ctx.container_size.map(|s| s < 0.0).unwrap_or(true);
    if main_indefinite && trimmed.ends_with('%') {
        return Some(flex::CONTENT);
    }
    match resolve_css_size_value(trimmed, main_ctx) {
        Some(n) if n >= 0.0 => Some(n),
        Some(n) if n == FIT_CONTENT => Some(flex::CONTENT),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn display_none_reopen_restores_descendant_layouts() {
        for display in ["block", "flex", "grid"] {
            let mut tree = LayoutTree::new();
            let json = format!(r#"[
                {{"style":{{"display":"block","width":"100px","height":"18px"}},"children":[]}},
                {{"style":{{"display":"block","width":"80px","height":"32px"}},"children":[]}},
                {{"style":{{"display":"flex","flexDirection":"column","paddingTop":"24px","paddingLeft":"24px","rowGap":"16px"}},"children":[0,1]}},
                {{"style":{{"display":"{display}","width":"360px"}},"children":[2]}},
                {{"style":{{"display":"block","width":"1200px","height":"900px"}},"children":[3]}}
            ]"#);
            let handles = tree.build_tree_batch(&json).unwrap();
            let visible_style = NodeStyle::clone(&tree.get(handles[3]).unwrap().style);
            tree.compute_layout(handles[4], 1200.0, 900.0);
            let initial: Vec<_> = handles.iter().map(|&h| tree.get_layout(h)).collect();
            assert!(initial[1].y > initial[0].y);
            for _ in 0..3 {
                let mut hidden_style = visible_style.clone();
                hidden_style.display = Some("none".into());
                tree.update_style(handles[3], hidden_style);
                tree.compute_layout(handles[4], 1200.0, 900.0);
                assert_eq!(tree.get_layout(handles[0]).height, 0.0);
                tree.update_style(handles[3], visible_style.clone());
                tree.compute_layout(handles[4], 1200.0, 900.0);
                for (i, &h) in handles.iter().enumerate() {
                    let actual = tree.get_layout(h);
                    let expected = initial[i];
                    assert_eq!((actual.x, actual.y, actual.width, actual.height),
                        (expected.x, expected.y, expected.width, expected.height),
                        "{display}: descendant {i} after reopen");
                }
            }
        }
    }

    /// ADR-156 R7/G6 — `NodeStyle` 정적 필드 계약 가드.
    ///
    /// `golden.rs::golden_field_contract_guard`(FLEX_FIELD_COUNT assert) 패턴을
    /// 승계하되, 필드 **수**만이 아니라 「선언 O · 소비 X」 축까지 코드로 고정한다.
    ///
    /// 3중 방어:
    /// 1. **전수 구조분해(`..` 금지)** — `NodeStyle` 에 필드를 추가하면 여기서 즉시
    ///    컴파일 RED. 대응: breakdown §1-3 3축 교차표(선언/소비/송신) 갱신 + 소비
    ///    여부 판정 → 미소비면 `UNCONSUMED_NODESTYLE_FIELDS` 등재. 문서 표 단독은
    ///    stale 화하므로(본 ADR 이 발견한 미소비 9필드가 어떤 가드에도 안 걸렸음)
    ///    이 구조분해가 상시성의 근거다.
    /// 2. **산술 계약** — 소비 54 + 미소비 0 = 선언 54 (breakdown §1-3 "선언 = 소비 +
    ///    미소비" 앵커). 필드를 소비 배선하며 allowlist 에서 빼면 CONSUMED_COUNT 도
    ///    함께 갱신해야 통과.
    /// 3. **미소비 allowlist** — `UNCONSUMED_NODESTYLE_FIELDS` 가 §Residual 과 1:1.
    #[test]
    fn nodestyle_field_contract_guard() {
        // (1) 전수 구조분해 — `..` 절대 금지. 필드 추가 시 컴파일 RED.
        //     소비 여부와 무관하게 전 필드를 전부 명시(바인딩은 `_`)해야 통과한다.
        let NodeStyle {
            display: _,
            position: _,
            overflow_x: _,
            overflow_y: _,
            flex_direction: _,
            flex_wrap: _,
            justify_content: _,
            justify_items: _,
            align_items: _,
            align_content: _,
            flex_grow: _,
            flex_shrink: _,
            flex_basis: _,
            align_self: _,
            justify_self: _,
            grid_template_columns: _,
            grid_template_rows: _,
            grid_auto_flow: _,
            grid_auto_columns: _,
            grid_auto_rows: _,
            grid_column_start: _,
            grid_column_end: _,
            grid_row_start: _,
            grid_row_end: _,
            width: _,
            height: _,
            min_width: _,
            min_height: _,
            max_width: _,
            max_height: _,
            margin_top: _,
            margin_right: _,
            margin_bottom: _,
            margin_left: _,
            padding_top: _,
            padding_right: _,
            padding_bottom: _,
            padding_left: _,
            border_top: _,
            border_right: _,
            border_bottom: _,
            border_left: _,
            inset_top: _,
            inset_right: _,
            inset_bottom: _,
            inset_left: _,
            column_gap: _,
            row_gap: _,
            aspect_ratio: _,
            content_min_width: _,
            content_max_width: _,
            content_min_height: _,
            content_height: _,
            vertical_align: _,
            line_height: _,
            leaf_baseline: _,
            strut_baseline: _,
            strut_x_height: _,
            inline_text: _,
        } = NodeStyle::default();

        // (2) 산술 계약 — 소비 + 미소비 = 선언. breakdown §1-3 "49 = 소비 40 + 미소비 9"
        //     가 Phase 2~5 배선으로 "49 = 소비 47 + 미소비 2", 옵션 3-a(2026-07-18)로
        //     "49 = 소비 49 + 미소비 0" 으로 이동했다(justify_self/justify_items 소비 전환:
        //     solve_grid grid_inline_justify). ADR-165 (2026-07-25): 측정 스칼라 2필드
        //     (content_min_width/content_max_width) 추가 — 소비처는 resolve_leaf_intrinsic_width
        //     + write_flex_item off 19 → "51 = 소비 51 + 미소비 0". ADR-923 Phase 2
        //     (2026-09-01): baseline 계약 3필드(vertical_align/line_height/leaf_baseline)
        //     추가 — 소비처는 write_block_item 슬롯 16/17 + 컨테이너 strut(line_height)
        //     + leaf solve baseline (슬롯 18 은 S4 text run 예약 — r8l1 정정) →
        //     "54 = 소비 54 + 미소비 0".
        //     2026-09-26: strut_baseline (컨테이너 strut ascent) +1 — 소비처는 solve_block →
        //     block_layout_with_strut → "57 = 소비 57 + 미소비 0".
        //     2026-11-02: strut_x_height (컨테이너 x-height, middle) +1 → "58 = 소비 58 + 미소비 0".
        //     2026-11-06: inline_text (glyph clusters) +1 — solve_inline → "59 = 소비 59 + 미소비 0".
        const CONSUMED_COUNT: usize = 59;
        assert_eq!(
            CONSUMED_COUNT + UNCONSUMED_NODESTYLE_FIELDS.len(),
            NODESTYLE_FIELD_COUNT,
            "소비({CONSUMED_COUNT}) + 미소비({}) ≠ 선언({NODESTYLE_FIELD_COUNT}) — \
             필드 추가/소비 전환 시 breakdown §1-3 교차표 동반 갱신 (ADR-156 R7)",
            UNCONSUMED_NODESTYLE_FIELDS.len(),
        );

        // (3) 미소비 allowlist — 옵션 3-a 로 justify 2필드 소비 전환 후 **빈 배열**(전부 소비).
        //     신규 미소비 필드가 생기면 여기 + UNCONSUMED_NODESTYLE_FIELDS 동반 등재.
        let empty: [&str; 0] = [];
        assert_eq!(
            UNCONSUMED_NODESTYLE_FIELDS, empty,
            "미소비 필드 변경 — ADR-156 §Residual + breakdown §1-3 동반 갱신",
        );
    }

    /// serde 가 실제로 쓰는 이름 == `NODESTYLE_FIELD_NAMES`.
    ///
    /// 이름 표는 손으로 쓰므로 드리프트할 수 있다. `Serialize` 로 직렬화한 키 집합과
    /// 대조해 표가 serde 계약을 그대로 옮겼는지 기계 확인한다 — 필드를 추가하면서
    /// 표를 안 고치면 여기서 RED. 개수 상수 (`NODESTYLE_FIELD_COUNT`) 도 같이 잡힌다
    /// (ADR-204 Phase 2 가 contentMinHeight 를 더하고 54 를 안 올린 채 지나갔다 —
    /// 산술 단언은 상수끼리만 비교해 그 드리프트를 못 봤다).
    #[test]
    fn nodestyle_serde_names_match_field_table() {
        let value = serde_json::to_value(NodeStyle::default()).expect("직렬화");
        let mut serde_names: Vec<String> = value
            .as_object()
            .expect("NodeStyle 은 객체")
            .keys()
            .cloned()
            .collect();
        serde_names.sort();

        let mut table: Vec<String> = NODESTYLE_FIELD_NAMES.iter().map(|s| s.to_string()).collect();
        table.sort();

        assert_eq!(
            serde_names, table,
            "NODESTYLE_FIELD_NAMES 가 serde 계약명과 다르다 — 필드 추가/개명 시 표 동반 갱신"
        );
        assert_eq!(NODESTYLE_FIELD_NAMES.len(), NODESTYLE_FIELD_COUNT);
    }

    #[test]
    fn collect_unknown_keys_finds_dropped_style_and_node_keys() {
        // `order` 는 TS 가 지금도 보내지만 (`utils.ts` applyCommonEngineStyle) NodeStyle 에
        // 없어 조용히 버려진다. `gap` 은 shorthand — 엔진은 rowGap/columnGap 만 읽는다.
        let json = r#"[{"style":{"width":"10px","gap":"8px","order":2},"children":[],"note":"x"}]"#;
        let found = collect_unknown_keys(json).expect("파싱");
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].0, 0);
        assert_eq!(
            found[0].1,
            vec!["note".to_string(), "style.gap".to_string(), "style.order".to_string()]
        );
    }

    #[test]
    fn collect_unknown_keys_empty_for_clean_payload() {
        let json = r#"[{"style":{"width":"10px","rowGap":"8px"},"children":[]}]"#;
        assert!(collect_unknown_keys(json).expect("파싱").is_empty());
    }

    /// TS 소유 키는 strict 도 통과 — 등재된 것만.
    #[test]
    fn strict_input_allows_ts_owned_keys() {
        let json = r#"[{"style":{"width":"10px","whiteSpace":"nowrap","order":2},"children":[]}]"#;
        // 진단은 여전히 전부 보여준다 (버려지는 사실 자체는 숨기지 않는다).
        let found = collect_unknown_keys(json).expect("파싱");
        assert_eq!(
            found[0].1,
            vec!["style.order".to_string(), "style.whiteSpace".to_string()]
        );

        // strict 는 통과.
        let mut strict = LayoutTree::new();
        strict.set_strict_input(true);
        assert!(strict.build_tree_batch(json).is_ok());
    }

    #[test]
    fn strict_input_rejects_unknown_keys_default_path_accepts() {
        let json = r#"[{"style":{"width":"10px","gap":"8px"},"children":[]}]"#;

        // 기본 경로: 미지 키를 조용히 버리고 성공 (production 계약 — 무변경)
        let mut lenient = LayoutTree::new();
        assert!(!lenient.strict_input());
        assert!(lenient.build_tree_batch(json).is_ok());

        // strict: 같은 payload 가 오류
        let mut strict = LayoutTree::new();
        strict.set_strict_input(true);
        let err = strict.build_tree_batch(json).expect_err("strict 는 실패해야 한다");
        assert!(err.contains("strict 입력"), "{err}");
        assert!(err.contains("style.gap"), "{err}");

        // strict 라도 깨끗한 payload 는 통과
        let clean = r#"[{"style":{"width":"10px","rowGap":"8px"},"children":[]}]"#;
        assert!(strict.build_tree_batch(clean).is_ok());
    }

    /// BatchNodeInput 형식(`{style, children}`)의 leaf 노드 JSON 1개.
    fn style_json(width: &str, height: &str) -> String {
        format!(
            r#"{{"style":{{"width":"{width}","height":"{height}"}},"children":[]}}"#
        )
    }

    // ── handle 관리 ──

    #[test]
    fn create_and_count() {
        let mut tree = LayoutTree::new();
        let a = tree.create_node(NodeStyle::default());
        let b = tree.create_node(NodeStyle::default());
        assert_eq!(a, 0);
        assert_eq!(b, 1);
        assert_eq!(tree.node_count(), 2);
    }

    #[test]
    fn remove_recycles_handle() {
        let mut tree = LayoutTree::new();
        let a = tree.create_node(NodeStyle::default());
        let _b = tree.create_node(NodeStyle::default());
        tree.remove_node(a);
        assert_eq!(tree.node_count(), 1);
        // 재활용: 다음 create 는 해제된 handle a 를 재사용.
        let c = tree.create_node(NodeStyle::default());
        assert_eq!(c, a, "free_list 재활용 실패");
        assert_eq!(tree.node_count(), 2);
    }

    #[test]
    fn remove_invalid_handle_noop() {
        let mut tree = LayoutTree::new();
        tree.remove_node(99); // 범위 밖 — panic 없이 no-op
        assert_eq!(tree.node_count(), 0);
    }

    #[test]
    fn clear_resets() {
        let mut tree = LayoutTree::new();
        tree.create_node(NodeStyle::default());
        tree.create_node(NodeStyle::default());
        tree.clear();
        assert_eq!(tree.node_count(), 0);
        // clear 후 handle 은 0 부터 다시.
        let a = tree.create_node(NodeStyle::default());
        assert_eq!(a, 0);
    }

    // ── build_tree_batch ──

    #[test]
    fn build_flat_leaves() {
        let mut tree = LayoutTree::new();
        let json = format!(
            "[{}, {}]",
            style_json("100px", "50px"),
            style_json("200px", "80px")
        );
        let handles = tree.build_tree_batch(&json).unwrap();
        assert_eq!(handles.len(), 2);
        assert_eq!(tree.node_count(), 2);
    }

    #[test]
    fn build_parent_with_children_postorder() {
        let mut tree = LayoutTree::new();
        // post-order: 자식 2개 먼저, 부모 마지막. 부모 children=[0,1].
        let json = r#"[{"style":{"width":"10px"},"children":[]},{"style":{"width":"20px"},"children":[]},{"style":{"width":"100px"},"children":[0,1]}]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        assert_eq!(handles.len(), 3);
        // 부모(마지막)의 children 이 앞선 handle 로 치환됐는지.
        let root = handles[2];
        let node = tree.get(root).unwrap();
        assert_eq!(node.children, vec![handles[0], handles[1]]);
    }

    #[test]
    fn build_parse_error() {
        let mut tree = LayoutTree::new();
        let err = tree.build_tree_batch("not json").unwrap_err();
        assert!(err.contains("parse error"), "err={err}");
    }

    #[test]
    fn build_child_index_out_of_range() {
        let mut tree = LayoutTree::new();
        // 노드 0 이 자식 [5] 참조 — post-order 위반(자식이 자기 이후).
        let json = r#"[{"style":{},"children":[5]}]"#;
        let err = tree.build_tree_batch(json).unwrap_err();
        assert!(err.contains("out of range"), "err={err}");
    }

    #[test]
    fn build_forward_reference_rejected() {
        let mut tree = LayoutTree::new();
        // 노드 0 이 자식 [1] 참조 — 1 은 아직 미처리(자기 이후) → 거부.
        let json = r#"[{"style":{},"children":[1]},{"style":{},"children":[]}]"#;
        let err = tree.build_tree_batch(json).unwrap_err();
        assert!(err.contains("out of range"), "err={err}");
    }

    #[test]
    fn flex_column_parent_single_line_child_no_height_explosion() {
        // body(flex column, height 764) > group(flex row, alignItems center, height 미지정)
        //   > 버튼(width 60, height 30).
        // 버그: group 이 align-content stretch 로 764 근처까지 팽창(ToggleButtonGroup 397).
        // 기대: group height = 자식 30.
        let mut tree = LayoutTree::new();
        // post-order: [버튼(0), group(1, children[0]), body(2, children[1])]
        let json = r#"[
            {"style":{"width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"column","height":"764px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let body = handles[2];
        let group = handles[1];
        tree.compute_layout(body, 1200.0, 764.0);
        let gh = tree.get(group).unwrap().layout.height;
        assert!((gh - 30.0).abs() < 0.5, "group height={} (expect 30, not ~764/397)", gh);
    }

    // ── compute_layout (단위 1: leaf-only 자기 크기) ──

    #[test]
    fn compute_leaf_explicit_px() {
        let mut tree = LayoutTree::new();
        let json = format!("[{}]", style_json("120px", "40px"));
        let handles = tree.build_tree_batch(&json).unwrap();
        tree.compute_layout(handles[0], 400.0, 300.0);
        let l = tree.get_layout(handles[0]);
        assert_eq!(l.width, 120.0);
        assert_eq!(l.height, 40.0);
        assert_eq!(l.x, 0.0);
        assert_eq!(l.y, 0.0);
    }

    /// vw/vh 는 `set_viewport` 로 넘긴 page 크기 기준 — 미설정 시 1920×1080 (style.rs 기본값).
    /// viewport 만 바뀌어도 (avail 동일) 증분 skip 이 무효화되어 재계산된다.
    #[test]
    fn compute_leaf_viewport_units_follow_set_viewport() {
        let mut tree = LayoutTree::new();
        let json = format!("[{}]", style_json("50vw", "25vh"));
        let handles = tree.build_tree_batch(&json).unwrap();
        tree.compute_layout(handles[0], 400.0, 300.0);
        let l = tree.get_layout(handles[0]);
        assert_eq!((l.width, l.height), (960.0, 270.0));

        tree.set_viewport(390.0, 844.0);
        tree.compute_layout(handles[0], 400.0, 300.0);
        let l = tree.get_layout(handles[0]);
        assert_eq!((l.width, l.height), (195.0, 211.0));
    }

    #[test]
    fn compute_leaf_percent() {
        let mut tree = LayoutTree::new();
        let json = format!("[{}]", style_json("50%", "25%"));
        let handles = tree.build_tree_batch(&json).unwrap();
        tree.compute_layout(handles[0], 400.0, 200.0);
        let l = tree.get_layout(handles[0]);
        assert_eq!(l.width, 200.0, "50% of 400");
        assert_eq!(l.height, 50.0, "25% of 200");
    }

    #[test]
    fn compute_leaf_auto_root_fills_width_zero_height() {
        let mut tree = LayoutTree::new();
        // E5(ADR-156 P5): block-level **root** 는 auto width 를 availW 로 fill 한다(CSS §10.3.3).
        //   auto height 는 content(leaf=0) + pad_border(0) = 0. (중첩 leaf 는 부모가 stretch —
        //   root 만 fixup_root_self_size 가 직접 채운다.)
        let json = r#"[{"style":{"width":"auto"},"children":[]}]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[0], 400.0, 300.0);
        let l = tree.get_layout(handles[0]);
        assert_eq!(l.width, 400.0, "block-level root auto width → availW fill");
        assert_eq!(l.height, 0.0, "auto height, leaf content 0");
    }

    // ── E5 root 자기 크기 결함군 / E4 margin auto / E15 aspect-ratio (ADR-156 Phase 5) ──

    /// E5: root auto height = content + pad_border, auto width = availW fill.
    #[test]
    fn e5_root_auto_height_adds_padding_and_fills_width() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","width":"100px","height":"20px"},"children":[]},
            {"style":{"display":"block","paddingTop":"10px","paddingRight":"10px","paddingBottom":"10px","paddingLeft":"10px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, -1.0);
        let r = tree.get_layout(handles[1]);
        assert_eq!(r.width, 300.0, "auto width → availW fill");
        assert_eq!(r.height, 40.0, "content 20 + padding 20");
    }

    /// E5: 무폭 flex root 가 availW 를 채운다 (block-level 컨테이너).
    #[test]
    fn e5_root_nowidth_flex_fills_available_width() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"40px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 200.0, -1.0);
        assert_eq!(tree.get_layout(handles[1]).width, 200.0, "flex root fills availW");
    }

    /// E5: root auto height 자기 min/max clamp.
    #[test]
    fn e5_root_auto_height_min_max_clamp() {
        let mut up = LayoutTree::new();
        let json_min = r#"[
            {"style":{"display":"block","width":"100px","height":"30px"},"children":[]},
            {"style":{"display":"block","minHeight":"80px"},"children":[0]}
        ]"#;
        let h = up.build_tree_batch(json_min).unwrap();
        up.compute_layout(h[1], 300.0, -1.0);
        assert_eq!(up.get_layout(h[1]).height, 80.0, "minHeight clamp up");

        let mut down = LayoutTree::new();
        let json_max = r#"[
            {"style":{"display":"block","width":"100px","height":"100px"},"children":[]},
            {"style":{"display":"block","maxHeight":"50px"},"children":[0]}
        ]"#;
        let h2 = down.build_tree_batch(json_max).unwrap();
        down.compute_layout(h2[1], 300.0, -1.0);
        assert_eq!(down.get_layout(h2[1]).height, 50.0, "maxHeight clamp down");
    }

    /// E4: block 자식 가로 margin:auto → 중앙 정렬.
    #[test]
    fn e4_block_margin_auto_centers() {
        let mut tree = LayoutTree::new();
        // mid(width 200) > k(width 80, marginLeft/Right auto) → k.x = (200-80)/2 = 60.
        let json = r#"[
            {"style":{"display":"block","width":"80px","height":"20px","marginLeft":"auto","marginRight":"auto"},"children":[]},
            {"style":{"display":"block","width":"200px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, -1.0);
        assert_eq!(tree.get_layout(handles[0]).x, 60.0, "margin auto 중앙");
    }

    /// E4: flex row 자식 marginLeft:auto → 잉여 공간 흡수(우측으로 밀림).
    #[test]
    fn e4_flex_margin_auto_pushes_end() {
        let mut tree = LayoutTree::new();
        // flex row(width 200) > k(width 40, marginLeft auto) → k.x = 200 - 40 = 160.
        let json = r#"[
            {"style":{"width":"40px","height":"20px","marginLeft":"auto"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"200px","height":"50px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, -1.0);
        assert_eq!(tree.get_layout(handles[0]).x, 160.0, "auto margin free space 흡수");
    }

    /// reverse 축의 margin start/end 역할 — 반사는 **위치만** 뒤집는다.
    ///
    /// `row-reverse` 의 main-start 는 오른쪽이므로 main-start margin = physical
    /// margin-right 다. 물리 margin 을 그대로 커널에 넘기면 margin 이 반사 후 반대편에
    /// 남는다 (Chrome 실측 260 vs 구 엔진 240 — 정확히 margin 만큼). auto 무관하게
    /// **고정 margin 에서도** 재현되는 별개 결함이라 여기서 함께 잠근다.
    #[test]
    fn reverse_axis_swaps_margin_start_end() {
        // row-reverse(width 300) > k0(40, marginLeft 20) + k1(40).
        // CSS: 아이템은 오른쪽부터 — k0 은 오른쪽 끝 260, marginLeft 20 은 k0 의 왼쪽에
        //      들어가 k1 을 200 으로 민다.
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"40px","height":"20px","marginLeft":"20px"},"children":[]},
            {"style":{"width":"40px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row-reverse","width":"300px","height":"50px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, -1.0);
        assert_eq!(tree.get_layout(handles[0]).x, 260.0, "row-reverse: margin-left 는 main-end");
        assert_eq!(tree.get_layout(handles[1]).x, 200.0, "형제는 margin 만큼 더 밀린다");

        // column-reverse 동형 (세로 쌍 top↔bottom).
        let mut col = LayoutTree::new();
        let json_col = r#"[
            {"style":{"width":"40px","height":"40px","marginTop":"20px"},"children":[]},
            {"style":{"width":"40px","height":"40px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column-reverse","width":"300px","height":"200px"},"children":[0,1]}
        ]"#;
        let h_col = col.build_tree_batch(json_col).unwrap();
        col.compute_layout(h_col[2], 400.0, -1.0);
        assert_eq!(col.get_layout(h_col[0]).y, 160.0, "column-reverse: margin-top 은 main-end");
    }

    #[test]
    fn intrinsic_ratio_transfers_min_height_and_respects_explicit_limits() {
        for display in ["flex", "block", "grid"] {
            for (extra, width, height) in [
                ("", 32.0, 32.0),
                (r#", "minWidth":"0px""#, 32.0, 32.0),
                (r#", "overflowX":"hidden", "overflowY":"hidden""#, 32.0, 32.0),
                (r#", "maxWidth":"20px""#, 20.0, 32.0),
                (r#", "width":"10px""#, 10.0, 32.0),
                (r#", "height":"48px""#, 48.0, 48.0),
                (r#", "paddingLeft":"5px", "paddingRight":"5px", "borderWidth":"1px""#, 32.0, 32.0),
            ] {
                let json = format!(r#"[
                    {{"style":{{"width":"18px","height":"18px","flexShrink":0}},"children":[]}},
                    {{"style":{{"display":"flex","width":"fit-content","height":"fit-content","minHeight":"32px","aspectRatio":1,"alignItems":"center","justifyContent":"center"}},"children":[0]}},
                    {{"style":{{"display":"flex","width":"300px","alignItems":"center"}},"children":[1]}}
                ]"#);
                let mut value: serde_json::Value = serde_json::from_str(&json).unwrap();
                value[1]["style"]["display"] = serde_json::json!(display);
                let overrides: serde_json::Value = serde_json::from_str(&format!("{{{}}}", extra.trim_start_matches(", "))).unwrap();
                value[1]["style"].as_object_mut().unwrap().extend(overrides.as_object().unwrap().clone());
                let mut tree = LayoutTree::new();
                let handles = tree.build_tree_batch(&value.to_string()).unwrap();
                tree.compute_layout(handles[2], 300.0, -1.0);
                let actual = tree.get_layout(handles[1]);
                assert_eq!((actual.width, actual.height), (width, height), "{extra}");
                if display == "flex" {
                    assert_eq!(tree.get_layout(handles[0]).x, (width - 18.0) / 2.0, "centered child: {extra}");
                }
            }
        }
    }


    /// E15: aspect-ratio — 한 축 명시 + ratio 로 다른 축 파생.
    #[test]
    fn e15_aspect_ratio_derives_missing_axis() {
        let mut w2h = LayoutTree::new();
        // width 100 + ratio 2 → height 50.
        let json_w = r#"[
            {"style":{"display":"block","width":"100px","aspectRatio":2},"children":[]},
            {"style":{"display":"block","width":"300px","height":"600px"},"children":[0]}
        ]"#;
        let h = w2h.build_tree_batch(json_w).unwrap();
        w2h.compute_layout(h[1], 300.0, -1.0);
        assert_eq!(w2h.get_layout(h[0]).height, 50.0, "width 100 / ratio 2 = 50");

        let mut h2w = LayoutTree::new();
        // height 60 + ratio 3 → width 180 (부모가 stretch 하지 않아야 — write_block_item definite).
        let json_h = r#"[
            {"style":{"display":"block","height":"60px","aspectRatio":3},"children":[]},
            {"style":{"display":"block","width":"300px","height":"600px"},"children":[0]}
        ]"#;
        let h2 = h2w.build_tree_batch(json_h).unwrap();
        h2w.compute_layout(h2[1], 300.0, -1.0);
        assert_eq!(h2w.get_layout(h2[0]).width, 180.0, "height 60 * ratio 3 = 180 (no stretch)");
    }

    /// Taffy 대조 B6 (2026-09-07, Chrome 실측 300×150): 자식 없는 block leaf 도 stretch 폭에서
    /// aspect-ratio 로 높이를 파생한다 (CSS-SIZING-4 §6.1). 종전엔 군집 F 분기가
    /// `!children.is_empty()` 로 leaf 를 배제해 높이 0.
    #[test]
    fn aspect_ratio_block_leaf_auto_width_derives_height_from_stretch() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","aspectRatio":2},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, -1.0);
        let leaf = tree.get_layout(h[0]);
        assert_eq!(leaf.width, 300.0, "block-level stretch");
        assert_eq!(leaf.height, 150.0, "300 / ratio 2 (Chrome 150)");
        assert_eq!(tree.get_layout(h[1]).height, 150.0, "부모 auto 높이 = leaf 높이");

        // max-width 가 stretch 폭을 먼저 clamp 하고 그 값이 전송 입력이다.
        let mut t2 = LayoutTree::new();
        let json2 = r#"[
            {"style":{"display":"block","aspectRatio":2,"maxWidth":"100px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0]}
        ]"#;
        let h2 = t2.build_tree_batch(json2).unwrap();
        t2.compute_layout(h2[1], 300.0, -1.0);
        let l2 = t2.get_layout(h2[0]);
        assert_eq!(l2.width, 100.0, "stretch 300 → max 100");
        assert_eq!(l2.height, 50.0, "100 / 2");
    }

    // ── ADR-224 Ratio 엔진 경계 (2026-09-18, Chrome 실측 = Preview DOM rect) ──
    //
    // 재현 fixture 는 실제 Builder Button 의 최종 엔진 입력 (padding 4/12 · border 1 · contentHeight 20
    // · contentMin/MaxWidth 43 · minWidth 68) 그대로다. Chrome: `width:200px + ratio 2` → 200×100
    // (border-box 전송 — box-sizing border-box), `Width Fill1/Fill2 + ratio 2` → 308.664×154.328 ·
    // 591.336×295.664. 종전 엔진 110 (leaf 가 border-box 전송값을 content 로 보고 → padding 이중) ·
    // 30 (flex 커널이 aspect 를 모른다 → grow 뒤 cross 미파생).

    const BUTTON_BOX: &str = r#""paddingTop":"4px","paddingRight":"12px","paddingBottom":"4px","paddingLeft":"12px","borderTop":"1px","borderRight":"1px","borderBottom":"1px","borderLeft":"1px","minWidth":"68px","contentHeight":20,"contentMinWidth":43,"contentMaxWidth":43"#;

    #[test]
    fn ratio_leaf_fixed_width_in_flex_row_transfers_border_box() {
        let json = format!(
            r#"[
            {{"style":{{"display":"inline-flex","width":"200px","height":"auto","alignSelf":"start","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"row","width":"900px","height":"240px"}},"children":[0]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&json, 1, 900.0, 240.0);
        let l = t.get_layout(h[0]);
        assert_eq!(l.width, 200.0);
        assert_eq!(l.height, 100.0, "200 / 2 border-box (Chrome 100, 종전 110)");
    }

    #[test]
    fn ratio_leaf_fill_in_flex_row_derives_cross_from_used_main() {
        let json = format!(
            r#"[
            {{"style":{{"display":"inline-flex","flexGrow":1,"flexShrink":1,"flexBasis":"0px","height":"auto","alignSelf":"start","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"inline-flex","flexGrow":2,"flexShrink":1,"flexBasis":"0px","height":"auto","alignSelf":"start","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"row","width":"900px","height":"240px"}},"children":[0,1]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&json, 2, 900.0, 240.0);
        let a = t.get_layout(h[0]);
        let b = t.get_layout(h[1]);
        assert!((a.width - 308.6667).abs() < 0.01, "fill1 폭 {}", a.width);
        assert!((b.width - 591.3333).abs() < 0.01, "fill2 폭 {}", b.width);
        assert!((a.height - a.width / 2.0).abs() < 0.01, "fill1 높이 = 폭/2 (Chrome 154.328) got {}", a.height);
        assert!((b.height - b.width / 2.0).abs() < 0.01, "fill2 높이 = 폭/2 (Chrome 295.664) got {}", b.height);
    }

    /// stretch 는 ratio 를 이긴다 (§9.4 step 11 — computed cross auto + align stretch → 라인 cross).
    #[test]
    fn ratio_leaf_fill_in_flex_row_stretch_beats_ratio() {
        let json = format!(
            r#"[
            {{"style":{{"display":"inline-flex","flexGrow":1,"flexBasis":"0px","height":"auto","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"row","width":"900px","height":"240px"}},"children":[0]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&json, 1, 900.0, 240.0);
        assert_eq!(t.get_layout(h[0]).height, 240.0, "stretch");
    }

    /// column: main=height 가 grow 로 확정되면 cross=width 가 ratio 로 파생된다 (h→w).
    #[test]
    fn ratio_leaf_height_fill_in_flex_column_derives_width() {
        let json = format!(
            r#"[
            {{"style":{{"display":"inline-flex","flexGrow":1,"flexBasis":"0px","width":"auto","alignSelf":"start","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"column","width":"900px","height":"240px"}},"children":[0]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&json, 1, 900.0, 240.0);
        let l = t.get_layout(h[0]);
        assert_eq!(l.height, 240.0);
        assert_eq!(l.width, 480.0, "240 * 2 border-box");
    }

    /// column: cross(width) 가 catalog 기본 `fit-content` 여도 ratio 종속 축이면 전송값이 fit-content 다
    /// (CSS-SIZING-4 §5.1 — Chrome `Height Fill 2/1 + ratio 2` Button → 313.344×156.672).
    #[test]
    fn ratio_leaf_fit_content_cross_in_flex_column_transfers_from_main() {
        let json = format!(
            r#"[
            {{"style":{{"display":"inline-flex","flexGrow":2,"flexBasis":"0px","width":"fit-content","alignSelf":"start","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"inline-flex","flexGrow":1,"flexBasis":"0px","width":"fit-content","alignSelf":"start","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"column","width":"900px","height":"240px"}},"children":[0,1]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&json, 2, 900.0, 240.0);
        let a = t.get_layout(h[0]);
        let b = t.get_layout(h[1]);
        assert!((a.width - a.height * 2.0).abs() < 0.01, "fill2 폭 = 높이×2 got {}×{}", a.width, a.height);
        assert!((b.width - b.height * 2.0).abs() < 0.01, "fill1 폭 = 높이×2 got {}×{}", b.width, b.height);
        assert!((a.height + b.height - 240.0).abs() < 0.01);
    }

    /// §9.2.3 B + §9.8 — stretch 로 definite 해진 cross 에서 basis 전송 (Chrome `column 900×240` 안
    /// `Width Fill (stretch) + ratio 2` → 900×450, `row` 안 Button + ratio 2 (grow 없음) → 480×240).
    #[test]
    fn ratio_leaf_stretched_cross_transfers_basis() {
        let col = format!(
            r#"[
            {{"style":{{"display":"inline-flex","width":"auto","alignSelf":"stretch","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"column","width":"900px","height":"240px"}},"children":[0]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&col, 1, 900.0, 240.0);
        let l = t.get_layout(h[0]);
        assert_eq!(l.width, 900.0, "stretch");
        assert_eq!(l.height, 450.0, "900 / 2 (Chrome 450 — 컨테이너 240 을 넘친다)");

        let row = format!(
            r#"[
            {{"style":{{"display":"inline-flex","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"row","width":"900px","height":"240px"}},"children":[0]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&row, 1, 900.0, 240.0);
        let l = t.get_layout(h[0]);
        assert_eq!(l.height, 240.0, "stretch");
        assert_eq!(l.width, 480.0, "240 * 2");
    }

    /// column 양축 auto (§9.2.3 E) — inline 축 fit-content 폭 (43+26=69, min 68) 을 먼저 정하고 높이 파생
    /// (Chrome 68×34). row 는 main 이 inline 이라 폭 content → 높이 파생 (같은 68/69 × 34/34.5).
    #[test]
    fn ratio_leaf_both_auto_in_flex_column_and_row_derive_from_inline_axis() {
        for dir in ["column", "row"] {
            let json = format!(
                r#"[
                {{"style":{{"display":"inline-flex","width":"fit-content","alignSelf":"start","aspectRatio":2,{b}}},"children":[]}},
                {{"style":{{"display":"flex","flexDirection":"{dir}","width":"900px","height":"240px"}},"children":[0]}}
            ]"#,
                b = BUTTON_BOX,
                dir = dir
            );
            let (t, h) = solve(&json, 1, 900.0, 240.0);
            let l = t.get_layout(h[0]);
            assert_eq!(l.width, 69.0, "{dir}: fit-content 폭 43+26");
            assert_eq!(l.height, 34.5, "{dir}: 69 / 2 (Chrome 68×34)");
        }
    }

    /// ADR-224 §6.1 Flow→Absolute live (2026-09-18): absolute leaf 의 auto 축은 leaf 가 **content-box**
    /// 로 보고하므로 (박스 계약 — `contentHeight` 스칼라 20 / `contentMinWidth` 43) abs 배치가 pad/border
    /// 를 더해야 한다. 종전 "leaf 반환은 이미 border-box" 가정으로 Button 높이 20 (Chrome 30), 폭도
    /// 43+pad 가 아닌 43 이 될 수 있었다 (min-width 68 이 가렸다).
    #[test]
    fn absolute_leaf_auto_axes_are_border_box() {
        let json = format!(
            r#"[
            {{"style":{{"display":"inline-flex","position":"absolute","left":"0px","top":"0px",{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"row","width":"900px","height":"240px"}},"children":[0]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&json, 1, 900.0, 240.0);
        let l = t.get_layout(h[0]);
        assert_eq!(l.height, 30.0, "20 + pad 8 + border 2 (Chrome 30, 종전 20)");
        assert_eq!(l.width, 69.0, "43 + 24 + 2 (min 68 보다 크다)");

        // 명시 폭 + Fill 이 굳은 형태 (Flow→Absolute 결과) — 명시축은 그대로, auto 축만 보정.
        let json2 = format!(
            r#"[
            {{"style":{{"display":"inline-flex","position":"absolute","left":"0px","top":"0px","width":"591.33px",{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"row","width":"900px","height":"240px"}},"children":[0]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t2, h2) = solve(&json2, 1, 900.0, 240.0);
        let l2 = t2.get_layout(h2[0]);
        assert!((l2.width - 591.33).abs() < 0.01);
        assert_eq!(l2.height, 30.0);
    }

    /// §9.2.3 B — definite cross + ratio + basis content → flex base size 는 cross 에서 전송.
    #[test]
    fn ratio_leaf_definite_cross_in_flex_row_transfers_main() {
        let json = format!(
            r#"[
            {{"style":{{"display":"inline-flex","height":"100px","alignSelf":"start","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"flex","flexDirection":"row","width":"900px","height":"240px"}},"children":[0]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&json, 1, 900.0, 240.0);
        let l = t.get_layout(h[0]);
        assert_eq!(l.height, 100.0);
        assert_eq!(l.width, 200.0, "100 * 2 border-box (종전 content 43+24)");
    }

    /// block 부모 — padding 있는 leaf 의 w→h 전송도 border-box 한 번 (종전 100 + pad 10).
    #[test]
    fn ratio_padded_leaf_in_block_transfers_border_box() {
        let json = format!(
            r#"[
            {{"style":{{"display":"block","width":"200px","aspectRatio":2,{b}}},"children":[]}},
            {{"style":{{"display":"block","width":"900px"}},"children":[0]}}
        ]"#,
            b = BUTTON_BOX
        );
        let (t, h) = solve(&json, 1, 900.0, -1.0);
        assert_eq!(t.get_layout(h[0]).height, 100.0, "200 / 2 (Chrome 100)");
        assert_eq!(t.get_layout(h[1]).height, 100.0, "부모 auto 높이");
    }

    // ── ADR-206 Phase 1: 늘어난 크기는 definite 다 (Chrome 실측 2026-09-07) ──

    /// 2026-11-15 (S2 toggle label wrap) — a column flex item with `align-self: flex-start` is
    /// fit-content in the cross axis (CSS: min(max-content, max(min-content, available))): a row
    /// (indicator 16 + gap 10 + text 66..272) in a 204-wide column is 204, its text 178 (Chrome the same).
    #[test]
    fn column_flex_start_item_cross_size_is_fit_content_and_lays_children_at_it() {
        for (root_display, item_display) in [("flex", "inline-flex"), ("inline-flex", "inline-flex"), ("flex", "flex")] {
            let (t, h) = solve(
                &format!(
                    r#"[
                {{"style":{{"display":"block","width":"auto","contentMinWidth":66.0,"contentMaxWidth":272.0,"contentHeight":18.0}},"children":[]}},
                {{"style":{{"width":"16px","height":"16px","flexShrink":0}},"children":[]}},
                {{"style":{{"display":"{item_display}","alignItems":"flex-start","columnGap":"10px","rowGap":"10px"}},"children":[1,0]}},
                {{"style":{{"display":"{root_display}","flexDirection":"column","alignItems":"flex-start"}},"children":[2]}},
                {{"style":{{"display":"flex","flexDirection":"column","width":"204px"}},"children":[3]}}
            ]"#
                ),
                4, 204.0, -1.0,
            );
            assert_eq!(t.get_layout(h[3]).width, 204.0, "{root_display}/{item_display} — the field");
            assert_eq!(t.get_layout(h[2]).width, 204.0, "{root_display}/{item_display} — the row (fit-content)");
            assert_eq!(t.get_layout(h[0]).width, 178.0, "{root_display}/{item_display} — the text shrinks");
        }
    }

    fn solve(json: &str, root: usize, w: f32, h: f32) -> (LayoutTree, Vec<usize>) {
        let mut tree = LayoutTree::new();
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[root], w, h);
        (tree, handles)
    }

    /// ⑨ (Taffy #1018) — padding 있는 텍스트 leaf (스칼라 공급) 의 auto 폭: flex row 에서
    /// border-box = content + padding **한 번** (Chrome 94.4 / 구 엔진 107 — pipeline 실측).
    #[test]
    fn padded_scalar_leaf_in_flex_row_is_content_plus_padding_once() {
        let (t, h) = solve(
            r#"[
            {"style":{"width":"auto","height":"20px","paddingLeft":"12px","paddingRight":"8px","contentMinWidth":40,"contentMaxWidth":80},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px"},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).width, 100.0, "80 + 12 + 8 (구 엔진 120)");
    }

    /// 대조 — padding 있는 **컨테이너** (auto 폭) 도 flex row 에서 content + padding 한 번.
    #[test]
    fn padded_auto_container_in_flex_row_is_content_plus_padding_once() {
        let (t, h) = solve(
            r#"[
            {"style":{"width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","paddingLeft":"10px","paddingRight":"10px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).width, 70.0, "50 + 10 + 10");
    }

    /// A grid whose content is shorter than its `min-height` is re-solved at the clamped size; with
    /// padding its border-box is still the min-height (Chrome 32 — content 18, padding 7 + 7), also
    /// when the content height arrives after the first solve (the TS text rewrap).
    #[test]
    fn grid_min_height_clamp_returns_content_box_with_padding() {
        let (t, h) = solve(
            r#"[
            {"style":{"display":"block","width":"fit-content","height":"fit-content","contentHeight":18,"contentMinWidth":40,"contentMaxWidth":40},"children":[]},
            {"style":{"display":"grid","minHeight":"32px","paddingTop":"7px","paddingBottom":"7px"},"children":[0]},
            {"style":{"display":"block","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 32.0, "grid min-height 32 (border-box) — content 18 + 14");
        // Incremental: the text height arrives after the first solve (TS rewrap).
        let (mut t, h) = solve(
            r#"[
            {"style":{"display":"block","width":"fit-content","height":"fit-content","contentMinWidth":40,"contentMaxWidth":40},"children":[]},
            {"style":{"display":"grid","minHeight":"32px","paddingTop":"7px","paddingBottom":"7px"},"children":[0]},
            {"style":{"display":"block","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        let first = t.get_layout(h[1]).height;
        let mut style = NodeStyle::clone(&t.get(h[0]).unwrap().style);
        style.content_height = Some(18.0);
        t.update_style(h[0], style);
        t.compute_layout(h[2], 400.0, -1.0);
        assert_eq!((first, t.get_layout(h[1]).height), (32.0, 32.0), "incremental");
        // Two rows (a label over its description) whose heights arrive after the first solve.
        let (mut t, h) = solve(
            r#"[
            {"style":{"display":"block","width":"fit-content","height":"fit-content","gridColumnStart":"1","gridRowStart":"1","contentMinWidth":40,"contentMaxWidth":40},"children":[]},
            {"style":{"display":"block","width":"fit-content","height":"fit-content","gridColumnStart":"1","gridRowStart":"2","contentMinWidth":40,"contentMaxWidth":40},"children":[]},
            {"style":{"display":"grid","alignItems":"center","rowGap":"1px","gridTemplateColumns":["minmax(0, 1fr)"],"minHeight":"32px","paddingTop":"7px","paddingBottom":"7px"},"children":[0,1]},
            {"style":{"display":"block","width":"400px"},"children":[2]}
        ]"#,
            3, 400.0, -1.0,
        );
        for (i, ch) in [(0usize, 18.0f32), (1, 16.0)] {
            let mut style = NodeStyle::clone(&t.get(h[i]).unwrap().style);
            style.content_height = Some(ch);
            t.update_style(h[i], style);
        }
        t.compute_layout(h[3], 400.0, -1.0);
        assert_eq!(
            (t.get_layout(h[0]).height, t.get_layout(h[1]).height, t.get_layout(h[2]).height),
            (18.0, 16.0, 49.0),
            "two rows after the text heights arrive"
        );
    }

    /// grid `auto` 트랙 기여 — padded leaf 와 padded 컨테이너 모두 border-box (+ margin) 기여.
    #[test]
    fn grid_auto_track_contribution_is_border_box_for_leaf_and_container() {
        let (t, h) = solve(
            r#"[
            {"style":{"width":"auto","height":"20px","paddingLeft":"12px","paddingRight":"8px","contentMinWidth":40,"contentMaxWidth":80},"children":[]},
            {"style":{"display":"grid","gridTemplateColumns":["auto","1fr"],"width":"400px"},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).width, 100.0, "leaf: auto 트랙 = 80 + 20");
        let (t, h) = solve(
            r#"[
            {"style":{"width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","paddingLeft":"10px","paddingRight":"10px"},"children":[0]},
            {"style":{"display":"grid","gridTemplateColumns":["auto","1fr"],"width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).width, 70.0, "컨테이너: auto 트랙 = 50 + 20");
    }

    /// grid `justify-items: start` — auto 폭 자식의 배치 폭도 border-box (leaf · 컨테이너).
    #[test]
    fn grid_justify_start_uses_border_box_for_auto_width_leaf_and_container() {
        let (t, h) = solve(
            r#"[
            {"style":{"width":"auto","height":"20px","paddingLeft":"12px","paddingRight":"8px","contentMinWidth":40,"contentMaxWidth":80},"children":[]},
            {"style":{"display":"grid","gridTemplateColumns":["300px"],"justifyItems":"start","width":"400px"},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).width, 100.0, "leaf 80 + 20");
        let (t, h) = solve(
            r#"[
            {"style":{"width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","paddingLeft":"10px","paddingRight":"10px"},"children":[0]},
            {"style":{"display":"grid","gridTemplateColumns":["300px"],"justifyItems":"start","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).width, 70.0, "컨테이너 50 + 20");
    }

    /// 세로 축 대조 — grid auto 행 안 padded 컨테이너 (auto 높이) 의 행 높이 · align start 배치.
    #[test]
    fn grid_auto_row_padded_container_block_axis() {
        let (t, h) = solve(
            r#"[
            {"style":{"width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","paddingTop":"10px","paddingBottom":"10px"},"children":[0]},
            {"style":{"display":"grid","gridTemplateColumns":["100px"],"width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 40.0, "auto 행 = 20 + 20");
        assert_eq!(t.get_layout(h[2]).height, 40.0, "grid 높이 = 행");
        let (t, h) = solve(
            r#"[
            {"style":{"width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","paddingTop":"10px","paddingBottom":"10px"},"children":[0]},
            {"style":{"display":"grid","gridTemplateColumns":["100px"],"gridTemplateRows":["100px"],"alignItems":"start","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 40.0, "align start 배치 높이 = border-box 40");
    }

    /// waterfall (`grid-template-rows: masonry`) — 가장 짧은 열 아래로 쌓이고, 컨테이너는 가장
    /// 긴 열 (RAC `WaterfallLayout` · S2 CardView `layout="waterfall"`).
    #[test]
    fn grid_masonry_rows_stack_items_under_the_shortest_column() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"100px"},"children":[]},
            {"style":{"height":"40px"},"children":[]},
            {"style":{"height":"30px"},"children":[]},
            {"style":{"height":"50px","marginTop":"5px"},"children":[]},
            {"style":{"display":"grid","gridTemplateColumns":["1fr","1fr"],"gridTemplateRows":["masonry"],"rowGap":"10px","columnGap":"10px","paddingTop":"4px","width":"210px"},"children":[0,1,2,3]}
        ]"#,
            4, 400.0, -1.0,
        );
        let at = |i: usize| {
            let l = t.get_layout(h[i]);
            (l.x, l.y, l.width, l.height)
        };
        assert_eq!(at(0), (0.0, 4.0, 100.0, 100.0), "1번 → 왼쪽 열");
        assert_eq!(at(1), (110.0, 4.0, 100.0, 40.0), "2번 → 오른쪽 열");
        assert_eq!(at(2), (110.0, 54.0, 100.0, 30.0), "3번 → 짧은 오른쪽 (40 + gap 10)");
        assert_eq!(at(3), (110.0, 99.0, 100.0, 50.0), "4번 → 오른쪽 (90 < 110) · 자기 margin 5");
        // 왼쪽 100 · 오른쪽 40+10+30+10+5+50 = 145 → content 145, + padding 4
        assert_eq!(t.get_layout(h[4]).height, 149.0, "컨테이너 = 가장 긴 열 + padding");
    }

    /// 열 폭이 다르면 두 번째 트랙 pass 가 자식을 실제 열 폭으로 다시 푼다 (높이 = 그 폭에서).
    #[test]
    fn grid_masonry_rows_unequal_columns_resolve_at_the_lane_width() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"100px"},"children":[]},
            {"style":{"height":"20px"},"children":[]},
            {"style":{"height":"20px"},"children":[]},
            {"style":{"display":"grid","gridTemplateColumns":["60px","140px"],"gridTemplateRows":["masonry"],"width":"200px"},"children":[0,1,2]}
        ]"#,
            3, 400.0, -1.0,
        );
        let l2 = t.get_layout(h[2]);
        assert_eq!((l2.x, l2.y, l2.width), (60.0, 20.0, 140.0), "3번 → 오른쪽 열 폭 140");
        assert_eq!(t.get_layout(h[3]).height, 100.0);
    }

    #[test]
    fn grid_auto_row_intrinsic_height_includes_padding_and_border() {
        for height in ["fit-content", "min-content", "max-content"] {
            let (t, h) = solve(
                &format!(r#"[
                    {{"style":{{"width":"40px","contentHeight":20,"alignSelf":"center","gridColumnStart":"1"}},"children":[]}},
                    {{"style":{{"contentHeight":20}},"children":[]}},
                    {{"style":{{"display":"inline-flex","height":"{height}","paddingTop":"4px","paddingBottom":"4px","borderTop":"1px","borderBottom":"1px","gridColumnStart":"2"}},"children":[1]}},
                    {{"style":{{"display":"grid","gridTemplateColumns":["auto","1fr"],"alignItems":"start","width":"400px"}},"children":[0,2]}}
                ]"#),
                3, 400.0, -1.0,
            );
            assert_eq!(t.get_layout(h[2]).height, 30.0, "{height}: trigger border box");
            assert_eq!(t.get_layout(h[3]).height, 30.0, "{height}: row contains the trigger");
            assert_eq!(t.get_layout(h[0]).y, 5.0, "{height}: label centered in the row");
        }
    }

    /// 2026-10-16 사용자 보고 「grid 칸이 늘어난다」 — 걸친 아이템은 시작 트랙 하나의 기여가 아니다
    /// (§12.5.1). `repeat(3, 1fr)` 600 · 폭 400 `span 2` 아이템: Chrome 200 · 200 · 200 (종전 엔진
    /// 400 · 100 · 100). `auto` 트랙만 걸치면 모자란 만큼을 나눈다 (`auto auto` · 40 / 0 + 걸친
    /// 200 → 120 / 80). 행도 같다 (`repeat(3, 1fr)` 300 높이 · 높이 250 `span 2` → 100 씩).
    #[test]
    fn spanning_item_does_not_grow_its_start_track() {
        let (t, h) = solve(
            r#"[
                {"style":{"width":"400px","height":"40px","gridColumnStart":"1","gridColumnEnd":"span 2"},"children":[]},
                {"style":{"height":"40px"},"children":[]},
                {"style":{"display":"grid","gridTemplateColumns":["repeat(3, 1fr)"],"width":"600px"},"children":[0,1]}
            ]"#,
            2, 600.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).x, 400.0, "1fr 열은 200 씩 — 다음 아이템은 400 에서");
        assert_eq!(t.get_layout(h[1]).width, 200.0);
        let (t, h) = solve(
            r#"[
                {"style":{"width":"200px","height":"40px","gridColumnStart":"1","gridColumnEnd":"span 2"},"children":[]},
                {"style":{"width":"40px","height":"40px","gridColumnStart":"1","gridRowStart":"2"},"children":[]},
                {"style":{"height":"40px","gridColumnStart":"2","gridRowStart":"2"},"children":[]},
                {"style":{"display":"grid","gridTemplateColumns":["auto","auto"],"justifyContent":"start","width":"600px"},"children":[0,1,2]}
            ]"#,
            3, 600.0, -1.0,
        );
        assert_eq!(t.get_layout(h[2]).x, 120.0, "auto auto — 40 / 0 + 걸친 200 → 모자란 160 을 나눠 120 / 80");
        let (t, h) = solve(
            r#"[
                {"style":{"width":"40px","height":"250px","gridRowStart":"1","gridRowEnd":"span 2"},"children":[]},
                {"style":{"width":"40px","gridColumnStart":"2","gridRowStart":"3"},"children":[]},
                {"style":{"display":"grid","gridTemplateColumns":["1fr","1fr"],"gridTemplateRows":["repeat(3, 1fr)"],"width":"200px","height":"300px"},"children":[0,1]}
            ]"#,
            2, 200.0, 300.0,
        );
        assert_eq!(t.get_layout(h[1]).y, 200.0, "1fr 행은 100 씩");
    }

    /// 2026-10-16 사용자 보고 「grid 안 요소의 width · height 를 크게 늘리면 내부 격자가 grid 의 정해 둔
    /// 크기를 벗어난다」 — `1fr` 은 `minmax(auto, 1fr)` 라 큰 아이템에 맞춰 늘어난다 (Chrome 도 같다).
    /// 패널이 쓰는 `minmax(0, 1fr)` 는 grid 크기만 나눈다: 360 · 3열 · 폭 600 아이템 → 120 씩 (아이템은
    /// 칸을 넘친다), 행도 같다.
    #[test]
    fn minmax_zero_fr_tracks_keep_the_grid_size() {
        let (t, h) = solve(
            r#"[
                {"style":{"width":"600px","height":"500px"},"children":[]},
                {"style":{"height":"40px"},"children":[]},
                {"style":{"height":"40px","gridColumnStart":"1","gridRowStart":"3"},"children":[]},
                {"style":{"display":"grid","gridTemplateColumns":["repeat(3, minmax(0, 1fr))"],"gridTemplateRows":["repeat(3, minmax(0, 1fr))"],"width":"360px","height":"300px"},"children":[0,1,2]}
            ]"#,
            3, 360.0, 300.0,
        );
        assert_eq!(t.get_layout(h[1]).x, 120.0, "열 120 씩");
        assert_eq!(t.get_layout(h[1]).width, 120.0);
        assert_eq!(t.get_layout(h[2]).y, 200.0, "행 100 씩");
        assert_eq!(t.get_layout(h[3]).width, 360.0);
        assert_eq!(t.get_layout(h[3]).height, 300.0);
    }

    /// 2026-09-18 — padded 컨테이너의 intrinsic 키워드 폭이 **flex item / grid item** 일 때
    /// (실측 `catalogComponentBox` Tooltip: flex row 부모 안 `width:fit-content` + padding 10 →
    /// 엔진 80 / Chrome 60 · grid 부모는 40). block 부모만 60 으로 맞았다.
    #[test]
    fn padded_keyword_container_as_flex_and_grid_item() {
        for kw in ["fit-content", "max-content", "min-content"] {
            for parent in ["block", "grid", "flex"] {
                let (t, h) = solve(
                    &format!(
                        r#"[
                    {{"style":{{"width":"40px","height":"14px","flexGrow":0,"flexShrink":0}},"children":[]}},
                    {{"style":{{"display":"inline-flex","alignItems":"center","width":"{kw}","paddingLeft":"10px","paddingRight":"10px","paddingTop":"6px","paddingBottom":"6px"}},"children":[0]}},
                    {{"style":{{"display":"{parent}","flexDirection":"row","alignItems":"flex-start","justifyItems":"start","width":"320px"}},"children":[1]}}
                ]"#
                    ),
                    2, 320.0, -1.0,
                );
                assert_eq!(t.get_layout(h[1]).width, 60.0, "{parent} > {kw} 컨테이너 = 40 + padding 20");
                assert_eq!(t.get_layout(h[0]).x, 10.0, "{parent} > {kw} 자식 x = padding-left");
                // 같은 계약의 leaf — 측정 스칼라 40 + padding 20 (종전 flex: 80 · grid: 40 · block: 60).
                let (t, h) = solve(
                    &format!(
                        r#"[
                    {{"style":{{"width":"{kw}","height":"14px","paddingLeft":"10px","paddingRight":"10px","contentMinWidth":40,"contentMaxWidth":40}},"children":[]}},
                    {{"style":{{"display":"{parent}","flexDirection":"row","alignItems":"flex-start","justifyItems":"start","width":"320px"}},"children":[0]}}
                ]"#
                    ),
                    1, 320.0, -1.0,
                );
                assert_eq!(t.get_layout(h[0]).width, 60.0, "{parent} > {kw} leaf = 40 + padding 20");
            }
        }
        // column flex 부모 (cross 축 키워드 — intake 가 CONTENT 센티넬로 넘기는 경로) — 같은 60.
        for kw in ["fit-content", "max-content", "min-content"] {
            let (t, h) = solve(
                &format!(
                    r#"[
                {{"style":{{"width":"40px","height":"14px"}},"children":[]}},
                {{"style":{{"display":"inline-flex","width":"{kw}","paddingLeft":"10px","paddingRight":"10px"}},"children":[0]}},
                {{"style":{{"display":"flex","flexDirection":"column","alignItems":"flex-start","width":"320px"}},"children":[1]}}
            ]"#
                ),
                2, 320.0, -1.0,
            );
            assert_eq!(t.get_layout(h[1]).width, 60.0, "column > {kw} 컨테이너 (cross) = 40 + padding 20");
            let (t, h) = solve(
                &format!(
                    r#"[
                {{"style":{{"width":"{kw}","height":"14px","paddingLeft":"10px","paddingRight":"10px","contentMinWidth":40,"contentMaxWidth":40}},"children":[]}},
                {{"style":{{"display":"flex","flexDirection":"column","alignItems":"flex-start","width":"320px"}},"children":[0]}}
            ]"#
                ),
                1, 320.0, -1.0,
            );
            assert_eq!(t.get_layout(h[0]).width, 60.0, "column > {kw} leaf (cross) = 40 + padding 20");
        }
        // 블록 축 대칭 — grid item `height:fit-content` + padding 6 → 14 + 12.
        let (t, h) = solve(
            r#"[
            {"style":{"width":"40px","height":"14px"},"children":[]},
            {"style":{"display":"flex","width":"60px","height":"fit-content","paddingTop":"6px","paddingBottom":"6px"},"children":[0]},
            {"style":{"display":"grid","alignItems":"start","width":"320px"},"children":[1]}
        ]"#,
            2, 320.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 26.0, "grid > height:fit-content 컨테이너 = 14 + padding 12");
    }

    /// `width: fit-content` + `max-width: %` 상자 (2026-10-13 Calendar 폭 반응 — Chrome oracle): used
    /// 폭은 clamp 뒤 값이고 자식은 그 폭에 놓인다. column flex 부모 175 > fit-content (내용 238) +
    /// `max-width: 100%` → 175, 그 안 row > `width: 238px; min-width: 0; max-width: 100%` 도 175
    /// (Chrome 175 · 175 · 175). 종전 엔진은 상자만 175 이고 자식은 238.
    #[test]
    fn fit_content_box_with_percent_max_width_lays_children_at_the_clamped_width() {
        for parent in ["column", "row"] {
            let (t, h) = solve(
                &format!(
                    r#"[
                {{"style":{{"height":"10px"}},"children":[]}},
                {{"style":{{"display":"flex","flexDirection":"column","width":"238px","minWidth":"0px","maxWidth":"100%"}},"children":[0]}},
                {{"style":{{"display":"flex","flexDirection":"row"}},"children":[1]}},
                {{"style":{{"display":"flex","flexDirection":"column","width":"fit-content","maxWidth":"100%"}},"children":[2]}},
                {{"style":{{"display":"flex","flexDirection":"{parent}","width":"175px"}},"children":[3]}}
            ]"#
                ),
                4, 175.0, -1.0,
            );
            let widths: Vec<f32> = (1..4).map(|i| t.get_layout(h[i]).width).collect();
            assert_eq!(widths, vec![175.0, 175.0, 175.0], "{parent} 부모 — c · b · a");
        }
        let (t, h) = solve(
            r#"[
            {"style":{"height":"10px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"238px","minWidth":"0px","maxWidth":"100%"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row"},"children":[1]},
            {"style":{"display":"flex","flexDirection":"column","width":"fit-content","maxWidth":"100%"},"children":[2]},
            {"style":{"display":"block","width":"175px"},"children":[3]}
        ]"#,
            4, 175.0, -1.0,
        );
        let widths: Vec<f32> = (1..4).map(|i| t.get_layout(h[i]).width).collect();
        assert_eq!(widths, vec![175.0, 175.0, 175.0], "block 부모 — c · b · a");
    }

    /// A stretched box with inline margins lays its children in its own content box: a child's
    /// `width: 100%` is the box's width less its padding — not the container's (the margins left
    /// out). Block parent · column flex (`normal` · `stretch`): container 200 · box margin 0 4 ·
    /// padding 0 12 0 34 → box 192 · child 146 (CSS 2 §10.3.3 — Chrome the same).
    /// (2026-10-13 — the RAC reference ListBox: its items' 4px inline margins, the label Text 100%.)
    #[test]
    fn stretched_column_flex_item_with_margins_lays_children_in_its_content_box() {
        for (align, boxed) in [
            ("block", "flex"),
            ("normal", "flex"),
            ("stretch", "flex"),
            ("block", "grid"),
            ("normal", "grid"),
        ] {
            let parent = match align {
                "block" => r#""display":"block","width":"200px""#.to_string(),
                "normal" => r#""display":"flex","flexDirection":"column","width":"200px""#.to_string(),
                _ => format!(r#""display":"flex","flexDirection":"column","alignItems":"{align}","width":"200px""#),
            };
            let (t, h) = solve(
                &format!(
                    r#"[
                {{"style":{{"display":"block","width":"100%","height":"20px"}},"children":[]}},
                {{"style":{{"display":"{boxed}","flexDirection":"column","alignItems":"flex-start","marginLeft":"4px","marginRight":"4px","paddingLeft":"34px","paddingRight":"12px"}},"children":[0]}},
                {{"style":{{{parent}}},"children":[1]}}
            ]"#
                ),
                2, 200.0, -1.0,
            );
            assert_eq!(t.get_layout(h[1]).width, 192.0, "{align} {boxed} — box 200 − 8");
            assert_eq!(t.get_layout(h[0]).width, 146.0, "{align} {boxed} — child 192 − 46");
        }
    }

    /// ⑨ — shrink-to-fit block 부모 안의 padded 스칼라 leaf (ledger §27 인접). `#[test]` 는 2026-09-07
    /// ⑨ 삽입 때 F5 의 attribute 를 가로채며 빠졌던 것을 ⑧ 착수 시 복구.
    #[test]
    fn padded_scalar_leaf_in_fit_content_block_parent() {
        let (t, h) = solve(
            r#"[
            {"style":{"width":"auto","height":"20px","paddingLeft":"12px","paddingRight":"8px","contentMinWidth":40,"contentMaxWidth":80},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"fit-content"},"children":[0]},
            {"style":{"display":"block","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).width, 100.0, "leaf 80 + 20");
        assert_eq!(t.get_layout(h[1]).width, 100.0, "fit-content 부모 = leaf border-box");
    }

    /// ⑦ (Taffy #1109 · #1127) — flex `align-items: baseline`: 합성 baseline (border-box 아래) 정렬 ·
    /// margin 포함 · 라인 cross 는 그룹 extent · 텍스트 leaf 는 자기 baseline · column 은 start.
    /// (Chrome F4 a.y 30 · mt10 → 40, root 70 · h100/h20 → b.y 80)
    #[test]
    fn flex_align_items_baseline_group() {
        let (t, h) = solve(
            r#"[
            {"style":{"width":"50px","height":"30px"},"children":[]},
            {"style":{"width":"50px","height":"60px","marginTop":"10px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px","alignItems":"baseline"},"children":[0,1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 40.0, "a baseline 30 → b 의 70 에 맞춤");
        assert_eq!(t.get_layout(h[1]).y, 10.0, "b 는 margin 뒤 그대로");
        assert_eq!(t.get_layout(h[2]).height, 70.0, "라인 cross = 그룹 extent");

        let (t, h) = solve(
            r#"[
            {"style":{"width":"50px","height":"100px"},"children":[]},
            {"style":{"width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px","alignItems":"baseline"},"children":[0,1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).y, 80.0);
        assert_eq!(t.get_layout(h[2]).height, 100.0);

        // 텍스트 leaf 의 baseline (leafBaseline 12) 이 합성 baseline (60) 에 맞는다 → y 48.
        let (t, h) = solve(
            r#"[
            {"style":{"width":"50px","height":"30px","leafBaseline":12},"children":[]},
            {"style":{"width":"50px","height":"60px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px","alignItems":"baseline"},"children":[0,1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 48.0, "leaf baseline 12 → 60 − 12");
        assert_eq!(t.get_layout(h[2]).height, 78.0, "그룹 extent = 60 + (30 − 12)");

        // column: baseline → start.
        let (t, h) = solve(
            r#"[
            {"style":{"width":"50px","height":"30px"},"children":[]},
            {"style":{"width":"100px","height":"30px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"400px","alignItems":"baseline"},"children":[0,1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).x, 0.0);
        assert_eq!(t.get_layout(h[1]).x, 0.0);
    }

    /// ⑦ (Taffy #952 · #1077) — `safe` 접두는 넘칠 때만 start (여유 있으면 center 그대로), 기본은 unsafe
    /// (음수 허용) · `self-start`/`self-end` 는 start/end. (Chrome F8b 150 · 넘침 0 / unsafe −100 · self-end 150)
    #[test]
    fn flex_safe_prefix_and_self_keywords() {
        let case = |jc: &str, w: &str, item_w: &str| {
            let json = format!(
                r#"[
                {{"style":{{"width":"{item_w}","height":"30px","flexShrink":0}},"children":[]}},
                {{"style":{{"display":"flex","flexDirection":"row","width":"{w}","justifyContent":"{jc}"}},"children":[0]}}
            ]"#
            );
            let (t, h) = solve(&json, 1, 400.0, -1.0);
            t.get_layout(h[0]).x
        };
        assert_eq!(case("safe center", "400px", "100px"), 150.0);
        assert_eq!(case("safe center", "100px", "300px"), 0.0);
        assert_eq!(case("unsafe center", "100px", "300px"), -100.0);
        assert_eq!(case("center", "100px", "300px"), -100.0, "기본 unsafe");
        assert_eq!(case("safe flex-end", "100px", "300px"), 0.0);
        assert_eq!(case("unsafe flex-end", "100px", "300px"), -200.0);

        let cross = |ai: &str, aself: &str, h_container: &str, h_item: &str| {
            let json = format!(
                r#"[
                {{"style":{{"width":"50px","height":"{h_item}","alignSelf":"{aself}"}},"children":[]}},
                {{"style":{{"display":"flex","flexDirection":"row","width":"400px","height":"{h_container}","alignItems":"{ai}"}},"children":[0]}}
            ]"#
            );
            let (t, h) = solve(&json, 1, 400.0, -1.0);
            t.get_layout(h[0]).y
        };
        assert_eq!(cross("safe center", "auto", "200px", "50px"), 75.0);
        assert_eq!(cross("safe center", "auto", "100px", "300px"), 0.0);
        assert_eq!(cross("center", "safe flex-end", "100px", "300px"), 0.0, "align-self safe 가 컨테이너 center 를 덮는다");
        assert_eq!(cross("self-end", "auto", "200px", "50px"), 150.0);
        assert_eq!(cross("flex-start", "self-end", "200px", "50px"), 150.0);
        assert_eq!(cross("self-start", "auto", "200px", "50px"), 0.0);

        // align-content safe center — wrap h200 두 줄 합 60 → 70 · 넘침 h20 → 0.
        let lines = |hc: &str| {
            let json = format!(
                r#"[
                {{"style":{{"width":"300px","height":"30px"}},"children":[]}},
                {{"style":{{"width":"300px","height":"30px"}},"children":[]}},
                {{"style":{{"display":"flex","flexDirection":"row","flexWrap":"wrap","width":"400px","height":"{hc}","alignContent":"safe center"}},"children":[0,1]}}
            ]"#
            );
            let (t, h) = solve(&json, 2, 400.0, -1.0);
            t.get_layout(h[0]).y
        };
        assert_eq!(lines("200px"), 70.0);
        assert_eq!(lines("20px"), 0.0);
    }

    /// ⑥ (Taffy #1138 · #946 · #1035) — 라인 이름 트랙/배치 · auto-fill 반복 수 · auto-fit collapse
    /// (Chrome: G3 a.w 150 · `grid-column-start: b` x 100 · G1b b.x 200 · G1 300/300 · gap 20 → 290/290 b.x 310 ·
    /// 명시 col-start 3 → x 0 w 600).
    #[test]
    fn grid_line_names_and_auto_repeat() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"20px"},"children":[]},
            {"style":{"display":"grid","width":"300px","gridTemplateColumns":["[a]","1fr","[b]","1fr","[c]"]},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).width, 150.0, "G3 — 이름은 트랙이 아니다");

        let (t, h) = solve(
            r#"[
            {"style":{"height":"20px","gridColumnStart":"b"},"children":[]},
            {"style":{"height":"20px","gridColumnStart":"a","gridColumnEnd":"c"},"children":[]},
            {"style":{"display":"grid","width":"400px","gridTemplateColumns":["[a]","100px","[b]","100px","[c]"]},"children":[0,1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).x, 100.0, "이름 배치 b");
        assert_eq!(t.get_layout(h[1]).width, 200.0, "a / c");

        let (t, h) = solve(
            r#"[
            {"style":{"height":"20px"},"children":[]},
            {"style":{"height":"20px"},"children":[]},
            {"style":{"height":"20px"},"children":[]},
            {"style":{"display":"grid","width":"600px","gridTemplateColumns":["repeat(auto-fill, minmax(auto, 200px))"]},"children":[0,1,2]}
        ]"#,
            3, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).x, 200.0, "G1b — max 200 definite → 3 반복");
        assert_eq!(t.get_layout(h[3]).height, 20.0, "한 행");

        let (t, h) = solve(
            r#"[
            {"style":{"height":"20px"},"children":[]},
            {"style":{"height":"20px"},"children":[]},
            {"style":{"display":"grid","width":"600px","columnGap":"20px","gridTemplateColumns":["repeat(auto-fit, minmax(100px, 1fr))"]},"children":[0,1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).width, 290.0, "auto-fit — 빈 3 트랙 + gutter collapse");
        assert_eq!(t.get_layout(h[1]).x, 310.0);

        let (t, h) = solve(
            r#"[
            {"style":{"height":"20px","gridColumnStart":"3"},"children":[]},
            {"style":{"display":"grid","width":"600px","gridTemplateColumns":["repeat(auto-fit, minmax(100px, 1fr))"]},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).x, 0.0, "앞 빈 트랙도 collapse");
        assert_eq!(t.get_layout(h[0]).width, 600.0);
    }

    /// ⑧ (Taffy #997) — `display: flow-root` 는 BFC: 자식 margin 이 안에 남는다 (Chrome B8 fr h 50 /
    /// 종전 10 · 마지막 mb20 도 안에 30 · BFC 자신의 top 은 형제와 collapse).
    #[test]
    fn flow_root_contains_child_margins() {
        let (t, h) = solve(
            r#"[
            {"style":{"marginTop":"40px","height":"10px"},"children":[]},
            {"style":{"display":"flow-root"},"children":[0]},
            {"style":{"height":"10px"},"children":[]},
            {"style":{"display":"block","width":"400px"},"children":[1,2]}
        ]"#,
            3, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 40.0, "child 는 fr 안에서 40");
        assert_eq!(t.get_layout(h[1]).height, 50.0, "fr 가 margin 을 품는다");
        assert_eq!(t.get_layout(h[2]).y, 50.0, "sib");
        assert_eq!(t.get_layout(h[3]).height, 60.0, "root");

        let (t, h) = solve(
            r#"[
            {"style":{"height":"10px","marginBottom":"20px"},"children":[]},
            {"style":{"display":"flow-root"},"children":[0]},
            {"style":{"height":"10px"},"children":[]},
            {"style":{"display":"block","width":"400px"},"children":[1,2]}
        ]"#,
            3, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 30.0, "마지막 자식 bottom margin 도 안에");
        assert_eq!(t.get_layout(h[2]).y, 30.0, "sib");

        let (t, h) = solve(
            r#"[
            {"style":{"height":"10px","marginBottom":"20px"},"children":[]},
            {"style":{"height":"10px"},"children":[]},
            {"style":{"display":"flow-root","marginTop":"10px"},"children":[1]},
            {"style":{"display":"block","width":"400px"},"children":[0,2]}
        ]"#,
            3, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[2]).y, 30.0, "a 10 + max(mb20, mt10) — BFC 자신의 top 은 형제 bottom 과 collapse");
    }

    /// ⑧ — `inline-block` (inner flow-root) 도 BFC · 빈 flow-root 는 self-collapsing 이 아니다
    /// (Chrome ib h 50 · 빈 fr mt20 mb30 → b.y 60, root h 70).
    #[test]
    fn inline_block_is_bfc_and_empty_flow_root_not_self_collapsing() {
        let (t, h) = solve(
            r#"[
            {"style":{"marginTop":"40px","height":"10px"},"children":[]},
            {"style":{"display":"inline-block","width":"100px"},"children":[0]},
            {"style":{"display":"block","width":"400px","lineHeight":0},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).y, 0.0, "ib y");
        assert_eq!(t.get_layout(h[1]).height, 50.0, "ib 가 자식 margin 을 품는다");

        let (t, h) = solve(
            r#"[
            {"style":{"height":"10px"},"children":[]},
            {"style":{"display":"flow-root","marginTop":"20px","marginBottom":"30px"},"children":[]},
            {"style":{"height":"10px"},"children":[]},
            {"style":{"display":"block","width":"400px"},"children":[0,1,2]}
        ]"#,
            3, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[2]).y, 60.0, "20 + 0 + 30 — 관통 collapse 없음");
        assert_eq!(t.get_layout(h[3]).height, 70.0, "root");

        // abs-pos 상자도 BFC (CSS 2.1 §9.4.1) — live 대조군이 드러낸 사각 (Chrome abs h 50 / 종전 10).
        let (t, h) = solve(
            r#"[
            {"style":{"marginTop":"40px","height":"10px"},"children":[]},
            {"style":{"display":"block"},"children":[0]},
            {"style":{"position":"absolute","insetTop":"0px","insetLeft":"0px","width":"300px"},"children":[1]},
            {"style":{"display":"block","position":"relative","width":"400px","height":"100px"},"children":[2]}
        ]"#,
            3, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).y, 40.0, "plain 은 abs 안에서 40 (margin 이 abs 를 못 나간다)");
        assert_eq!(t.get_layout(h[2]).height, 50.0, "abs h");
    }

    /// ⑧ (Taffy #959) — block `align-content` (CSS-ALIGN-3 §6.1, Chrome 123+): 내용 묶음을 여유
    /// 공간에 정렬 (center 75 · end 150) · 첫/마지막 자식 margin 은 묶음에 포함되고 컨테이너 밖으로
    /// 새지 않는다 (mt20 center → 85 · auto 높이 center > mt20 h50 → blk h 70).
    #[test]
    fn block_align_content_distributes_free_space_and_contains_margins() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"50px"},"children":[]},
            {"style":{"display":"block","width":"400px","height":"200px","alignContent":"center"},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 75.0, "center (200-50)/2");

        let (t, h) = solve(
            r#"[
            {"style":{"height":"50px"},"children":[]},
            {"style":{"display":"block","width":"400px","height":"200px","alignContent":"end"},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 150.0, "end");

        let (t, h) = solve(
            r#"[
            {"style":{"marginTop":"20px","height":"50px"},"children":[]},
            {"style":{"display":"block","width":"400px","height":"200px","alignContent":"center"},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 85.0, "묶음 70 → 65 + margin 20");

        let (t, h) = solve(
            r#"[
            {"style":{"marginTop":"20px","height":"50px"},"children":[]},
            {"style":{"display":"block","width":"400px","alignContent":"center"},"children":[0]},
            {"style":{"display":"block","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 20.0, "auto 높이여도 margin 은 blk 안");
        assert_eq!(t.get_layout(h[1]).height, 70.0, "blk h = 20 + 50");

        // normal 은 종전대로 탈출 (outer 까지 관통 → blk 안 child y 0).
        let (t, h) = solve(
            r#"[
            {"style":{"marginTop":"20px","height":"50px"},"children":[]},
            {"style":{"display":"block","width":"400px","height":"200px","alignContent":"normal"},"children":[0]},
            {"style":{"display":"block","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 0.0, "normal — 탈출");
        let (t, h) = solve(
            r#"[
            {"style":{"marginTop":"20px","height":"50px"},"children":[]},
            {"style":{"display":"block","width":"400px","height":"200px","alignContent":"start"},"children":[0]},
            {"style":{"display":"block","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 20.0, "start — 정렬 0 이지만 margin 은 안에");
    }

    /// ⑧ — overflow 기본은 safe (h100 center > h150 → 0), `unsafe` 만 음수 (−25) · min-height 가 만든
    /// 여유도 정렬 (auto + min-height 200 center > h50 → 75) · 분배 키워드 폴백 (space-around → center).
    #[test]
    fn block_align_content_overflow_min_height_and_distribution_fallback() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"150px"},"children":[]},
            {"style":{"display":"block","width":"400px","height":"100px","alignContent":"center"},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 0.0, "overflow → safe start");
        let (t, h) = solve(
            r#"[
            {"style":{"height":"150px"},"children":[]},
            {"style":{"display":"block","width":"400px","height":"100px","alignContent":"unsafe center"},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, -25.0, "unsafe → 음수");
        let (t, h) = solve(
            r#"[
            {"style":{"height":"50px"},"children":[]},
            {"style":{"display":"block","width":"400px","minHeight":"200px","alignContent":"center"},"children":[0]},
            {"style":{"display":"block","width":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 75.0, "min-height 여유");
        let (t, h) = solve(
            r#"[
            {"style":{"height":"50px"},"children":[]},
            {"style":{"display":"block","width":"400px","height":"200px","alignContent":"space-around"},"children":[0]}
        ]"#,
            1, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).y, 75.0, "space-around 단일 → center 폴백");
    }

    #[test]
    fn flex_resolve_keeps_percentage_max_height_relative_to_parent() {
        for (content_height, expected) in [(112, 160.0), (1000, 810.0)] {
            let input = format!(r#"[
                {{"style":{{"height":"{content_height}px","flexShrink":0}},"children":[]}},
                {{"style":{{"display":"flex","flexDirection":"column","height":"100%","overflowY":"auto","paddingTop":"24px","paddingBottom":"24px"}},"children":[0]}},
                {{"style":{{"display":"flex","flexDirection":"column","width":"360px","maxHeight":"90%","flexShrink":0,"overflowY":"hidden"}},"children":[1]}},
                {{"style":{{"display":"flex","flexDirection":"column","width":"1200px","height":"900px","alignItems":"center","justifyContent":"flex-end"}},"children":[2]}}
            ]"#);
            let (mut tree, handles) = solve(&input, 3, 1200.0, 900.0);
            for _ in 0..2 {
                assert_eq!(tree.get_layout(handles[2]).height, expected);
                assert_eq!(tree.get_layout(handles[1]).height, expected);
                assert_eq!(tree.get(handles[2]).unwrap().style.max_height.as_deref(), Some("90%"));
                tree.mark_subtree_dirty(handles[3]);
                tree.compute_layout(handles[3], 1200.0, 900.0);
            }
        }
    }

    /// F5: `flex row h200` 의 stretch item 은 cross 가 definite — 손자 `h50%` = 100 (종전 0).
    #[test]
    fn adr206_stretched_flex_item_cross_is_definite_for_percent_child() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"50%","width":"40px"},"children":[]},
            {"style":{"width":"100px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px","height":"200px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 200.0, "item stretch");
        assert_eq!(t.get_layout(h[0]).height, 100.0, "손자 50% of 200 (Chrome 100)");
    }

    /// 중첩 stretch: stretch 된 item 이 row 컨테이너면 그 cross 도 definite → 손자 auto h = 200.
    #[test]
    fn adr206_nested_row_stretch_chain() {
        let (t, h) = solve(
            r#"[
            {"style":{"width":"40px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"100px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px","height":"200px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).height, 200.0, "손자 stretch (Chrome 200)");
    }

    /// B1d: grid area 는 definite — `rows 200px` 셀 안 item 의 손자 `h50%` = 100.
    #[test]
    fn adr206_grid_area_is_definite_for_percent_child() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"50%","width":"40px"},"children":[]},
            {"style":{},"children":[0]},
            {"style":{"display":"grid","gridTemplateRows":["200px"],"gridTemplateColumns":["200px"],"width":"200px"},"children":[1]}
        ]"#,
            2, 200.0, -1.0,
        );
        assert_eq!(t.get_layout(h[0]).height, 100.0, "Chrome 100");
    }

    /// B6c: aspect w→h 전송값은 손자 `%` 의 base 다 — 상자 자체는 max(전송, 내용) (CSS-SIZING-4 §5.2.2).
    #[test]
    fn adr206_aspect_transferred_height_is_percent_base() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"50%","width":"20px"},"children":[]},
            {"style":{"aspectRatio":2},"children":[0]},
            {"style":{"width":"300px"},"children":[1]}
        ]"#,
            2, 300.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 150.0, "300/2 (Chrome 150)");
        assert_eq!(t.get_layout(h[0]).height, 75.0, "50% of 150 (Chrome 75)");

        // 내용 (200 + 75) 이 전송 150 을 넘으면 상자는 내용 — `%` base 는 여전히 150 (Chrome 275 / 75).
        let (t2, h2) = solve(
            r#"[
            {"style":{"height":"200px","width":"20px"},"children":[]},
            {"style":{"height":"50%","width":"20px"},"children":[]},
            {"style":{"aspectRatio":2},"children":[0,1]},
            {"style":{"width":"300px"},"children":[2]}
        ]"#,
            3, 300.0, -1.0,
        );
        assert_eq!(t2.get_layout(h2[1]).height, 75.0, "Chrome 75");
        assert_eq!(t2.get_layout(h2[2]).height, 275.0, "Chrome 275");
    }

    /// column definite 컨테이너의 post-flexing main 은 definite (§9.8 2항).
    #[test]
    fn adr206_column_definite_post_flexing_main_is_definite() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"50%","width":"40px"},"children":[]},
            {"style":{"flexGrow":1,"width":"100px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"column","width":"400px","height":"200px","alignItems":"flex-start"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 200.0, "grow");
        assert_eq!(t.get_layout(h[0]).height, 100.0, "Chrome 100");

        let (t2, h2) = solve(
            r#"[
            {"style":{"height":"100px","width":"40px"},"children":[]},
            {"style":{"height":"50%","width":"40px"},"children":[]},
            {"style":{"width":"100px"},"children":[0,1]},
            {"style":{"display":"flex","flexDirection":"column","width":"400px","height":"300px","alignItems":"flex-start"},"children":[2]}
        ]"#,
            3, 400.0, -1.0,
        );
        assert_eq!(t2.get_layout(h2[2]).height, 100.0, "post-flexing = 내용 100");
        assert_eq!(t2.get_layout(h2[1]).height, 50.0, "Chrome 50");
    }

    /// `min-height` 로 확정된 row cross 도 stretch item 에 definite 로 내려간다 (Chrome 200).
    #[test]
    fn adr206_min_height_bound_row_cross_is_definite() {
        let (t, h) = solve(
            r#"[
            {"style":{"height":"50%","width":"40px"},"children":[]},
            {"style":{"width":"100px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px","minHeight":"400px"},"children":[1]}
        ]"#,
            2, 400.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 400.0, "item stretch to min");
        assert_eq!(t.get_layout(h[0]).height, 200.0, "Chrome 200");
    }

    /// 자기 정렬 소비자 (2026-09-19): `min-height` 로 커널 뒤에야 확정된 row cross 를 받은 stretch
    /// item 이 **자신의 `align-items: center`** 로 leaf 자식을 가운데 놓는다 — 자손에 `%` · 중첩
    /// 컨테이너가 없어도 다시 풀린다 (사용자 보고: body `flex row · minHeight 844` 안 frame 의
    /// Button 이 y 20 / Chrome 382). 기본 `align-items` (stretch) 는 leaf 자식을 늘린다.
    #[test]
    fn post_kernel_definite_cross_reaches_items_own_alignment() {
        // frame: flex row · align-items center · padding 20 · height auto — 자식 leaf 30
        let (t, h) = solve(
            r#"[
            {"style":{"width":"68px","height":"30px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center","justifyContent":"center","width":"100%","paddingTop":"20px","paddingBottom":"20px","paddingLeft":"20px","paddingRight":"20px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row","width":"300px","minHeight":"400px"},"children":[1]}
        ]"#,
            2, 300.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 400.0, "item stretch to min");
        assert_eq!(t.get_layout(h[0]).y, 185.0, "Chrome (400-30)/2 = 185");
        assert_eq!(t.get_layout(h[0]).x, 116.0, "(300-68)/2 = 116");

        // 기본 align-items (stretch) — leaf 자식이 item 의 content 높이 360 으로 늘어난다
        let (t2, h2) = solve(
            r#"[
            {"style":{"width":"68px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"100%","paddingTop":"20px","paddingBottom":"20px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row","width":"300px","minHeight":"400px"},"children":[1]}
        ]"#,
            2, 300.0, -1.0,
        );
        assert_eq!(t2.get_layout(h2[0]).height, 360.0, "leaf stretch = 400 - 40");

        // column 부모의 definite main 도 같다 — row-flex item 의 align-items center
        let (t3, h3) = solve(
            r#"[
            {"style":{"width":"68px","height":"30px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center","flexGrow":1},"children":[0]},
            {"style":{"display":"flex","flexDirection":"column","width":"300px","height":"400px"},"children":[1]}
        ]"#,
            2, 300.0, 400.0,
        );
        assert_eq!(t3.get_layout(h3[1]).height, 400.0);
        assert_eq!(t3.get_layout(h3[0]).y, 185.0, "column definite main → item align-items center");
    }

    /// 미해소 `%` cross 는 content 크기, stretch 아님 (2026-09-19 — Chrome: `flex row · minHeight
    /// 400` 안 `height:100%` frame 이 내용 100). 부모 cross 가 definite 면 종전대로 `%` 해소.
    #[test]
    fn unresolved_percent_cross_is_content_not_stretch() {
        let (t, h) = solve(
            r#"[
            {"style":{"width":"68px","height":"60px"},"children":[]},
            {"style":{"display":"block","height":"100%","width":"fit-content","paddingTop":"20px","paddingBottom":"20px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row","width":"300px","minHeight":"400px"},"children":[1]}
        ]"#,
            2, 300.0, -1.0,
        );
        assert_eq!(t.get_layout(h[1]).height, 100.0, "Chrome 100 (content, no stretch)");

        let (t2, h2) = solve(
            r#"[
            {"style":{"width":"68px","height":"60px"},"children":[]},
            {"style":{"display":"block","height":"100%","width":"fit-content","paddingTop":"20px","paddingBottom":"20px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row","width":"300px","height":"400px"},"children":[1]}
        ]"#,
            2, 300.0, 400.0,
        );
        assert_eq!(t2.get_layout(h2[1]).height, 400.0, "definite 부모 → 100% = 400");
    }

    /// 대조군 — 비확정은 종전처럼 0: align-self start · auto margin · height auto 부모.
    #[test]
    fn adr206_controls_stay_indefinite() {
        for (label, item_extra, root_extra) in [
            ("align-self start", r#","alignSelf":"flex-start""#, r#","height":"200px""#),
            ("margin-top auto", r#","marginTop":"auto""#, r#","height":"200px""#),
            ("align-items start", "", r#","height":"200px","alignItems":"flex-start""#),
            ("height auto 부모", "", ""),
        ] {
            let json = format!(
                r#"[
                {{"style":{{"height":"50%","width":"40px"}},"children":[]}},
                {{"style":{{"width":"100px"{item_extra}}},"children":[0]}},
                {{"style":{{"display":"flex","flexDirection":"row","width":"400px"{root_extra}}},"children":[1]}}
            ]"#
            );
            let (t, h) = solve(&json, 2, 400.0, -1.0);
            assert_eq!(t.get_layout(h[0]).height, 0.0, "{label}: 손자 % 는 auto (Chrome 0)");
        }
    }

    #[test]
    fn compute_invalid_root_noop() {
        let mut tree = LayoutTree::new();
        tree.compute_layout(99, 400.0, 300.0); // panic 없이 no-op
    }

    // ── 단위 2: post-order flex solve ──

    /// flex row 컨테이너 + 2 explicit 자식 → 좌→우 배치 (gap 0).
    #[test]
    fn flex_row_two_children_no_gap() {
        let mut tree = LayoutTree::new();
        // post-order: 자식0(100×50), 자식1(80×50), 부모(flex row).
        let json = r#"[
            {"style":{"width":"100px","height":"50px"},"children":[]},
            {"style":{"width":"80px","height":"50px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px","height":"60px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[2];
        tree.compute_layout(root, 400.0, 60.0);
        // 자식0: x=0, 자식1: x=100 (좌→우 누적).
        let c0 = tree.get_layout(handles[0]);
        let c1 = tree.get_layout(handles[1]);
        assert_eq!(c0.x, 0.0, "c0.x");
        assert_eq!(c0.width, 100.0, "c0.w");
        assert_eq!(c1.x, 100.0, "c1.x (100 뒤)");
        assert_eq!(c1.width, 80.0, "c1.w");
    }

    /// flex row + column_gap → 자식 사이 간격.
    #[test]
    fn flex_row_with_gap() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"100px","height":"50px"},"children":[]},
            {"style":{"width":"80px","height":"50px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px","height":"60px","columnGap":"20px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 60.0);
        let c1 = tree.get_layout(handles[1]);
        assert_eq!(c1.x, 120.0, "c1.x = 100 + 20 gap");
    }

    /// flex column → 위→아래 배치.
    #[test]
    fn flex_column_stacks_vertically() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"100px","height":"30px"},"children":[]},
            {"style":{"width":"100px","height":"40px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"200px","height":"200px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 200.0, 200.0);
        let c0 = tree.get_layout(handles[0]);
        let c1 = tree.get_layout(handles[1]);
        assert_eq!(c0.y, 0.0, "c0.y");
        assert_eq!(c1.y, 30.0, "c1.y = c0 height 뒤");
    }

    /// height:auto flex row 컨테이너 → 자식 bounding box 로 intrinsic 도출.
    #[test]
    fn flex_container_intrinsic_height_from_children() {
        let mut tree = LayoutTree::new();
        // 부모 height 미지정(auto) → 자식 max bottom = 50 이 컨테이너 height.
        let json = r#"[
            {"style":{"width":"100px","height":"50px"},"children":[]},
            {"style":{"width":"80px","height":"40px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[2];
        tree.compute_layout(root, 400.0, -1.0); // height:auto sentinel
        let container = tree.get_layout(root);
        assert_eq!(container.width, 400.0, "명시 width 유지");
        // stretch(default align-items) 로 자식이 컨테이너 cross 로 늘어날 수 있으나,
        // 컨테이너 height 미정이면 자식 max cross(50) 가 bounding box.
        assert_eq!(container.height, 50.0, "intrinsic height = max child bottom");
    }

    /// DatePicker 실측 회귀 — `align-items:flex-start` 부모의 **width 미지정** flex 자식은
    /// 부모 폭으로 stretch 되면 안 되고 콘텐츠 폭(shrink-to-fit)이어야 한다.
    ///
    /// body(flex column, width 350, align-items:flex-start)
    ///   └ DatePicker(flex column, width 미지정)   ← CSS 124, Skia 350 발산
    ///       ├ Label(74×20)
    ///       └ trigger(flex row, width 미지정)
    ///           └ DateInput(110×20)
    ///
    /// CSS: align-items:flex-start 라 cross(=width) 가 auto 인 자식은 fit-content.
    /// 회귀 시 DatePicker/trigger 가 350 으로 팽창한다.
    #[test]
    fn flex_start_auto_cross_child_shrinks_to_fit() {
        let mut tree = LayoutTree::new();
        // post-order: DateInput(0), trigger(1), Label(2), DatePicker(3), body(4)
        let json = r#"[
            {"style":{"width":"110px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center"},"children":[0]},
            {"style":{"width":"74px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","rowGap":"4px"},"children":[2,1]},
            {"style":{"display":"flex","flexDirection":"column","width":"350px","alignItems":"flex-start"},"children":[3]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[4], 350.0, 400.0);

        let dp = tree.get_layout(handles[3]);
        let trg = tree.get_layout(handles[1]);
        // 콘텐츠 최대폭 = DateInput 110 (Label 74 보다 큼) → DatePicker 110, 350 이 아님.
        assert_eq!(dp.width, 110.0, "DatePicker 가 부모 폭으로 stretch 됨 (CSS 는 fit-content)");
        assert_eq!(trg.width, 110.0, "trigger 가 부모 폭으로 stretch 됨");
        // 높이는 Label 20 + gap 4 + trigger 20 = 44.
        assert_eq!(dp.height, 44.0);
    }

    /// ADR-234 Phase 3 실측 회귀 — flex row 안 `width:fit-content` 항목 (Tab) 의 `width:100%` 텍스트
    /// 자식 (Text — generated base B22). 항목 폭 = 자식 max-content (Chrome: Tab 64 = 40 + padding 24,
    /// label 한 줄). 회귀: max-content 측정 available 센티넬 (−3) 을 `%` 의 기준으로 써 `100%` 가 −3 =
    /// `MIN_CONTENT` 센티넬과 같아져, 최대 폭 측정에서 min-content (24) 를 보고 → label 두 줄.
    /// `width:fit-content` 버튼 (padding 12 · 아이콘 18 · 글자 52) 이 60 폭 줄에서 줄어들면 안쪽도 60 에
    /// 맞춰 다시 배치된다 — wrap 줄에서만 100 대로 남아 글자가 상자 밖으로 나갔다 (Chrome: 글자 18).
    #[test]
    fn shrunk_fit_content_item_lays_its_children_at_the_used_width() {
        let run = |wrap: &str, row_extra: &str| {
            let mut tree = LayoutTree::new();
            let handles = tree.build_tree_batch(&format!(
                r#"[
                {{"style":{{"display":"block","width":"18px","height":"18px","flexShrink":0}},"children":[]}},
                {{"style":{{"display":"block","height":"18px","contentMinWidth":52,"contentMaxWidth":52,"minWidth":"0px"}},"children":[]}},
                {{"style":{{"display":"flex","flexDirection":"row","width":"fit-content","minWidth":"0px","paddingLeft":"12px","paddingRight":"12px"}},"children":[0,1]}},
                {{"style":{{"display":"flex","flexDirection":"row","flexWrap":"{wrap}"{row_extra}}},"children":[2]}},
                {{"style":{{"display":"block","width":"60px"}},"children":[3]}}
            ]"#
            ))
            .unwrap();
            tree.compute_layout(handles[4], 60.0, 400.0);
            (tree.get_layout(handles[2]).width, tree.get_layout(handles[1]).width)
        };
        assert_eq!(run("wrap", ""), (60.0, 18.0));
        assert_eq!(run("nowrap", ""), (60.0, 18.0));
        // 줄의 min-width 가 두 번째 배치를 부른다 — 버튼은 제 폭 (94) 으로 돌아가고 글자도 따라온다.
        assert_eq!(run("wrap", r#","minWidth":"120px""#), (94.0, 52.0));
        assert_eq!(run("nowrap", r#","minWidth":"120px""#), (94.0, 52.0));
    }

    #[test]
    fn percent_width_text_in_fit_content_flex_item_reports_max_content() {
        let mut tree = LayoutTree::new();
        // post-order: label(0, width:100%, 스칼라 24/40), tab(1, flex fit-content, padding 12), tablist(2, flex row 400)
        let json = r#"[
            {"style":{"width":"100%","contentHeight":24,"contentMinWidth":24,"contentMaxWidth":40},"children":[]},
            {"style":{"display":"flex","alignItems":"center","justifyContent":"center","width":"fit-content","height":"29px","paddingLeft":"12px","paddingRight":"12px"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"row","width":"400px","height":"29px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 29.0);
        let tab = tree.get_layout(handles[1]);
        let label = tree.get_layout(handles[0]);
        assert_eq!(tab.width, 64.0, "fit-content 항목 = 자식 max-content + padding");
        assert_eq!(label.width, 40.0, "label 한 줄 (max-content)");
    }

    /// DatePicker 실측 회귀 (본체) — shrink-to-fit 부모의 `width:100%` 자식.
    ///
    /// CSS: 부모가 shrink-to-fit(auto cross) 이면 자식의 `100%` 는 **부모의 확정 폭**을
    /// 기준으로 풀린다(순환 → 콘텐츠가 폭을 정하고 100% 는 그에 맞춤). 따라서 100% 자식은
    /// 부모를 팽창시키지 못한다 — 부모 폭은 여전히 콘텐츠(110).
    ///
    /// 엔진 회귀: `100%` 를 **available(350)** 로 풀어 부모까지 350 으로 팽창시킨다.
    /// 실측(2026-07-14): DOM DatePicker 124.3 vs Skia 350.
    #[test]
    fn percent_width_child_does_not_inflate_shrink_to_fit_parent() {
        let mut tree = LayoutTree::new();
        // post-order: DateInput(0), trigger(1, width:100%), Label(2), DatePicker(3), body(4)
        let json = r#"[
            {"style":{"width":"110px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center","width":"100%"},"children":[0]},
            {"style":{"width":"74px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","rowGap":"4px"},"children":[2,1]},
            {"style":{"display":"flex","flexDirection":"column","width":"350px","alignItems":"flex-start"},"children":[3]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[4], 350.0, 400.0);

        let dp = tree.get_layout(handles[3]);
        assert_eq!(
            dp.width, 110.0,
            "width:100% 자식이 shrink-to-fit 부모를 available(350) 로 팽창시킴"
        );
    }

    /// 중첩 flex — 손자까지 bottom-up solve.
    ///
    /// 외부 column 에 `align-items:flex-start` 명시 — flex.rs 의 stretch(cross
    /// 명시 크기 무시) 버그를 우회하여 tree.rs solve 오케스트레이션만 검증한다.
    /// (flex.rs stretch 버그는 모듈 doc "flex.rs 알려진 제약" 참조 — 단위 2 scope
    /// 밖, Phase 1 flex.rs 후속 수정.)
    #[test]
    fn flex_nested_bottom_up() {
        let mut tree = LayoutTree::new();
        // post-order: leaf(50×20), 내부 flex row [leaf], 외부 flex column [내부].
        let json = r#"[
            {"style":{"width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"200px","height":"30px","alignItems":"flex-start"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"column","width":"300px","height":"100px","alignItems":"flex-start"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 300.0, 100.0);
        // 손자 leaf 가 내부 flex 안 (0,0) 에 배치.
        let leaf = tree.get_layout(handles[0]);
        assert_eq!(leaf.x, 0.0);
        assert_eq!(leaf.width, 50.0);
        // 내부 flex 는 외부 column 안 (0,0), 명시 width 200 유지(flex-start 라 stretch 없음).
        let inner = tree.get_layout(handles[1]);
        assert_eq!(inner.y, 0.0);
        assert_eq!(inner.width, 200.0);
    }

    /// flex row 자식 명시 width = border-box — padding/border 가산 아님.
    #[test]
    fn flex_child_explicit_width_is_border_box() {
        let mut tree = LayoutTree::new();
        // 자식 width 100px + padding 좌우 10 + border 좌우 1 → border-box 그대로 100.
        let json = r#"[
            {"style":{"width":"100px","height":"30px","paddingLeft":"10px","paddingRight":"10px","borderLeft":"1px","borderRight":"1px"},"children":[]},
            {"style":{"display":"flex","width":"300px","height":"200px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 200.0);
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.width, 100.0, "flex main 축 specified = border-box");
    }

    /// flex column 자식 명시 width(cross 축) = border-box.
    #[test]
    fn flex_column_child_cross_width_is_border_box() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"100px","height":"30px","paddingLeft":"10px","paddingRight":"10px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"300px","height":"200px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 200.0);
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.width, 100.0, "flex cross 축 specified = border-box");
    }

    /// flex-column 자식이 `width:fit-content` 면 stretch(부모 폭) 대신 content 폭으로 축소.
    ///
    /// 실전(Calendar): 부모 body(flex-column) 안 Calendar(width:fit-content) 가 부모 폭
    /// 전체로 stretch 되던 발산(Skia 350 vs CSS 256). fit-content 는 cross 축이므로
    /// resolve_cross_dimension_opt 가 CONTENT 센티넬로 통과 → flex.rs 가 content_cross(자식
    /// 내부 콘텐츠 폭)로 shrink-to-fit. 버그(fix 이전): fit-content→None→AUTO→stretch.
    #[test]
    fn flex_column_child_fit_content_width_shrinks_not_stretch() {
        let mut tree = LayoutTree::new();
        // 부모(flex-column, 300px) → 자식(width:fit-content) → 손자(width:60px).
        //   자식은 content 폭 60 이어야 함(부모 폭 300 으로 stretch 아님).
        let json = r#"[
            {"style":{"width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"fit-content"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"column","width":"300px","height":"200px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 300.0, 200.0);
        let child = tree.get_layout(handles[1]);
        assert_eq!(
            child.width, 60.0,
            "fit-content 자식 width={} (expect content 60, not stretch 300)",
            child.width
        );
    }

    /// min-height로 늘어난 flex cross box는 absolute 자식의 containing block이기도 하다.
    #[test]
    fn flex_cross_minimum_sizes_absolute_percentage_child() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"36px","height":"18px"},"children":[]},
            {"style":{"position":"absolute","width":"2px","height":"100%","insetTop":"0px","insetLeft":"-12px"},"children":[]},
            {"style":{"display":"flex","width":"36px","minHeight":"32px","alignItems":"center"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 500.0, -1.0);
        assert_eq!(tree.get_layout(handles[0]).y, 7.0);
        assert_eq!(tree.get_layout(handles[1]).height, 32.0);
        assert_eq!(tree.get_layout(handles[2]).height, 32.0);
    }

    /// Tabs의 세로 목록처럼 auto 폭 flex item에 margin이 있어도, 자손은 used border-box 폭을 쓴다.
    #[test]
    fn flex_auto_item_reflow_does_not_subtract_inline_margins_twice() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"36px","height":"18px"},"children":[]},
            {"style":{"display":"flex","minHeight":"32px","alignItems":"center","flexShrink":0},"children":[0]},
            {"style":{"display":"flex","flexDirection":"column","marginLeft":"12px","marginRight":"20px","flexShrink":0},"children":[1]},
            {"style":{"flexGrow":1,"marginTop":"4px"},"children":[]},
            {"style":{"display":"flex","width":"500px"},"children":[2,3]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[4], 500.0, -1.0);
        assert_eq!(tree.get_layout(handles[2]).width, 36.0);
        assert_eq!(tree.get_layout(handles[1]).width, 36.0);
        assert_eq!(tree.get_layout(handles[1]).height, 32.0);
    }

    // ── ADR-165: intrinsic 측정 스칼라 (content_min/max_width) 소비 ──

    /// auto-width 텍스트 leaf + 스칼라 → basis = max-content (압박 없음 → 그대로).
    #[test]
    fn leaf_auto_width_scalars_max_content_basis() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"height":"20px","contentMinWidth":40,"contentMaxWidth":120},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"300px","height":"100px","alignItems":"flex-start"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 100.0);
        let leaf = tree.get_layout(handles[0]);
        assert_eq!(leaf.width, 120.0, "무압박 auto leaf = max-content 단일줄 폭");
    }

    /// shrink 압박 시 §4.5 floor = 정확 min-content (ADR-164 상한 근사 120 이 아니라 40).
    #[test]
    fn leaf_shrink_floors_at_exact_min_content() {
        let mut tree = LayoutTree::new();
        // 컨테이너 30px < min-content 40 → shrink 는 40 에서 정지 (ADR-164 였다면
        // floor = content_main(120) 이라 120 고정 — 정밀화의 차등 지점).
        let json = r#"[
            {"style":{"height":"20px","contentMinWidth":40,"contentMaxWidth":120},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"30px","height":"100px","alignItems":"flex-start"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 100.0);
        let leaf = tree.get_layout(handles[0]);
        assert_eq!(leaf.width, 40.0, "shrink floor = 정확 min-content(40)");
    }

    /// width:min-content 키워드 → 최장 단어 폭.
    #[test]
    fn leaf_width_min_content_keyword() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"min-content","height":"20px","contentMinWidth":40,"contentMaxWidth":120},"children":[]},
            {"style":{"display":"block","width":"300px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 100.0);
        let leaf = tree.get_layout(handles[0]);
        assert_eq!(leaf.width, 40.0, "min-content = 최장 단어 폭");
    }

    /// width:max-content 키워드 — block 컨텍스트에선 avail 무시 (overflow 허용).
    #[test]
    fn leaf_width_max_content_keyword_ignores_avail() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"max-content","height":"20px","contentMinWidth":40,"contentMaxWidth":120},"children":[]},
            {"style":{"display":"block","width":"100px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 100.0, 100.0);
        let leaf = tree.get_layout(handles[0]);
        assert_eq!(leaf.width, 120.0, "max-content 는 avail(100) 무시하고 단일줄 폭");
    }

    /// width:fit-content 키워드 → clamp(min-content, avail, max-content).
    #[test]
    fn leaf_width_fit_content_clamps_to_avail() {
        let mut tree = LayoutTree::new();
        // avail 100 ∈ [40, 120] → 100. (avail 300 이면 120, avail 20 이면 40.)
        let json = r#"[
            {"style":{"width":"fit-content","height":"20px","contentMinWidth":40,"contentMaxWidth":120},"children":[]},
            {"style":{"display":"block","width":"100px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 100.0, 100.0);
        let leaf = tree.get_layout(handles[0]);
        assert_eq!(leaf.width, 100.0, "fit-content = clamp(40, 100, 120)");
    }

    #[test]
    fn intrinsic_width_constraints_follow_content_mutation_and_keep_authored_style() {
        let mut tree = LayoutTree::new();
        let child = tree.create_node(
            serde_json::from_str(r#"{"width":"100px","height":"10px"}"#).unwrap(),
        );
        let owner = tree.create_node(
            serde_json::from_str(r#"{"width":"20px","height":"20px","paddingLeft":"10px","paddingRight":"10px","minWidth":"min-content"}"#).unwrap(),
        );
        let root = tree.create_node(serde_json::from_str(r#"{"width":"320px"}"#).unwrap());
        tree.set_children(owner, vec![child]);
        tree.set_children(root, vec![owner]);

        tree.compute_layout(root, 320.0, 400.0);
        assert_eq!(tree.get_layout(owner).width, 120.0);
        assert_eq!(
            tree.get(owner).unwrap().style.min_width.as_deref(),
            Some("min-content")
        );
        tree.compute_layout(root, 320.0, 400.0);
        assert_eq!(tree.get_layout(owner).width, 120.0);

        tree.update_style(
            child,
            serde_json::from_str(r#"{"width":"150px","height":"10px"}"#).unwrap(),
        );
        tree.compute_layout(root, 320.0, 400.0);
        assert_eq!(tree.get_layout(owner).width, 170.0);

        tree.update_style(
            owner,
            serde_json::from_str(r#"{"width":"250px","height":"20px","paddingLeft":"10px","paddingRight":"10px","maxWidth":"fit-content"}"#).unwrap(),
        );
        tree.compute_layout(root, 320.0, 400.0);
        assert_eq!(tree.get_layout(owner).width, 170.0);
        assert_eq!(
            tree.get(owner).unwrap().style.max_width.as_deref(),
            Some("fit-content")
        );

        tree.update_style(
            owner,
            serde_json::from_str(r#"{"width":"250px","height":"20px"}"#).unwrap(),
        );
        assert_eq!(tree.intrinsic_size_constraint_count, 0);
        tree.compute_layout(root, 320.0, 400.0);
        assert_eq!(tree.get_layout(owner).width, 250.0);
    }

    #[test]
    fn intrinsic_height_constraint_follows_flex_used_width_and_content_mutation() {
        let mut tree = LayoutTree::new();
        let handles = tree.build_tree_batch(r#"[
            {"style":{"width":"60px","height":"20px","flexShrink":0},"children":[]},
            {"style":{"width":"60px","height":"20px","flexShrink":0},"children":[]},
            {"style":{"display":"flex","flexWrap":"wrap","width":"200px","height":"10px","minWidth":"0px","minHeight":"min-content"},"children":[0,1]},
            {"style":{"display":"flex","width":"100px"},"children":[2]}
        ]"#).unwrap();
        for _ in 0..2 {
            tree.compute_layout(handles[3], 100.0, 400.0);
            assert_eq!(tree.get_layout(handles[2]).width, 100.0);
            assert_eq!(tree.get_layout(handles[2]).height, 40.0);
            let style = &tree.get(handles[2]).unwrap().style;
            assert_eq!(style.width.as_deref(), Some("200px"));
            assert_eq!(style.height.as_deref(), Some("10px"));
            assert_eq!(style.min_height.as_deref(), Some("min-content"));
        }
        tree.update_style(handles[0], serde_json::from_str(
            r#"{"width":"60px","height":"50px","flexShrink":0}"#,
        ).unwrap());
        tree.compute_layout(handles[3], 100.0, 400.0);
        assert_eq!(tree.get_layout(handles[2]).height, 70.0);
    }

    // ── 단위 3-a: block dispatch ──

    /// block 컨테이너 + 2 explicit 자식 → 위→아래 vertical stacking (margin 0).
    #[test]
    fn block_two_children_vertical_stack() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"100px","height":"30px"},"children":[]},
            {"style":{"width":"100px","height":"40px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 300.0, 200.0);
        // 자식0: y=0, 자식1: y=30 (위→아래 누적).
        let c0 = tree.get_layout(handles[0]);
        let c1 = tree.get_layout(handles[1]);
        assert_eq!(c0.y, 0.0, "c0.y");
        assert_eq!(c0.height, 30.0, "c0.h");
        assert_eq!(c1.y, 30.0, "c1.y = c0 height 뒤");
        assert_eq!(c1.height, 40.0, "c1.h");
    }

    /// block 컨테이너 자식 margin collapse (block.rs 내부) → 인접 margin max.
    #[test]
    fn block_children_margin_collapse() {
        let mut tree = LayoutTree::new();
        // 자식0(h=30, mb=20), 자식1(h=40, mt=30). collapse → c1.y = 30 + max(20,30) = 60.
        let json = r#"[
            {"style":{"width":"100px","height":"30px","marginBottom":"20px"},"children":[]},
            {"style":{"width":"100px","height":"40px","marginTop":"30px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 300.0, 200.0);
        let c1 = tree.get_layout(handles[1]);
        assert_eq!(c1.y, 60.0, "c1.y = 30 + collapse(20,30)=30");
    }

    /// block 자식 auto width → 컨테이너 폭으로 stretch (block.rs).
    #[test]
    fn block_child_auto_width_stretches() {
        let mut tree = LayoutTree::new();
        // 자식 width 미지정(auto) → 컨테이너 폭 300 으로 stretch.
        let json = r#"[
            {"style":{"height":"30px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 200.0);
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.width, 300.0, "auto width → 컨테이너 폭 stretch");
    }

    /// block 자식 명시 px width = border-box (전역 * { box-sizing: border-box } 계약).
    /// padding 은 명시 폭 안에 포함된다 — 가산 아님.
    #[test]
    fn block_child_explicit_width_is_border_box() {
        let mut tree = LayoutTree::new();
        // 자식 width 100px + padding 10 좌우(총 20) → border-box 그대로 100.
        let json = r#"[
            {"style":{"width":"100px","height":"30px","paddingLeft":"10px","paddingRight":"10px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 200.0);
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.width, 100.0, "specified width = border-box (padding 포함)");
    }

    /// block 자식 명시 percent width 도 border-box — px 와 동일 계약 공유 확증.
    ///
    /// percent 는 `resolve_dimension`(→ `resolve_css_size_value`) 에서 부모 avail
    /// 기준 px 로 먼저 해석된 뒤(leaf 는 `solve_node` explicit 분기에서 그 값을 그대로
    /// 최종 width 로 반영), 이 최종값이 곧 border-box 크기다 — px 리터럴과 percent
    /// 는 "해석된 px" 단계 이후 완전히 같은 경로를 타므로 별도 감산 로직이 없다.
    /// (percent 는 own leaf 크기 해석 대상이라 이 테스트에서 padding 은 leaf 자신의
    /// content 를 줄일 뿐 최종 border-box 폭엔 영향 없음 — Task 1 감산은 컨테이너가
    /// *자식에게 넘기는 available* 감산이고, 여기서 검증하는 것은 자식 자신의
    /// specified-size 해석이 px/percent 무관하게 동일 border-box 계약을 따르는지다.)
    #[test]
    fn block_child_percent_width_is_border_box() {
        let mut tree = LayoutTree::new();
        // 부모 content 400(padding 0) + 자식 width 50% + padding 10 좌우.
        let json = r#"[
            {"style":{"width":"50%","height":"30px","paddingLeft":"10px","paddingRight":"10px"},"children":[]},
            {"style":{"display":"block","width":"400px","height":"200px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 200.0);
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.width, 200.0, "50% of content 400 = border-box 200 (px 와 동일 계약)");
    }

    /// Button md 재현: height 30(= lineHeight 20 + paddingY 4×2 + border 1×2) 명시 →
    /// border-box 그대로 30 (현행 결함: 40 으로 이중 가산).
    #[test]
    fn block_child_explicit_height_is_border_box_button_md() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"100px","height":"30px","paddingTop":"4px","paddingBottom":"4px","borderTop":"1px","borderBottom":"1px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 200.0);
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.height, 30.0, "Button md border-box height");
    }

    /// height:auto block 컨테이너 → 자식 stacking 합으로 intrinsic 도출.
    #[test]
    fn block_container_intrinsic_height_from_children() {
        let mut tree = LayoutTree::new();
        // 부모 height 미지정(auto) → 자식 stacking 합(30+40=70)이 컨테이너 height.
        let json = r#"[
            {"style":{"width":"100px","height":"30px"},"children":[]},
            {"style":{"width":"100px","height":"40px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[2];
        tree.compute_layout(root, 300.0, -1.0); // height:auto sentinel
        let container = tree.get_layout(root);
        assert_eq!(container.width, 300.0, "명시 width 유지");
        assert_eq!(container.height, 70.0, "intrinsic height = 자식 stacking 합");
    }

    /// display 미설정 컨테이너 → block 기본(자식 배치됨).
    #[test]
    fn undefined_display_container_is_block() {
        let mut tree = LayoutTree::new();
        // display 미설정 컨테이너 — CSS 초기 inline 이지만 tree.rs 계약상 block.
        let json = r#"[
            {"style":{"width":"100px","height":"25px"},"children":[]},
            {"style":{"width":"300px","height":"200px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 200.0);
        // display 미설정 → block dispatch → 자식 배치(y=0).
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.y, 0.0, "미설정 display → block 자식 배치");
        assert_eq!(c0.height, 25.0);
    }

    // ── 단위 3-b: grid dispatch ──

    /// grid 2열 auto-placement — 4 자식 row-major.
    #[test]
    fn grid_two_col_auto_placement() {
        let mut tree = LayoutTree::new();
        // cols "1fr 1fr" at 200 → [100,100], rows "50px 50px".
        let json = r#"[
            {"style":{},"children":[]},
            {"style":{},"children":[]},
            {"style":{},"children":[]},
            {"style":{},"children":[]},
            {"style":{"display":"grid","width":"200px","height":"100px","gridTemplateColumns":["1fr","1fr"],"gridTemplateRows":["50px","50px"]},"children":[0,1,2,3]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[4], 200.0, 100.0);
        // child0 (0,0): x=0 y=0 w=100 h=50.
        let c0 = tree.get_layout(handles[0]);
        assert_eq!((c0.x, c0.y, c0.width, c0.height), (0.0, 0.0, 100.0, 50.0), "c0");
        // child1 (1,0): x=100 y=0.
        let c1 = tree.get_layout(handles[1]);
        assert_eq!((c1.x, c1.y), (100.0, 0.0), "c1 두번째 열");
        // child2 (0,1): x=0 y=50.
        let c2 = tree.get_layout(handles[2]);
        assert_eq!((c2.x, c2.y), (0.0, 50.0), "c2 두번째 행");
        // child3 (1,1): x=100 y=50.
        let c3 = tree.get_layout(handles[3]);
        assert_eq!((c3.x, c3.y), (100.0, 50.0), "c3");
    }

    /// grid gap — col_gap/row_gap 이 셀 좌표에 반영.
    #[test]
    fn grid_with_gap() {
        let mut tree = LayoutTree::new();
        // cols "100px 100px" gap 10, rows "50px 50px" gap 20.
        let json = r#"[
            {"style":{},"children":[]},
            {"style":{},"children":[]},
            {"style":{},"children":[]},
            {"style":{},"children":[]},
            {"style":{"display":"grid","width":"210px","height":"120px","gridTemplateColumns":["100px","100px"],"gridTemplateRows":["50px","50px"],"columnGap":"10px","rowGap":"20px"},"children":[0,1,2,3]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[4], 210.0, 120.0);
        // child1 (1,0): x = 100 + 10 gap = 110.
        let c1 = tree.get_layout(handles[1]);
        assert_eq!(c1.x, 110.0, "c1.x = 100 + col_gap 10");
        // child2 (0,1): y = 50 + 20 gap = 70.
        let c2 = tree.get_layout(handles[2]);
        assert_eq!(c2.y, 70.0, "c2.y = 50 + row_gap 20");
    }

    /// `height:auto` 그리드는 `align-content` 로 밀리지 않는다 — 여유 공간은 definite
    /// block size 에서만 생긴다(CSS-ALIGN-3 §4.4). 상속 available 을 여유로 오해하면
    /// 트랙이 아래로 밀리고 컨테이너 높이가 폭주한다 (2026-07-27 실측: 70 → 335).
    #[test]
    fn grid_auto_height_ignores_align_content() {
        for ac in ["center", "end", "space-between", "space-around"] {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"height":"20px"}},"children":[]}},
                {{"style":{{"height":"30px"}},"children":[]}},
                {{"style":{{"height":"40px"}},"children":[]}},
                {{"style":{{"display":"grid","width":"300px","gridTemplateColumns":["1fr","1fr"],"alignContent":"{ac}"}},"children":[0,1,2]}},
                {{"style":{{"display":"block","width":"400px","height":"600px"}},"children":[3]}}
            ]"#
            );
            let handles = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(handles[4], 400.0, 600.0);

            // 1행 = max(20,30) = 30, 2행 = 40 → 컨테이너 70, 3번째 자식 y = 30.
            let grid = tree.get_layout(handles[3]);
            assert_eq!(grid.height, 70.0, "align-content={ac} 컨테이너 높이");
            let c2 = tree.get_layout(handles[2]);
            assert_eq!(c2.y, 30.0, "align-content={ac} 2행 y");
        }
    }

    /// 반대편 회귀 방지 — definite 높이에서는 `align-content` 가 정상 동작한다.
    #[test]
    fn grid_definite_height_applies_align_content() {
        let mut tree = LayoutTree::new();
        // 행 합 70(30+40), 컨테이너 200 → 여유 130. center → 트랙셋 65 아래로.
        let json = r#"[
            {"style":{"height":"20px"},"children":[]},
            {"style":{"height":"30px"},"children":[]},
            {"style":{"height":"40px"},"children":[]},
            {"style":{"display":"grid","width":"300px","height":"200px","gridTemplateColumns":["1fr","1fr"],"alignContent":"center"},"children":[0,1,2]},
            {"style":{"display":"block","width":"400px","height":"600px"},"children":[3]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[4], 400.0, 600.0);

        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.y, 65.0, "center → (200-70)/2");
    }

    /// E2 옵션 3-a: justify-items:end — explicit-width 자식이 셀 우측 배치 + 폭 respect.
    #[test]
    fn grid_justify_items_end_respects_explicit_width() {
        let mut tree = LayoutTree::new();
        // 1열 200폭 · 1행 100높이. 자식 width:40 height:100 (컨테이너 justifyItems:end).
        let json = r#"[
            {"style":{"width":"40px","height":"100px"},"children":[]},
            {"style":{"display":"grid","width":"200px","height":"100px","gridTemplateColumns":["1fr"],"gridTemplateRows":["100px"],"justifyItems":"end"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 200.0, 100.0);
        let c = tree.get_layout(handles[0]);
        // justify-items:end → x = 200 - 40 = 160, w=40 (stretch 아닌 explicit 폭).
        assert_eq!(
            (c.x, c.width),
            (160.0, 40.0),
            "justify-items:end 우측 배치 + 폭 respect"
        );
    }

    /// E2 옵션 3-a: justify-self:center override + auto-width 자식은 stretch 유지(cw>0 가드).
    #[test]
    fn grid_justify_self_center_and_auto_stretch() {
        let mut tree = LayoutTree::new();
        // 자식0: width:40 justifySelf:center → 중앙. 자식1: auto width → stretch fill.
        let json = r#"[
            {"style":{"width":"40px","height":"100px","justifySelf":"center"},"children":[]},
            {"style":{"height":"100px"},"children":[]},
            {"style":{"display":"grid","width":"200px","height":"200px","gridTemplateColumns":["1fr"],"gridTemplateRows":["100px","100px"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 200.0, 200.0);
        let c0 = tree.get_layout(handles[0]);
        // justify-self:center → x=(200-40)/2=80, w=40.
        assert_eq!((c0.x, c0.width), (80.0, 40.0), "justify-self:center");
        let c1 = tree.get_layout(handles[1]);
        // auto-width 자식은 justify 대상 아님(cw=0 가드) → stretch fill(x=0, w=200).
        assert_eq!(
            (c1.x, c1.width),
            (0.0, 200.0),
            "auto-width 자식 stretch 유지(cw>0 가드)"
        );
    }

    /// E2 옵션 3-a 세로축: align-items 기본(stretch)인데 자식이 explicit height →
    /// CSS 는 stretch 를 무효화 → explicit height 유지 + top 정렬 (definite 가 stretch 이김).
    /// Chrome ground truth 실측 일치 (parity harness Case B). 폭은 세로축 전용 수정이라
    /// justify 기본 stretch 유지 — 수평 explicit-width mirror 는 미착수(§Residual).
    #[test]
    fn grid_stretch_explicit_height_respects_and_top_aligns() {
        let mut tree = LayoutTree::new();
        // 1열 200 · 1행 100. c0 explicit height 40 (셀 100 보다 짧음, align 기본 stretch).
        let json = r#"[
            {"style":{"height":"40px"},"children":[]},
            {"style":{"display":"grid","width":"200px","height":"100px","gridTemplateColumns":["1fr"],"gridTemplateRows":["100px"]},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 200.0, 100.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(
            (c.y, c.height),
            (0.0, 40.0),
            "stretch 하 explicit height 유지 + top 정렬"
        );
        assert_eq!(c.width, 200.0, "width 는 justify 기본 stretch 유지(세로축 전용 수정)");
    }

    /// 회귀 가드: auto-height 자식(explicit 없음)은 stretch 로 셀 채움 유지 —
    /// live grid(빈 셀/full-height 아이템)가 의존. child_eh==0 → stretch 분기.
    #[test]
    fn grid_stretch_auto_height_still_fills_cell() {
        let mut tree = LayoutTree::new();
        // c0 height 미설정(auto) → content 0 이지만 stretch 로 셀(80) 채움.
        let json = r#"[
            {"style":{},"children":[]},
            {"style":{"display":"grid","width":"120px","height":"80px","gridTemplateColumns":["1fr"],"gridTemplateRows":["80px"]},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 120.0, 80.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(
            (c.y, c.height),
            (0.0, 80.0),
            "auto-height 자식은 stretch 로 셀 채움(무회귀)"
        );
    }

    /// 컨테이너 `align-items:center` 밑에서 `align-self:stretch` 로 cross 를 채우는 자식 컨테이너 —
    /// 그 자식의 cross 는 확정이므로 손자 `flex:1 1 0%` 가 grow 로 폭을 받아야 한다.
    ///
    /// 종전 `child_cross_solve` 는 컨테이너 `align-items` 만 보고 자식 `align-self` 를 무시해
    /// 자식에게 indefinite cross available 을 내렸다 → 자식(row) 의 main(=width) indefinite →
    /// flex.rs Step 0 early return → 손자 `flex-basis:0%` 가 폭 0 으로 붕괴 (Chrome: 195×2).
    /// 실측 2026-09-17: body(column, align-items:center) > Section(align-self:stretch, flex:1)
    /// > frame×2(flex:1 1 0%, align-self:stretch) 가 캔버스에서 2×2 (border 만).
    #[test]
    fn align_self_stretch_under_center_container_gives_definite_cross_to_grandchildren() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"flex","flexDirection":"column","flexGrow":1,"flexShrink":1,"flexBasis":"0%","alignSelf":"stretch"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","flexGrow":1,"flexShrink":1,"flexBasis":"0%","alignSelf":"stretch"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","flexGrow":1,"flexShrink":1,"flexBasis":"0%","alignSelf":"stretch"},"children":[0,1]},
            {"style":{"display":"flex","flexDirection":"column","alignItems":"center","width":"390px","height":"844px"},"children":[2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[3], 390.0, 844.0);
        let section = tree.get_layout(handles[2]);
        assert_eq!((section.width, section.height), (390.0, 844.0), "section: stretch 폭 + grow 높이");
        let f0 = tree.get_layout(handles[0]);
        let f1 = tree.get_layout(handles[1]);
        assert_eq!((f0.x, f0.width, f0.height), (0.0, 195.0, 844.0), "f0: grow 로 절반 폭");
        assert_eq!((f1.x, f1.width, f1.height), (195.0, 195.0, 844.0), "f1: grow 로 절반 폭");
    }

    /// production body 형태 — `column + minHeight` (height 미명시) 안의 `flex:1` row 자식이 3.6 clamp 로
    /// 늘어난 뒤, 그 손자 `align-self:stretch` 가 clamp 된 used main 을 cross 로 받아야 한다.
    /// 종전 3.5 → 3.6 한 방향이라 손자 높이 0 (Chrome 844). 3.6 이 main 을 바꾸면 3.5 를 한 번 더 돈다.
    #[test]
    fn min_height_clamped_column_main_resolves_grandchild_stretch() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"flex","flexDirection":"column","flexGrow":1,"flexShrink":1,"flexBasis":"0%","alignSelf":"stretch"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","flexGrow":1,"flexShrink":1,"flexBasis":"0%","alignSelf":"stretch"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","flexGrow":1,"flexShrink":1,"flexBasis":"0%","alignSelf":"stretch"},"children":[0,1]},
            {"style":{"display":"flex","flexDirection":"column","width":"390px","minHeight":"844px"},"children":[2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[3], 390.0, -1.0);
        let section = tree.get_layout(handles[2]);
        assert_eq!((section.width, section.height), (390.0, 844.0), "section: minHeight clamp 로 grow");
        let f0 = tree.get_layout(handles[0]);
        let f1 = tree.get_layout(handles[1]);
        assert_eq!((f0.width, f0.height), (195.0, 844.0), "f0: clamp 뒤 used main 이 cross 확정");
        assert_eq!((f1.x, f1.width, f1.height), (195.0, 195.0, 844.0), "f1");
    }

    /// 역방향 — 컨테이너 `align-items:stretch`(기본) 밑에서 `align-self:center` 인 자식 컨테이너는
    /// shrink-to-fit 이라 cross 가 indefinite 다. 손자 `width:50%` 는 auto 로 떨어진다 (§10.2).
    #[test]
    fn align_self_center_under_stretch_container_gives_indefinite_cross() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"50%","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignSelf":"center"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"column","width":"390px","height":"844px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 390.0, 844.0);
        let mid = tree.get_layout(handles[1]);
        let leaf = tree.get_layout(handles[0]);
        assert_eq!(leaf.width, 0.0, "indefinite cross 밑 width:50% → auto → content 0");
        assert_eq!(mid.x, 195.0, "shrink-to-fit 0 폭이 중앙(195)");
    }

    /// align-self:center + explicit height (3-b 정렬 유지 확인) — 셀 중앙 배치 + 크기 유지.
    #[test]
    fn grid_align_self_center_explicit_height_centers() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"height":"40px","alignSelf":"center"},"children":[]},
            {"style":{"display":"grid","width":"120px","height":"100px","gridTemplateColumns":["1fr"],"gridTemplateRows":["100px"]},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 120.0, 100.0);
        let c = tree.get_layout(handles[0]);
        // center → y=(100-40)/2=30, h=40.
        assert_eq!(
            (c.y, c.height),
            (30.0, 40.0),
            "align-self:center + explicit height 중앙 배치"
        );
    }

    /// grid line placement — 자식 gridColumn span (start/end 분리 → 결합 재조립).
    #[test]
    fn grid_child_column_span() {
        let mut tree = LayoutTree::new();
        // 자식0 gridColumnStart "1" + gridColumnEnd "3" (2칸 span). cols [100,100].
        let json = r#"[
            {"style":{"gridColumnStart":"1","gridColumnEnd":"3"},"children":[]},
            {"style":{"display":"grid","width":"200px","height":"50px","gridTemplateColumns":["100px","100px"],"gridTemplateRows":["50px"]},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 200.0, 50.0);
        // colStart 1 colEnd 3 → width = track0 + track1 = 200.
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.width, 200.0, "1 / 3 span → 2트랙 폭");
    }

    /// grid fr track 분배 — "1fr 2fr" at 300 → [100, 200].
    #[test]
    fn grid_fr_track_distribution() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{},"children":[]},
            {"style":{},"children":[]},
            {"style":{"display":"grid","width":"300px","height":"50px","gridTemplateColumns":["1fr","2fr"],"gridTemplateRows":["50px"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 300.0, 50.0);
        let c0 = tree.get_layout(handles[0]);
        let c1 = tree.get_layout(handles[1]);
        assert_eq!(c0.width, 100.0, "1fr = 300/3");
        assert_eq!(c1.width, 200.0, "2fr = 300/3*2");
    }

    /// grid 자식이 flex 컨테이너 — 셀 안에서 자식 배치 (재귀 solve).
    #[test]
    fn grid_child_is_flex_container() {
        let mut tree = LayoutTree::new();
        // post-order: 손자 leaf(40×20), grid 자식=flex row [손자], grid 컨테이너.
        let json = r#"[
            {"style":{"width":"40px","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"flex-start"},"children":[0]},
            {"style":{"display":"grid","width":"100px","height":"50px","gridTemplateColumns":["100px"],"gridTemplateRows":["50px"]},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 100.0, 50.0);
        // grid 자식(flex)은 셀 (0,0) 100×50.
        let flex_child = tree.get_layout(handles[1]);
        assert_eq!((flex_child.x, flex_child.y), (0.0, 0.0), "flex 셀 위치");
        assert_eq!((flex_child.width, flex_child.height), (100.0, 50.0), "flex 셀 크기");
        // 손자 leaf 는 flex 안 (0,0) 에 배치(재귀 solve 확증).
        let leaf = tree.get_layout(handles[0]);
        assert_eq!(leaf.x, 0.0, "손자 leaf x");
        assert_eq!(leaf.width, 40.0, "손자 leaf 명시 폭 유지");
    }

    /// height:auto grid 컨테이너 → 셀 bounding box 로 intrinsic 도출.
    #[test]
    fn grid_container_intrinsic_height_from_cells() {
        let mut tree = LayoutTree::new();
        // rows "40px 60px", 2 자식 auto (한 열) → bounding box height = 40+60 = 100.
        let json = r#"[
            {"style":{},"children":[]},
            {"style":{},"children":[]},
            {"style":{"display":"grid","width":"100px","gridTemplateColumns":["100px"],"gridTemplateRows":["40px","60px"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[2];
        tree.compute_layout(root, 100.0, -1.0); // height:auto sentinel
        let container = tree.get_layout(root);
        assert_eq!(container.width, 100.0, "명시 width 유지");
        assert_eq!(container.height, 100.0, "intrinsic height = 셀 bounding box (40+60)");
    }

    /// implicit auto row (gridTemplateRows 미명시) + 자식 명시 height →
    /// 셀 높이 = 자식 intrinsic content height (하드코딩 100 아님).
    /// C-1 진단이 flag 전환 선결로 확정한 grid intrinsic track 케이스.
    #[test]
    fn grid_implicit_auto_row_from_child_height() {
        let mut tree = LayoutTree::new();
        // cols "1fr 1fr" at 200 → [100,100]. rows 미명시(implicit auto).
        // 자식 2개 각 height:50px → 한 행(row-major 2열) → 셀 높이 = 자식 50.
        let json = r#"[
            {"style":{"height":"50px"},"children":[]},
            {"style":{"height":"50px"},"children":[]},
            {"style":{"display":"grid","width":"200px","height":"auto","gridTemplateColumns":["1fr","1fr"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[2];
        tree.compute_layout(root, 200.0, -1.0); // height:auto sentinel
        // 셀 높이 = 자식 명시 50 (하드코딩 100 아님).
        let c0 = tree.get_layout(handles[0]);
        let c1 = tree.get_layout(handles[1]);
        assert_eq!(c0.height, 50.0, "c0 셀 높이 = 자식 intrinsic 50 (not 100)");
        assert_eq!(c1.height, 50.0, "c1 셀 높이 = 자식 intrinsic 50 (not 100)");
        // 컨테이너 intrinsic height = row 높이 50 (1행).
        let container = tree.get_layout(root);
        assert_eq!(container.height, 50.0, "컨테이너 intrinsic = row 50");
    }

    /// implicit auto row 여러 행 — 자식 3개 2열 → 2행, 각 행 높이 = 그 행 자식 max intrinsic.
    ///
    /// **row 높이**는 max intrinsic 으로 sizing 되지만, 셀보다 **짧은 explicit-height 자식**
    /// (c0: 30 < row0 50)은 셀을 stretch 로 채우지 않고 explicit height 를 유지 + top 정렬
    /// 한다 (ADR-156 옵션 3-a 세로축 — CSS `align-self:stretch` 는 definite height 를 이기지
    /// 못함). Chrome ground truth 실측: c0 {y:0, h:30} (parity harness Case A).
    #[test]
    fn grid_implicit_auto_row_multi_row_max_height() {
        let mut tree = LayoutTree::new();
        // cols "1fr 1fr", 자식 3개 (row0: c0,c1 / row1: c2). rows 미명시.
        // c0 h=30, c1 h=50 → row0 = max(30,50)=50. c2 h=40 → row1 = 40.
        let json = r#"[
            {"style":{"height":"30px"},"children":[]},
            {"style":{"height":"50px"},"children":[]},
            {"style":{"height":"40px"},"children":[]},
            {"style":{"display":"grid","width":"200px","height":"auto","gridTemplateColumns":["1fr","1fr"]},"children":[0,1,2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[3];
        tree.compute_layout(root, 200.0, -1.0);
        // row0 셀 높이 = max(30,50) = 50. c0 은 explicit 30 유지(셀보다 짧음) + top 정렬,
        //   c1 은 explicit 50 == 셀 → 그대로 50.
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.height, 30.0, "c0 explicit height 30 (셀 50 로 stretch 안 함)");
        assert_eq!(c0.y, 0.0, "c0 top 정렬 (stretch 무효)");
        assert_eq!(tree.get_layout(handles[1]).height, 50.0, "c1 explicit 50 == 셀");
        // c2 는 row1 (y=50), 높이 40 (== 셀).
        let c2 = tree.get_layout(handles[2]);
        assert_eq!(c2.y, 50.0, "c2 row1 y = row0 height 50");
        assert_eq!(c2.height, 40.0, "row1 height = 40");
        // 컨테이너 intrinsic = row0(50) + row1(40) = 90 (row 높이는 max intrinsic 유지).
        assert_eq!(tree.get_layout(root).height, 90.0, "컨테이너 = row0+row1 = 90");
    }

    /// **명시** auto row (`gridTemplateRows:["auto","auto"]`) + placement 명시 +
    /// 부모 height:auto → 각 auto row = 그 row 자식들의 max intrinsic content height.
    ///
    /// ProgressBar/Meter 실구조 (2026-07-06 전수조사): `gridTemplateColumns:"1fr auto"`,
    /// `gridTemplateRows:"auto auto"`, 자식이 gridRowStart/End 로 row 명시. 기존
    /// implicit auto row 경로는 `template_rows.is_empty() && placement_spec.is_empty()`
    /// 두 조건 모두 요구 → 명시 rows + 명시 placement 인 본 케이스는 미측정 →
    /// grid.rs 가 auto 를 1fr 로 근사해 available_h 를 나눠 가져 컨테이너가 availH
    /// 전체로 폭발(716). CSS 는 auto row = content → 컨테이너 ~row 합.
    #[test]
    fn grid_explicit_auto_rows_measured_from_child_intrinsic() {
        let mut tree = LayoutTree::new();
        // cols "1fr auto", rows "auto auto". 부모 height:auto (availH=-1).
        // row0: label(h=20, col1)/value(h=20, col2). row1: track(h=8, col1-3).
        // → row0=20, row1=8 → 컨테이너 = 20 + 8 = 28 (availH 폭발 아님).
        let json = r#"[
            {"style":{"height":"20px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"height":"20px","gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"height":"8px","gridColumnStart":"1","gridColumnEnd":"3","gridRowStart":"2","gridRowEnd":"3"},"children":[]},
            {"style":{"display":"grid","width":"320px","gridTemplateColumns":["1fr","auto"],"gridTemplateRows":["auto","auto"]},"children":[0,1,2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[3];
        tree.compute_layout(root, 320.0, -1.0); // height:auto sentinel → availH 폭발 없어야
        // 컨테이너 height = row0(20) + row1(8) = 28 (availH 716/320 아님).
        let container = tree.get_layout(root);
        assert_eq!(
            container.height, 28.0,
            "명시 auto row = 자식 intrinsic 합 28 (availH 폭발 아님)"
        );
        // 각 셀 높이 = 그 row 자식 intrinsic.
        assert_eq!(tree.get_layout(handles[0]).height, 20.0, "row0 label = 20");
        assert_eq!(tree.get_layout(handles[2]).height, 8.0, "row1 track = 8");
        // track y = row0 height 20.
        assert_eq!(tree.get_layout(handles[2]).y, 20.0, "row1 y = row0 20");
    }

    /// 여러 행을 걸친 아이템 — 높이 미정 grid (2026-10-09, S2 IllustratedMessage horizontal:
    /// 그림이 `1fr 1fr` 두 행을 걸침). §12.7.1: fr 트랙을 지나는 아이템은 `(기여 − 고정 트랙 −
    /// gap) ÷ Σfr` 로 fr 크기를 정한다 — Chrome 96 = 46 + 4 + 46 (종전: 시작 행에 96 통째 →
    /// fr 96 → 196). §12.5.1: fr 이 없는 auto 행은 모자란 만큼 걸친 행에 균등 분배 — 24·16 +
    /// gap 4 에 그림 96 → 26 씩 → 50 · 42.
    #[test]
    fn grid_spanning_item_rows_indefinite_height() {
        for (rows, second_y) in [(r#"["1fr","1fr"]"#, 50.0), (r#"["auto","auto"]"#, 54.0)] {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"width":"96px","height":"96px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"3"}},"children":[]}},
                {{"style":{{"height":"24px","gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"1","gridRowEnd":"2","alignSelf":"end"}},"children":[]}},
                {{"style":{{"height":"16px","gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"2","gridRowEnd":"3","alignSelf":"start"}},"children":[]}},
                {{"style":{{"display":"grid","width":"400px","gridTemplateColumns":["auto","1fr"],"gridTemplateRows":{rows},"columnGap":"12px","rowGap":"4px"}},"children":[0,1,2]}}
            ]"#
            );
            let handles = tree.build_tree_batch(&json).unwrap();
            let root = handles[3];
            tree.compute_layout(root, 400.0, -1.0);
            assert_eq!(tree.get_layout(root).height, 96.0, "{rows}: container = the spanning item");
            assert_eq!(tree.get_layout(handles[2]).y, second_y, "{rows}: second row y");
        }
    }

    /// 걸친 아이템의 모자란 만큼은 **content 크기 트랙에만** 나눈다 (CSS-GRID-1 §12.5.1 — 고정 트랙
    /// 은 늘지 않는다). S2 SelectBox 가로 (2026-11-25, Chromium): `min-content 2px min-content`
    /// 에서 48 그림이 1 · 2 행을 걸치면 행 = 46 · 2 · 0 (종전: 고정 2px 행에도 나눠 24 · 2).
    #[test]
    fn grid_spanning_item_skips_fixed_tracks() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"48px","height":"48px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"3"},"children":[]},
            {"style":{"height":"18px","gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"1","gridRowEnd":"2","alignSelf":"center"},"children":[]},
            {"style":{"height":"18px","gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"2","gridRowEnd":"3","alignSelf":"center"},"children":[]},
            {"style":{"display":"grid","width":"300px","gridTemplateColumns":["min-content","1fr"],"gridTemplateRows":["min-content","2px","min-content"]},"children":[0,1,2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[3];
        tree.compute_layout(root, 300.0, -1.0);
        assert_eq!(tree.get_layout(root).height, 48.0, "rows 46 + 2 + 0");
        assert_eq!(tree.get_layout(handles[1]).y, 14.0, "label centred in the 46 row");
        assert_eq!(tree.get_layout(handles[2]).y, 38.0, "description centred on the 2px row");
        // The same box as a grid item: its height is definite (48) when its parent places it — the
        // fixed 2px track counts at 2, not at the description's 18 (it was 30 · 2 · 16).
        let mut tree = LayoutTree::new();
        let nested = json.replace(
            r#"{"style":{"display":"grid","width":"300px""#,
            r#"{"style":{"display":"grid","height":"48px","width":"300px""#,
        );
        let handles = tree.build_tree_batch(&nested).unwrap();
        tree.compute_layout(handles[3], 300.0, 48.0);
        assert_eq!(tree.get_layout(handles[1]).y, 14.0, "definite: label centred in the 46 row");
        assert_eq!(tree.get_layout(handles[2]).y, 38.0, "definite: description on the 2px row");
    }

    /// auto 트랙 기여값은 자식 **자신의 min/max** 로 clamp 된다 (CSS-GRID-1 §12.5).
    ///
    /// 콘텐츠가 없고 `min-height` 만 선언한 자식은 content 측정이 0 이라, clamp 없이는
    /// auto row 가 통째로 0 으로 무너진다. 실제로 Frame 프리셋(대시보드/Holy Grail)의
    /// header·navigation 밴드가 이 경로로 캔버스에서 사라졌다 — 같은 자리에 `height` 를
    /// 주면 60 이 나오고 `minHeight` 는 0 이던 비대칭(2026-07-26 실측).
    #[test]
    fn grid_auto_row_honors_child_min_height() {
        let mut tree = LayoutTree::new();
        // rows "auto 1fr": row0 = 빈 자식(min-height 60만) / row1 = 빈 자식.
        let json = r#"[
            {"style":{"minHeight":"60px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"2","gridRowEnd":"3"},"children":[]},
            {"style":{"display":"grid","width":"400px","height":"300px","gridTemplateColumns":["1fr"],"gridTemplateRows":["auto","1fr"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 300.0);
        assert_eq!(
            tree.get_layout(handles[0]).height,
            60.0,
            "빈 자식의 min-height 가 auto row 기여값 — clamp 누락 시 0"
        );
        assert_eq!(
            tree.get_layout(handles[1]).height,
            240.0,
            "1fr row = 남은 높이 300 - 60"
        );
        assert_eq!(tree.get_layout(handles[1]).y, 60.0, "row1 y = row0 높이");
    }

    /// `fr` · `auto` 열의 base 는 최소 기여다 — `min-width: 0` · scroll container 는 내용 아래로 준다
    /// (Chrome 표는 parity `gridColumnMinimum`).
    #[test]
    fn grid_column_shrinks_below_content_with_zero_minimum() {
        for (item, expected) in [
            (r#""minWidth":"0px""#, 171.0),
            (r#""overflowX":"hidden","overflowY":"hidden""#, 171.0),
            (r#""minHeight":"0px""#, 142.0),
        ] {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"width":"80px","height":"20px"}},"children":[]}},
                {{"style":{{"width":"200px","height":"20px"}},"children":[]}},
                {{"style":{{"display":"flex",{item}}},"children":[0]}},
                {{"style":{{"display":"flex",{item}}},"children":[1]}},
                {{"style":{{"display":"grid","width":"358px","columnGap":"16px","gridTemplateColumns":["1fr","1fr"]}},"children":[2,3]}}
            ]"#
            );
            let handles = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(handles[4], 358.0, -1.0);
            assert_eq!(tree.get_layout(handles[2]).width, expected, "{item}");
        }
    }

    /// auto **column** 도 같은 계약 — 빈 자식의 `min-width` 가 트랙 기여값.
    #[test]
    fn grid_auto_column_honors_child_min_width() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"minWidth":"120px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"display":"grid","width":"400px","height":"100px","gridTemplateColumns":["auto","1fr"],"gridTemplateRows":["1fr"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 100.0);
        assert_eq!(
            tree.get_layout(handles[0]).width,
            120.0,
            "빈 자식의 min-width 가 auto column 기여값"
        );
        assert_eq!(tree.get_layout(handles[1]).x, 120.0, "1fr col x = auto col 폭");
    }

    /// `max-height` 는 기여값을 **낮추는** 방향으로도 걸린다 (clamp 는 양방향).
    #[test]
    fn grid_auto_row_clamps_child_contribution_by_max_height() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"height":"200px","maxHeight":"80px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"display":"grid","width":"400px","gridTemplateColumns":["1fr"],"gridTemplateRows":["auto"]},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, -1.0);
        assert_eq!(
            tree.get_layout(handles[1]).height,
            80.0,
            "max-height 가 auto row 기여값 상한"
        );
    }

    /// 명시 auto **column** (`gridTemplateColumns:["1fr","auto"]`) → auto col =
    /// 그 col 자식들의 max intrinsic content width (1fr 근사 아님).
    ///
    /// ProgressBar 실구조 (2026-07-06 cross-check): `gridTemplateColumns:"1fr auto"`
    /// 에서 CSS 는 auto col = value content(~29), 1fr = 나머지(~307). grid.rs 는 auto 를
    /// 1fr 로 근사해 available 을 반반 분배(180/168) → value 폭 발산 + 중앙으로 밀림.
    /// auto row 와 대칭인 column intrinsic 측정.
    #[test]
    fn grid_explicit_auto_column_measured_from_child_intrinsic() {
        let mut tree = LayoutTree::new();
        // cols "1fr auto" at 320. col0(1fr) label / col1(auto) value(w=30 명시).
        // → auto col1 = 30, 1fr col0 = 320 - 30 - gap0 = 290.
        let json = r#"[
            {"style":{"height":"20px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"width":"30px","height":"20px","gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"display":"grid","width":"320px","gridTemplateColumns":["1fr","auto"],"gridTemplateRows":["auto"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 320.0, -1.0);
        // auto col1(value) = 자식 intrinsic 30 (1fr 근사 168 아님).
        let val = tree.get_layout(handles[1]);
        assert_eq!(val.width, 30.0, "auto col = 자식 intrinsic 30 (not 1fr 근사)");
        // value 는 우측 정렬: x = 320 - 30 = 290.
        assert_eq!(val.x, 290.0, "auto col 우측 (1fr 이 나머지 흡수)");
        // 1fr col0(label) = 320 - 30 = 290.
        assert_eq!(tree.get_layout(handles[0]).width, 290.0, "1fr = 나머지 290");
    }

    /// px col + auto col 혼합: px col 고정, auto col 만 intrinsic 측정.
    #[test]
    fn grid_mixed_px_and_auto_columns_preserve_px() {
        let mut tree = LayoutTree::new();
        // cols "100px auto" at 320. col0(100px 고정) / col1(auto=자식 40).
        let json = r#"[
            {"style":{"width":"60px","height":"20px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"width":"40px","height":"20px","gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"display":"grid","width":"320px","gridTemplateColumns":["100px","auto"],"gridTemplateRows":["auto"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 320.0, -1.0);
        // **트랙 폭 ≠ 자식 폭** (2026-07-27 정정): col0 은 100px 고정이지만, 그 안의
        //   자식은 `width:60px` 명시라 stretch 되지 않고 60 을 유지한다 (CSS-ALIGN-3
        //   §4.1 — stretch 는 크기가 auto 일 때만). 구 assertion 은 자식 폭에 트랙 폭
        //   100 을 기대해 결함을 고정하고 있었다. Chrome 실측: c0=(0,0,**60**,20).
        //   트랙이 100 인 근거는 형제 x=100 이 그대로 증명한다.
        assert_eq!(tree.get_layout(handles[0]).width, 60.0, "자식 명시 60 유지(트랙 100 아님)");
        assert_eq!(tree.get_layout(handles[1]).width, 40.0, "auto col = 자식 intrinsic 40");
        // col1 x = 100(col0) + 0(gap 없음) = 100 — 트랙 폭 100 의 증거.
        assert_eq!(tree.get_layout(handles[1]).x, 100.0, "col1 x = col0 트랙 폭 100");
    }

    /// **implicit auto row (gridTemplateRows 미명시) + placement 명시** — Slider 실구조.
    ///
    /// Slider (2026-07-06 전수조사): `gridTemplateColumns:"1fr auto"`, **gridTemplateRows
    /// 없음** (catalog/implicitStyles 모두 rows 미방출), 자식이 gridRowStart 로 row 명시
    /// (label/output=row1, track=row2). 기존 auto row 측정 두 경로 모두 미커버:
    ///   - 경로 A(implicit_all_auto): `placement_spec.is_empty()` 요구 → placement 있어 실패
    ///   - 경로 B(has_auto_row): `template_rows` 에 "auto" 토큰 요구 → 빈 문자열이라 실패
    /// → `template_rows` 빈 문자열 그대로 grid.rs 전달 → row_tracks 0개 →
    /// cell_bounds_for_child 가 row2 를 track 부재로 y=row_gap 위치에 배치 + height=100
    /// fallback → 전 자식 겹침(track/label 겹침) + height 폭발. CSS 는 row1(20)+gap(4)+
    /// row2(8) = 32, track y=24.
    #[test]
    fn grid_implicit_auto_row_with_placement_slider_realstruct() {
        let mut tree = LayoutTree::new();
        // cols "1fr auto" (rows 미명시), rowGap 4. 부모 height:auto (availH=-1).
        // row0: label(h20, col1)/output(h20, col2). row1: track(h8, col1-3).
        // CSS 기대: 컨테이너 = 20 + gap4 + 8 = 32. track y = 20 + gap4 = 24.
        let json = r#"[
            {"style":{"height":"20px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"height":"20px","gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"width":"100%","height":"8px","gridColumnStart":"1","gridColumnEnd":"3","gridRowStart":"2","gridRowEnd":"3"},"children":[]},
            {"style":{"display":"grid","width":"348px","rowGap":"4px","gridTemplateColumns":["1fr","auto"]},"children":[0,1,2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[3];
        tree.compute_layout(root, 348.0, -1.0); // height:auto sentinel
        // 컨테이너 height = row0(20) + rowGap(4) + row1(8) = 32 (height 폭발/겹침 아님).
        let container = tree.get_layout(root);
        assert_eq!(
            container.height, 32.0,
            "implicit auto row + placement = row0(20)+gap(4)+row1(8) = 32"
        );
        // 각 셀 높이 = 그 row 자식 intrinsic (100 fallback 아님).
        assert_eq!(tree.get_layout(handles[0]).height, 20.0, "row0 label = 20 (not 100)");
        assert_eq!(tree.get_layout(handles[2]).height, 8.0, "row1 track = 8 (not 100)");
        // label row1 y=0, track row2 y = row0(20) + gap(4) = 24 (겹침 아님).
        assert_eq!(tree.get_layout(handles[0]).y, 0.0, "label row0 y=0");
        assert_eq!(tree.get_layout(handles[2]).y, 24.0, "track row1 y = row0 20 + gap 4 = 24");
        // track 은 col1-3 span → 전체 폭 348.
        assert_eq!(tree.get_layout(handles[2]).width, 348.0, "track span 전체 348");
    }

    /// ProgressBar 실구조 통합: `gridTemplateColumns:"1fr auto"` + `gridTemplateRows:"auto auto"`
    /// 동시 auto (row·column 양쪽 측정 경로 동시 실행) + placement 명시.
    /// row·column 결과 explicit assertion 으로 두 측정 경로 상호작용 확증.
    #[test]
    fn grid_progressbar_realstruct_row_and_col_auto() {
        let mut tree = LayoutTree::new();
        // cols "1fr auto" / rows "auto auto" at 320.
        // row0: label(col1, h20) / value(col2, w30 h20). row1: track(col1-3, h8, w100%).
        // → col1(auto)=value 30, col0(1fr)=320-30=290. row0=20, row1=8.
        let json = r#"[
            {"style":{"width":"60px","height":"20px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"width":"30px","height":"20px","gridColumnStart":"2","gridColumnEnd":"3","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"width":"100%","height":"8px","gridColumnStart":"1","gridColumnEnd":"3","gridRowStart":"2","gridRowEnd":"3"},"children":[]},
            {"style":{"display":"grid","width":"320px","gridTemplateColumns":["1fr","auto"],"gridTemplateRows":["auto","auto"]},"children":[0,1,2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        let root = handles[3];
        tree.compute_layout(root, 320.0, -1.0);
        // 컨테이너 = row0(20) + row1(8) = 28 (availH 폭발 아님).
        assert_eq!(tree.get_layout(root).height, 28.0, "컨테이너 = row0+row1 = 28");
        // column: auto col1(value) = 30, 1fr col0(label) = 290.
        assert_eq!(tree.get_layout(handles[1]).width, 30.0, "value auto col = intrinsic 30");
        assert_eq!(tree.get_layout(handles[1]).x, 290.0, "value 우측 (1fr 흡수 후)");
        // **트랙 폭 ≠ 자식 폭** (2026-07-27 정정) — label 은 `width:60px` 명시라 1fr
        //   트랙(290)으로 늘어나지 않는다. Chrome 실측: label=(0,0,**60**,20).
        //   트랙이 290 인 근거는 형제 value.x=290 이 증명한다.
        assert_eq!(tree.get_layout(handles[0]).width, 60.0, "label 명시 60 유지(1fr 290 아님)");
        // row: row0=20 (label/value), row1=8 (track), track y=20.
        assert_eq!(tree.get_layout(handles[0]).height, 20.0, "row0 label = 20");
        assert_eq!(tree.get_layout(handles[2]).height, 8.0, "row1 track = 8");
        assert_eq!(tree.get_layout(handles[2]).y, 20.0, "track row1 y = row0 20");
        // track 은 col1-3 span → 전체 폭 320.
        assert_eq!(tree.get_layout(handles[2]).width, 320.0, "track span 전체 320");
    }

    /// auto column + gridColumnStart 미명시 → row-major col fallback(i % col_count).
    /// c0→col0, c1→col1 (i % row_count 로 뭉치는 버그 회귀 방지).
    #[test]
    fn grid_auto_column_col_major_fallback() {
        let mut tree = LayoutTree::new();
        // cols "auto auto", 자식 2개 placement 미명시. row-major: c0→col0(w40), c1→col1(w60).
        let json = r#"[
            {"style":{"width":"40px","height":"20px"},"children":[]},
            {"style":{"width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"grid","width":"300px","gridTemplateColumns":["auto","auto"],"gridTemplateRows":["auto"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 300.0, -1.0);
        // col0 = c0 intrinsic 40, col1 = c1 intrinsic 60 (둘 다 col0 로 뭉치지 않음).
        assert_eq!(tree.get_layout(handles[0]).width, 40.0, "c0 → col0 = 40");
        assert_eq!(tree.get_layout(handles[1]).width, 60.0, "c1 → col1 = 60");
        assert_eq!(tree.get_layout(handles[0]).x, 0.0, "c0 col0 x=0");
        // col0 폭 = 내용 40 + §12.8 여유 분배 100 = 140 (Chrome 실측: c1.x=140).
        // **트랙 폭 ≠ 자식 폭** — 자식은 40/60 그대로고, 열 분리는 이 x 가 증명한다.
        assert_eq!(tree.get_layout(handles[1]).x, 140.0, "c1 col1 x = col0 트랙 140");
    }

    /// 명시 auto row 혼합: px row 는 고정 유지, auto row 만 intrinsic 측정.
    ///
    /// px row(40) 는 트랙 크기로 고정되지만, 그 row 의 **짧은 explicit 자식**(c0: 20)은
    /// stretch 로 셀을 채우지 않고 explicit height 유지 + top 정렬한다 (ADR-156 옵션 3-a
    /// 세로축). row0=40px 인 증거는 c1.y=40 (row1 시작). Chrome ground truth 실측:
    /// c0 {y:0, h:20} (parity harness Case D).
    #[test]
    fn grid_mixed_px_and_auto_rows_preserve_px() {
        let mut tree = LayoutTree::new();
        // rows "40px auto". row0 자식 h=20(셀 40 안에서 20 유지), row1 자식 h=25(auto 측정).
        let json = r#"[
            {"style":{"height":"20px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"height":"25px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"2","gridRowEnd":"3"},"children":[]},
            {"style":{"display":"grid","width":"200px","gridTemplateColumns":["1fr"],"gridTemplateRows":["40px","auto"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 200.0, -1.0);
        // c0 은 explicit 20 유지(px row 40 로 stretch 안 함) + top 정렬.
        assert_eq!(tree.get_layout(handles[0]).height, 20.0, "c0 explicit 20 유지(셀 40)");
        assert_eq!(tree.get_layout(handles[0]).y, 0.0, "c0 top 정렬");
        assert_eq!(tree.get_layout(handles[1]).height, 25.0, "auto row = 자식 intrinsic 25");
        // px row 는 여전히 40 (c1 이 row1 = y=40 에서 시작 → row0 트랙 40 고정 증거).
        assert_eq!(tree.get_layout(handles[1]).y, 40.0, "row1 y = px row 40");
        assert_eq!(tree.get_layout(handles[2]).height, 65.0, "컨테이너 = 40 + 25 = 65");
    }

    /// 명시 auto row — placement 로 중간 row 건너뜀 → 빈 auto row = 0.
    #[test]
    fn grid_explicit_auto_row_skipped_is_zero() {
        let mut tree = LayoutTree::new();
        // rows "auto auto auto". 자식은 row1(gridRowStart:1)·row3(gridRowStart:3)만 → row2 빈 auto.
        let json = r#"[
            {"style":{"height":"20px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"1","gridRowEnd":"2"},"children":[]},
            {"style":{"height":"30px","gridColumnStart":"1","gridColumnEnd":"2","gridRowStart":"3","gridRowEnd":"4"},"children":[]},
            {"style":{"display":"grid","width":"200px","gridTemplateColumns":["1fr"],"gridTemplateRows":["auto","auto","auto"]},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 200.0, -1.0);
        assert_eq!(tree.get_layout(handles[0]).height, 20.0, "row0 = 20");
        assert_eq!(tree.get_layout(handles[1]).height, 30.0, "row2 = 30");
        // row1 빈 auto = 0 → row2 자식 y = row0(20) + row1(0) = 20.
        assert_eq!(tree.get_layout(handles[1]).y, 20.0, "빈 auto row1=0 → row2 y=20");
        assert_eq!(tree.get_layout(handles[2]).height, 50.0, "컨테이너 = 20+0+30 = 50");
    }

    // ── 컨테이너 own padding — 자식 available 감산 + 좌표 offset + percent ctx ──

    /// 부모 padding → 자식 available 은 content 폭, 자식 좌표는 padding 안쪽 원점.
    #[test]
    fn block_parent_padding_shrinks_child_avail_and_offsets_origin() {
        let mut tree = LayoutTree::new();
        // 부모 border-box 300 + padding 20 사방 → content 260.
        // auto 자식 stretch = 260, 좌표 (20, 20).
        let json = r#"[
            {"style":{"height":"30px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px","paddingTop":"20px","paddingRight":"20px","paddingBottom":"20px","paddingLeft":"20px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c0 = tree.get_layout(handles[0]);
        assert_eq!(c0.width, 260.0, "auto 자식 stretch = 부모 content 폭");
        assert_eq!(c0.x, 20.0, "부모 padding-left 안쪽 원점");
        assert_eq!(c0.y, 20.0, "부모 padding-top 안쪽 원점");
    }

    /// flex 부모 padding → 동일 (available 감산 + 원점 offset).
    #[test]
    fn flex_parent_padding_shrinks_avail_and_offsets_origin() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"50px","height":"30px"},"children":[]},
            {"style":{"display":"flex","width":"300px","height":"100px","paddingTop":"10px","paddingLeft":"10px","paddingRight":"10px","paddingBottom":"10px","justifyContent":"flex-end"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c0 = tree.get_layout(handles[0]);
        // main avail = 300-20=280, flex-end → x = 10(offset) + 280-50 = 240.
        assert_eq!(c0.x, 240.0, "flex-end 위치가 content 폭 기준 + padding offset");
        assert_eq!(c0.y, 10.0, "padding-top offset");
    }

    /// grid 부모 padding → 1fr 트랙이 content 폭 기준, 셀 좌표 offset.
    #[test]
    fn grid_parent_padding_shrinks_tracks_and_offsets_cells() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{},"children":[]},
            {"style":{},"children":[]},
            {"style":{"display":"grid","width":"220px","height":"100px","gridTemplateColumns":["1fr","1fr"],"gridTemplateRows":["50px"],"paddingTop":"10px","paddingLeft":"10px","paddingRight":"10px","paddingBottom":"10px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        let c0 = tree.get_layout(handles[0]);
        let c1 = tree.get_layout(handles[1]);
        assert_eq!(c0.width, 100.0, "1fr = (220-20)/2");
        assert_eq!(c0.x, 10.0, "셀 x = padding-left offset");
        assert_eq!(c1.x, 110.0, "셀2 x = 10 + 100");
        assert_eq!(c0.y, 10.0, "셀 y = padding-top offset");
    }

    // ── position:absolute (out-of-flow) ──
    //
    // 2026-07-14: 엔진이 absolute/inset 을 아예 읽지 않아 absolute 자식이 항상 부모
    //   원점(0,0)에 고정되던 버그 회귀 게이트 (SliderThumb 가 value 위치로 안 가던 원인).

    #[test]
    fn absolute_child_positioned_by_inset() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"position":"absolute","left":"30px","top":"10px","width":"20px","height":"20px","insetLeft":"30px","insetTop":"10px"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.x, 30.0, "insetLeft 가 x 로 반영");
        assert_eq!(c.y, 10.0, "insetTop 이 y 로 반영");
        assert_eq!((c.width, c.height), (20.0, 20.0));
    }

    #[test]
    fn absolute_auto_width_block_container_shrinks_to_fit() {
        // CSS 2.1 §10.3.7 — left · right 가 동시에 지정되지 않은 auto 폭 absolute 상자는 shrink-to-fit.
        //   2026-09-24 사용자 신고: absolute Disclosure (block > 헤더 `width:100%` + 텍스트 본문) 가 캔버스
        //   1920 (containing block) / Chrome 168. 텍스트 leaf 와 `%` 자식 모두 containing block 이 아니라
        //   내용 폭에 풀려야 한다.
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"flex","width":"100%","height":"36px","paddingLeft":"12px","paddingRight":"12px","contentMinWidth":59,"contentMaxWidth":59},"children":[]},
            {"style":{"display":"block","height":"20px","contentMinWidth":40,"contentMaxWidth":144},"children":[]},
            {"style":{"display":"block","position":"absolute","insetLeft":"10px","insetTop":"10px","paddingLeft":"12px","paddingRight":"12px"},"children":[0,1]},
            {"style":{"display":"block","position":"relative","width":"1920px","height":"400px"},"children":[2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[3], 1920.0, 400.0);
        let abs = tree.get_layout(handles[2]);
        assert_eq!(abs.x, 10.0);
        assert_eq!(abs.width, 168.0, "max-content 144 + padding 24 (containing block 1920 아님)");
        let header = tree.get_layout(handles[0]);
        assert_eq!(header.width, 144.0, "헤더 100% = shrink-to-fit 된 content 폭");
    }

    #[test]
    fn absolute_auto_width_shrink_to_fit_is_bounded_by_available_space() {
        // 가용 폭 (containing block − left − margin) 이 max-content 보다 작으면 min-content 하한까지 줄고,
        // left · right 가 둘 다 지정되면 종전대로 stretch.
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"20px","contentMinWidth":40,"contentMaxWidth":300},"children":[]},
            {"style":{"display":"block","position":"absolute","insetLeft":"50px"},"children":[0]},
            {"style":{"display":"block","height":"20px","contentMinWidth":40,"contentMaxWidth":300},"children":[]},
            {"style":{"display":"block","position":"absolute","insetLeft":"20px","insetRight":"30px"},"children":[2]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[1,3]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[4], 400.0, 400.0);
        assert_eq!(tree.get_layout(handles[1]).width, 150.0, "가용 200 − left 50 = 150 (max-content 300 보다 작다)");
        assert_eq!(tree.get_layout(handles[3]).width, 150.0, "양측 inset = stretch 200 − 20 − 30");
    }

    #[test]
    fn absolute_child_percent_inset_uses_containing_block() {
        let mut tree = LayoutTree::new();
        // containing block = 부모 padding box (200×100). left:50% → 100.
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"50%","width":"20px","height":"20px"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.x, 100.0, "left:50% = containing block 폭의 절반");
    }

    #[test]
    fn absolute_child_inset_origin_is_padding_box_not_content_box() {
        let mut tree = LayoutTree::new();
        // CSS: containing block = 부모 **padding box** — inset 원점은 border 안쪽 (padding 포함),
        //   % 기준 크기도 padding box (border 제외). ADR-234 3d: ListBoxItem `[slot="icon"] { left: 12px }`
        //   (항목 padding-left 34) 가 Chrome 12 인데 엔진은 content 원점 기준 46 을 냈다.
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"12px","insetTop":"50%","marginTop":"-8px","width":"16px","height":"16px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","position":"relative","width":"200px","height":"50px","paddingLeft":"34px","paddingTop":"4px","paddingBottom":"4px","borderLeft":"2px","borderTop":"2px","borderRight":"2px","borderBottom":"2px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.x, 14.0, "border 2 + left 12 (padding 34 를 더하지 않는다)");
        // padding box 높이 = 50 − border 4 = 46 → 50% = 23, border 2 + 23 − 8 = 17.
        assert_eq!(c.y, 17.0, "top:50% 는 padding box 높이 기준");
    }

    #[test]
    fn absolute_child_in_auto_height_padded_container_centers_on_padding_box() {
        let mut tree = LayoutTree::new();
        // auto 높이 컨테이너 (in-flow 자식 42 + padding 4/4 → border-box 50): top:50% = 25 → −8 = 17
        //   (Chrome). solver 반환 (auto 축 content-box 42) 로 containing block 을 잡으면 13.
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"12px","insetTop":"50%","marginTop":"-8px","width":"16px","height":"16px"},"children":[]},
            {"style":{"width":"100px","height":"42px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","position":"relative","width":"200px","paddingLeft":"34px","paddingTop":"4px","paddingBottom":"4px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        let p = tree.get_layout(handles[2]);
        assert_eq!(p.height, 50.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!((c.x, c.y), (12.0, 17.0));
    }

    #[test]
    fn absolute_flex_container_keeps_its_padding_and_border_in_border_box() {
        let mut tree = LayoutTree::new();
        // Live Builder regression: 두 Button(69×30)을 row Frame(gap 20, padding 20,
        // border 2) 안에 둔 뒤 Frame 자체를 absolute로 전환한다. Frame의 content-box는
        // 69 + 20 + 69 = 158, 30 이지만, CSS border-box는 202×74여야 한다.
        let json = r#"[
            {"style":{"width":"69px","height":"30px"},"children":[]},
            {"style":{"width":"69px","height":"30px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","position":"absolute","insetLeft":"92px","insetTop":"224px","columnGap":"20px","paddingTop":"20px","paddingRight":"20px","paddingBottom":"20px","paddingLeft":"20px","borderTop":"2px","borderRight":"2px","borderBottom":"2px","borderLeft":"2px"},"children":[0,1]},
            {"style":{"display":"block","position":"relative","width":"390px","height":"844px"},"children":[2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[3], 390.0, 844.0);

        let frame = tree.get_layout(handles[2]);
        assert_eq!(frame.x, 92.0, "absolute left inset 유지");
        assert_eq!(frame.y, 224.0, "absolute top inset 유지");
        assert_eq!(
            (frame.width, frame.height),
            (202.0, 74.0),
            "absolute Frame도 padding(40)과 border(4)를 포함한 border-box여야 한다",
        );
    }

    #[test]
    fn absolute_child_negative_margin_offsets_center() {
        let mut tree = LayoutTree::new();
        // **SliderThumb 실제 케이스**: 트랙 350×8, thumb 18px, value=50%.
        //   left:50% + marginLeft:-9 → x = 175 - 9 = 166 (중심 175).
        //   top:trackHeight/2 - thumbSize/2 = 4 - 9 = -5 (중심 4) — 음수 inset 허용.
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"50%","insetTop":"-5px","marginLeft":"-9px","width":"18px","height":"18px"},"children":[]},
            {"style":{"display":"grid","position":"relative","width":"350px","height":"8px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.x, 166.0, "left:50%(175) + marginLeft:-9 → 166 (중심 175)");
        assert_eq!(c.y, -5.0, "음수 insetTop 보존 (트랙 위로 넘침 — 중심 4)");
        // 중심이 DOM(175, 4) 과 일치.
        assert_eq!(c.x + c.width / 2.0, 175.0, "thumb 중심 x = DOM 과 동일");
        assert_eq!(c.y + c.height / 2.0, 4.0, "thumb 중심 y = 트랙 세로 중앙");
    }

    // ── flex-basis ────────────────────────────────────────────────────────
    //
    // `NodeStyle.flex_basis` 는 선언·역직렬화만 되고 **write_flex_item 이 항상 AUTO(-1)
    // 를 써넣어** flex.rs 의 basis 해석 우선순위(명시 basis → width → content)에
    // 명시 basis 가 도달하지 못했다 (inset_* 와 동형 silent failure).
    //
    // 실제 사고 (TagGroup labelPosition="side"): TagList 가 `flex:1`(grow 1, basis 0%)
    //   인데 basis 가 AUTO → content(칩 합산 폭)로 fallback → 컨테이너를 넘겨 wrap →
    //   Label 옆이 아니라 **둘째 줄**로 밀림. DOM 은 basis 0 이 이겨 정상 가로 배치.

    /// `%` flex-basis 는 main 이 **indefinite** 면 `content` 로 취급 (CSS §9.2.3).
    ///
    /// **Why (DatePicker, 2026-07-14)**: DatePicker(column, width auto) > SelectTrigger
    ///   (row, width auto — 부모 cross 가 auto 라 indefinite) > DateInput(`flex:1` → basis 0%).
    ///   `0%` 를 그대로 0 으로 두면 grow 할 free space 도 없어(indefinite) DateInput 이
    ///   **w=0 으로 붕괴** → DatePicker 가 Label 폭(74)까지만 수축 (DOM 은 113).
    ///   basis 를 content 로 보면 intrinsic 폭(71)이 살아 trigger/DatePicker 가 콘텐츠를 감싼다.
    /// DatePicker 실측 회귀 (2026-07-14 2차): `height:100%` 자식이 **explicit height 부모** 안에서
    /// 0 이 되면 안 된다.
    ///
    /// 실측 batch: SelectTrigger(row, height 30px explicit, padding 4/4, border 1/1)
    ///   > DateInput(width 102px, `height:100%`, flex:1 basis 0%).
    /// trigger content-box = 30 - 8 - 2 = 20 → DateInput height 20 이어야 한다.
    /// 회귀 시 h=0 (Skia DateInput 이 안 보임).
    #[test]
    fn percent_height_child_resolves_against_explicit_parent_content_box() {
        let mut tree = LayoutTree::new();
        // post-order: DateInput(0), SelectIcon(1), SelectTrigger(2)
        let json = r#"[
            {"style":{"display":"block","width":"102px","height":"100%","flexGrow":1,"flexShrink":1,"flexBasis":"0%","minWidth":"0px"},"children":[]},
            {"style":{"display":"block","width":"18px","height":"18px","flexShrink":0},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center","columnGap":"4px","height":"30px","width":"100%",
                      "paddingTop":"4px","paddingBottom":"4px","paddingLeft":"12px","paddingRight":"4px",
                      "borderTop":"1px","borderBottom":"1px","borderLeft":"1px","borderRight":"1px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 390.0, 400.0);

        let di = tree.get_layout(handles[0]);
        assert_eq!(di.height, 20.0, "height:100% 가 0 으로 붕괴 (부모 content-box 20)");
        let trg = tree.get_layout(handles[2]);
        assert_eq!(trg.height, 30.0, "trigger 가 explicit 30 을 유지해야 함");
    }

    /// 위와 동일하나 **실측 전체 체인** (body block > DatePicker column > trigger row > DateInput).
    /// live 에서 DateInput h=0 / trigger h=28 로 나오던 회귀 — 부모 체인을 포함해야 재현된다.
    #[test]
    fn datepicker_full_chain_dateinput_percent_height_not_zero() {
        let mut tree = LayoutTree::new();
        // post-order: Label(0), DateInput(1), SelectIcon(2), SelectTrigger(3), DatePicker(4), body(5)
        // live batch 실측 그대로 (2026-07-14) — body 는 width/height explicit.
        let json = r#"[
            {"style":{"display":"block","width":"fit-content","height":"20px","minWidth":"74px","flexShrink":0},"children":[]},
            {"style":{"display":"block","width":"102px","height":"100%","flexGrow":1,"flexShrink":1,"flexBasis":"0%","minWidth":"0px"},"children":[]},
            {"style":{"display":"block","width":"18px","height":"18px","flexShrink":0},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center","columnGap":"4px","rowGap":"4px","height":"30px","width":"100%",
                      "paddingTop":"4px","paddingBottom":"4px","paddingLeft":"12px","paddingRight":"4px",
                      "borderTop":"1px","borderBottom":"1px","borderLeft":"1px","borderRight":"1px"},"children":[1,2]},
            {"style":{"display":"flex","flexDirection":"column","alignItems":"flex-start","rowGap":"4px","columnGap":"4px"},"children":[0,3]},
            {"style":{"display":"block","width":"390px","height":"844px","overflowX":"auto","overflowY":"auto"},"children":[4]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[5], 390.0, 844.0);

        // block body 는 DatePicker(block-level)를 390 으로 **stretch** → 그 안의
        //   trigger `width:100%` 도 390 이어야 한다(DOM 실측 390). shrink-to-fit 으로
        //   오판하면 trigger 가 콘텐츠 폭(160)으로 수축한다.
        let dp = tree.get_layout(handles[4]);
        assert_eq!(dp.width, 390.0, "block 부모 안 DatePicker 는 390 으로 stretch");
        let trg_w = tree.get_layout(handles[3]).width;
        assert_eq!(trg_w, 390.0, "trigger width:100% → 390 (160 으로 수축 회귀)");

        let di = tree.get_layout(handles[1]);
        let trg = tree.get_layout(handles[3]);
        assert_eq!(trg.height, 30.0, "trigger explicit height 30 유지 (live 28 회귀)");
        assert_eq!(di.height, 20.0, "DateInput height:100% → 부모 content-box 20 (live 0 회귀)");
    }

    /// `flex:1`(basis 0%) 자식이 **definite main 컨테이너 안에서 grow** 해야 한다.
    ///
    /// 회귀 (2026-07-14, DatePicker): column DatePicker 의 `align-items:flex-start` 가
    ///   **cross 를 명시한 자식(SelectTrigger `width:100%`)에게까지** indefinite width 를
    ///   내려 → trigger 의 main(row=width) 이 indefinite → flex.rs Step 0 early-return 으로
    ///   **grow 분배 전체 skip** → `flex:1`(basis 0%) DateInput 이 **폭 0** 으로 붕괴.
    ///   (DOM 은 grow 로 308.) `align-items` 는 auto-cross 자식만 대상이다.
    #[test]
    fn flex_grow_basis_zero_child_grows_in_definite_main_container() {
        let mut tree = LayoutTree::new();
        // live batch 실측 그대로 (2026-07-14, JS 가 intrinsic width 를 굳히지 않게 고친 뒤):
        //   DateInput 은 width 없음 + `flex:1`(grow 1 / basis 0%) + minWidth 0.
        // post-order: Label(0), DateInput(1), SelectIcon(2), SelectTrigger(3), DatePicker(4), body(5)
        let json = r#"[
            {"style":{"display":"block","width":"fit-content","height":"20px","minWidth":"74px","flexShrink":0},"children":[]},
            {"style":{"display":"block","height":"100%","flexGrow":1,"flexShrink":1,"flexBasis":"0%","minWidth":"0px"},"children":[]},
            {"style":{"display":"block","width":"18px","height":"18px","flexShrink":0},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center","columnGap":"4px","rowGap":"4px","height":"30px","width":"100%",
                      "paddingTop":"4px","paddingBottom":"4px","paddingLeft":"12px","paddingRight":"4px",
                      "borderTop":"1px","borderBottom":"1px","borderLeft":"1px","borderRight":"1px"},"children":[1,2]},
            {"style":{"display":"flex","flexDirection":"column","alignItems":"flex-start","rowGap":"4px","columnGap":"4px"},"children":[0,3]},
            {"style":{"display":"block","width":"390px","height":"844px","overflowX":"auto","overflowY":"auto"},"children":[4]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[5], 390.0, 844.0);

        let trg = tree.get_layout(handles[3]);
        assert_eq!(trg.width, 390.0, "trigger width:100% → 390");

        // trigger content-box = 390 - paddingL 12 - paddingR 4 - border 2 = 372.
        // 372 - icon 18 - gap 4 = 350 → DateInput 이 남은 공간을 전부 grow.
        let di = tree.get_layout(handles[1]);
        assert_eq!(di.width, 350.0, "flex:1 (basis 0%) → 남은 공간 grow (0 붕괴 회귀)");
        assert_eq!(di.height, 20.0, "height:100% → trigger content-box 20");

        // icon 은 DateInput 뒤로 밀려난다 — grow 가 죽으면 x=17 로 딸려온다.
        let ic = tree.get_layout(handles[2]);
        assert_eq!(ic.x, 367.0, "icon 이 grow 된 DateInput 뒤에 배치 (x=17 회귀)");
    }

    #[test]
    fn percent_flex_basis_with_indefinite_main_falls_back_to_content() {
        let mut tree = LayoutTree::new();
        // post-order: DateInput(0, flex:1 basis 0%, intrinsic 71), icon(1, 18),
        //             trigger(2, row, width auto), DatePicker(3, column, width auto),
        //             body(4, flex column, align-items:flex-start → DatePicker 를 shrink-wrap)
        //
        // shrink-wrap 부모가 있어야 DatePicker 의 cross(width) 가 indefinite 가 된다 —
        // root 로 직접 solve 하면 부모가 definite available 을 내려준 것과 같아(rule (b))
        // stretch 되므로 이 시나리오가 재현되지 않는다.
        let json = r#"[
            {"style":{"width":"71px","height":"20px","flexGrow":1,"flexShrink":1,"flexBasis":"0%"},"children":[]},
            {"style":{"width":"18px","height":"18px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center","columnGap":"4px"},"children":[0,1]},
            {"style":{"display":"flex","flexDirection":"column"},"children":[2]},
            {"style":{"display":"flex","flexDirection":"column","alignItems":"flex-start","width":"350px"},"children":[3]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[4], 350.0, 400.0);

        let di = tree.get_layout(handles[0]);
        assert_eq!(di.width, 71.0, "basis 0% 가 0 으로 굳어 DateInput 이 붕괴");
        // trigger = 71 + gap 4 + icon 18 = 93 (콘텐츠 폭), 350 아님.
        let trg = tree.get_layout(handles[2]);
        assert_eq!(trg.width, 93.0);
        let dp = tree.get_layout(handles[3]);
        assert_eq!(dp.width, 93.0);
    }

    #[test]
    fn flex_basis_zero_percent_grows_into_remaining_space() {
        let mut tree = LayoutTree::new();
        // **TagGroup side 실제 케이스**: 컨테이너 350(row), Label 68 고정,
        //   TagList `flex:1`(basis 0%) → 남은 폭 350-68-4(gap)=278 전부 차지.
        //   basis 가 content(자식 합산 400)로 fallback 하면 wrap 되어 둘째 줄로 밀린다.
        let json = r#"[
            {"style":{"width":"68px","height":"20px","flexShrink":0},"children":[]},
            {"style":{"width":"400px","height":"30px"},"children":[]},
            {"style":{"display":"flex","flexGrow":1,"flexShrink":1,"flexBasis":"0%","minWidth":"0px","height":"30px"},"children":[1]},
            {"style":{"display":"flex","flexDirection":"row","flexWrap":"wrap","columnGap":"4px","width":"350px"},"children":[0,2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[3], 350.0, 400.0);
        let label = tree.get_layout(handles[0]);
        let list = tree.get_layout(handles[2]);
        assert_eq!(label.x, 0.0, "Label 은 좌측");
        assert_eq!(
            list.x, 72.0,
            "basis:0% → Label(68) + gap(4) 뒤에 같은 줄 배치 (wrap 되면 x=0)"
        );
        assert_eq!(list.y, 0.0, "같은 줄 — wrap 되면 y > 0");
        assert_eq!(
            list.width, 278.0,
            "grow 로 남은 폭 전부 (350 - 68 - 4). basis=content(400) 면 wrap"
        );
    }

    // ── flex item 재-solve (used size 로 내용 재배치) ──────────────────────
    //
    // CSS: flex item 의 최종 used main size 가 확정되면 **그 크기로 item 의 내용을 다시
    // 배치**한다. 기존 solve_flex 는 자식을 **분배 전 available 폭**으로 한 번만 solve 하고,
    // grow/shrink 로 폭이 바뀌어도 subtree 를 재-solve 하지 않았다 → 자식 내부의 wrap /
    // `%` / auto height 가 **분배 전 폭** 기준으로 굳는다.
    //
    // 실제 사고 (TagGroup labelPosition="side"): TagList(flex:1) 가 350 available 로 solve
    //   되어 칩이 350 기준으로 wrap → 분배 후 실제 폭 278 인데 칩 배치는 350 기준 그대로 →
    //   **칩이 한 줄로 나열되며 TagGroup 영역을 벗어남**. DOM 은 278 에서 2줄 wrap.

    #[test]
    fn flex_item_subtree_relayouts_at_used_width() {
        let mut tree = LayoutTree::new();
        // **TagGroup side 실제 케이스**: 컨테이너 350, Label 68 + gap 4 → TagList 는 278.
        //   TagList 안의 칩(90/54/96/67) 은 278 폭에서 wrap 되어야 한다:
        //     row1: 90 + 4 + 54 + 4 + 96 = 248, 다음 67 은 248+4+67=319 > 278 → row2.
        //   분배 전 폭(350)으로 굳으면 4개가 전부 1줄(90+54+96+67+gap*3 = 319 ≤ 350) →
        //   TagList height 30(1줄) + 칩이 자기 박스(278)를 넘침.
        let json = r#"[
            {"style":{"width":"68px","height":"20px","flexShrink":0},"children":[]},
            {"style":{"width":"90px","height":"30px","flexShrink":0},"children":[]},
            {"style":{"width":"54px","height":"30px","flexShrink":0},"children":[]},
            {"style":{"width":"96px","height":"30px","flexShrink":0},"children":[]},
            {"style":{"width":"67px","height":"30px","flexShrink":0},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","flexWrap":"wrap","columnGap":"4px","rowGap":"4px","flexGrow":1,"flexShrink":1,"flexBasis":"0%","minWidth":"0px"},"children":[1,2,3,4]},
            {"style":{"display":"flex","flexDirection":"row","flexWrap":"wrap","columnGap":"4px","alignItems":"flex-start","width":"350px"},"children":[0,5]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[6], 350.0, 400.0);

        let list = tree.get_layout(handles[5]);
        assert_eq!(list.width, 278.0, "TagList = 350 - 68 - 4");

        // 칩 4개가 278 폭에서 2줄로 wrap — 4번째(67px)가 둘째 줄.
        let c4 = tree.get_layout(handles[4]);
        assert!(
            c4.y > 0.0,
            "4번째 칩은 둘째 줄이어야 한다 (분배 전 350 으로 굳으면 y=0 한 줄). y={}",
            c4.y
        );
        // 칩이 자기 컨테이너(278) 안에 들어와야 한다 — 넘치면 TagGroup 밖으로 삐져나감.
        for (i, &h) in [handles[1], handles[2], handles[3], handles[4]]
            .iter()
            .enumerate()
        {
            let c = tree.get_layout(h);
            assert!(
                c.x + c.width <= 278.0 + 0.5,
                "칩 {} 이 TagList(278) 를 벗어남: x={} w={}",
                i,
                c.x,
                c.width
            );
        }
        // TagList height = 2줄 (30 + 4 + 30 = 64).
        assert_eq!(list.height, 64.0, "2줄 wrap → 30 + rowGap4 + 30");
    }

    #[test]
    fn flex_item_shrink_relayouts_text_like_child_height() {
        let mut tree = LayoutTree::new();
        // shrink 로 좁아진 item 안의 wrap 컨테이너도 재-solve 대상.
        //   컨테이너 200, item 은 shrink 되어 100 → 안의 60px 블록 2개가 1줄(124>100 이라 2줄).
        let json = r#"[
            {"style":{"width":"60px","height":"10px","flexShrink":0},"children":[]},
            {"style":{"width":"60px","height":"10px","flexShrink":0},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","flexWrap":"wrap","columnGap":"4px","rowGap":"4px","width":"200px","flexShrink":1},"children":[0,1]},
            {"style":{"width":"100px","height":"10px","flexShrink":0},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"200px"},"children":[2,3]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[4], 200.0, 200.0);
        let item = tree.get_layout(handles[2]);
        assert_eq!(item.width, 100.0, "shrink → 200 - 100 = 100");
        let b = tree.get_layout(handles[1]);
        assert!(
            b.y > 0.0,
            "shrink 후 폭 100 에서 60+4+60=124 > 100 → 둘째 줄. y={}",
            b.y
        );
    }

    #[test]
    fn flex_basis_explicit_px_overrides_width() {
        let mut tree = LayoutTree::new();
        // CSS: flex-basis 는 main 축에서 width 를 이긴다 (grow/shrink 0 이면 basis 그대로).
        let json = r#"[
            {"style":{"width":"200px","flexBasis":"50px","flexGrow":0,"flexShrink":0,"height":"10px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"300px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 100.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.width, 50.0, "flex-basis(50) 가 width(200) 를 이긴다");
    }

    #[test]
    fn flex_basis_auto_falls_back_to_width() {
        let mut tree = LayoutTree::new();
        // basis:auto → width 사용 (기존 동작 보존 — 회귀 가드).
        let json = r#"[
            {"style":{"width":"120px","flexBasis":"auto","flexGrow":0,"flexShrink":0,"height":"10px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"300px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 100.0);
        assert_eq!(tree.get_layout(handles[0]).width, 120.0, "basis:auto → width");
    }

    #[test]
    fn flex_basis_percent_resolves_against_main_axis_in_column() {
        let mut tree = LayoutTree::new();
        // column 컨테이너의 main 축은 **height**. basis 50% 는 컨테이너 height(200)
        //   기준 100 이어야 한다 (width 300 기준 150 이 아니라).
        let json = r#"[
            {"style":{"flexBasis":"50%","flexGrow":0,"flexShrink":0,"width":"10px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"300px","height":"200px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 300.0, 200.0);
        assert_eq!(
            tree.get_layout(handles[0]).height,
            100.0,
            "column main=height → 50% of 200 (width 기준 150 이면 축 매핑 오류)"
        );
    }

    #[test]
    fn absolute_child_excluded_from_container_size_and_siblings() {
        let mut tree = LayoutTree::new();
        // out-of-flow: absolute 자식은 auto 컨테이너 크기에 기여하지 않고,
        //   in-flow 형제의 배치(block 세로 stacking)도 밀지 않는다.
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"0px","insetTop":"0px","width":"500px","height":"500px"},"children":[]},
            {"style":{"height":"30px"},"children":[]},
            {"style":{"height":"40px"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"100px"},"children":[0,1,2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[3], 400.0, 400.0);
        let parent = tree.get_layout(handles[3]);
        assert_eq!(parent.height, 70.0, "auto 높이 = in-flow 자식(30+40)만 — absolute 500 제외");
        // in-flow 형제는 absolute 자식을 무시하고 0 부터 stacking.
        assert_eq!(tree.get_layout(handles[1]).y, 0.0, "첫 in-flow 자식 y=0");
        assert_eq!(tree.get_layout(handles[2]).y, 30.0, "둘째 in-flow 자식 y=30 (absolute 영향 없음)");
    }

    #[test]
    fn absolute_child_right_bottom_inset() {
        let mut tree = LayoutTree::new();
        // right/bottom 만 지정 → 반대편에서 역산.
        let json = r#"[
            {"style":{"position":"absolute","insetRight":"10px","insetBottom":"20px","width":"30px","height":"40px"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.x, 160.0, "right:10 → x = 200 - 10 - 30");
        assert_eq!(c.y, 40.0, "bottom:20 → y = 100 - 20 - 40");
    }

    #[test]
    fn absolute_child_inside_padded_parent_uses_padding_box() {
        let mut tree = LayoutTree::new();
        // containing block = padding box → 원점은 padding 바깥 (border 안쪽) 이다 — padding 만큼 밀리지
        //   않는다. 종전 기대값 (20, 15) 은 content box 원점이라 CSS 와 달랐다 (Chrome offsetLeft/Top 0 · 0
        //   실측, ADR-234 3d 2026-09-23).
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"0px","insetTop":"0px","width":"10px","height":"10px"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px","paddingLeft":"20px","paddingTop":"15px","paddingRight":"20px","paddingBottom":"15px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.x, 0.0, "left:0 = padding box 원점 (padding 을 더하지 않는다)");
        assert_eq!(c.y, 0.0, "top:0 = padding box 원점 (padding 을 더하지 않는다)");
    }

    #[test]
    fn absolute_only_child_does_not_collapse_explicit_parent() {
        let mut tree = LayoutTree::new();
        // absolute 자식만 있는 컨테이너 — in-flow 자식 0 이지만 명시 크기 유지 +
        //   absolute 배치는 정상 수행 (leaf 분기에서 조기 반환하지 않아야 함).
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"25px","insetTop":"5px","width":"10px","height":"10px"},"children":[]},
            {"style":{"display":"grid","position":"relative","width":"100px","height":"50px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let p = tree.get_layout(handles[1]);
        let c = tree.get_layout(handles[0]);
        assert_eq!((p.width, p.height), (100.0, 50.0), "명시 크기 보존");
        assert_eq!((c.x, c.y), (25.0, 5.0), "absolute 자식 배치 수행");
    }

    // ── position:relative 시각 offset (E10) + absolute 3종 (E11) ──

    /// E10: relative 자식은 in-flow(형제 무이동) + 자기 box 만 inset 만큼 이동.
    #[test]
    fn relative_child_offset_shifts_self_not_siblings() {
        let mut tree = LayoutTree::new();
        // pre(20) → k(relative, left15/top10: flow y=20 → 30) → post(flow y=40 유지).
        let json = r#"[
            {"style":{"display":"block","height":"20px"},"children":[]},
            {"style":{"display":"block","height":"20px","position":"relative","insetLeft":"15px","insetTop":"10px"},"children":[]},
            {"style":{"display":"block","height":"20px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"600px"},"children":[0,1,2]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[3], 300.0, -1.0);
        assert_eq!(tree.get_layout(handles[0]).y, 0.0, "pre flow y=0");
        let k = tree.get_layout(handles[1]);
        assert_eq!(k.x, 15.0, "relative left:15 시각 이동");
        assert_eq!(k.y, 30.0, "flow 20 + top:10 = 30");
        assert_eq!(
            tree.get_layout(handles[2]).y,
            40.0,
            "post 는 k flow box(20..40) 기준 → 40 (relative offset 무영향)"
        );
    }

    /// E11 ①: 양측 inset + 크기 auto → containing block 안에서 stretch.
    #[test]
    fn absolute_stretch_both_insets_auto_size() {
        let mut tree = LayoutTree::new();
        // cb 200×100, k left10/right10/top15/bottom25 + 크기 auto → stretch.
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"10px","insetRight":"10px","insetTop":"15px","insetBottom":"25px"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.x, 10.0, "left:10");
        assert_eq!(c.width, 180.0, "stretch w = 200 - 10 - 10");
        assert_eq!(c.y, 15.0, "top:15");
        assert_eq!(c.height, 60.0, "stretch h = 100 - 15 - 25");
    }

    /// E11 ① 뒤: 양측 inset 으로 늘어난 auto 크기 컨테이너는 늘어난 크기로 자기 자식을 배치한다
    /// (CSS 2 §10.3.7 · §10.6.4 — used size 가 정해진 뒤 그 상자가 자식의 containing block). 종전엔
    /// 늘이기 전 solve (auto 높이 = content 0) 로 absolute 손자를 놓아 `%` 가 0 이었다 (ADR-256 Phase 7
    /// 판독 M1 — react-aria Slider 예제의 `.track` 이 감싼 SliderFill: Chrome 30% · 100%).
    #[test]
    fn absolute_stretched_container_places_its_children_in_the_stretched_box() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"absolute","insetLeft":"0%","insetTop":"0px","width":"30%","height":"100%"},"children":[]},
            {"style":{"display":"block","position":"absolute","insetLeft":"0px","insetTop":"0px","insetRight":"0px","insetBottom":"0px"},"children":[0]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"8px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        let wrap = tree.get_layout(handles[1]);
        assert_eq!((wrap.width, wrap.height), (200.0, 8.0), "inset 0 stretch");
        let fill = tree.get_layout(handles[0]);
        assert!((fill.width - 60.0).abs() < 0.01, "늘어난 상자의 30%: {}", fill.width);
        assert_eq!(fill.height, 8.0, "늘어난 상자의 100%");
    }

    /// ADR-164 재개 (ADR-256 G5 예제 12 — 「positioned ancestor 2단」): `position: static` 을 명시한
    /// 부모 (작성자가 부품을 감싼 layout frame) 의 absolute 자식은 가장 가까운 positioned 조상의
    /// padding box 가 containing block 이다 (CSS 2 §10.1). 좌표는 여전히 직계 부모 border-box 기준.
    /// Chrome: SliderTrack (relative 200×8, padding-left 10) > div (static, margin-left 20, 높이 0) >
    /// fill (absolute, left 25% · top 0 · width 50% · height 100%) → fill 은 track 기준 x 50 · 폭 100 ·
    /// 높이 8, div 기준 x 50−(10+20) = 20.
    #[test]
    fn absolute_child_of_static_parent_uses_nearest_positioned_ancestor() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"absolute","insetLeft":"25%","insetTop":"0px","width":"50%","height":"100%"},"children":[]},
            {"style":{"display":"block","position":"static","marginLeft":"20px"},"children":[0]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"8px","paddingLeft":"10px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        let frame = tree.get_layout(handles[1]);
        assert_eq!((frame.x, frame.height), (30.0, 0.0), "static frame: in-flow, 높이 0");
        let fill = tree.get_layout(handles[0]);
        assert!((fill.width - 100.0).abs() < 0.01, "track padding box 의 50%: {}", fill.width);
        assert_eq!(fill.height, 8.0, "track 의 100%");
        assert!((fill.x - 20.0).abs() < 0.01, "track 기준 50 → frame 기준 20: {}", fill.x);
        assert_eq!(fill.y, 0.0);
    }

    /// ADR-267 — sticky constraints (Blink `ComputeStickyPositionConstraints`). 정본 X8 fixture:
    /// `overflow:auto; height:200px; padding-bottom:40px` 안 `sticky; top:0` 헤더 (h20) + 400 —
    /// scroll container 가 containing block 이라 scrollable overflow (extent 420) 가 기준 영역이고,
    /// constraining rect 는 scrollport − padding (높이 160).
    #[test]
    fn sticky_constraints_scroll_container_is_containing_block() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"sticky","insetTop":"0px","height":"20px"},"children":[]},
            {"style":{"display":"block","height":"400px"},"children":[]},
            {"style":{"display":"block","overflowX":"auto","overflowY":"auto","height":"200px","paddingBottom":"40px"},"children":[0,1]},
            {"style":{"display":"block","width":"300px"},"children":[2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, -1.0);
        let c = tree.sticky_constraints(h[0]).expect("sticky + top");
        assert_eq!(c.owner, Some(h[2]));
        assert_eq!(c.constraining, StickyRect { x: 0.0, y: 0.0, width: 300.0, height: 160.0 });
        assert_eq!(c.sticky, StickyRect { x: 0.0, y: 0.0, width: 300.0, height: 20.0 });
        assert_eq!(c.containing, StickyRect { x: 0.0, y: 0.0, width: 300.0, height: 420.0 });
        assert_eq!((c.top, c.right, c.bottom, c.left), (Some(0.0), None, None, None));
        // sticky 가 아닌 노드 · 레이아웃 출력은 그대로.
        assert!(tree.sticky_constraints(h[1]).is_none());
        assert_eq!(tree.get_layout(h[1]).y, 20.0);
    }

    /// wasm 경계 JSON 은 parse 되고 inset auto 는 null.
    #[test]
    fn sticky_constraints_json_round_trips() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"sticky","insetTop":"-0.5px","height":"20px"},"children":[]},
            {"style":{"display":"block","overflowY":"auto","height":"100px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, -1.0);
        let v: serde_json::Value = serde_json::from_str(&tree.sticky_constraints_json(h[0])).unwrap();
        assert_eq!(v["owner"], serde_json::json!(h[1]));
        assert_eq!(v["top"].as_f64(), Some(-0.5));
        assert!(v["bottom"].is_null());
        assert_eq!(v["stickyRect"]["height"].as_f64(), Some(20.0));
        assert_eq!(tree.sticky_constraints_json(h[1]), "null");
    }

    /// containing block 이 scroll container 가 아니면 그 padding box − padding, 그리고 sticky 상자의
    /// margin 을 뺀다. padding 은 scroll container 의 scrollport 에서도 빠진다.
    #[test]
    fn sticky_constraints_section_padding_and_margin() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"sticky","insetTop":"4px","height":"20px","marginBottom":"10px","marginLeft":"2px"},"children":[]},
            {"style":{"display":"block","height":"300px"},"children":[]},
            {"style":{"display":"block","paddingTop":"6px","paddingBottom":"8px","borderTop":"1px"},"children":[0,1]},
            {"style":{"display":"block","overflowY":"auto","height":"200px","paddingTop":"5px","paddingLeft":"3px"},"children":[2]},
            {"style":{"display":"block","width":"300px"},"children":[3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, -1.0);
        let c = tree.sticky_constraints(h[0]).unwrap();
        assert_eq!(c.owner, Some(h[3]));
        assert_eq!(c.constraining, StickyRect { x: 3.0, y: 5.0, width: 297.0, height: 195.0 });
        // section: owner 기준 (3, 5), 높이 1 + 6 + 20 + 10 + 300 + 8 = 345.
        assert_eq!(c.sticky, StickyRect { x: 5.0, y: 12.0, width: 295.0, height: 20.0 });
        assert_eq!(c.containing.x, 3.0 + 2.0);
        assert_eq!(c.containing.y, 5.0 + 1.0 + 6.0);
        assert_eq!(c.containing.y + c.containing.height, 5.0 + 345.0 - 8.0 - 10.0);
    }

    /// max-content 측정에서 inline-level 자식은 한 줄에 선다 (Blink `InlineNode` — `kMaxContent` 의
    /// available 은 `LayoutUnit::Max()`, `kMinContent` 는 0). 종전엔 측정 센티넬 (−3) 이 줄바꿈 판정에
    /// 그대로 들어가 둘째 항목부터 늘 새 줄이었다 (Chromium 재대조 C-NEW-1 — block 50×60).
    #[test]
    fn max_content_measure_keeps_inline_items_on_one_line() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"inline-block","width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"inline-block","width":"50px","height":"20px"},"children":[]},
            {"style":{"display":"block"},"children":[0,1,2]},
            {"style":{"display":"flex","width":"400px","alignItems":"flex-start"},"children":[3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 400.0, -1.0);
        let block = tree.get_layout(h[3]);
        assert_eq!((block.width, block.height), (150.0, 20.0));
        let xs: Vec<(f32, f32)> = h[..3].iter().map(|&c| (tree.get_layout(c).x, tree.get_layout(c).y)).collect();
        assert_eq!(xs, vec![(0.0, 0.0), (50.0, 0.0), (100.0, 0.0)]);
        // min-content 는 항목마다 한 줄 (가장 넓은 항목 = 50): 좁은 flex 안 shrink.
        let mut narrow = LayoutTree::new();
        let h = narrow.build_tree_batch(json).unwrap();
        narrow.compute_layout(h[4], 400.0, -1.0);
        assert!(narrow.get_layout(h[3]).width <= 150.0);
    }

    /// inline-level 텍스트 leaf 도 shrink-to-fit 이다 — `min(max-content, max(min-content, 가용))`
    /// (Blink `length_utils.cc` inline-level `kFitContent`). 종전엔 자식 있는 상자에만 걸려 leaf 는
    /// max-content 한 줄로 부모 밖까지 나갔다 (Chromium 재대조 C-NEW-8 — 300 / Chrome 100).
    #[test]
    fn inline_level_text_leaf_shrinks_to_fit() {
        for display in ["inline-block", "inline-flex"] {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"display":"{display}","contentMinWidth":40,"contentMaxWidth":300,"contentHeight":20}},"children":[]}},
                {{"style":{{"display":"block","width":"100px"}},"children":[0]}}
            ]"#
            );
            let h = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(h[1], 100.0, -1.0);
            assert_eq!(tree.get_layout(h[0]).width, 100.0, "{display}");
        }
        // padding 은 가용에서 빠진다 (border-box 100 = 내용 80 + 20).
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","paddingLeft":"10px","paddingRight":"10px","contentMinWidth":40,"contentMaxWidth":300,"contentHeight":20},"children":[]},
            {"style":{"display":"block","width":"100px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 100.0, -1.0);
        assert_eq!(tree.get_layout(h[0]).width, 100.0, "padded");
        // 가용이 max-content 보다 넓으면 max-content, min-content 보다 좁으면 min-content.
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","contentMinWidth":40,"contentMaxWidth":60,"contentHeight":20},"children":[]},
            {"style":{"display":"block","width":"100px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 100.0, -1.0);
        assert_eq!(tree.get_layout(h[0]).width, 60.0);
    }

    /// 풀 수 없는 `%` min-height (indefinite 기준) 는 0 이지 auto 가 아니다 — automatic minimum
    /// (§4.5 내용 하한) 이 켜지지 않는다 (Blink `length_utils.cc:203-212` — kMin 의 `%` 기준 0).
    /// 종전엔 None → AUTO 로 접혀 내용 300 아래로 줄지 않았다 (Chromium 재대조 F10 · A-NEW-4).
    #[test]
    fn unresolvable_percent_min_height_is_zero_not_auto() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"300px"},"children":[]},
            {"style":{"display":"block","minHeight":"50%"},"children":[0]},
            {"style":{"display":"flex","flexDirection":"column","maxHeight":"100px"},"children":[1]},
            {"style":{"display":"block","width":"200px"},"children":[2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 200.0, -1.0);
        assert_eq!(tree.get_layout(h[2]).height, 100.0);
        assert_eq!(tree.get_layout(h[1]).height, 100.0, "item shrinks to the container (min 0)");
        // 대조군: min-height 미지정 (auto) 은 내용 하한 300.
        let mut auto = LayoutTree::new();
        let h = auto.build_tree_batch(&json.replace(r#","minHeight":"50%""#, "")).unwrap();
        auto.compute_layout(h[3], 200.0, -1.0);
        assert_eq!(auto.get_layout(h[1]).height, 300.0);
    }

    /// 양쪽 inset 으로 늘어난 absolute 상자는 **늘어난 크기로** in-flow 자식을 배치한다 (Blink
    /// `out_of_flow_layout_part.cc` — 늘인 크기를 고정 available 로 자식 배치). 종전엔 늘이기 전
    /// (containing block 폭 · 내용 높이) 으로 푼 자식이 남았다 (Chromium 재대조 B-NEW-1).
    #[test]
    fn stretched_absolute_lays_out_in_flow_children_in_the_stretched_box() {
        // 가로: left 10 · right 10 in 200 → 180, 자식 width:100% = 180.
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","width":"100%","height":"10px"},"children":[]},
            {"style":{"display":"block","position":"absolute","insetLeft":"10px","insetRight":"10px","insetTop":"0px"},"children":[0]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 200.0, 100.0);
        assert_eq!(tree.get_layout(h[1]).width, 180.0);
        assert_eq!(tree.get_layout(h[0]).width, 180.0, "100% of the stretched box");
        // 세로: top 0 · bottom 0 in 100 → 100, column flex center 의 자식 h20 은 y 40.
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"20px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","justifyContent":"center","position":"absolute","insetTop":"0px","insetBottom":"0px","width":"50px"},"children":[0]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 200.0, 100.0);
        assert_eq!(tree.get_layout(h[1]).height, 100.0);
        assert_eq!(tree.get_layout(h[0]).y, 40.0, "centred in the stretched 100");
        // 다시 계산해도 (증분 skip) 같은 결과.
        tree.compute_layout(h[2], 200.0, 100.0);
        assert_eq!(tree.get_layout(h[0]).y, 40.0);
    }

    /// `%` 폭 컨테이너는 intrinsic 측정에서 auto 기여다 (Blink `length_utils.cc` — 풀 수 없는 `%`
    /// 는 kIndefiniteSize → content). 종전엔 `width_intrinsic_keyword` 가 `%` 를 측정 센티넬로 푼
    /// 숫자를 키워드 상수와 비교해 `100% × −3 = −3 = MIN_CONTENT` 로 오인했다 (C-NEW-2).
    #[test]
    fn percent_width_container_is_not_an_intrinsic_keyword_in_measure() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","contentMinWidth":30,"contentMaxWidth":60,"contentHeight":20},"children":[]},
            {"style":{"display":"block","contentMinWidth":30,"contentMaxWidth":60,"contentHeight":20},"children":[]},
            {"style":{"display":"flex","width":"100%"},"children":[0,1]},
            {"style":{"display":"block"},"children":[2]},
            {"style":{"display":"flex","width":"400px","alignItems":"flex-start"},"children":[3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 400.0, -1.0);
        assert_eq!(tree.get_layout(h[3]).width, 120.0, "block = max-content of the row (60 + 60)");
        assert_eq!((tree.get_layout(h[0]).width, tree.get_layout(h[1]).width), (60.0, 60.0));
    }

    /// border 폭 snap (Blink `ClampLineWidth`) — ListBox Header 모양 (border-block 0.5 · padding 4 ·
    /// 글자 18): DPR 1 은 Chrome 처럼 높이 28 (border 1 씩), DPR 2 는 27 (0.5 = 1 device px), 기준이
    /// 없으면 27. DPR 만 바꿔도 다음 계산이 다시 푼다 (자식 y 도 border 를 따라간다).
    #[test]
    fn border_widths_snap_to_device_pixels() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","contentHeight":18},"children":[]},
            {"style":{"display":"block","borderTop":"0.5px","borderBottom":"0.5px","paddingTop":"4px","paddingBottom":"4px"},"children":[0]},
            {"style":{"display":"block","width":"200px"},"children":[1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 200.0, -1.0);
        assert_eq!(tree.get_layout(h[1]).height, 27.0, "기준 없음");
        tree.set_device_pixel_ratio(Some(1.0));
        tree.compute_layout(h[2], 200.0, -1.0);
        assert_eq!(tree.get_layout(h[1]).height, 28.0, "DPR 1");
        assert_eq!(tree.get_layout(h[0]).y, 5.0, "자식 = border 1 + padding 4");
        tree.set_device_pixel_ratio(Some(2.0));
        tree.compute_layout(h[2], 200.0, -1.0);
        assert_eq!(tree.get_layout(h[1]).height, 27.0, "DPR 2");
        assert_eq!(tree.get_layout(h[0]).y, 4.5);
    }

    /// `%` 기준 — Chrome (`stickyPosition.browser.test.ts` `%` 3 케이스) 과 같은 값. 부모 padding 은
    /// 부모의 containing block 폭, scroll container padding 도 그 containing block 폭, sticky margin 은
    /// 부모 content 폭이다. 종전엔 셋 다 그 상자 자신의 (border-box) 폭으로 풀어 10 씩 어긋났다.
    #[test]
    fn sticky_constraints_percent_bases_follow_layout() {
        // scroll container 200 (root 300 안) · padding-top 10% → 30. section 200 안 padding 0 50
        // (content 100) · padding-bottom 10% → 20 (scroll container content 200 의 10%). sticky margin-bottom
        // 10% → 10 (section content 100 의 10%).
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"sticky","insetTop":"0px","height":"20px","marginBottom":"10%"},"children":[]},
            {"style":{"display":"block","height":"300px"},"children":[]},
            {"style":{"display":"block","paddingLeft":"50px","paddingRight":"50px","paddingBottom":"10%"},"children":[0,1]},
            {"style":{"display":"block","overflowY":"auto","width":"200px","height":"200px","paddingTop":"10%"},"children":[2]},
            {"style":{"display":"block","width":"300px"},"children":[3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, -1.0);
        assert_eq!(tree.get_layout(h[3]).width, 200.0);
        assert_eq!(tree.get_layout(h[2]).y, 30.0, "배치: scroll container padding-top 30");
        let c = tree.sticky_constraints(h[0]).unwrap();
        assert_eq!(c.constraining, StickyRect { x: 0.0, y: 30.0, width: 200.0, height: 170.0 });
        // section 높이 20 + 10 + 300 + 20 = 350, owner 기준 y 30.
        assert_eq!(tree.get_layout(h[2]).height, 350.0);
        assert_eq!(c.containing.x, 50.0);
        assert_eq!(c.containing.width, 100.0);
        assert_eq!(c.containing.y + c.containing.height, 30.0 + 350.0 - 20.0 - 10.0);
    }

    /// inset 이 전부 auto 면 붙지 않는다 (Header rule 루트 — `position: sticky` 만).
    #[test]
    fn sticky_constraints_none_without_insets() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"sticky","height":"20px"},"children":[]},
            {"style":{"display":"block","overflowY":"auto","height":"100px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, -1.0);
        assert!(tree.sticky_constraints(h[0]).is_none());
    }

    /// 한 축 양쪽 inset 인데 scrollport 가 모자라면 끝 inset 을 줄인다 — 160 − 150 − 150 − 20 = −160
    /// → bottom = −10.
    #[test]
    fn sticky_constraints_both_insets_reduce_the_end_inset() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"sticky","insetTop":"150px","insetBottom":"150px","height":"20px"},"children":[]},
            {"style":{"display":"block","overflowY":"auto","height":"160px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, -1.0);
        let c = tree.sticky_constraints(h[0]).unwrap();
        assert_eq!((c.top, c.bottom), (Some(150.0), Some(-10.0)));
    }

    /// owner 는 CSS scroll container — `auto` 바깥 > `hidden` 안이면 hidden (Chrome 155: hidden section 이
    /// owner 라 바깥과 함께 흐른다), `clip` 은 scroll container 가 아니라 바깥 `auto`.
    #[test]
    fn sticky_constraints_owner_hidden_vs_clip() {
        for (inner, owner_index) in [("hidden", 2usize), ("clip", 3usize)] {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"display":"block","position":"sticky","insetTop":"0px","height":"20px"}},"children":[]}},
                {{"style":{{"display":"block","height":"300px"}},"children":[]}},
                {{"style":{{"display":"block","overflowX":"{inner}","overflowY":"{inner}"}},"children":[0,1]}},
                {{"style":{{"display":"block","overflowY":"auto","height":"200px"}},"children":[2]}}
            ]"#
            );
            let h = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(h[3], 300.0, -1.0);
            let c = tree.sticky_constraints(h[0]).unwrap();
            assert_eq!(c.owner, Some(h[owner_index]), "{inner}");
        }
    }

    /// scroll container 가 없으면 root 가 기준이고 constraining rect 는 viewport.
    #[test]
    fn sticky_constraints_without_scroll_container_uses_the_viewport() {
        let mut tree = LayoutTree::new();
        tree.set_viewport(390.0, 844.0);
        let json = r#"[
            {"style":{"display":"block","position":"sticky","insetTop":"0px","height":"20px"},"children":[]},
            {"style":{"display":"block","paddingTop":"30px"},"children":[0]},
            {"style":{"display":"block","width":"390px"},"children":[1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 390.0, -1.0);
        let c = tree.sticky_constraints(h[0]).unwrap();
        assert_eq!(c.owner, None);
        assert_eq!(c.constraining, StickyRect { x: 0.0, y: 0.0, width: 390.0, height: 844.0 });
        assert_eq!(c.sticky.y, 30.0);
    }

    /// 부모가 `static` 을 명시하지 않으면 (위치 미지정) 종전대로 직계 부모가 containing block 이다
    /// (설계 도구식 좌표 배치 — 노드 `placement` 는 부모 기준).
    #[test]
    fn absolute_child_of_unmarked_parent_keeps_the_parent_box() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"absolute","insetLeft":"10px","insetTop":"0px","width":"50%","height":"100%"},"children":[]},
            {"style":{"display":"block","width":"100px","height":"40px","marginLeft":"20px"},"children":[0]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"8px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        let child = tree.get_layout(handles[0]);
        assert_eq!((child.x, child.width, child.height), (10.0, 50.0, 40.0));
    }

    /// `static` 부모 위에 positioned 조상이 없으면 그 부모가 containing block 이다 (종전 그대로).
    #[test]
    fn absolute_child_of_static_parent_without_positioned_ancestor_keeps_the_parent_box() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","position":"absolute","insetLeft":"0px","insetTop":"0px","width":"50%","height":"100%"},"children":[]},
            {"style":{"display":"block","position":"static","width":"100px","height":"40px"},"children":[0]},
            {"style":{"display":"block","width":"200px","height":"8px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        let child = tree.get_layout(handles[0]);
        assert_eq!((child.width, child.height), (50.0, 40.0));
    }

    /// E11 ②: inset 무지정 → 정상 흐름 위치(static position) 유지.
    #[test]
    fn absolute_static_position_no_inset() {
        let mut tree = LayoutTree::new();
        // pre(30) 뒤 abs k inset 무지정 → static position (0, 30).
        let json = r#"[
            {"style":{"display":"block","height":"30px"},"children":[]},
            {"style":{"position":"absolute","width":"20px","height":"20px"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[0,1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        let c = tree.get_layout(handles[1]);
        assert_eq!(c.x, 0.0, "static x = content 원점");
        assert_eq!(c.y, 30.0, "static y = 선행 in-flow 형제(30) 하단");
    }

    /// flex · grid 부모에서는 혼자인 item 의 자리다 — 앞 형제 아래가 아니다 (Chrome 표는 parity
    /// `absoluteStaticPosition`).
    #[test]
    fn absolute_static_position_in_flex_and_grid_is_the_sole_items() {
        for (parent, expected) in [
            (r#""display":"flex","flexDirection":"column""#, (0.0, 0.0)),
            (r#""display":"flex","flexDirection":"column","alignItems":"center","justifyContent":"flex-end""#, (90.0, 80.0)),
            (r#""display":"flex","flexDirection":"row-reverse""#, (180.0, 0.0)),
            (r#""display":"grid","justifyItems":"end","alignItems":"center""#, (180.0, 40.0)),
        ] {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"display":"block","height":"30px"}},"children":[]}},
                {{"style":{{"position":"absolute","width":"20px","height":"20px"}},"children":[]}},
                {{"style":{{{parent},"position":"relative","width":"200px","height":"100px"}},"children":[0,1]}}
            ]"#
            );
            let handles = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(handles[2], 400.0, 400.0);
            let l = tree.get_layout(handles[1]);
            assert_eq!((l.x, l.y), expected, "{parent}");
        }
    }

    /// E11 ③: margin auto + 양측 inset + 명시 크기 → 잉여 공간 균등 분배(중앙).
    #[test]
    fn absolute_margin_auto_centers() {
        let mut tree = LayoutTree::new();
        // left0/right0 + width40 + marginLeft/Right auto → free 160 균등 → x=80.
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"0px","insetRight":"0px","insetTop":"0px","width":"40px","height":"20px","marginLeft":"auto","marginRight":"auto"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.x, 80.0, "margin auto 중앙 = (200 - 40)/2");
        assert_eq!(c.width, 40.0, "명시 width 보존");
    }

    /// ADR-275 A4 — 양쪽 inset + `unsafe center` 자기 정렬 (Chrome · WebKit G0 실측 · oracle
    /// `absoluteSelfAlign.browser.test.ts`). auto 크기는 fit-content, 자식 padding · border 는
    /// border-box 에 들어간다 (리뷰 r1 H2 — 판정 하나로 합치면 60 · x 170).
    #[test]
    fn absolute_unsafe_center_hug_padded_keeps_border_box() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"block","position":"absolute","insetLeft":"0px","insetRight":"0px","insetTop":"0px","insetBottom":"0px","justifySelf":"unsafe center","alignSelf":"unsafe center","paddingTop":"12px","paddingRight":"12px","paddingBottom":"12px","paddingLeft":"12px","borderTop":"2px","borderRight":"2px","borderBottom":"2px","borderLeft":"2px"},"children":[0]},
            {"style":{"display":"block","position":"relative","width":"400px","height":"300px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        let c = tree.get_layout(handles[1]);
        assert_eq!((c.x, c.y, c.width, c.height), (156.0, 126.0, 88.0, 48.0));
    }

    /// ADR-275 사용자 결정 4 — 넘쳐도 가운데 (`unsafe`), 접두 없음은 containing block 안으로.
    #[test]
    fn absolute_self_align_overflow_unsafe_centers_safe_clamps() {
        for (align, expect) in [("unsafe center", -40.0), ("center", 0.0)] {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"position":"absolute","insetLeft":"10px","insetRight":"-10px","insetTop":"10px","insetBottom":"-10px","width":"200px","height":"200px","justifySelf":"{align}","alignSelf":"{align}"}},"children":[]}},
                {{"style":{{"display":"block","position":"relative","width":"100px","height":"100px"}},"children":[0]}}
            ]"#
            );
            let handles = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(handles[1], 400.0, 400.0);
            let c = tree.get_layout(handles[0]);
            assert_eq!((c.x, c.y), (expect, expect), "{align}");
        }
    }

    /// ADR-275 — 폭 auto block 부모 (in-flow 자식 없음 — leaf 경로) 의 used 폭은 부모 block 이 정한다.
    /// absolute 자식은 그 used 폭에서 놓인다 (Chrome: Right 30 → x 310). 종전 0 기준 (x −90).
    #[test]
    fn absolute_child_of_auto_width_leaf_uses_the_used_width() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"position":"absolute","insetRight":"30px","insetTop":"0px","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"block","position":"relative","height":"100px"},"children":[0]},
            {"style":{"display":"block","width":"400px","height":"300px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        assert_eq!(tree.get_layout(handles[1]).width, 400.0);
        assert_eq!(tree.get_layout(handles[0]).x, 310.0);
    }

    /// ADR-275 Phase 7 — fixed 는 page root 원점 + viewport 크기 기준 (조상 padding · border · 위치 무관),
    /// 기록은 직계 부모 기준. page 가 viewport 보다 길어도 bottom 은 viewport 아래 끝.
    #[test]
    fn fixed_is_placed_in_the_page_viewport() {
        let mut tree = LayoutTree::new();
        tree.set_viewport(390.0, 844.0);
        let json = r#"[
            {"style":{"position":"fixed","insetLeft":"0px","insetRight":"0px","insetTop":"0px","height":"50px"},"children":[]},
            {"style":{"position":"fixed","insetBottom":"0px","insetLeft":"10%","width":"50%","height":"60px"},"children":[]},
            {"style":{"display":"block","height":"100px"},"children":[]},
            {"style":{"position":"fixed","width":"40px","height":"40px"},"children":[]},
            {"style":{"display":"block","position":"relative","marginTop":"100px","paddingTop":"20px","paddingLeft":"20px","borderTop":"3px","borderLeft":"3px"},"children":[0,1,2,3]},
            {"style":{"display":"block","width":"390px","height":"2000px","paddingTop":"10px","paddingLeft":"10px","borderTop":"4px","borderLeft":"4px"},"children":[4]},
            {"style":{"display":"flex","alignItems":"flex-start","width":"1000px","height":"2100px"},"children":[5]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[6], 1000.0, 2100.0);
        let section = tree.get_layout(h[4]);
        // section 의 page 안 원점: border 4 + padding 10 (+ margin 100).
        assert_eq!((section.x, section.y), (14.0, 114.0));
        let top = tree.get_layout(h[0]);
        assert_eq!((top.x + section.x, top.y + section.y, top.width, top.height), (0.0, 0.0, 390.0, 50.0));
        let bottom = tree.get_layout(h[1]);
        assert_eq!(
            (bottom.x + section.x, bottom.y + section.y, bottom.width),
            (39.0, 844.0 - 60.0, 195.0)
        );
        // inset 없음 = static 위치 (흐름 자리 — section content 원점 + 앞 흐름 형제 100).
        let stat = tree.get_layout(h[3]);
        assert_eq!((stat.x, stat.y), (23.0, 123.0));
        // 다시 계산해도 같다 (증분 skip 뒤 재배치) · position 을 지우면 흐름으로.
        tree.compute_layout(h[6], 1000.0, 2100.0);
        assert_eq!(tree.get_layout(h[1]).y + section.y, 784.0);
        let mut style = NodeStyle::clone(&tree.get(h[0]).unwrap().style);
        style.position = None;
        tree.update_style(h[0], style);
        assert_eq!(tree.fixed_count, 2);
    }

    #[test]
    fn fixed_overlay_clean_body_survives_unrelated_edit() {
        let mut tree = LayoutTree::new();
        tree.set_viewport(800.0, 600.0);
        let h = tree.build_tree_batch(r#"[
          {"style":{"width":"120px","height":"30px"},"children":[]},
          {"style":{"display":"block","position":"fixed","insetLeft":"10px","insetTop":"20px","paddingLeft":"3px","paddingRight":"3px"},"children":[0]},
          {"style":{"width":"50px","height":"30px"},"children":[]},
          {"style":{"display":"block","width":"800px","height":"600px"},"children":[1,2]},
          {"style":{"display":"block","width":"800px","height":"600px"},"children":[3]}
        ]"#).unwrap();
        tree.compute_layout(h[4], 800.0, 600.0);
        let before = tree.get_layout(h[1]);
        for width in [60, 70, 80] {
            let mut style = NodeStyle::clone(&tree.get(h[2]).unwrap().style);
            style.width = Some(format!("{width}px"));
            tree.update_style(h[2], style);
            tree.reset_counters();
            tree.compute_layout(h[4], 800.0, 600.0);
            assert_eq!(tree.counters()[1], 0, "clean fixed intrinsic measurement must be reused");
            let after = tree.get_layout(h[1]);
            assert_eq!((after.x, after.y, after.width, after.height), (before.x, before.y, before.width, before.height));
        }
        let mut style = NodeStyle::clone(&tree.get(h[0]).unwrap().style);
        style.width = Some("200px".into());
        tree.update_style(h[0], style);
        tree.compute_layout(h[4], 800.0, 600.0);
        assert_eq!(tree.get_layout(h[1]).width, 206.0);
    }

    #[test]
    fn fixed_overlay_incremental_matches_fresh_layout() {
        use serde_json::{json, Value};
        let variants = [
            json!({}),
            json!({"minWidth":"160px","maxWidth":"220px"}),
            json!({"insetRight":"10%","insetLeft":"auto"}),
            json!({"insetLeft":"10%","insetRight":"10%"}),
            json!({"insetLeft":"10%","insetRight":"10%","justifySelf":"center"}),
            json!({"insetTop":"auto","insetLeft":"auto"}),
            json!({"width":"50%","paddingLeft":"10%"}),
            json!({"minWidth":"min-content","maxHeight":"50%"}),
        ];
        for variant in variants {
            for child_width in ["120px", "50vw", "100%"] {
                let mut inputs = json!([
                    {"style":{"width":child_width,"height":"30px"},"children":[]},
                    {"style":{"display":"block","position":"fixed","insetLeft":"10px","insetTop":"20px","paddingLeft":"3px","paddingRight":"3px","borderLeft":"1px"},"children":[0]},
                    {"style":{"width":"50px","height":"30px"},"children":[]},
                    {"style":{"display":"block","width":"800px","height":"600px","paddingLeft":"12px"},"children":[2,1]},
                    {"style":{"display":"block","width":"800px","height":"600px"},"children":[3]}
                ]);
                for (key, value) in variant.as_object().unwrap() { inputs[1]["style"][key] = value.clone(); }
                let mut tree = LayoutTree::new();
                tree.set_viewport(800.0, 600.0);
                let h = tree.build_tree_batch(&inputs.to_string()).unwrap();
                tree.compute_layout(h[4], 800.0, 600.0);
                for (index, key, value, viewport, dpr) in [
                    (2, "width", "70px", (800.0, 600.0), 1.0),
                    (0, "height", "60px", (800.0, 600.0), 1.0),
                    (1, "insetTop", "55px", (800.0, 600.0), 1.0),
                    (2, "width", "90px", (500.0, 400.0), 2.0),
                    (1, "display", "none", (500.0, 400.0), 2.0),
                    (1, "display", "block", (800.0, 600.0), 1.0),
                    (3, "display", "none", (800.0, 600.0), 1.0),
                    (3, "display", "block", (800.0, 600.0), 1.0),
                ] {
                    inputs[index]["style"][key] = Value::String(value.into());
                    tree.update_style(h[index], serde_json::from_value(inputs[index]["style"].clone()).unwrap());
                    tree.set_viewport(viewport.0, viewport.1);
                    tree.set_device_pixel_ratio(Some(dpr));
                    tree.set_definite_zero_height(key == "height");
                    tree.compute_layout(h[4], 800.0, 600.0);
                    let mut fresh = LayoutTree::new();
                    fresh.set_viewport(viewport.0, viewport.1);
                    fresh.set_device_pixel_ratio(Some(dpr));
                    fresh.set_definite_zero_height(key == "height");
                    let f = fresh.build_tree_batch(&inputs.to_string()).unwrap();
                    fresh.compute_layout(f[4], 800.0, 600.0);
                    for index in 0..h.len() {
                        let actual = tree.get_layout(h[index]); let expected = fresh.get_layout(f[index]);
                        assert_eq!((actual.x, actual.y, actual.width, actual.height), (expected.x, expected.y, expected.width, expected.height), "variant={variant}, child={child_width}, step={key}:{value}, node={index}");
                    }
                }
            }
        }
    }

    #[test]
    fn fixed_overlay_summary_tracks_reparent_position_remove_and_handle_reuse() {
        let mut tree = LayoutTree::new();
        let fixed = tree.create_node(NodeStyle { position: Some("fixed".into()), ..Default::default() });
        let a = tree.create_node(NodeStyle::default());
        let b = tree.create_node(NodeStyle::default());
        let root = tree.create_node(NodeStyle::default());
        tree.set_children(a, vec![fixed]); tree.set_children(root, vec![a,b]);
        assert_eq!(tree.fixed_subtree_count(root), 1);
        let clean_summary = tree.get(b).unwrap().fixed_subtree;
        tree.update_style(fixed, NodeStyle { position: Some("fixed".into()), width: Some("20px".into()), ..Default::default() });
        assert_eq!(tree.fixed_subtree_count(root), 1);
        assert_eq!(tree.get(b).unwrap().fixed_subtree, clean_summary);
        tree.set_children(a, vec![]); tree.set_children(b, vec![fixed]);
        assert_eq!(tree.fixed_subtree_count(a), 0);
        assert_eq!(tree.fixed_subtree_count(root), 1);
        tree.update_style(fixed, NodeStyle::default());
        assert_eq!(tree.fixed_subtree_count(root), 0);
        tree.update_style(fixed, NodeStyle { position: Some("fixed".into()), ..Default::default() });
        assert_eq!(tree.fixed_subtree_count(root), 1);
        tree.set_children(b, vec![]); tree.remove_node(fixed);
        assert_eq!(tree.fixed_subtree_count(root), 0);
        let reused = tree.create_node(NodeStyle::default()); assert_eq!(reused, fixed);
        tree.set_children(b, vec![reused]); assert_eq!(tree.fixed_subtree_count(root), 0);
    }

    /// ADR-275 F10 — `fit-content` 는 auto 가 아니라 양쪽 inset 이 늘이지 않는다 · margin auto 가 가운데.
    #[test]
    fn absolute_fit_content_margin_auto_centers() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"block","position":"absolute","insetLeft":"0px","insetRight":"0px","insetTop":"0px","insetBottom":"0px","width":"fit-content","height":"fit-content","marginLeft":"auto","marginRight":"auto","marginTop":"auto","marginBottom":"auto"},"children":[0]},
            {"style":{"display":"block","position":"relative","width":"400px","height":"300px"},"children":[1]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[2], 400.0, 400.0);
        let c = tree.get_layout(handles[1]);
        assert_eq!((c.x, c.y, c.width, c.height), (170.0, 140.0, 60.0, 20.0));
    }

    /// ADR-275 F13 — 양쪽 margin auto · 음수 여유: 가로는 시작 margin 0, 세로는 반씩 (Chrome).
    #[test]
    fn absolute_margin_auto_negative_free_inline_starts() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"0px","insetRight":"0px","insetTop":"0px","insetBottom":"0px","width":"200px","height":"200px","marginLeft":"auto","marginRight":"auto","marginTop":"auto","marginBottom":"auto"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"100px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!((c.x, c.y), (0.0, -50.0));
    }

    /// Taffy 대조 B4 (2026-09-07, Chrome 실측): 명시 width 가 max-width 를 넘으면 used size 는
    /// clamp 값이고, margin auto 는 **clamp 된** 크기 기준으로 잉여를 나눈다.
    /// 종전엔 `resolve_dimension(width)` raw 값이 solve_node 의 clamp 결과를 덮어써 300 유지.
    #[test]
    fn absolute_explicit_width_clamped_by_max_width_before_auto_margin() {
        let mut tree = LayoutTree::new();
        // cb 400: left0/right0 + width300 + maxWidth100 + margin auto → w 100, x (400-100)/2 = 150.
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"0px","insetRight":"0px","width":"300px","maxWidth":"100px","height":"20px","marginLeft":"auto","marginRight":"auto"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"400px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.width, 100.0, "used width = max-width clamp (Chrome 100)");
        assert_eq!(c.x, 150.0, "margin auto 는 clamp 된 폭 기준 (Chrome 150)");
    }

    /// Taffy 대조 B4c (2026-09-07, Chrome 실측): 양측 inset + width auto 의 stretch 도 min/max
    /// clamp 를 받는다 (CSS §10.3.7 → §10.4 재적용). clamp 뒤 over-constrained 면 start 정렬.
    #[test]
    fn absolute_stretch_clamped_by_max_width() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"position":"absolute","insetLeft":"0px","insetRight":"0px","maxWidth":"100px","height":"20px"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"400px","height":"100px"},"children":[0]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[1], 400.0, 400.0);
        let c = tree.get_layout(handles[0]);
        assert_eq!(c.width, 100.0, "stretch 400 → max-width 100 (Chrome 100)");
        assert_eq!(c.x, 0.0, "over-constrained → left 우선 (Chrome 0)");

        // min-width 도 대칭 — stretch 60 (200-70-70) 이 min 120 으로 올라간다.
        let mut t2 = LayoutTree::new();
        let json2 = r#"[
            {"style":{"position":"absolute","insetLeft":"70px","insetRight":"70px","minWidth":"120px","height":"20px"},"children":[]},
            {"style":{"display":"block","position":"relative","width":"200px","height":"100px"},"children":[0]}
        ]"#;
        let h2 = t2.build_tree_batch(json2).unwrap();
        t2.compute_layout(h2[1], 400.0, 400.0);
        let c2 = t2.get_layout(h2[0]);
        assert_eq!(c2.width, 120.0, "stretch 60 → min-width 120");
        assert_eq!(c2.x, 70.0, "left 우선");
    }

    // ── get_layouts_batch ──

    #[test]
    fn layouts_batch_flat_shape() {
        let mut tree = LayoutTree::new();
        // 두 독립 leaf(부모-자식 관계 없음). 단위 2 계약: compute_layout(root) 는
        // root 서브트리만 계산 → 두 노드를 각각 root 로 compute (taffy_bridge 동일).
        let json = format!(
            "[{}, {}]",
            style_json("100px", "50px"),
            style_json("200px", "80px")
        );
        let handles = tree.build_tree_batch(&json).unwrap();
        tree.compute_layout(handles[0], 400.0, 300.0);
        tree.compute_layout(handles[1], 400.0, 300.0);
        let flat = tree.get_layouts_batch(&handles);
        assert_eq!(flat.len(), 10, "2 노드 × 5 = 10 f32 (ADR-923 Phase 2: +baseline)");
        // 노드 0: 100×50, 노드 1: 200×80 (x/y=0). baseline 원천 없음 → height 폴백.
        assert_eq!(&flat[0..5], &[0.0, 0.0, 100.0, 50.0, 50.0]);
        assert_eq!(&flat[5..10], &[0.0, 0.0, 200.0, 80.0, 80.0]);
    }

    #[test]
    fn layouts_batch_invalid_handle_zero() {
        let tree = LayoutTree::new();
        let flat = tree.get_layouts_batch(&[42]);
        assert_eq!(flat, vec![0.0, 0.0, 0.0, 0.0, 0.0]);
    }

    // ── 단위 4: 증분 dirty 추적 ──
    //
    // dirty 조상 전파 / clean skip / available 무효화 로직은 display 종류·intrinsic
    // 도출과 직교한다. 테스트는 **명시 width/height 를 가진 flex row 컨테이너**로
    // 구성해 (flex.rs column+height:auto sentinel 미해결 영역을 우회 — flex_container_
    // intrinsic_height_from_children 이 row 인 이유와 동일) dirty 로직만 격리 검증한다.

    /// px 크기 leaf NodeStyle.
    fn px_leaf(width: f32, height: f32) -> NodeStyle {
        serde_json::from_str(&format!(r#"{{"width":"{width}px","height":"{height}px"}}"#))
            .unwrap()
    }

    /// 명시 크기 flex row 컨테이너 NodeStyle (flex-start — stretch 우회).
    fn flex_row_fixed(width: f32, height: f32) -> NodeStyle {
        serde_json::from_str(&format!(
            r#"{{"display":"flex","flexDirection":"row","width":"{width}px","height":"{height}px","alignItems":"flex-start"}}"#
        ))
        .unwrap()
    }

    /// update_style 은 변경 노드 + 조상 체인을 dirty 로 전파한다 (taffy 계약).
    #[test]
    fn update_style_propagates_dirty_to_ancestors() {
        let mut tree = LayoutTree::new();
        let child = tree.create_node(px_leaf(100.0, 50.0));
        let root = tree.create_node(flex_row_fixed(400.0, 100.0));
        tree.set_children(root, vec![child]);
        tree.compute_layout(root, 400.0, 100.0);

        // 초기: child 100×50, root 명시 400×100.
        assert_eq!(tree.get_layout(child).width, 100.0);
        assert_eq!(tree.get_layout(root).width, 400.0);

        // compute 후 전 노드 clean.
        assert!(!tree.subtree_has_dirty(root), "compute 후 서브트리 clean 이어야");

        // 자식 width 변경 → child + root dirty 전파.
        tree.update_style(child, px_leaf(200.0, 50.0));
        assert!(
            tree.subtree_has_dirty(root),
            "자식 update 후 root 서브트리가 dirty 여야 (조상 전파)"
        );

        // 재계산 — 자식 변경이 반영되어야 (taffy test_mark_dirty_incremental 계약).
        tree.compute_layout(root, 400.0, 100.0);
        assert_eq!(
            tree.get_layout(child).width,
            200.0,
            "update_style + recompute 후 width 반영"
        );
    }

    /// ADR-188 Phase 1: subtree dirty 요약은 clean subtree 판정을 재귀 순회 없이
    /// O(1)로 수행하고, solve 완료 후 요약 상태를 함께 정리한다.
    #[test]
    fn subtree_dirty_summary_is_constant_and_cleared_after_solve() {
        let mut tree = LayoutTree::new();
        let child = tree.create_node(px_leaf(100.0, 50.0));
        let root = tree.create_node(flex_row_fixed(400.0, 100.0));
        tree.set_children(root, vec![child]);
        tree.compute_layout(root, 400.0, 100.0);

        assert!(!tree.get(root).unwrap().subtree_dirty);
        tree.skip_walk_visits.set(0);
        assert!(!tree.subtree_has_dirty(root));
        assert_eq!(tree.skip_walk_visits.get(), 1, "clean summary 판정은 root 1회");

        tree.update_style(child, px_leaf(200.0, 50.0));
        assert!(tree.get(root).unwrap().dirty);
        assert!(tree.get(root).unwrap().subtree_dirty);

        tree.compute_layout(root, 400.0, 100.0);
        assert!(!tree.get(root).unwrap().dirty);
        assert!(!tree.get(root).unwrap().subtree_dirty);
        assert!(!tree.get(child).unwrap().dirty);
        assert!(!tree.get(child).unwrap().subtree_dirty);
    }

    /// explicit mark_dirty 후 재계산해도 값이 유지된다 (taffy 계약: cache invalidation).
    #[test]
    fn explicit_mark_dirty_preserves_value() {
        let mut tree = LayoutTree::new();
        let child = tree.create_node(px_leaf(100.0, 50.0));
        let root = tree.create_node(flex_row_fixed(400.0, 100.0));
        tree.set_children(root, vec![child]);
        tree.compute_layout(root, 400.0, 100.0);
        assert_eq!(tree.get_layout(child).width, 100.0);

        // style 변경 없이 cache invalidation 만 — 값 불변이어야.
        tree.mark_dirty(child);
        assert!(tree.subtree_has_dirty(root), "mark_dirty 후 조상 전파");
        tree.compute_layout(root, 400.0, 100.0);
        assert_eq!(
            tree.get_layout(child).width,
            100.0,
            "explicit mark_dirty 는 값을 바꾸지 않음"
        );
    }

    /// set_children(자식 추가) 후 컨테이너 재배치 (taffy test_mark_dirty_add_remove_child 계약).
    #[test]
    fn set_children_add_reflows_container() {
        let mut tree = LayoutTree::new();
        let c1 = tree.create_node(px_leaf(100.0, 50.0));
        let root = tree.create_node(flex_row_fixed(400.0, 100.0));
        tree.set_children(root, vec![c1]);
        tree.compute_layout(root, 400.0, 100.0);
        assert_eq!(tree.get_layout(c1).x, 0.0);

        // 둘째 자식 추가 → root dirty → 재배치 (row: c2 는 c1 오른쪽 x=100).
        let c2 = tree.create_node(px_leaf(80.0, 30.0));
        tree.set_children(root, vec![c1, c2]);
        tree.compute_layout(root, 400.0, 100.0);

        assert_eq!(tree.get_layout(c2).x, 100.0, "c2 는 c1(w=100) 오른쪽 x=100");
        assert_eq!(tree.get_layout(c2).width, 80.0);
    }

    /// set_children(자식 제거) 후 남은 자식 재배치.
    #[test]
    fn set_children_remove_reflows_container() {
        let mut tree = LayoutTree::new();
        let c1 = tree.create_node(px_leaf(100.0, 50.0));
        let c2 = tree.create_node(px_leaf(80.0, 30.0));
        let root = tree.create_node(flex_row_fixed(400.0, 100.0));
        tree.set_children(root, vec![c1, c2]);
        tree.compute_layout(root, 400.0, 100.0);
        assert_eq!(tree.get_layout(c2).x, 100.0);

        // c1 제거 → c2 가 맨 앞(x=0)으로.
        tree.set_children(root, vec![c2]);
        tree.remove_node(c1);
        tree.compute_layout(root, 400.0, 100.0);
        assert_eq!(tree.get_layout(c2).x, 0.0, "c1 제거 후 c2 는 x=0");
    }

    /// 2026-10-21 (Canvas 성능 조사 레버 4a) — 노드 하나를 지워도 clean 형제 서브트리는 skip 된다.
    ///
    /// `remove_node` 가 `last_compute` 를 무조건 비워 다음 `compute_layout` 이 「available 변경」
    /// 으로 읽고 트리 전체를 dirty 로 풀었다 — 22 페이지 문서에서 삭제 · 데이터 연결 1건이
    /// solve 46k (문서 전체 1 pass, 80 ms · 4x 290 ms). 제거는 부모의 `set_children` 이 이미
    /// 조상 체인을 dirty 로 올리므로 트리 단위 무효화는 root handle 자신을 지울 때만 필요하다.
    #[test]
    fn remove_node_keeps_clean_sibling_subtrees_skipped() {
        let mut tree = LayoutTree::new();
        let a_leaf = tree.create_node(px_leaf(150.0, 20.0));
        let a = tree.create_node(adr268_box(200.0));
        tree.set_children(a, vec![a_leaf]);
        let b_leaf = tree.create_node(px_leaf(150.0, 20.0));
        let b = tree.create_node(adr268_box(200.0));
        tree.set_children(b, vec![b_leaf]);
        let c_leaf = tree.create_node(px_leaf(150.0, 20.0));
        let c = tree.create_node(adr268_box(200.0));
        tree.set_children(c, vec![c_leaf]);
        let root = tree.create_node(flex_row_fixed(600.0, 40.0));
        tree.set_children(root, vec![a, b, c]);
        tree.compute_layout(root, 600.0, 40.0);
        assert_eq!(tree.get_layout(c).x, 400.0);

        tree.reset_counters();
        tree.set_children(a, vec![]);
        tree.remove_node(a_leaf);
        tree.compute_layout(root, 600.0, 40.0);
        let [visits, _] = tree.counters();
        // root + a (dirty) + b · c (HIT 진입만) — b_leaf · c_leaf 는 들어가지 않는다.
        assert!(visits <= 4, "형제 서브트리가 다시 풀렸다: solve {visits}");
        assert_eq!(tree.get_layout(b).x, 200.0);
        assert_eq!(tree.get_layout(c).x, 400.0);
        assert_eq!(tree.get(a).map(|n| n.children.len()), Some(0));
    }

    /// root handle 자신을 지우고 같은 handle 로 새 root 를 만들면 stale skip 없이 다시 푼다
    /// (`last_compute` 가 root handle 로 키를 잡으므로 이 경우만 비운다).
    #[test]
    fn remove_root_handle_reuse_recomputes() {
        let mut tree = LayoutTree::new();
        let old_leaf = tree.create_node(px_leaf(100.0, 20.0));
        let old_root = tree.create_node(flex_row_fixed(400.0, 40.0));
        tree.set_children(old_root, vec![old_leaf]);
        tree.compute_layout(old_root, 400.0, 40.0);
        assert_eq!(tree.get_layout(old_leaf).width, 100.0);

        tree.set_children(old_root, vec![]);
        tree.remove_node(old_leaf);
        tree.remove_node(old_root);
        // free_list 는 LIFO — old_root 의 handle 이 먼저 재발급된다.
        let new_root = tree.create_node(flex_row_fixed(400.0, 40.0));
        assert_eq!(new_root, old_root, "handle 재활용 전제");
        let new_leaf = tree.create_node(px_leaf(300.0, 20.0));
        tree.set_children(new_root, vec![new_leaf]);
        tree.reset_counters();
        tree.compute_layout(new_root, 400.0, 40.0);
        assert!(tree.counters()[0] >= 2, "새 root 는 skip 없이 푼다");
        assert_eq!(tree.get_layout(new_leaf).width, 300.0);
    }

    /// clean sibling 서브트리는 skip 되지만 부모 재배치 입력으로 정확한 크기를 반환한다.
    ///
    /// A 를 update 하면 A + root 만 dirty. root 재solve 시 B 는 clean → skip(저장된
    /// layout 재사용) 되지만, B 의 저장 크기가 flex 배치에 정확히 반영되어야 한다.
    #[test]
    fn clean_sibling_skipped_but_size_reused() {
        let mut tree = LayoutTree::new();
        let a = tree.create_node(px_leaf(100.0, 40.0));
        let b = tree.create_node(px_leaf(80.0, 60.0));
        let root = tree.create_node(flex_row_fixed(400.0, 100.0));
        tree.set_children(root, vec![a, b]);
        tree.compute_layout(root, 400.0, 100.0);
        // 초기 row: a(x=0,w=100), b(x=100,w=80).
        assert_eq!(tree.get_layout(b).x, 100.0);

        // A width 변경(100→150) → A + root dirty, B clean.
        tree.update_style(a, px_leaf(150.0, 40.0));
        assert!(!tree.subtree_has_dirty(b), "B 는 clean 이어야 (A 만 변경)");
        tree.compute_layout(root, 400.0, 100.0);

        // A 새 폭 반영 + B 는 A 오른쪽으로 재배치(x=150) + B 크기(skip) 보존.
        assert_eq!(tree.get_layout(a).width, 150.0);
        assert_eq!(tree.get_layout(b).x, 150.0, "B 는 A(w=150) 오른쪽 x=150 재배치");
        assert_eq!(tree.get_layout(b).width, 80.0, "B 크기(skip)는 보존");
    }

    /// available-space 변경 시 clean 노드도 재계산된다 (% 크기 stale 방지).
    #[test]
    fn available_change_invalidates_skip() {
        let mut tree = LayoutTree::new();
        // 자식 width=50% → 컨테이너 폭에 의존. 컨테이너는 명시 폭 없이 avail 상속.
        let child = tree.create_node(serde_json::from_str(r#"{"width":"50%","height":"40px"}"#).unwrap());
        let root = tree.create_node(
            serde_json::from_str(r#"{"display":"flex","flexDirection":"row","height":"40px","alignItems":"flex-start"}"#).unwrap(),
        );
        tree.set_children(root, vec![child]);

        tree.compute_layout(root, 400.0, 40.0);
        assert_eq!(tree.get_layout(child).width, 200.0, "50% of 400");

        // 변경 없이 available 만 확대 → child 50% 재계산 (skip 무효화).
        tree.compute_layout(root, 800.0, 40.0);
        assert_eq!(
            tree.get_layout(child).width,
            400.0,
            "available 800 → 50% = 400 (clean 노드도 재계산)"
        );
    }

    /// **재부모화된 노드는 새 부모의 available 로 다시 풀린다** (stale 크기 재사용 금지).
    ///
    /// `set_children` 은 새 부모와 그 조상만 dirty 로 만든다 — 옮겨온 자식 자신의
    /// 서브트리는 style/children 이 안 바뀌었으니 clean 이다. 그래서 skip 게이트가
    /// **직전 부모 밑에서 계산된 크기**를 그대로 돌려줬다. 크기가 부모에 의존하는
    /// 형태(shrink-to-fit ↔ stretch)에서 이동 뒤 크기가 눌러앉는다.
    #[test]
    fn reparent_invalidates_child_skip() {
        let mut tree = LayoutTree::new();
        // auto 폭 컨테이너 — stretch 부모면 부모 폭, shrink-to-fit 부모면 내용(40).
        let leaf = tree.create_node(px_leaf(40.0, 20.0));
        let subject = tree
            .create_node(serde_json::from_str(r#"{"display":"block","height":"20px"}"#).unwrap());
        tree.set_children(subject, vec![leaf]);

        // 두 후보 부모를 **한 root** 아래 둔다 — root/available 이 바뀌면
        // `last_compute` 가 전체 재계산으로 갈음해 이 결함이 가려진다 (실제 빌더는
        // page body 가 고정 root 라 항상 같은 root·같은 available 이다).
        let wide = tree.create_node(
            serde_json::from_str(r#"{"display":"block","width":"200px","height":"60px"}"#).unwrap(),
        );
        let narrow = tree.create_node(
            serde_json::from_str(
                r#"{"display":"flex","flexDirection":"column","alignItems":"flex-start","width":"200px","height":"60px"}"#,
            )
            .unwrap(),
        );
        let root = tree.create_node(
            serde_json::from_str(r#"{"display":"block","width":"200px","height":"200px"}"#).unwrap(),
        );

        // ① block 부모 — block 자식은 stretch → 200.
        tree.set_children(wide, vec![subject]);
        tree.set_children(root, vec![wide, narrow]);
        tree.compute_layout(root, 200.0, 200.0);
        assert_eq!(
            tree.get_layout(subject).width,
            200.0,
            "block 부모에서는 stretch"
        );

        // ② flex column + align-items:flex-start 로 이동 → shrink-to-fit → 내용 40.
        tree.set_children(wide, vec![]);
        tree.set_children(narrow, vec![subject]);
        tree.compute_layout(root, 200.0, 200.0);

        assert_eq!(
            tree.get_layout(subject).width,
            40.0,
            "재부모화 후에는 새 부모의 available 로 재계산 (stale 200 재사용 금지)"
        );
    }

    /// 증분 skip 은 **멱등**이어야 한다 — 형제만 바뀌는 재계산이 반복돼도 skip 되는
    /// 노드의 크기가 자라면 안 된다.
    ///
    /// 회귀: skip 이 `layout`(배치 단계에서 부모가 border-box 로 덮어쓴 값)을 돌려줘
    /// 부모가 pad+border 를 다시 더했다 — 재계산마다 `2×(padding+border)` 누적.
    /// padding/border 를 가진 auto-height 컨테이너에서만 드러나므로 둘 다 준다.
    #[test]
    fn incremental_skip_is_idempotent_for_padded_auto_container() {
        let mut tree = LayoutTree::new();
        let leaf = tree.create_node(px_leaf(40.0, 20.0));
        // padding 12 + border 1 → 자라면 회당 +26 (2 pass 면 +52).
        let subject = tree.create_node(
            serde_json::from_str(
                r#"{"display":"flex","flexDirection":"column","paddingTop":"12px","paddingBottom":"12px","paddingLeft":"12px","paddingRight":"12px","borderTop":"1px","borderBottom":"1px","borderLeft":"1px","borderRight":"1px"}"#,
            )
            .unwrap(),
        );
        tree.set_children(subject, vec![leaf]);

        // 같은 root 아래 형제 — 이쪽만 dirty 로 만들어 subject 는 skip 되게 한다.
        let sibling = tree.create_node(
            serde_json::from_str(r#"{"display":"block","width":"50px","height":"10px"}"#).unwrap(),
        );
        let root = tree.create_node(
            serde_json::from_str(r#"{"display":"block","width":"200px","height":"300px"}"#).unwrap(),
        );
        tree.set_children(root, vec![subject, sibling]);

        tree.compute_layout(root, 200.0, 300.0);
        let first = tree.get_layout(subject).height;
        assert_eq!(first, 46.0, "content 20 + padding 24 + border 2");

        for round in 0..3 {
            tree.update_style(
                sibling,
                serde_json::from_str(&format!(
                    r#"{{"display":"block","width":"50px","height":"{}px"}}"#,
                    10 + round
                ))
                .unwrap(),
            );
            tree.compute_layout(root, 200.0, 300.0);
            assert_eq!(
                tree.get_layout(subject).height,
                first,
                "형제만 바뀐 {}번째 재계산에서 skip 대상이 자랐다",
                round + 1
            );
        }
    }

    /// 동일 available 재호출 + 변경 없음 → 결과 불변 (skip 이 값을 깨지 않음).
    #[test]
    fn repeated_compute_no_change_stable() {
        let mut tree = LayoutTree::new();
        let child = tree.create_node(px_leaf(100.0, 50.0));
        let root = tree.create_node(flex_row_fixed(400.0, 100.0));
        tree.set_children(root, vec![child]);
        tree.compute_layout(root, 400.0, 100.0);
        let first = tree.get_layout(child);

        // 변경 없이 같은 available 재호출 — 전 서브트리 clean → skip → 값 동일.
        tree.compute_layout(root, 400.0, 100.0);
        let second = tree.get_layout(child);
        assert_eq!(first.width, second.width);
        assert_eq!(first.height, second.height);
        assert_eq!(first.x, second.x);
        assert_eq!(first.y, second.y);
    }

    /// clear 후 handle 재발급 시 stale skip 이 없다 (last_compute 무효화).
    #[test]
    fn clear_invalidates_skip_cache() {
        let mut tree = LayoutTree::new();
        let child = tree.create_node(px_leaf(100.0, 50.0));
        let root = tree.create_node(flex_row_fixed(400.0, 100.0));
        tree.set_children(root, vec![child]);
        tree.compute_layout(root, 400.0, 100.0);

        // clear 후 동일 handle(0,1) 로 다른 크기 트리 재빌드.
        tree.clear();
        let child2 = tree.create_node(px_leaf(250.0, 50.0));
        let root2 = tree.create_node(flex_row_fixed(400.0, 100.0));
        assert_eq!((child2, root2), (0, 1), "handle 0 부터 재발급");
        tree.set_children(root2, vec![child2]);
        // 동일 (root=1, avail=400,100) 지만 clear 로 무효화됐으므로 정확 재계산.
        tree.compute_layout(root2, 400.0, 100.0);
        assert_eq!(
            tree.get_layout(child2).width,
            250.0,
            "clear 후 stale skip 없이 새 크기 반영"
        );
    }

    /// 터치 Toast 의 본문 (flex · wrap · gap 24) — 자식 max-content 합 = 본문 폭인데 f32 누적 오차 1 ulp 로
    /// 둘째 줄로 밀렸다 (Canvas 높이 94 · DOM 70). 합이 본문 폭과 같으면 한 줄이다.
    #[test]
    fn wrap_body_keeps_one_line_when_children_sum_to_its_width() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","width":"fit-content","height":"fit-content","contentMinWidth":69.7300033569336,"contentMaxWidth":116.97000122070312,"contentHeight":22,"leafBaseline":17},"children":[]},
            {"style":{"display":"flex","alignItems":"baseline","rowGap":"8px","columnGap":"8px","position":"static"},"children":[0]},
            {"style":{"display":"none"},"children":[]},
            {"style":{"display":"block","width":"fit-content","height":"fit-content","contentMinWidth":49.77000045776367,"contentMaxWidth":49.77000045776367,"contentHeight":22,"leafBaseline":17},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row","alignItems":"center","justifyContent":"center","width":"fit-content","height":"fit-content","minHeight":"40px","rowGap":"8px","columnGap":"8px","paddingTop":"9px","paddingBottom":"9px","paddingRight":"20px","paddingLeft":"20px","borderTop":"0px","borderRight":"0px","borderBottom":"0px","borderLeft":"0px","marginLeft":"auto","verticalAlign":"middle"},"children":[2,3]},
            {"style":{"display":"flex","alignItems":"center","flexWrap":"wrap","flexGrow":1,"rowGap":"8px","columnGap":"24px","position":"static"},"children":[1,4]},
            {"style":{"display":"flex","flexDirection":"row","alignItems":"center","width":"fit-content","minHeight":"70px","rowGap":"24px","columnGap":"24px","paddingTop":"12px","paddingBottom":"12px","paddingRight":"48px","paddingLeft":"46.5px","borderTop":"0px","borderRight":"0px","borderBottom":"0px","borderLeft":"0px","maxWidth":"420px","insetLeft":"30px","insetTop":"30px","position":"absolute"},"children":[5]}
        ]"#;
        let handles = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(handles[6], 1500.0, 900.0);
        let body = tree.get_layout(handles[5]);
        let action = tree.get_layout(handles[4]);
        assert!(
            (body.height - 40.0).abs() < 0.5,
            "body stays one line: height={} width={} action.y={}",
            body.height, body.width, action.y
        );
    }

    // ── ADR-169 Phase 1 — intrinsic 측정 패스 ──

    /// TS 측정 스칼라를 가진 텍스트 leaf (ADR-165 채널).
    fn scalar_leaf(min_c: f32, max_c: f32) -> NodeStyle {
        NodeStyle {
            height: Some("40px".into()),
            content_min_width: Some(min_c),
            content_max_width: Some(max_c),
            ..NodeStyle::default()
        }
    }

    fn flex_row_auto() -> NodeStyle {
        NodeStyle {
            display: Some("flex".into()),
            flex_direction: Some("row".into()),
            ..NodeStyle::default()
        }
    }

    /// column 안의 늘어나지 않는 자식도 측정 모드를 받는다 — 안쪽 글자의 min-content 가 그대로 올라온다
    /// (Checkbox: column > row > 표시 16 + 글자. 종전 min = 글자의 max-content).
    #[test]
    fn intrinsic_column_start_child_keeps_the_mode() {
        let mut tree = LayoutTree::new();
        let label = tree.create_node(scalar_leaf(65.0, 180.0));
        let row = tree.create_node(flex_row_auto());
        tree.set_children(row, vec![label]);
        let column = tree.create_node(NodeStyle {
            display: Some("inline-flex".into()),
            flex_direction: Some("column".into()),
            align_items: Some("flex-start".into()),
            ..NodeStyle::default()
        });
        tree.set_children(column, vec![row]);
        assert_eq!(tree.measure_intrinsic_width(column), Some((65.0, 180.0)));
    }

    /// §9.4 step 11 — 높이가 auto 인 row 에서 늘어난 item 도 그 높이로 내용을 다시 배치한다
    /// (Chrome: 300 높이 형제 옆 column 의 `flex-grow: 1` 자식 278).
    #[test]
    fn stretched_item_of_auto_height_row_lays_out_at_its_used_height() {
        let sized = |w: &str, h: &str| NodeStyle {
            width: Some(w.into()),
            height: Some(h.into()),
            ..NodeStyle::default()
        };
        let mut tree = LayoutTree::new();
        let head = tree.create_node(sized("50px", "22px"));
        let grow = tree.create_node(NodeStyle { flex_grow: Some(1.0), ..NodeStyle::default() });
        let column = tree.create_node(NodeStyle {
            display: Some("flex".into()),
            flex_direction: Some("column".into()),
            width: Some("200px".into()),
            ..NodeStyle::default()
        });
        tree.set_children(column, vec![head, grow]);
        let tall = tree.create_node(sized("60px", "300px"));
        let row = tree.create_node(flex_row_auto());
        tree.set_children(row, vec![column, tall]);
        tree.compute_layout(row, 500.0, INDEFINITE_AVAIL);
        assert_eq!(tree.get(column).unwrap().layout.height, 300.0);
        assert_eq!(tree.get(grow).unwrap().layout.height, 278.0);
    }

    /// 그 재배치는 겹친 row · column 마다 더 높은 형제가 있어도 중첩 깊이에 지수로 늘지 않는다.
    #[test]
    fn stretched_items_settle_without_exponential_solves() {
        let visits = |depth: usize| {
            let mut tree = LayoutTree::new();
            let leaf = |h: f32| px_leaf(20.0, h);
            let grow = || NodeStyle { flex_grow: Some(1.0), ..NodeStyle::default() };
            let mut inner = tree.create_node(grow());
            let deepest = inner;
            for level in 0..depth {
                let head = tree.create_node(leaf(10.0));
                let column = tree.create_node(NodeStyle {
                    display: Some("flex".into()),
                    flex_direction: Some("column".into()),
                    ..NodeStyle::default()
                });
                tree.set_children(column, vec![head, inner]);
                let tall = tree.create_node(leaf(100.0 * (level + 1) as f32));
                inner = tree.create_node(NodeStyle { flex_grow: Some(1.0), ..flex_row_auto() });
                tree.set_children(inner, vec![column, tall]);
            }
            tree.compute_layout(inner, 1000.0, INDEFINITE_AVAIL);
            // 안쪽 빈 상자: 맨 바깥 높이에서 단계마다 머리 10 을 뺀 값.
            assert_eq!(
                tree.get(deepest).unwrap().layout.height,
                100.0 * depth as f32 - 10.0 * depth as f32
            );
            tree.counters()[0]
        };
        let (four, eight) = (visits(4), visits(8));
        assert!(eight < four * 5, "solve {four} → {eight}");
    }

    /// leaf 는 스칼라를 그대로 낸다 — 모드 분기가 leaf 에서 갈리는지 확인.
    #[test]
    fn intrinsic_leaf_reports_scalars() {
        let mut tree = LayoutTree::new();
        let leaf = tree.create_node(scalar_leaf(300.0, 500.0));
        assert_eq!(tree.measure_intrinsic_width(leaf), Some((300.0, 500.0)));
    }

    #[test]
    fn nested_flex_anonymous_text_keeps_min_content_width() {
        let mut tree = LayoutTree::new();
        let text = tree.create_node(scalar_leaf(44.0, 89.0));
        let icon = tree.create_node(NodeStyle {
            flex_shrink: Some(0.0),
            ..px_leaf(16.0, 16.0)
        });
        let span = tree.create_node(NodeStyle {
            column_gap: Some("8px".into()),
            ..flex_row_auto()
        });
        tree.set_children(span, vec![text, icon]);
        let button = tree.create_node(NodeStyle {
            width: Some("fit-content".into()),
            padding_left: Some("13px".into()),
            padding_right: Some("13px".into()),
            ..flex_row_auto()
        });
        tree.set_children(button, vec![span]);
        assert_eq!(tree.measure_intrinsic_width(button), Some((68.0, 113.0)));
        tree.compute_layout(button, 120.0, 100.0);
        assert_eq!(tree.get_layout(button).width, 120.0);
        assert_eq!(tree.get_layout(text).width, 70.0);

        let sibling = tree.create_node(scalar_leaf(50.0, 100.0));
        let group = tree.create_node(flex_row_fixed(200.0, 60.0));
        tree.set_children(group, vec![button, sibling]);
        tree.compute_layout(group, 200.0, 100.0);
        let button_width = tree.get_layout(button).width;
        let span_width = tree.get_layout(span).width;
        assert!((span_width - (button_width - 26.0)).abs() < 0.01,
            "descendants must use the final flex width: span={span_width}, button={button_width}");
    }

    /// 높이 확정 0 의 column flex — 자식은 definite main 0 안에서 줄어든다 (Chrome: 둘 다 0).
    /// `explicit_h` 0 은 미지정 센티넬이라 종전엔 indefinite 로 풀려 자식이 200 을 유지했다.
    #[test]
    fn definite_zero_height_column_shrinks_children() {
        let solve_zero = |json: &str, root: usize, on: bool| {
            let mut tree = LayoutTree::new();
            tree.set_definite_zero_height(on);
            let handles = tree.build_tree_batch(json).unwrap();
            tree.compute_layout(handles[root], 1000.0, 1000.0);
            (tree, handles)
        };
        // 저작 `height: 0px`.
        let authored = r#"[
            {"style":{"display":"block","width":"100px","height":"200px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"100px","height":"0px","overflowY":"hidden"},"children":[0]},
            {"style":{"display":"block","width":"300px","height":"300px"},"children":[1]}
        ]"#;
        let (t, h) = solve_zero(authored, 2, true);
        assert_eq!(t.get_layout(h[1]).height, 0.0);
        assert_eq!(t.get_layout(h[0]).height, 0.0, "종전 200");
        // post-flexing used 0 (ADR-248 G3 Card preview: `fit-content` + overflow hidden 이
        // 형제 content 에 밀려 0 — 안의 `height:200px` Image 도 0).
        let flexed = r#"[
            {"style":{"display":"block","width":"100%","height":"200px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"100%","height":"fit-content","overflowX":"hidden","overflowY":"hidden"},"children":[0]},
            {"style":{"display":"block","width":"100%","height":"124px","minHeight":"124px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"220px","height":"130px","paddingTop":"16px","paddingBottom":"16px","rowGap":"12px"},"children":[1,2]}
        ]"#;
        let (t, h) = solve_zero(flexed, 3, true);
        assert_eq!(t.get_layout(h[1]).height, 0.0);
        assert_eq!(t.get_layout(h[0]).height, 0.0, "종전 200");
        // 양수 min-height 가 있으면 확정 0 이 아니다 — 기존 경로.
        let (t, h) = solve_zero(
            r#"[
            {"style":{"display":"block","width":"100px","height":"200px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"column","width":"100px","height":"0px","minHeight":"50px","overflowY":"hidden"},"children":[0]},
            {"style":{"display":"block","width":"300px","height":"300px"},"children":[1]}
        ]"#,
            2,
            true,
        );
        assert_eq!(t.get_layout(h[1]).height, 50.0);
        // 기본 (끔) = 현재 Builder: 종전 값 그대로 (Phase 3 기존 앱 출력 불변).
        let (t, h) = solve_zero(authored, 2, false);
        assert_eq!(t.get_layout(h[0]).height, 200.0);
        let (t, h) = solve_zero(flexed, 3, false);
        assert_eq!(t.get_layout(h[0]).height, 200.0);
    }

    #[test]
    fn measured_auto_height_remains_stretchable_but_explicit_height_wins() {
        for (height, expected) in [(None, 240.0), (Some("45px"), 45.0)] {
            let mut tree = LayoutTree::new();
            let child = tree.create_node(NodeStyle {
                width: Some("100px".into()),
                height: height.map(str::to_owned),
                content_height: Some(20.0),
                padding_top: Some("4px".into()),
                padding_bottom: Some("4px".into()),
                border_top: Some("1px".into()),
                border_bottom: Some("1px".into()),
                ..NodeStyle::default()
            });
            let root = tree.create_node(NodeStyle {
                display: Some("flex".into()),
                width: Some("900px".into()),
                height: Some("240px".into()),
                ..NodeStyle::default()
            });
            tree.set_children(root, vec![child]);
            tree.compute_layout(root, 900.0, 240.0);
            assert_eq!(tree.get_layout(child).height, expected);
        }
    }

    #[test]
    fn measured_auto_height_adds_padding_once_in_column() {
        let mut tree = LayoutTree::new();
        let child = tree.create_node(NodeStyle {
            width: Some("100px".into()),
            content_height: Some(20.0),
            padding_top: Some("4px".into()),
            padding_bottom: Some("4px".into()),
            border_top: Some("1px".into()),
            border_bottom: Some("1px".into()),
            ..NodeStyle::default()
        });
        let root = tree.create_node(NodeStyle {
            display: Some("flex".into()),
            flex_direction: Some("column".into()),
            width: Some("900px".into()),
            height: Some("240px".into()),
            ..NodeStyle::default()
        });
        tree.set_children(root, vec![child]);
        tree.compute_layout(root, 900.0, 240.0);
        assert_eq!(tree.get_layout(child).height, 30.0);
    }

    #[test]
    fn percent_height_in_indefinite_column_falls_back_to_intrinsic_content() {
        let mut tree = LayoutTree::new();
        let child = tree.create_node(NodeStyle {
            width: Some("fit-content".into()),
            height: Some("100%".into()),
            content_height: Some(20.0),
            padding_top: Some("4px".into()),
            padding_bottom: Some("4px".into()),
            border_top: Some("1px".into()),
            border_bottom: Some("1px".into()),
            ..NodeStyle::default()
        });
        let root = tree.create_node(NodeStyle {
            display: Some("flex".into()),
            flex_direction: Some("column".into()),
            width: Some("342px".into()),
            padding_top: Some("12px".into()),
            padding_bottom: Some("12px".into()),
            border_top: Some("2px".into()),
            border_bottom: Some("2px".into()),
            ..NodeStyle::default()
        });
        tree.set_children(root, vec![child]);
        tree.compute_layout(root, 342.0, 844.0);

        assert_eq!(tree.get_layout(child).height, 30.0);
        assert_eq!(tree.get_layout(root).height, 58.0);
    }

    /// block 컨테이너 = 자식들의 **최대** (세로 적층).
    #[test]
    fn intrinsic_block_container_takes_max_of_children() {
        let mut tree = LayoutTree::new();
        let a = tree.create_node(scalar_leaf(300.0, 500.0));
        let b = tree.create_node(scalar_leaf(100.0, 700.0));
        let root = tree.create_node(NodeStyle::default()); // display 미지정 → block
        tree.set_children(root, vec![a, b]);
        assert_eq!(tree.measure_intrinsic_width(root), Some((300.0, 700.0)));
    }

    /// flex row 컨테이너 = 자식들의 **합** (가로 나열, nowrap).
    #[test]
    fn intrinsic_flex_row_container_sums_children() {
        let mut tree = LayoutTree::new();
        let a = tree.create_node(scalar_leaf(300.0, 500.0));
        let b = tree.create_node(scalar_leaf(100.0, 200.0));
        let root = tree.create_node(flex_row_auto());
        tree.set_children(root, vec![a, b]);
        assert_eq!(tree.measure_intrinsic_width(root), Some((400.0, 700.0)));
    }

    /// **본 ADR 의 핵심** — stretch 로만 늘어나는 자식은 컨테이너 intrinsic 에
    /// 기여하지 않는다. 현행 `solve_flex` 1단계는 이 형태에서 컨테이너 available 을
    /// 그대로 고유 폭으로 오인한다 (parity fixture D/E).
    #[test]
    fn intrinsic_ignores_stretch_only_children() {
        let mut tree = LayoutTree::new();
        // width:100% 자식 — indefinite containing block 에서 auto 로 풀린다.
        let pct = tree.create_node(NodeStyle {
            width: Some("100%".into()),
            height: Some("40px".into()),
            ..NodeStyle::default()
        });
        let container = tree.create_node(NodeStyle::default());
        tree.set_children(container, vec![pct]);
        assert_eq!(
            tree.measure_intrinsic_width(container),
            Some((0.0, 0.0)),
            "stretch 자식은 고유 폭이 없다"
        );
    }

    /// grid 트랙 기여에서 `width: 100%` 자식은 auto 다 — pad/border 를 포함해 기여한다 (Chrome: fit-content
    /// grid `auto minmax(0,1fr)` 의 필드 상자 40 + 208).
    #[test]
    fn percent_width_grid_item_contributes_its_padding_and_border() {
        let mut tree = LayoutTree::new();
        let label = tree.create_node(scalar_leaf(40.0, 40.0));
        let leaf = tree.create_node(scalar_leaf(180.0, 180.0));
        let group = tree.create_node(NodeStyle {
            width: Some("100%".into()),
            padding_left: Some("12px".into()),
            padding_right: Some("12px".into()),
            border_left: Some("2px".into()),
            border_right: Some("2px".into()),
            ..flex_row_auto()
        });
        tree.set_children(group, vec![leaf]);
        let grid = tree.create_node(NodeStyle {
            display: Some("grid".into()),
            grid_template_columns: Some(vec!["auto".into(), "minmax(0, 1fr)".into()]),
            width: Some("fit-content".into()),
            ..NodeStyle::default()
        });
        tree.set_children(grid, vec![label, group]);
        let page = tree.create_node(NodeStyle {
            align_items: Some("flex-start".into()),
            ..flex_row_fixed(800.0, 600.0)
        });
        tree.set_children(page, vec![grid]);
        tree.compute_layout(page, 800.0, 600.0);
        assert_eq!(tree.get_layout(group).width, 208.0);
        assert_eq!(tree.get_layout(grid).width, 248.0);
    }

    /// 측정은 **부작용이 없어야** 한다 (G1) — layout / dirty / 후속 compute 전부 불변.
    #[test]
    fn intrinsic_measure_has_no_side_effects() {
        let mut tree = LayoutTree::new();
        let leaf = tree.create_node(scalar_leaf(300.0, 500.0));
        let root = tree.create_node(flex_row_fixed(1000.0, 100.0));
        tree.set_children(root, vec![leaf]);
        tree.compute_layout(root, 1000.0, 100.0);
        let before_leaf = tree.get_layout(leaf);
        let before_root = tree.get_layout(root);

        tree.measure_intrinsic_width(root);

        assert_eq!(tree.get_layout(leaf).width, before_leaf.width, "leaf layout 오염");
        assert_eq!(tree.get_layout(root).width, before_root.width, "root layout 오염");
        // 측정이 서브트리를 clean 으로 남겨 이후 solve 가 증분 skip 하는 오염도 없어야 한다.
        tree.compute_layout(root, 1000.0, 100.0);
        assert_eq!(tree.get_layout(leaf).width, before_leaf.width, "재계산 결과 발산");
    }

    /// 캐시는 dirty 와 함께 무효화된다 — style 변경 후 새 값이 나와야 한다.
    #[test]
    fn intrinsic_cache_invalidated_by_style_change() {
        let mut tree = LayoutTree::new();
        let leaf = tree.create_node(scalar_leaf(300.0, 500.0));
        let root = tree.create_node(flex_row_auto());
        tree.set_children(root, vec![leaf]);
        assert_eq!(tree.measure_intrinsic_width(root), Some((300.0, 500.0)));

        tree.update_style(leaf, scalar_leaf(50.0, 80.0));
        assert_eq!(
            tree.measure_intrinsic_width(root),
            Some((50.0, 80.0)),
            "자식 변경이 조상 캐시를 무효화하지 못함"
        );
    }
    /// **ADR-169 Phase 2 핵심 계약** — 컨테이너 item 의 §4.5 floor 가 *정확 min-content*
    /// 에서 멈춘다. off 19 을 안 채우면 `0 = absent` 규약 탓에 `content_main`(= max-content)
    /// 이 하한이 되어 컨테이너가 단일줄 폭에서 멈춘다 (G3 — 부분 반영 금지의 실체).
    ///
    /// 형태: root 340 = [content(grow, block > 스칼라 leaf 42/118), sidebar 300 shrink:0].
    /// leftover 는 40 이지만 min-content 가 42 라 42 에서 정지하고 2px 초과한다 — CSS 동작.
    #[test]
    fn container_item_floors_at_exact_min_content() {
        let mut tree = LayoutTree::new();
        let leaf = tree.create_node(scalar_leaf(42.0, 118.0));
        let content = tree.create_node(NodeStyle {
            flex_grow: Some(1.0),
            ..NodeStyle::default()
        });
        tree.set_children(content, vec![leaf]);
        let sidebar = tree.create_node(NodeStyle {
            width: Some("300px".into()),
            flex_shrink: Some(0.0),
            height: Some("40px".into()),
            ..NodeStyle::default()
        });
        let root = tree.create_node(NodeStyle {
            display: Some("flex".into()),
            flex_direction: Some("row".into()),
            width: Some("340px".into()),
            height: Some("80px".into()),
            align_items: Some("flex-start".into()),
            ..NodeStyle::default()
        });
        tree.set_children(root, vec![content, sidebar]);

        assert_eq!(
            tree.measure_intrinsic_width(content),
            Some((42.0, 118.0)),
            "컨테이너 intrinsic 이 자식 스칼라를 집계하지 못함"
        );
        tree.compute_layout(root, 340.0, 80.0);
        assert_eq!(
            tree.get_layout(content).width,
            42.0,
            "leftover(40) 아래로 눌리거나 max-content(118) 에서 멈춤 — floor 채널 오배선"
        );
    }

    /// grid 스타일 헬퍼 — 트랙이 `1fr 1fr` 이라 음수 available 에서 0 으로 무너지는 형태.
    fn grid_two_fr() -> NodeStyle {
        serde_json::from_str(r#"{"display":"grid","gridTemplateColumns":["1fr","1fr"]}"#).unwrap()
    }

    /// grid 서브트리도 **측정된다** (2026-07-28 — ADR-169 이연 해소).
    ///
    /// `1fr 1fr` + 자식 둘(min 100 / max 200): min-content 는 fr 을 펴지 않아 base 합
    /// 200, max-content 는 §12.7.1 used flex fraction 200 으로 트랙 둘이 200 씩 → 400.
    /// 조상도 같은 값이 올라온다.
    #[test]
    fn grid_subtree_is_measured() {
        let mut tree = LayoutTree::new();
        let a = tree.create_node(scalar_leaf(100.0, 200.0));
        let b = tree.create_node(scalar_leaf(100.0, 200.0));
        let grid = tree.create_node(grid_two_fr());
        tree.set_children(grid, vec![a, b]);
        assert_eq!(tree.measure_intrinsic_width(grid), Some((200.0, 400.0)), "grid 자신");

        let content = tree.create_node(NodeStyle::default());
        tree.set_children(content, vec![grid]);
        assert_eq!(
            tree.measure_intrinsic_width(content),
            Some((200.0, 400.0)),
            "grid 를 품은 조상"
        );
    }

    /// grid 를 품은 flex item 은 **트랙 기여 합**이 된다 (available 채움이 아니라).
    ///
    /// 이연 상태에서는 1000(=컨테이너 폭)이었다 — "옳은 값" 이 아니라 측정을 포기한
    /// 결과였다. 지금은 DOM 과 같은 400 이다 (트랙 200 + 200).
    #[test]
    fn grid_flex_item_uses_track_contribution() {
        for nested in [false, true] {
            let mut tree = LayoutTree::new();
            let a = tree.create_node(scalar_leaf(100.0, 200.0));
            let b = tree.create_node(scalar_leaf(100.0, 200.0));
            let grid = tree.create_node(grid_two_fr());
            tree.set_children(grid, vec![a, b]);
            let item = if nested {
                let content = tree.create_node(NodeStyle::default());
                tree.set_children(content, vec![grid]);
                content
            } else {
                grid
            };
            let side = tree.create_node(NodeStyle {
                width: Some("300px".into()),
                flex_shrink: Some(0.0),
                height: Some("40px".into()),
                ..NodeStyle::default()
            });
            let root = tree.create_node(flex_row_fixed(1000.0, 100.0));
            tree.set_children(root, vec![item, side]);
            tree.compute_layout(root, 1000.0, 100.0);
            assert_eq!(
                tree.get_layout(item).width,
                400.0,
                "grid item 이 트랙 기여 합이 아님 (nested={nested})"
            );
        }
    }

    /// grid 측정이 **형제의 측정을 오염시키지 않는다** — 트리 단위 세대 캐시라 서로의
    /// 스냅샷/복구가 섞이면 값이 새어 나온다.
    #[test]
    fn grid_measurement_does_not_disturb_sibling() {
        let mut tree = LayoutTree::new();
        let leaf = tree.create_node(scalar_leaf(42.0, 118.0));
        let plain = tree.create_node(NodeStyle::default());
        tree.set_children(plain, vec![leaf]);
        let g_leaf = tree.create_node(scalar_leaf(100.0, 200.0));
        let grid = tree.create_node(grid_two_fr());
        tree.set_children(grid, vec![g_leaf]);
        assert_eq!(tree.measure_intrinsic_width(plain), Some((42.0, 118.0)));
        // 자식 하나 + 트랙 둘 — 빈 트랙도 자리를 차지한다(max 200 → 트랙 200·200).
        assert_eq!(tree.measure_intrinsic_width(grid), Some((100.0, 400.0)));
        assert_eq!(
            tree.measure_intrinsic_width(plain),
            Some((42.0, 118.0)),
            "grid 측정 후 형제 값이 흔들림"
        );
    }

    /// ADR-188 G0 — dirty leaf 1개에서 엔진 skip walk와 `compute_layout()` 비용을
    /// 호출부 계측과 분리해 동결한다.
    ///
    /// root 아래에 큰 clean subtree와 마지막 dirty leaf를 둔다. root 자체는 dirty라
    /// 즉시 반환하지만 clean subtree의 `subtree_has_dirty`가 모든 clean node를 걷고,
    /// flex 배치의 자식 재진입에서도 같은 게이트가 반복된다. 따라서 현재 구현의
    /// 방문 수는 `3N - 2`로 관측된다.
    #[test]
    fn adr188_g0_engine_skip_walk_baseline() {
        use std::time::Instant;

        fn build_tree(node_count: usize) -> (LayoutTree, usize, usize) {
            let mut tree = LayoutTree::new();
            let clean_leaf_count = node_count - 2; // clean root + dirty leaf 제외
            let clean_leaves = (0..clean_leaf_count)
                .map(|_| tree.create_node(px_leaf(1.0, 20.0)))
                .collect::<Vec<_>>();
            let clean_root = tree.create_node(flex_row_fixed(5_000.0, 40.0));
            tree.set_children(clean_root, clean_leaves);
            let dirty_leaf = tree.create_node(px_leaf(1.0, 20.0));
            let root = tree.create_node(flex_row_fixed(5_000.0, 80.0));
            tree.set_children(root, vec![clean_root, dirty_leaf]);
            tree.compute_layout(root, 5_000.0, 80.0);
            (tree, root, dirty_leaf)
        }

        for node_count in [50usize, 500, 5_000] {
            let (mut tree, root, dirty_leaf) = build_tree(node_count);
            for _ in 0..8 {
                tree.update_style(dirty_leaf, px_leaf(2.0, 20.0));
                tree.skip_walk_visits.set(0);
                tree.compute_layout(root, 5_000.0, 80.0);
            }

            let mut samples = Vec::with_capacity(24);
            let mut visits = Vec::with_capacity(24);
            for _ in 0..24 {
                tree.update_style(dirty_leaf, px_leaf(1.0, 20.0));
                tree.skip_walk_visits.set(0);
                let started = Instant::now();
                tree.compute_layout(root, 5_000.0, 80.0);
                samples.push(started.elapsed().as_nanos());
                visits.push(tree.skip_walk_visits.get());
                std::hint::black_box(tree.get_layout(root));
            }
            samples.sort_unstable();
            visits.sort_unstable();
            let median_ns = samples[samples.len() / 2];
            let p95_ns = samples[samples.len() * 19 / 20];
            // summary 플래그는 clean subtree 내부의 재귀 walk를 제거한다. 현재
            // flex 배치가 자식 solve 진입 자체는 모두 필요로 하므로, 계측값은
            // 기존 3N-2에서 2N으로 줄고 subtree 크기 자체는 여전히 layout kernel
            // 방문 항으로 남는다. 이 두 항을 혼동하지 않도록 수치를 고정한다.
            let expected_visits = node_count * 2;
            assert!(
                visits.iter().all(|&count| count == expected_visits),
                "G0 baseline walk count changed for N={node_count}: {visits:?}"
            );
            println!(
                "ADR-188 G0 engine_skip_walk n={node_count} visits={} median_ns={median_ns} p95_ns={p95_ns}",
                visits[visits.len() / 2]
            );
        }
    }

    /// ADR-268 Phase 0 — 결정적 카운트: `solve_node` 진입 · intrinsic 측정 MISS 를 세고,
    /// `reset_counters` 뒤 mutation 없는 재계산은 root 진입 1 뿐, 자손 편집은 MISS 를 다시 낸다.
    #[test]
    fn adr268_engine_counters_count_solve_visits_and_measure_miss() {
        let mut tree = LayoutTree::new();
        let leaf = tree.create_node(px_leaf(150.0, 20.0));
        let auto_item = tree.create_node(NodeStyle::default());
        tree.set_children(auto_item, vec![leaf]);
        let root = tree.create_node(flex_row_fixed(200.0, 40.0));
        tree.set_children(root, vec![auto_item]);

        tree.compute_layout(root, 200.0, 40.0);
        let [visits, miss] = tree.counters();
        assert!(visits > 0, "첫 계산은 solve 진입을 센다");
        assert!(miss >= 1, "nowrap row 의 auto 컨테이너 item 은 측정 MISS 1 이상: {miss}");

        tree.reset_counters();
        assert_eq!(tree.counters(), [0, 0]);
        tree.compute_layout(root, 200.0, 40.0);
        assert_eq!(
            tree.counters(),
            [1, 0],
            "mutation 없는 재계산은 root 진입 1 (skip HIT) · 측정 0"
        );

        tree.update_style(leaf, px_leaf(160.0, 20.0));
        tree.compute_layout(root, 200.0, 40.0);
        let [visits, miss] = tree.counters();
        assert!(visits > 0 && miss >= 1, "자손 편집 뒤 재측정: {visits} {miss}");
    }

    /// 내용이 정하는 행의 아이템 (page grid 안 page) 은 행을 잴 때와 배치할 때 같은 높이를 받는다 — 편집
    /// 하나가 자식 60개를 두 번 방문하지 않는다. `%` 높이를 읽는 아이템만 미결정으로 잰다.
    #[test]
    fn auto_row_item_is_solved_once_per_edit_unless_it_reads_the_area_height() {
        let visits = |page_height: &str, extra: &str| {
            let mut leaves: Vec<String> = (0..60)
                .map(|_| r#"{"style":{"display":"block","width":"100px","height":"10px"},"children":[]}"#.to_string())
                .collect();
            leaves.push(format!(r#"{{"style":{{"display":"block","width":"10px"{extra}}},"children":[]}}"#));
            let kids = (0..61).map(|i| i.to_string()).collect::<Vec<_>>().join(",");
            leaves.push(format!(
                r#"{{"style":{{"display":"flex","flexDirection":"column","width":"400px","height":"{page_height}"}},"children":[{kids}]}}"#
            ));
            leaves.push(
                r#"{"style":{"display":"grid","width":"400px","height":"1080px","gridTemplateColumns":["400px"],"gridTemplateRows":["auto"]},"children":[61]}"#
                    .to_string(),
            );
            let mut tree = LayoutTree::new();
            let handles = tree.build_tree_batch(&format!("[{}]", leaves.join(","))).unwrap();
            tree.compute_layout(handles[62], 400.0, 1080.0);
            tree.reset_counters();
            tree.update_style(handles[1], px_leaf(120.0, 10.0));
            tree.compute_layout(handles[62], 400.0, 1080.0);
            tree.counters()[0]
        };
        // root · page · 자식 61, 그리고 배치 pass 의 page 진입 1.
        assert_eq!(visits("1080px", ""), 64);
        assert_eq!(visits("1080px", r#","height":"50%""#), 64);
        assert!(visits("100%", "") > 64);
    }

    /// 높이가 다른 카드가 한 줄에 선 문서 (perf-ratchet `600:nested-flex`): 카드 하나의 편집이 줄 높이로
    /// 늘어난 다른 카드의 안을 다시 풀지 않는다.
    #[test]
    fn editing_one_card_keeps_the_other_stretched_cards() {
        let visits = |cards: usize| {
            let mut tree = LayoutTree::new();
            let ids: Vec<usize> = (0..cards)
                .map(|i| {
                    let inner = tree.create_node(px_leaf(40.0, 20.0 + (i % 3) as f32 * 10.0));
                    let head = tree.create_node(flex_row_auto());
                    tree.set_children(head, vec![inner]);
                    let card = tree.create_node(NodeStyle {
                        display: Some("flex".into()),
                        flex_direction: Some("column".into()),
                        width: Some("100px".into()),
                        ..NodeStyle::default()
                    });
                    tree.set_children(card, vec![head]);
                    card
                })
                .collect();
            let row = tree.create_node(NodeStyle { flex_wrap: Some("wrap".into()), ..flex_row_auto() });
            tree.set_children(row, ids.clone());
            tree.compute_layout(row, 1000.0, INDEFINITE_AVAIL);
            tree.reset_counters();
            let mut style = (*tree.get(ids[0]).unwrap().style).clone();
            style.width = Some("90px".into());
            tree.update_style(ids[0], style);
            tree.compute_layout(row, 1000.0, INDEFINITE_AVAIL);
            tree.counters()[0]
        };
        // 카드 하나에 진입 1 (건너뜀) 만 는다.
        assert_eq!(visits(40) - visits(10), 30);
    }

    /// 편집을 이어 간 배치는 새로 만든 배치와 같다 — 줄 높이로 늘어난 item 의 증분 재사용 (`settled`) 을
    /// 무작위 트리 · 편집으로 대조한다.
    #[test]
    fn incremental_layout_of_stretched_rows_matches_a_fresh_one() {
        let mut seed: u32 = 20261231;
        let mut rnd = |n: u32| {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            seed % n
        };
        fn style(container: bool, rnd: &mut dyn FnMut(u32) -> u32) -> NodeStyle {
            let px = |v: u32| Some(format!("{v}px"));
            if !container {
                return NodeStyle {
                    width: px(10 + rnd(5) * 10),
                    height: (rnd(4) > 0).then(|| format!("{}px", 10 + rnd(6) * 10)),
                    flex_grow: (rnd(4) == 0).then_some(1.0),
                    align_self: (rnd(8) == 0).then(|| "center".into()),
                    ..NodeStyle::default()
                };
            }
            let row = rnd(2) == 0;
            NodeStyle {
                display: Some("flex".into()),
                flex_direction: Some(if row { "row" } else { "column" }.into()),
                flex_wrap: (row && rnd(3) == 0).then(|| "wrap".into()),
                align_items: match rnd(6) {
                    0 => Some("center".into()),
                    1 => Some("flex-start".into()),
                    _ => None,
                },
                width: (rnd(3) == 0).then(|| format!("{}px", 80 + rnd(8) * 20)),
                height: (rnd(8) == 0).then(|| format!("{}px", 60 + rnd(8) * 20)),
                padding_top: (rnd(3) == 0).then(|| "5px".into()),
                padding_left: (rnd(3) == 0).then(|| "7px".into()),
                flex_grow: (rnd(4) == 0).then_some(1.0),
                ..NodeStyle::default()
            }
        }
        for case in 0..400 {
            let mut tree = LayoutTree::new();
            // (style, 자식 — 앞 번호가 부모.)
            let mut kids: Vec<Vec<usize>> = vec![Vec::new()];
            let mut styles = vec![NodeStyle { display: Some("flex".into()), ..NodeStyle::default() }];
            let mut containers = vec![0usize];
            for i in 1..24 {
                let parent = containers[rnd(containers.len() as u32) as usize];
                let container = rnd(5) < 3;
                styles.push(style(container, &mut rnd));
                kids.push(Vec::new());
                kids[parent].push(i);
                if container {
                    containers.push(i);
                }
            }
            let handles: Vec<usize> = styles.iter().map(|s| tree.create_node(s.clone())).collect();
            let link = |tree: &mut LayoutTree, handles: &[usize], kids: &[Vec<usize>]| {
                for (i, list) in kids.iter().enumerate() {
                    if !list.is_empty() {
                        tree.set_children(handles[i], list.iter().map(|&k| handles[k]).collect());
                    }
                }
            };
            link(&mut tree, &handles, &kids);
            tree.compute_layout(handles[0], 600.0, INDEFINITE_AVAIL);
            for step in 0..12 {
                let at = 1 + rnd(23) as usize;
                styles[at] = style(containers.contains(&at), &mut rnd);
                tree.update_style(handles[at], styles[at].clone());
                tree.compute_layout(handles[0], 600.0, INDEFINITE_AVAIL);
                let mut fresh = LayoutTree::new();
                let new: Vec<usize> = styles.iter().map(|s| fresh.create_node(s.clone())).collect();
                link(&mut fresh, &new, &kids);
                fresh.compute_layout(new[0], 600.0, INDEFINITE_AVAIL);
                for i in 0..handles.len() {
                    let (a, b) = (tree.get_layout(handles[i]), fresh.get_layout(new[i]));
                    let off = [(a.x, b.x), (a.y, b.y), (a.width, b.width), (a.height, b.height)]
                        .iter()
                        .any(|(a, b)| (a - b).abs() > 0.01);
                    assert!(!off, "case {case} step {step} edited {at} node {i}: {a:?} vs fresh {b:?}");
                }
            }
        }
    }

    // ── style 공유 (2026-12-23) ──

    /// 계산은 노드의 style 값을 복사하지 않는다 — 계산 전후로 모든 노드가 같은 `Rc` 를 든다.
    /// 임시로 고쳐 쓰는 경로 (nowrap row 의 auto 폭 컨테이너 item — flex 3.5 재-solve) 가 꺼내 둔
    /// handle 을 든 채로 쓰면 `Rc::make_mut` 가 값 전체를 복사하고, 그 노드의 pointer 가 바뀐다.
    #[test]
    fn compute_layout_keeps_every_node_on_its_original_style() {
        let mut tree = LayoutTree::new();
        let leaf = tree.create_node(px_leaf(150.0, 20.0));
        let auto_item = tree.create_node(NodeStyle::default());
        tree.set_children(auto_item, vec![leaf]);
        let sized = tree.create_node(px_leaf(30.0, 20.0));
        let root = tree.create_node(flex_row_fixed(200.0, 40.0));
        tree.set_children(root, vec![auto_item, sized]);

        let styles = |tree: &LayoutTree| {
            [leaf, auto_item, sized, root].map(|h| Rc::as_ptr(&tree.get(h).unwrap().style))
        };
        let before = styles(&tree);
        tree.compute_layout(root, 200.0, 40.0);
        assert_eq!(styles(&tree), before, "[leaf, auto item, 크기가 정해진 item, root]");
        assert_eq!(tree.get_layout(auto_item).width, 150.0, "auto item 은 다시 풀려 내용 폭이 됐다");
    }

    // ── page grid 증분 (2026-11-19) ──

    const PAGE_CARD: &str = r#"{"display":"block","width":"160px","height":"80px","flexShrink":0}"#;

    /// catalog 의 page 격자 그대로: grid (px 열 4 · `gridAutoRows: auto` · start 정렬) > page 프레임
    /// (`height: fit-content`) > 내용 상자 (`min-height`) > flex 행 3 > px 카드 3. `edits` 는
    /// (page, 그 page 의 첫 카드 style) — 처음부터 그 style 로 짓는다. 반환: (tree, root, 전 handle,
    /// page 별 첫 카드).
    fn page_grid(pages: usize, edits: &[(usize, &str)]) -> (LayoutTree, usize, Vec<usize>, Vec<usize>) {
        let mut nodes: Vec<String> = Vec::new();
        let mut frames = Vec::new();
        let mut first_cards = Vec::new();
        for p in 0..pages {
            let mut rows = Vec::new();
            for r in 0..3 {
                let mut cards = Vec::new();
                for c in 0..3 {
                    let mut style = PAGE_CARD;
                    if r == 0 && c == 0 {
                        first_cards.push(nodes.len());
                        if let Some((_, edited)) = edits.iter().find(|(page, _)| *page == p) {
                            style = edited;
                        }
                    }
                    cards.push(nodes.len());
                    nodes.push(format!(r#"{{"style":{style},"children":[]}}"#));
                }
                rows.push(nodes.len());
                nodes.push(format!(
                    r#"{{"style":{{"display":"flex","columnGap":"16px"}},"children":{cards:?}}}"#
                ));
            }
            let content = nodes.len();
            nodes.push(format!(
                r#"{{"style":{{"display":"block","minHeight":"1080px","position":"static"}},"children":{rows:?}}}"#
            ));
            frames.push(nodes.len());
            nodes.push(format!(
                r#"{{"style":{{"width":"1920px","height":"fit-content","display":"block","position":"relative"}},"children":[{content}]}}"#
            ));
        }
        let cols = vec![r#""1920px""#; 4].join(",");
        nodes.push(format!(
            r#"{{"style":{{"display":"grid","columnGap":"100px","rowGap":"100px","alignItems":"start","justifyItems":"start","justifyContent":"start","alignContent":"start","gridTemplateColumns":[{cols}],"gridAutoRows":["auto"],"width":"7980px"}},"children":{frames:?}}}"#
        ));
        let mut tree = LayoutTree::new();
        let handles = tree.build_tree_batch(&format!("[{}]", nodes.join(","))).unwrap();
        let root = *handles.last().unwrap();
        let first_cards = first_cards.into_iter().map(|i| handles[i]).collect();
        tree.compute_layout(root, 1440.0, 900.0);
        (tree, root, handles, first_cards)
    }

    fn page_grid_layouts(tree: &LayoutTree, handles: &[usize]) -> Vec<(f32, f32, f32, f32)> {
        handles
            .iter()
            .map(|&h| {
                let l = tree.get(h).unwrap().layout;
                (l.x, l.y, l.width, l.height)
            })
            .collect()
    }

    fn page_grid_edit(tree: &mut LayoutTree, root: usize, card: usize, style: &str) -> u32 {
        tree.reset_counters();
        tree.update_style(card, serde_json::from_str(style).unwrap());
        tree.compute_layout(root, 1440.0, 900.0);
        tree.counters()[0]
    }

    /// 한 page 의 카드 하나를 고치면 다른 page 는 다시 풀리지 않는다 — grid 가 행 높이를 재는 1차
    /// solve (available = 컨테이너) 와 셀 배치 2차 solve (available = 셀) 가 `last_avail` 을 번갈아
    /// 덮어, 프레임 높이가 컨테이너 available 과 다르면 (내용만큼 = `fit-content`) 매 계산마다 모든
    /// page 서브트리가 MISS 였다 (22 page 문서 편집 1회 25 ms × 4 — 2026-11-19).
    #[test]
    fn page_grid_edit_leaves_other_pages_unsolved() {
        let edited = r#"{"display":"block","width":"170px","height":"80px","flexShrink":0}"#;
        let visits = [4usize, 8, 16].map(|pages| {
            let (mut tree, root, _, cards) = page_grid(pages, &[]);
            page_grid_edit(&mut tree, root, cards[0], edited)
        });
        // 다른 page 는 프레임의 셀 배치 진입 1 (HIT) 뿐 — page 당 서브트리 16 노드가 아니다.
        assert!(
            visits[1] - visits[0] <= 4 && visits[2] - visits[1] <= 8,
            "page 수에 서브트리가 비례하면 안 된다: {visits:?}"
        );
    }

    /// 증분 결과 = 처음부터 지은 결과. 행 높이를 바꾸는 편집 (같은 행의 다른 page 셀 · 아래 행의
    /// 위치가 바뀐다) · 둘째 행 page 의 편집 · 되돌림을 차례로.
    #[test]
    fn page_grid_incremental_edit_matches_fresh_build() {
        let tall = r#"{"display":"block","width":"160px","height":"2000px","flexShrink":0}"#;
        let wide = r#"{"display":"block","width":"900px","height":"80px","flexShrink":0}"#;
        let (mut tree, root, handles, cards) = page_grid(8, &[]);
        let steps: [(usize, &str, Vec<(usize, &str)>); 4] = [
            (0, tall, vec![(0, tall)]),
            (5, tall, vec![(0, tall), (5, tall)]),
            (0, PAGE_CARD, vec![(5, tall)]),
            (5, wide, vec![(5, wide)]),
        ];
        for (page, style, fresh_edits) in steps {
            page_grid_edit(&mut tree, root, cards[page], style);
            let (fresh, _, fresh_handles, _) = page_grid(8, &fresh_edits);
            assert_eq!(
                page_grid_layouts(&tree, &handles),
                page_grid_layouts(&fresh, &fresh_handles),
                "page {page} 편집 {style}"
            );
        }
    }

    // ── grid 셀 solve 는 측정 pass 뒤 서브트리를 되살리지 않는다 (2026-11-21) ──

    const NESTED_CARD: &str = r#""display":"flex","flexDirection":"column","rowGap":"8px","paddingTop":"12px","paddingBottom":"12px","paddingLeft":"12px","paddingRight":"12px","flexShrink":0"#;

    /// 하니스 `nested-flex` 의 page 하나 그대로: page 격자 > 프레임 (`height: fit-content` · 스크롤) >
    /// 내용 상자 (`min-height`) > flex 세로 root > 구역 `sections` 개 (flex 가로 wrap) > 카드 10
    /// (flex 세로 · 폭 320) > 상자 3. `card_width` = 첫 구역 둘째 카드의 폭 — 처음부터 그 폭으로
    /// 짓는다. 반환: (tree, root, 전 handle, 둘째 카드).
    fn nested_page(sections: usize, card_width: u32) -> (LayoutTree, usize, Vec<usize>, usize) {
        let mut nodes: Vec<String> = Vec::new();
        let mut section_ids = Vec::new();
        let mut edited = 0;
        for s in 0..sections {
            let mut cards = Vec::new();
            for c in 0..10 {
                let mut boxes = Vec::new();
                for _ in 0..3 {
                    boxes.push(nodes.len());
                    nodes.push(r#"{"style":{"display":"block","width":"100px","height":"40px","flexShrink":0},"children":[]}"#.into());
                }
                let width = if s == 0 && c == 1 { edited = nodes.len(); card_width } else { 320 };
                cards.push(nodes.len());
                nodes.push(format!(r#"{{"style":{{{NESTED_CARD},"width":"{width}px"}},"children":{boxes:?}}}"#));
            }
            section_ids.push(nodes.len());
            nodes.push(format!(
                r#"{{"style":{{"display":"flex","flexDirection":"row","flexWrap":"wrap","rowGap":"16px","columnGap":"16px"}},"children":{cards:?}}}"#
            ));
        }
        let seed = nodes.len();
        nodes.push(format!(
            r#"{{"style":{{"display":"flex","flexDirection":"column","width":"1400px","rowGap":"24px","paddingTop":"24px","paddingBottom":"24px","paddingLeft":"24px","paddingRight":"24px"}},"children":{section_ids:?}}}"#
        ));
        let content = nodes.len();
        nodes.push(format!(
            r#"{{"style":{{"display":"block","minHeight":"1080px","position":"static"}},"children":[{seed}]}}"#
        ));
        let frame = nodes.len();
        nodes.push(format!(
            r#"{{"style":{{"width":"1920px","height":"fit-content","overflowX":"auto","overflowY":"auto","display":"block","position":"relative"}},"children":[{content}]}}"#
        ));
        nodes.push(format!(
            r#"{{"style":{{"display":"grid","columnGap":"80px","rowGap":"80px","alignItems":"start","justifyItems":"start","justifyContent":"start","alignContent":"start","gridTemplateColumns":["1920px"],"gridAutoRows":["auto"],"width":"1920px"}},"children":[{frame}]}}"#
        ));
        let mut tree = LayoutTree::new();
        let handles = tree.build_tree_batch(&format!("[{}]", nodes.join(","))).unwrap();
        let root = *handles.last().unwrap();
        tree.compute_layout(root, 1920.0, 1080.0);
        (tree, root, handles.clone(), handles[edited])
    }

    fn nested_edit(tree: &mut LayoutTree, root: usize, card: usize, width: u32) -> u32 {
        tree.reset_counters();
        let style = format!(r#"{{{NESTED_CARD},"width":"{width}px"}}"#);
        tree.update_style(card, serde_json::from_str(&style).unwrap());
        tree.compute_layout(root, 1920.0, 1080.0);
        tree.counters()[0]
    }

    /// page 프레임이 내용만큼이면 (셀 높이 ≠ 컨테이너 높이) 카드 하나의 편집이 다른 구역을 다시
    /// 풀지 않는다. **Why (2026-11-21)**: 셀 solve 앞의 `mark_subtree_dirty` 가 프레임 서브트리 전체를
    /// 되살려, page 안 편집 하나가 page 전체를 다시 풀었다 (하니스 nested-flex 600 편집 1회 73 →
    /// 1,734 solve · 이 트리 3 구역 146).
    #[test]
    fn page_frame_edit_leaves_other_sections_unsolved() {
        let visits = [3usize, 9].map(|sections| {
            let (mut tree, root, _, card) = nested_page(sections, 320);
            [170, 174, 178].map(|w| nested_edit(&mut tree, root, card, w))
        });
        // 다른 구역은 root 의 자식 배치 진입 1 (HIT) — 구역 서브트리 (41 노드) 가 아니다.
        for edit in 0..3 {
            assert!(
                visits[1][edit] - visits[0][edit] <= 6 * 2,
                "구역 수에 서브트리가 비례하면 안 된다: {visits:?}"
            );
        }
        assert!(visits[0].iter().all(|&v| v < 60), "편집 경로만 풀린다: {visits:?}");
    }

    /// 같은 편집의 증분 결과 = 처음부터 지은 결과 (카드 폭 → 줄바꿈 · 프레임 높이가 바뀌고 되돌아온다).
    #[test]
    fn page_frame_incremental_edit_matches_fresh_build() {
        let (mut tree, root, handles, card) = nested_page(3, 320);
        for width in [170, 900, 1300, 320] {
            nested_edit(&mut tree, root, card, width);
            let (fresh, _, fresh_handles, _) = nested_page(3, width);
            assert_eq!(
                page_grid_layouts(&tree, &handles),
                page_grid_layouts(&fresh, &fresh_handles),
                "카드 폭 {width}"
            );
        }
    }

    /// `240px 1fr` grid 의 둘째 칸 (열 기여 측정은 서브트리를 컨테이너 폭으로 푼다) 에 놓인
    /// `width:100%` 자식 · 그 `50%` 손자는 칸 폭을 기준으로 풀린다 — 처음 계산에서도, 열 폭을 바꾼
    /// 증분 계산에서도 (2026-07-27 증상: 자식이 컨테이너 content 폭을 그대로 썼다).
    #[test]
    fn grid_cell_percent_child_resolves_against_the_cell() {
        let build = |side: u32| {
            let nodes = format!(
                r#"[{{"style":{{"display":"block","height":"100px"}},"children":[]}},
                    {{"style":{{"display":"block","width":"50%","height":"10px"}},"children":[]}},
                    {{"style":{{"display":"block","width":"100%"}},"children":[1]}},
                    {{"style":{{"display":"block"}},"children":[2]}},
                    {{"style":{{"display":"grid","width":"1920px","gridTemplateColumns":["{side}px","1fr"],"gridAutoRows":["auto"]}},"children":[0,3]}}]"#
            );
            let mut tree = LayoutTree::new();
            let handles = tree.build_tree_batch(&nodes).unwrap();
            tree.compute_layout(handles[4], 1920.0, 1080.0);
            (tree, handles)
        };
        let (mut tree, handles) = build(240);
        let width = |tree: &LayoutTree, i: usize| tree.get(handles[i]).unwrap().layout.width;
        assert_eq!((width(&tree, 3), width(&tree, 2), width(&tree, 1)), (1680.0, 1680.0, 840.0));
        tree.update_style(
            handles[4],
            serde_json::from_str(
                r#"{"display":"grid","width":"1920px","gridTemplateColumns":["400px","1fr"],"gridAutoRows":["auto"]}"#,
            )
            .unwrap(),
        );
        tree.compute_layout(handles[4], 1920.0, 1080.0);
        assert_eq!((width(&tree, 3), width(&tree, 2), width(&tree, 1)), (1520.0, 1520.0, 760.0));
        let (fresh, fresh_handles) = build(400);
        assert_eq!(page_grid_layouts(&tree, &handles), page_grid_layouts(&fresh, &fresh_handles));
    }

    /// page body 두 상자 그대로: 프레임 (`position: relative` · `frame` 의 position) > 내용 (명시
    /// `static` · `min-height`) > absolute 상자 `count` 개 (`inset` 이 있으면 그 자리, 없으면 static
    /// position). `edit` = (첫 상자 폭) — 처음부터 그 폭으로 짓는다. 반환: (tree, root, 전 handle, 첫 상자).
    fn absolute_page(count: usize, first_w: u32, frame_position: &str, inset: bool) -> (LayoutTree, usize, Vec<usize>, usize) {
        let mut nodes: Vec<String> = Vec::new();
        let mut boxes = Vec::new();
        for i in 0..count {
            let w = if i == 0 { first_w } else { 120 };
            let place = if inset { format!(r#","insetLeft":"{}px","insetTop":"{}px""#, (i % 10) * 130, (i / 10) * 70) } else { String::new() };
            boxes.push(nodes.len());
            nodes.push(format!(
                r#"{{"style":{{"display":"block","position":"absolute","width":"{w}px","height":"60px"{place}}},"children":[]}}"#
            ));
        }
        let content = nodes.len();
        nodes.push(format!(
            r#"{{"style":{{"display":"block","minHeight":"1080px","position":"static","paddingTop":"8px"}},"children":{boxes:?}}}"#
        ));
        let frame = nodes.len();
        nodes.push(format!(
            r#"{{"style":{{"width":"1920px","height":"1080px","display":"block","position":"{frame_position}","paddingLeft":"16px"}},"children":[{content}]}}"#
        ));
        nodes.push(format!(r#"{{"style":{{"display":"block","width":"1920px"}},"children":[{frame}]}}"#));
        let mut tree = LayoutTree::new();
        let handles = tree.build_tree_batch(&format!("[{}]", nodes.join(","))).unwrap();
        let root = *handles.last().unwrap();
        tree.compute_layout(root, 1920.0, 1080.0);
        (tree, root, handles.clone(), handles[boxes[0]])
    }

    fn absolute_edit(tree: &mut LayoutTree, root: usize, target: usize, w: u32, inset: bool) -> u32 {
        tree.reset_counters();
        let place = if inset { r#","insetLeft":"0px","insetTop":"0px""# } else { "" };
        let style = format!(r#"{{"display":"block","position":"absolute","width":"{w}px","height":"60px"{place}}}"#);
        tree.update_style(target, serde_json::from_str(&style).unwrap());
        tree.compute_layout(root, 1920.0, 1080.0);
        tree.counters()[0]
    }

    /// 명시 `static` 부모의 absolute 자식은 positioned 조상이 한 번만 푼다 — 편집 1회가 형제 상자를
    /// 다시 풀지 않는다. **Why (2026-11-21)**: 내용 상자가 자기 상자로 먼저 풀고 프레임이 containing
    /// block 으로 다시 풀어, 한 칸 skip 캐시가 번갈아 덮였다 (600 요소 편집 9,076 → 18,076 solve).
    #[test]
    fn static_parent_absolutes_are_solved_once_by_the_positioned_ancestor() {
        let visits = [20usize, 80].map(|count| {
            let (mut tree, root, _, first) = absolute_page(count, 120, "relative", true);
            [170, 180].map(|w| absolute_edit(&mut tree, root, first, w, true))
        });
        // 형제는 containing block 배치의 진입 1 (HIT) 씩 — 두 available 로 다시 풀리지 않는다.
        for (count, edits) in [20usize, 80].iter().zip(visits) {
            assert!(edits.iter().all(|&v| v as usize <= count + 4), "{count} 상자: {visits:?}");
        }
    }

    /// 같은 편집의 증분 결과 = 처음부터 지은 결과 — inset 자리 · static position (inset 없음, 내용
    /// padding 아래) · positioned 조상이 없는 프레임 (내용 상자가 놓는다) 셋 다.
    #[test]
    fn static_parent_absolutes_match_fresh_build() {
        for (position, inset) in [("relative", true), ("relative", false), ("static", true), ("static", false)] {
            let (mut tree, root, handles, first) = absolute_page(12, 120, position, inset);
            for w in [170, 60, 120] {
                absolute_edit(&mut tree, root, first, w, inset);
                let (fresh, _, fresh_handles, _) = absolute_page(12, w, position, inset);
                assert_eq!(
                    page_grid_layouts(&tree, &handles),
                    page_grid_layouts(&fresh, &fresh_handles),
                    "frame {position} · inset {inset} · 폭 {w}"
                );
            }
        }
        // static position: 프레임 padding-left 16 · 내용 padding-top 8 에서 시작한다.
        let (tree, _, _, first) = absolute_page(3, 120, "relative", false);
        let l = tree.get(first).unwrap().layout;
        assert_eq!((l.x, l.y), (0.0, 8.0), "static position = 내용 상자의 content 원점 (내용 기준 좌표)");
    }

    // ── ADR-268 1-a: 서브트리 세대 캐시 (자기 폭 제외 슬롯) ──

    fn adr268_box(width: f32) -> NodeStyle {
        serde_json::from_str(&format!(r#"{{"display":"flex","width":"{width}px","height":"20px"}}"#))
            .unwrap()
    }

    /// row 300 > [A(w200) > leaf(w150)] + [B(w200) > leaf(w150)] — (tree, root, a, a_leaf, b, b_leaf).
    fn adr268_tree() -> (LayoutTree, usize, usize, usize, usize, usize) {
        let mut tree = LayoutTree::new();
        let a_leaf = tree.create_node(px_leaf(150.0, 20.0));
        let a = tree.create_node(adr268_box(200.0));
        tree.set_children(a, vec![a_leaf]);
        let b_leaf = tree.create_node(px_leaf(150.0, 20.0));
        let b = tree.create_node(adr268_box(200.0));
        tree.set_children(b, vec![b_leaf]);
        let root = tree.create_node(flex_row_fixed(300.0, 40.0));
        tree.set_children(root, vec![a, b]);
        tree.compute_layout(root, 300.0, 40.0);
        (tree, root, a, a_leaf, b, b_leaf)
    }

    #[test]
    fn intrinsic_content_measure_restores_style_and_caches() {
        let (mut tree, root, a, _, _, _) = adr268_tree();
        let mut fresh = adr268_tree().0;
        fresh.compute_layout(root, 300.0, 40.0);
        let intrinsic_w = tree.get(a).unwrap().intrinsic_w;
        let gen = tree.mutation_gen;
        let root_gen = tree.get(root).unwrap().subtree_gen;

        assert_eq!(tree.measure_intrinsic_content_width(a), Some((150.0, 150.0)));
        let node = tree.get(a).unwrap();
        assert_eq!(node.style.width.as_deref(), Some("200px"), "자기 width 복원");
        assert_eq!(node.intrinsic_w, intrinsic_w, "자기 폭 포함 캐시 복원");
        assert_eq!(tree.mutation_gen, gen, "측정은 mutation 이 아니다");
        assert_eq!(tree.get(root).unwrap().subtree_gen, root_gen);

        tree.reset_counters();
        assert_eq!(tree.measure_intrinsic_content_width(a), Some((150.0, 150.0)));
        assert_eq!(tree.counters(), [0, 0], "HIT 는 방문 0 · MISS 0");

        // 측정 뒤 배치는 측정 없이 푼 배치와 같다 (옛 layout · dirty 복원)
        tree.mark_dirty(root);
        fresh.mark_dirty(root);
        tree.compute_layout(root, 300.0, 40.0);
        fresh.compute_layout(root, 300.0, 40.0);
        for h in 0..tree.nodes.len() {
            assert_eq!(tree.get_layout(h), fresh.get_layout(h), "handle {h}");
        }
    }

    #[test]
    fn intrinsic_content_cache_hits_when_sibling_changes() {
        let (mut tree, root, a, _, _, b_leaf) = adr268_tree();
        tree.measure_intrinsic_content_width(a);
        tree.update_style(b_leaf, px_leaf(180.0, 20.0));
        tree.compute_layout(root, 300.0, 40.0);
        tree.reset_counters();
        assert_eq!(tree.measure_intrinsic_content_width(a), Some((150.0, 150.0)));
        assert_eq!(tree.counters()[1], 0, "형제 서브트리 편집은 HIT");
    }

    /// ADR-268 LOW 수리 — 문서 mutation 없이 viewport 단위 자손의 content floor 가 바뀐다.
    /// 같은 최종 상태를 fresh build 한 결과와 같아야 한다 (증가 · 감소, vw · vh 양쪽).
    #[test]
    fn intrinsic_content_cache_tracks_viewport_without_subtree_mutations() {
        for unit in ["vw", "vh"] {
            let json = format!(r#"[
                {{"style":{{"width":"50{unit}","height":"20px"}},"children":[]}},
                {{"style":{{"width":"200px","height":"20px"}},"children":[0]}},
                {{"style":{{"width":"50{unit}","height":"20px"}},"children":[]}},
                {{"style":{{"width":"200px","height":"20px"}},"children":[2]}},
                {{"style":{{"display":"flex","width":"200px","height":"40px"}},"children":[1,3]}}
            ]"#);
            let mut tree = LayoutTree::new();
            let h = tree.build_tree_batch(&json).unwrap();
            let subtree_gens = [h[1], h[3]].map(|id| tree.get(id).unwrap().subtree_gen);
            for size in [300.0, 600.0, 240.0, 300.0] {
                let (w, ht) = if unit == "vw" { (size, 800.0) } else { (800.0, size) };
                tree.set_viewport(w, ht);
                tree.compute_layout(h[4], 200.0, 40.0);

                let mut fresh = LayoutTree::new();
                fresh.set_viewport(w, ht);
                let fh = fresh.build_tree_batch(&json).unwrap();
                fresh.compute_layout(fh[4], 200.0, 40.0);
                for i in [1, 3] {
                    assert_eq!(tree.get_layout(h[i]), fresh.get_layout(fh[i]), "{unit} {size}");
                    assert_eq!(tree.get_layout(h[i]).width, (size * 0.5).min(200.0));
                }
                assert_eq!(
                    [h[1], h[3]].map(|id| tree.get(id).unwrap().subtree_gen),
                    subtree_gens,
                    "viewport 변경은 문서 서브트리 mutation 이 아니다",
                );
            }
        }
    }

    #[test]
    fn intrinsic_content_cache_keeps_hits_when_viewport_unchanged() {
        let (mut tree, _, a, _, _, _) = adr268_tree();
        tree.set_viewport(300.0, 800.0);
        assert_eq!(tree.measure_intrinsic_content_width(a), Some((150.0, 150.0)));
        let mutation_gen = tree.mutation_gen;
        let subtree_gen = tree.get(a).unwrap().subtree_gen;
        tree.reset_counters();
        tree.set_viewport(300.0, 800.0);
        assert_eq!(tree.measure_intrinsic_content_width(a), Some((150.0, 150.0)));
        assert_eq!(tree.counters(), [0, 0], "같은 viewport 재설정은 HIT");
        assert_eq!(tree.mutation_gen, mutation_gen);
        assert_eq!(tree.get(a).unwrap().subtree_gen, subtree_gen);
    }

    /// content 측정 안에서 소비하는 기존 intrinsic_w 도 viewport 의존값을 캐시할 수 있다.
    #[test]
    fn intrinsic_width_cache_tracks_viewport() {
        let mut tree = LayoutTree::new();
        tree.set_viewport(300.0, 800.0);
        let leaf = tree.create_node(serde_json::from_str(r#"{"width":"50vw","height":"20px"}"#).unwrap());
        let parent = tree.create_node(serde_json::from_str(r#"{"display":"flex"}"#).unwrap());
        tree.set_children(parent, vec![leaf]);
        assert_eq!(tree.measure_intrinsic_width(parent), Some((150.0, 150.0)));
        tree.set_viewport(600.0, 800.0);
        assert_eq!(tree.measure_intrinsic_width(parent), Some((300.0, 300.0)));
    }

    #[test]
    fn intrinsic_content_cache_misses_when_descendant_changes() {
        let (mut tree, _, a, a_leaf, _, _) = adr268_tree();
        tree.measure_intrinsic_content_width(a);
        tree.update_style(a_leaf, px_leaf(170.0, 20.0));
        tree.reset_counters();
        assert_eq!(tree.measure_intrinsic_content_width(a), Some((170.0, 170.0)));
        assert_eq!(tree.counters()[1], 1, "자손 편집은 MISS");
    }

    /// compute 없이 같은 서브트리를 두 번 편집 — 두 번째는 `propagate_dirty` 의 dirty 루프가
    /// 조기 종료한다. 세대 walk 가 그 루프에 얹혀 있으면 A 는 첫 편집 세대로 남아 stale HIT.
    #[test]
    fn intrinsic_content_cache_misses_after_two_edits_under_dirty_node() {
        let (mut tree, _, a, a_leaf, _, _) = adr268_tree();
        let inner = tree.create_node(adr268_box(160.0));
        let deep = tree.create_node(px_leaf(150.0, 20.0));
        tree.set_children(inner, vec![deep]);
        tree.set_children(a, vec![a_leaf, inner]);
        tree.update_style(deep, px_leaf(155.0, 20.0)); // inner · a 가 dirty
        // flex row 의 min-content = item 기여의 합 (150 + inner 의 definite 160)
        assert_eq!(tree.measure_intrinsic_content_width(a).map(|r| r.0), Some(310.0));
        let first = tree.get(a).unwrap().intrinsic_content_w.unwrap().0;
        tree.update_style(deep, px_leaf(190.0, 20.0)); // deep 은 이미 dirty → dirty 루프 조기 종료
        tree.measure_intrinsic_content_width(a).unwrap();
        let second = tree.get(a).unwrap().intrinsic_content_w.unwrap().0;
        assert!(second > first, "두 번째 편집도 MISS (세대 {first} → {second})");
    }

    #[test]
    fn intrinsic_content_cache_misses_on_reparent() {
        let (mut tree, root, a, a_leaf, b, b_leaf) = adr268_tree();
        tree.measure_intrinsic_content_width(a);
        tree.measure_intrinsic_content_width(b);
        // a 의 leaf 를 b 로 옮긴다 — 옛 부모 (a) 와 새 부모 (b) 둘 다 MISS
        tree.set_children(a, vec![]);
        tree.set_children(b, vec![b_leaf, a_leaf]);
        let _ = root; // compute 하면 지연 floor 가 b 를 먼저 잰다 — 캐시만 본다
        tree.reset_counters();
        // flex row 의 min-content = item 기여의 합 (150 + 150)
        assert_eq!(tree.measure_intrinsic_content_width(b).map(|r| r.0), Some(300.0));
        assert_eq!(tree.counters()[1], 1, "새 부모 MISS");
        // 옛 부모는 자식을 잃었으므로 0 이어야 한다
        let a_only = tree.measure_intrinsic_content_width(a);
        assert_eq!(a_only, Some((0.0, 0.0)), "옛 부모도 다시 잰다");
        assert_eq!(tree.counters()[1], 2);
    }

    /// 자식만 옮기고 옛 부모의 children 은 그대로 둔 재부모화 — set_children 이 옛 부모 체인을 쓴다.
    #[test]
    fn intrinsic_content_cache_misses_on_reparent_old_parent_chain() {
        let (mut tree, _, a, a_leaf, b, b_leaf) = adr268_tree();
        tree.measure_intrinsic_content_width(a);
        let gen_before = tree.get(a).unwrap().subtree_gen;
        tree.set_children(b, vec![b_leaf, a_leaf]);
        assert!(tree.get(a).unwrap().subtree_gen > gen_before, "옛 부모 세대 갱신");
    }

    #[test]
    fn measure_does_not_bump_ancestor_subtree_gen() {
        let (mut tree, root, a, _, b, _) = adr268_tree();
        let gens = |t: &LayoutTree| [root, a, b].map(|h| t.get(h).unwrap().subtree_gen);
        let before = gens(&tree);
        tree.measure_intrinsic_content_width(a);
        tree.measure_intrinsic_width(b);
        assert_eq!(gens(&tree), before);
    }

    // ── ADR-268 1-b: 커널 결과 기반 지연 floor ──

    fn adr268_item(width: f32, extra: &str) -> NodeStyle {
        serde_json::from_str(&format!(r#"{{"width":"{width}px","height":"20px"{extra}}}"#)).unwrap()
    }

    fn adr268_row(width: f32) -> NodeStyle {
        flex_row_fixed(width, 40.0)
    }

    /// 정본 F4 — row 200 > definite 200 ×2 · 각 min-content 150 → Chrome 150/150 (넘침).
    #[test]
    fn adr268_row_definite_items_floor_at_content_min() {
        let mut tree = LayoutTree::new();
        let g0 = tree.create_node(px_leaf(150.0, 20.0));
        let c0 = tree.create_node(adr268_item(200.0, ""));
        tree.set_children(c0, vec![g0]);
        let g1 = tree.create_node(px_leaf(150.0, 20.0));
        let c1 = tree.create_node(adr268_item(200.0, ""));
        tree.set_children(c1, vec![g1]);
        let root = tree.create_node(adr268_row(200.0));
        tree.set_children(root, vec![c0, c1]);
        tree.compute_layout(root, 200.0, 40.0);
        assert_eq!(tree.get_layout(c0).width, 150.0);
        assert_eq!(tree.get_layout(c1).width, 150.0);
        assert_eq!(tree.get_layout(c1).x, 150.0);
    }

    /// D-NEW-1 (Chromium 재대조 2026-10-19) — floor 는 px 만이 아니라 해소되는 길이 전부
    /// (Blink `flex_layout_algorithm.cc` 의 specified size suggestion 은 단위를 묻지 않는다).
    /// row 200 > `width: W` ×2 (W = 200 으로 풀림) · 각 min-content 150 → Chrome 150/150.
    #[test]
    fn adr268_floor_applies_to_every_resolvable_width_unit() {
        for width in ["100%", "50vw", "12.5rem", "calc(100% - 0px)"] {
            let mut tree = LayoutTree::new();
            tree.set_viewport(400.0, 800.0);
            let item = || -> NodeStyle {
                serde_json::from_str(&format!(r#"{{"width":"{width}","height":"20px"}}"#)).unwrap()
            };
            let g0 = tree.create_node(px_leaf(150.0, 20.0));
            let c0 = tree.create_node(item());
            tree.set_children(c0, vec![g0]);
            let g1 = tree.create_node(px_leaf(150.0, 20.0));
            let c1 = tree.create_node(item());
            tree.set_children(c1, vec![g1]);
            let root = tree.create_node(adr268_row(200.0));
            tree.set_children(root, vec![c0, c1]);
            tree.compute_layout(root, 200.0, 40.0);
            assert_eq!(tree.get_layout(c0).width, 150.0, "{width}");
            assert_eq!(tree.get_layout(c1).width, 150.0, "{width}");
            assert_eq!(tree.get_layout(c1).x, 150.0, "{width}");
        }
    }

    /// (f-sib) — 뒤에 오는 auto 형제 B 는 1) 단계에서 (0, 0). 행 합 pre-scan 이면 A 를 건너뛴다.
    #[test]
    fn adr268_definite_item_floors_before_later_auto_sibling() {
        let mut tree = LayoutTree::new();
        let ga = tree.create_node(px_leaf(150.0, 20.0));
        let a = tree.create_node(adr268_item(200.0, ""));
        tree.set_children(a, vec![ga]);
        let gb = tree.create_node(px_leaf(200.0, 20.0));
        let b = tree.create_node(serde_json::from_str(r#"{"height":"20px"}"#).unwrap());
        tree.set_children(b, vec![gb]);
        let root = tree.create_node(adr268_row(300.0));
        tree.set_children(root, vec![a, b]);
        tree.compute_layout(root, 300.0, 40.0);
        assert_eq!(tree.get_layout(a).width, 150.0);
        assert_eq!(tree.get_layout(b).width, 200.0);
        assert_eq!(tree.get_layout(b).x, 150.0);
    }

    /// (f-basis0) — 행이 안 줄어도 §9.2 hypothetical clamp 가 auto min 을 쓴다. shrink 0 · 1.
    #[test]
    fn adr268_basis_zero_definite_item_uses_auto_minimum() {
        for shrink in [0, 1] {
            let mut tree = LayoutTree::new();
            let g = tree.create_node(px_leaf(150.0, 20.0));
            let c = tree.create_node(adr268_item(
                200.0,
                &format!(r#","flexBasis":"0px","flexGrow":0,"flexShrink":{shrink}"#),
            ));
            tree.set_children(c, vec![g]);
            let root = tree.create_node(adr268_row(500.0));
            tree.set_children(root, vec![c]);
            tree.compute_layout(root, 500.0, 40.0);
            assert_eq!(tree.get_layout(c).width, 150.0, "shrink {shrink}");
        }
    }

    /// 형제 연쇄 — A 가 floor 에 걸리면 줄어든 여유가 B 로 가 B 가 새로 specified 아래로 간다.
    /// row 300 > A(w200, 내용 190) + B(w200, 내용 120): floor 없는 결과 150/150 → A 만 후보 →
    /// A 190 → B 110 < 120 → B 도 측정 → 120. 남는 -10 은 넘침 (Chrome 190/120).
    #[test]
    fn adr268_floor_on_one_item_cascades_to_sibling() {
        let mut tree = LayoutTree::new();
        let ga = tree.create_node(px_leaf(190.0, 20.0));
        let a = tree.create_node(adr268_item(200.0, ""));
        tree.set_children(a, vec![ga]);
        let gb = tree.create_node(px_leaf(120.0, 20.0));
        let b = tree.create_node(adr268_item(200.0, ""));
        tree.set_children(b, vec![gb]);
        let root = tree.create_node(adr268_row(300.0));
        tree.set_children(root, vec![a, b]);
        tree.compute_layout(root, 300.0, 40.0);
        assert_eq!(tree.get_layout(a).width, 190.0);
        assert_eq!(tree.get_layout(b).width, 120.0);
    }

    /// 커널 결과 ≥ specified 인 행은 측정하지 않는다 (흔한 경우 — 추가 solve 0).
    #[test]
    fn adr268_fitting_row_measures_nothing() {
        let mut tree = LayoutTree::new();
        let g0 = tree.create_node(px_leaf(150.0, 20.0));
        let c0 = tree.create_node(adr268_item(200.0, ""));
        tree.set_children(c0, vec![g0]);
        let g1 = tree.create_node(px_leaf(150.0, 20.0));
        let c1 = tree.create_node(adr268_item(200.0, ""));
        tree.set_children(c1, vec![g1]);
        let root = tree.create_node(adr268_row(500.0));
        tree.set_children(root, vec![c0, c1]);
        tree.compute_layout(root, 500.0, 40.0);
        assert_eq!(tree.counters()[1], 0, "후보 없음 → 측정 MISS 0");
        assert_eq!(tree.get_layout(c0).width, 200.0);
        assert!(tree.get(c0).unwrap().intrinsic_content_w.is_none());
    }

    /// 자손 편집 뒤 floor 가 새 내용을 따라온다 (R1 — stale HIT 이면 옛 150 에 머문다).
    #[test]
    fn adr268_floor_follows_descendant_edit() {
        let mut tree = LayoutTree::new();
        let g0 = tree.create_node(px_leaf(150.0, 20.0));
        let c0 = tree.create_node(adr268_item(200.0, ""));
        tree.set_children(c0, vec![g0]);
        let g1 = tree.create_node(px_leaf(150.0, 20.0));
        let c1 = tree.create_node(adr268_item(200.0, ""));
        tree.set_children(c1, vec![g1]);
        let root = tree.create_node(adr268_row(200.0));
        tree.set_children(root, vec![c0, c1]);
        tree.compute_layout(root, 200.0, 40.0);
        tree.update_style(g0, px_leaf(170.0, 20.0));
        tree.compute_layout(root, 200.0, 40.0);
        assert_eq!(tree.get_layout(c0).width, 170.0);
        assert_eq!(tree.get_layout(c1).width, 150.0);
        // 형제 편집은 c1 의 측정 캐시를 깨지 않는다
        tree.reset_counters();
        tree.update_style(g0, px_leaf(160.0, 20.0));
        tree.compute_layout(root, 200.0, 40.0);
        assert_eq!(tree.counters()[1], 1, "c0 만 MISS · c1 HIT");
        assert_eq!(tree.get_layout(c0).width, 160.0);
    }

    /// `overflow: hidden` (scroll container) · 명시 `min-width` · 텍스트 스칼라 item 은 후보가 아니다.
    #[test]
    fn adr268_non_candidates_keep_free_shrink() {
        for extra in [r#","overflowX":"hidden""#, r#","minWidth":"0px""#] {
            let mut tree = LayoutTree::new();
            let g0 = tree.create_node(px_leaf(150.0, 20.0));
            let c0 = tree.create_node(adr268_item(200.0, extra));
            tree.set_children(c0, vec![g0]);
            let g1 = tree.create_node(px_leaf(150.0, 20.0));
            let c1 = tree.create_node(adr268_item(200.0, extra));
            tree.set_children(c1, vec![g1]);
            let root = tree.create_node(adr268_row(200.0));
            tree.set_children(root, vec![c0, c1]);
            tree.compute_layout(root, 200.0, 40.0);
            assert_eq!(tree.get_layout(c0).width, 100.0, "{extra}");
            assert_eq!(tree.counters()[1], 0, "{extra}");
        }
    }

    // ── ADR-923 Phase 2: baseline 출력 계약 + 입력 3종 ──
    //
    // 계약: `NodeLayout.baseline` = border-box 상단 기준 in-flow baseline. leaf 는
    // `leafBaseline` 입력(+pad/border-top), flex/grid 는 첫 원천 item, block 은 마지막
    // line box(meta)/마지막 원천 자식. 원천 없으면 경계에서 height(bottom) 폴백.
    // 입력 3종(verticalAlign/lineHeight/leafBaseline)은 block intake 슬롯 16/17/18
    // ("미소비" 해소) + leaf solve 가 소비한다.

    /// leaf: leafBaseline 입력 → baseline 출력 (pad_top 가산), 부재 시 height 폴백.
    /// block 컨테이너: 마지막 원천 보유 자식(L1)의 baseline 전파 (L2 는 원천 없음).
    #[test]
    fn adr923_p2_leaf_baseline_output_and_bottom_fallback() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"60px","height":"30px","leafBaseline":24,"paddingTop":"4px"},"children":[]},
            {"style":{"width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"100px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 100.0);
        let flat = tree.get_layouts_batch(&h);
        assert_eq!(flat.len(), 15, "3 노드 × 5");
        assert_eq!(flat[4], 28.0, "L1 baseline = paddingTop 4 + leafBaseline 24");
        assert_eq!(flat[9], flat[8], "L2 원천 없음 → height(bottom) 폴백");
        assert_eq!(flat[14], 28.0, "block 컨테이너 = 마지막 원천 자식(L1, y=0) 의 baseline");
    }

    /// Button 시나리오: inline-flex 컨테이너 2개가 내부 텍스트 leaf 의 baseline 으로
    /// 같은 line box 에서 정렬 — flex 컨테이너 baseline 전파(첫 item) + line box 정렬 +
    /// block 부모의 마지막 line box baseline 출력.
    #[test]
    fn adr923_p2_inline_flex_containers_align_by_text_baseline() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"60px","height":"20px","leafBaseline":16},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row"},"children":[0]},
            {"style":{"width":"60px","height":"40px","leafBaseline":32},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row"},"children":[2]},
            {"style":{"display":"block","width":"300px","height":"100px"},"children":[1,3]}
        ]"#;
        // post-order: B(3) 의 자식이 2 (leafB).
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, 100.0);
        let a = tree.get_layout(h[1]);
        let b = tree.get_layout(h[3]);
        assert_eq!(a.baseline, 16.0, "A 컨테이너 baseline = 첫 item(leaf lb 16)");
        assert_eq!(b.baseline, 32.0, "B 컨테이너 baseline = 첫 item(leaf lb 32)");
        assert_eq!((a.x, a.y), (0.0, 16.0), "A 는 line baseline(32) 에 맞춰 16 내려감");
        assert_eq!((b.x, b.y), (60.0, 0.0), "B 가 line baseline 결정 (32)");
        let flat = tree.get_layouts_batch(&h);
        assert_eq!(flat[4 * 5 + 4], 32.0, "block 부모 baseline = 마지막 line box(32)");
    }

    /// verticalAlign:"top" item 은 baseline 정렬에 불참 — 줄 상단 고정.
    #[test]
    fn adr923_p2_vertical_align_top_pins_item() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"60px","height":"20px","leafBaseline":16},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row"},"children":[0]},
            {"style":{"width":"60px","height":"40px","leafBaseline":32},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row","verticalAlign":"top"},"children":[2]},
            {"style":{"display":"block","width":"300px","height":"100px"},"children":[1,3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, 100.0);
        let a = tree.get_layout(h[1]);
        let b = tree.get_layout(h[3]);
        assert_eq!(a.y, 0.0, "baseline 참여자가 A 뿐 → line baseline 16, A 는 0");
        assert_eq!(b.y, 0.0, "top 정렬 — baseline 불참");
    }

    /// atomic inline 의 lineHeight 는 line box 를 키우지 **않는다** — §10.8: atomic
    /// inline-level(ib/inline-flex/inline-grid) 은 margin box 로만 참여. Phase 3 Chrome
    /// 실측(atomic-line-height-inert: dom tail.y 20)으로 Phase 2 의 종전 가정(50 확장)을
    /// 반전. line box 확장은 **컨테이너** lineHeight(strut) 의 몫 — 아래 strut 테스트.
    #[test]
    fn adr923_p3_atomic_line_height_inert() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"60px","height":"20px","leafBaseline":16},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row","lineHeight":50},"children":[0]},
            {"style":{"display":"block","height":"10px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[1,2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, 200.0);
        let c = tree.get_layout(h[2]);
        assert_eq!(c.y, 20.0, "line box = item margin box 20 — item lineHeight 50 불관여");
    }

    /// flex/grid 컨테이너 baseline = 첫 원천 item (padding offset 포함).
    #[test]
    fn adr923_p2_flex_and_grid_container_baseline_first_item() {
        let mut tree = LayoutTree::new();
        let flex_json = r#"[
            {"style":{"width":"30px","height":"20px","leafBaseline":12},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","paddingTop":"5px","width":"100px","height":"50px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(flex_json).unwrap();
        tree.compute_layout(h[1], 200.0, 100.0);
        assert_eq!(
            tree.get_layout(h[1]).baseline,
            17.0,
            "flex: paddingTop 5 + item y 0 + leaf baseline 12"
        );

        let mut tree2 = LayoutTree::new();
        let grid_json = r#"[
            {"style":{"width":"30px","height":"20px","leafBaseline":12},"children":[]},
            {"style":{"display":"grid","gridTemplateColumns":["100px"],"width":"100px","height":"50px"},"children":[0]}
        ]"#;
        let h2 = tree2.build_tree_batch(grid_json).unwrap();
        tree2.compute_layout(h2[1], 200.0, 100.0);
        assert_eq!(tree2.get_layout(h2[1]).baseline, 12.0, "grid: 첫 row 첫 item baseline");
    }

    /// flex/grid 컨테이너 baseline = **첫 item** — baseline 원천이 없으면 그 item 의 border-box
    /// 아래 모서리로 합성한다 (뒤 item 의 글자 baseline 으로 건너뛰지 않는다). 기대값 = Chrome
    /// 실측 (2026-12-20, 26 px 상자 `align-items: center`, item 14×14).
    #[test]
    fn container_baseline_synthesized_from_first_item() {
        const EMPTY: &str = r#"{"style":{"width":"14px","height":"14px"},"children":[]}"#;
        const TEXT: &str =
            r#"{"style":{"width":"14px","height":"14px","leafBaseline":11},"children":[]}"#;
        let run = |container: &str, items: &[&str]| -> f32 {
            let indices: Vec<String> = (0..items.len()).map(|i| i.to_string()).collect();
            let json = format!(
                r#"[{},{{"style":{container},"children":[{}]}}]"#,
                items.join(","),
                indices.join(",")
            );
            let mut tree = LayoutTree::new();
            let h = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(h[items.len()], 200.0, 100.0);
            tree.get_layout(h[items.len()]).baseline
        };
        const ROW: &str = r#"{"display":"inline-flex","flexDirection":"row","alignItems":"center","width":"100px","height":"26px"}"#;
        assert_eq!(run(ROW, &[EMPTY]), 20.0, "아이콘 하나 = 아이콘 아래 모서리");
        assert_eq!(run(ROW, &[EMPTY, TEXT]), 20.0, "아이콘 + 글자 = 아이콘");
        assert_eq!(run(ROW, &[TEXT, EMPTY]), 17.0, "글자 + 아이콘 = 글자 baseline");
        assert_eq!(
            run(
                r#"{"display":"inline-flex","flexDirection":"column","width":"100px","height":"40px"}"#,
                &[EMPTY, TEXT]
            ),
            14.0,
            "column"
        );
        assert_eq!(
            run(
                ROW,
                &[r#"{"style":{"width":"14px","height":"14px","marginBottom":"4px"},"children":[]}"#]
            ),
            18.0,
            "margin edge 가 아니라 border edge"
        );
        assert_eq!(
            run(
                r#"{"display":"inline-flex","flexDirection":"row-reverse","alignItems":"center","width":"100px","height":"26px"}"#,
                &[EMPTY, TEXT]
            ),
            17.0,
            "row-reverse = 왼쪽 끝에 놓인 item"
        );
        assert_eq!(
            run(
                ROW,
                &[
                    EMPTY,
                    r#"{"style":{"width":"14px","height":"14px","leafBaseline":11,"alignSelf":"baseline"},"children":[]}"#
                ]
            ),
            11.0,
            "baseline 정렬 참여 item 이 첫 item 보다 앞선다"
        );
        const GRID: &str = r#"{"display":"inline-grid","gridTemplateColumns":["14px","14px"],"alignItems":"center","alignContent":"center","height":"26px"}"#;
        assert_eq!(run(GRID, &[EMPTY, TEXT]), 20.0, "grid 첫 item 합성");
        assert_eq!(run(GRID, &[TEXT, EMPTY]), 17.0, "grid 첫 item 글자");
    }

    /// grid 컨테이너 baseline 은 **placement row-major 첫** 원천 item — source 순서가 아니다.
    ///
    /// Codex round 7 r7m1: 명시 placement 로 source 순서(A=row2, B=row1)를 뒤집으면
    /// 종전 코드는 children 배열 첫 원천(A, row2)을 골라 30+12=42 를 냈다. CSS-ALIGN-3
    /// §9.3 first-baseline set 은 첫 row 기준 — 기대값은 B(row1) 의 0+4=4.
    #[test]
    fn adr923_p2_grid_container_baseline_row_major_not_source_order() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"30px","height":"20px","leafBaseline":12,"gridRowStart":"2"},"children":[]},
            {"style":{"width":"30px","height":"20px","leafBaseline":4,"gridRowStart":"1"},"children":[]},
            {"style":{"display":"grid","gridTemplateColumns":["100px"],"gridTemplateRows":["30px","30px"],"width":"100px","height":"60px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 200.0, 100.0);
        assert_eq!(
            tree.get_layout(h[2]).baseline,
            4.0,
            "placement 첫 row(B, y=0) 의 원천 4 — source 첫(A, row2) 42 아님"
        );
    }

    /// 컨테이너 line-height = strut (§10.8) — ascent=descent=lh/2 로 line box 참여.
    /// Chrome 실측 strut-short(40 strut > item 20 → line 40) · strut-tall(item 50 →
    /// 50 + strut descent 20 = 70).
    #[test]
    fn adr923_p3_parent_line_height_strut() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"block","height":"10px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px","lineHeight":40},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).y, 40.0, "strut 40 이 item 20 위 line 을 40 으로");

        let mut tree2 = LayoutTree::new();
        let json2 = r#"[
            {"style":{"display":"inline-block","width":"60px","height":"50px"},"children":[]},
            {"style":{"display":"block","height":"10px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px","lineHeight":40},"children":[0,1]}
        ]"#;
        let h2 = tree2.build_tree_batch(json2).unwrap();
        tree2.compute_layout(h2[2], 300.0, 200.0);
        assert_eq!(tree2.get_layout(h2[1]).y, 70.0, "item ascent 50 + strut descent 20");
    }

    /// r8h1 — vertical-align:middle 은 margin box 중심을 baseline 에 고정 (Chrome
    /// valign-middle-tall: ib20 + ib60(middle) → baseline 30, ib20 y=10 — line 중앙설이면 0).
    #[test]
    fn adr923_p3_valign_middle_tall_pushes_baseline() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"inline-block","width":"60px","height":"60px","verticalAlign":"middle"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[0]).y, 10.0, "asc=30 → baseline item y 10");
        assert_eq!(tree.get_layout(h[1]).y, 0.0, "middle 60 중심 = baseline 30 → y 0");
    }

    /// r8h2 — 마지막 line box 의 strut 높이가 컨테이너 auto-height 에 반영 (Chrome
    /// strut-last-line: ib20 + strut40, tail 없음 → root h 40 — 자식 bbox 만으론 20).
    #[test]
    fn adr923_p3_last_line_strut_extends_auto_height() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"block","width":"300px","lineHeight":40},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).height, 40.0, "auto height = 마지막 line box 40");
    }

    /// r8m2 — overflow:clip 은 BFC 를 만들지 않는다 (css-overflow-3 §valdef-overflow-clip;
    /// Chrome clip-no-bfc: 자식 margin-top 이 clip 부모를 관통해 탈출).
    #[test]
    fn adr923_p3_overflow_clip_no_bfc_margin_escapes() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","marginTop":"20px","height":"10px"},"children":[]},
            {"style":{"display":"block","overflowX":"clip","overflowY":"clip"},"children":[0]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).height, 10.0, "margin 관통 → wrap h 10");
        assert_eq!(tree.get_layout(h[0]).y, 0.0, "wrap 상대 y 0 (margin 탈출)");
    }

    /// r8 오라클 — overflow:clip 의 inline-block baseline 은 visible 처럼 last line box
    /// (Chrome ib-overflow-clip-baseline: a.y 20 — margin-edge 강제였다면 10).
    #[test]
    fn adr923_p3_overflow_clip_keeps_line_box_baseline() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"inline-block","width":"60px","paddingBottom":"10px","overflowX":"clip","overflowY":"clip"},"children":[0]},
            {"style":{"display":"inline-block","width":"60px","height":"40px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[1,2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).y, 20.0, "a baseline = last line box 20 → y 40-20");
    }

    // ── round 9 — Chrome 실측 (r9h1 / r9m2 / 인접 margin chain) ──

    /// r9h1 — overflow:clip flex item 은 scroll container 가 아니라 §4.5 content floor 유지
    /// (Chrome flex-item-clip-auto-min: f.w 80 / hidden 대조군 60). 양축 판정: overflowY
    /// hidden 만 있어도 overflowX 는 auto 로 계산돼 scroll container.
    #[test]
    fn adr923_p3_r9_flex_item_clip_keeps_auto_min_floor() {
        let run = |overflow_key: &str, val: &str| -> f32 {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"width":"80px","height":"20px"}},"children":[]}},
                {{"style":{{"width":"80px","height":"20px"}},"children":[]}},
                {{"style":{{"display":"flex","flexWrap":"wrap","{}":"{}"}},"children":[0,1]}},
                {{"style":{{"display":"flex","width":"60px"}},"children":[2]}}
            ]"#,
                overflow_key, val
            );
            let h = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(h[3], 60.0, 200.0);
            tree.get_layout(h[2]).width
        };
        assert_eq!(run("overflowX", "clip"), 80.0, "clip: content floor 유지");
        assert_eq!(run("overflowX", "visible"), 80.0, "visible: content floor 유지");
        assert_eq!(run("overflowX", "hidden"), 60.0, "hidden: scroll container → floor 0");
        assert_eq!(run("overflowY", "hidden"), 60.0, "cross 축 hidden 도 scroll container (computed overflow-x auto)");
    }

    /// r9m2 — 꼬리 self-collapsing box 의 관통 margin 은 부모 bottom 으로 탈출, auto
    /// height 제외 (Chrome trailing-empty-block-escape: root h 10, empty y 30).
    #[test]
    fn adr923_p3_r9_trailing_empty_block_escapes_auto_height() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"10px"},"children":[]},
            {"style":{"display":"block","marginTop":"20px","marginBottom":"30px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[2]).height, 10.0, "empty tail excluded");
        assert_eq!(tree.get_layout(h[1]).y, 30.0, "as-if non-zero bottom border position");
        assert_eq!(tree.get_layout(h[1]).height, 0.0);
    }

    /// r9m2 — padding-bottom 이 있으면 마지막 bottom margin(관통 chain 포함) 이 content 에
    /// 포함 (Chrome trailing-margin-contained 31 / trailing-empty-block-contained 41).
    #[test]
    fn adr923_p3_r9_trailing_margin_contained_by_padding() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"20px"},"children":[]},
            {"style":{"display":"block","width":"300px","paddingBottom":"1px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).height, 31.0);

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"10px"},"children":[]},
            {"style":{"display":"block","marginTop":"20px","marginBottom":"30px"},"children":[]},
            {"style":{"display":"block","width":"300px","paddingBottom":"1px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[2]).height, 41.0, "10 + max(10,20,30) + 1");
    }

    /// r9 인접 — BFC 자식(flex) 의 자기 margin 은 형제·부모와 collapse 한다 (Chrome
    /// bfc-sibling-top-collapse b.y 30 / bfc-last-child-margin-escape sib.y 30 /
    /// bfc-first-child-top-escape wrap y 30·h 10).
    #[test]
    fn adr923_p3_r9_bfc_child_own_margins_collapse() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"20px"},"children":[]},
            {"style":{"display":"flex","marginTop":"10px","height":"10px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).y, 30.0, "sibling top collapse: 10 + max(20,10)");
        assert_eq!(tree.get_layout(h[2]).height, 40.0);

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"flex","height":"10px","marginBottom":"20px"},"children":[]},
            {"style":{"display":"block"},"children":[0]},
            {"style":{"display":"block","height":"10px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[1,2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).height, 10.0, "wrap: bfc child mb escapes");
        assert_eq!(tree.get_layout(h[2]).y, 30.0, "sib after escaped 20");

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px"},"children":[]},
            {"style":{"display":"flex","marginTop":"20px","height":"10px"},"children":[]},
            {"style":{"display":"block"},"children":[1]},
            {"style":{"display":"block","width":"300px"},"children":[0,2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[2]).y, 30.0, "wrap y: bfc child mt escaped through wrap");
        assert_eq!(tree.get_layout(h[2]).height, 10.0);
        assert_eq!(tree.get_layout(h[1]).y, 0.0, "flex child at wrap content top");
    }

    /// r9 인접 — 선두 self-collapsing box + 다음 block 의 margin chain 이 wrap top 으로
    /// 통째 탈출 (Chrome empty-first-chain-through-wrap: empty/solid/wrap y 40, root h 50).
    #[test]
    fn adr923_p3_r9_leading_empty_chain_escapes_through_wrap() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px"},"children":[]},
            {"style":{"display":"block","marginTop":"20px","marginBottom":"30px"},"children":[]},
            {"style":{"display":"block","marginTop":"5px","height":"10px"},"children":[]},
            {"style":{"display":"block"},"children":[1,2]},
            {"style":{"display":"block","width":"300px"},"children":[0,3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[3]).y, 40.0, "wrap y = 10 + max(20,30,5)");
        assert_eq!(tree.get_layout(h[3]).height, 10.0);
        assert_eq!(tree.get_layout(h[1]).y, 0.0, "leading empty = wrap top border edge");
        assert_eq!(tree.get_layout(h[2]).y, 0.0, "solid at wrap content top");
        assert_eq!(tree.get_layout(h[4]).height, 50.0);
    }

    /// r9 후속 ① — `height: 0` 명시 + margin 도 self-collapsing (§8.3.1 "zero or auto computed
    /// height"; Chrome height-zero-self-collapsing: b.y 40 · root 50). in-flow 내용이 있으면
    /// 아님 (대조군 b.y 60 · root 70).
    #[test]
    fn adr923_p3_r9_height_zero_self_collapsing() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"10px"},"children":[]},
            {"style":{"display":"block","height":"0px","marginTop":"20px","marginBottom":"30px"},"children":[]},
            {"style":{"display":"block","height":"10px","marginTop":"5px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,1,2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[2]).y, 40.0, "chain max(10,20,30,5) 관통");
        assert_eq!(tree.get_layout(h[3]).height, 50.0);

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"10px"},"children":[]},
            {"style":{"display":"block","height":"10px"},"children":[]},
            {"style":{"display":"block","height":"0px","marginTop":"20px","marginBottom":"30px"},"children":[1]},
            {"style":{"display":"block","height":"10px","marginTop":"5px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,2,3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[3]).y, 60.0, "내용 있는 height:0 은 self-collapsing 아님");
        assert_eq!(tree.get_layout(h[4]).height, 70.0);
    }

    /// r10h1 — 텍스트 leaf 는 `leafBaseline`(line box 신호) 이 있으면 height:0 이어도
    /// self-collapsing 이 아니다 (Chrome text-leaf-height-zero-has-line-box b.y 60 / 없으면 40).
    #[test]
    fn adr923_p3_r10_text_leaf_height_zero_keeps_line_box() {
        let run = |leaf: &str| {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"display":"block","height":"10px","marginBottom":"10px"}},"children":[]}},
                {{"style":{},"children":[]}},
                {{"style":{{"display":"block","height":"10px","marginTop":"5px"}},"children":[]}},
                {{"style":{{"display":"block","width":"300px"}},"children":[0,1,2]}}
            ]"#,
                leaf
            );
            let h = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(h[3], 300.0, 200.0);
            (tree.get_layout(h[2]).y, tree.get_layout(h[3]).height)
        };
        assert_eq!(
            run(r#"{"display":"block","height":"0px","marginTop":"20px","marginBottom":"30px","leafBaseline":12}"#),
            (60.0, 70.0),
            "line box 있음 → 20 + 0 + 30 순차"
        );
        assert_eq!(
            run(r#"{"display":"block","height":"0px","marginTop":"20px","marginBottom":"30px"}"#),
            (40.0, 50.0),
            "신호 없음 → self-collapsing chain max 30"
        );
    }

    /// r10m1 — absolute 자식만 있는 height:0 컨테이너는 self-collapsing (solve_node leaf 경로 —
    /// Chrome abs-only-height-zero b.y 40); auto height 대조군도 40.
    #[test]
    fn adr923_p3_r10_abs_only_children_self_collapsing() {
        for z in [
            r#"{"display":"block","height":"0px","marginTop":"20px","marginBottom":"30px"}"#,
            r#"{"display":"block","marginTop":"20px","marginBottom":"30px"}"#,
        ] {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"display":"block","height":"10px","marginBottom":"10px"}},"children":[]}},
                {{"style":{{"position":"absolute","width":"10px","height":"10px"}},"children":[]}},
                {{"style":{},"children":[1]}},
                {{"style":{{"display":"block","height":"10px","marginTop":"5px"}},"children":[]}},
                {{"style":{{"display":"block","width":"300px"}},"children":[0,2,3]}}
            ]"#,
                z
            );
            let h = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(h[4], 300.0, 200.0);
            assert_eq!(tree.get_layout(h[3]).y, 40.0, "{z}");
            assert_eq!(tree.get_layout(h[4]).height, 50.0, "{z}");
        }
    }

    /// r10m2 — adjoining 집합이 3층(손자 탈출 · wrapper own · 형제 chain)을 넘는다:
    /// {10, 25, 30, −20} = 10 (Chrome mixed-sign-chain-hoisted-through-wrapper g.y 20 —
    /// 이항 누적이면 35); self-collapsing wrapper 변형 {10, 25, 30, −20, 5} → b.y 20.
    #[test]
    fn adr923_p3_r10_mixed_sign_margin_set_across_levels() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"10px"},"children":[]},
            {"style":{"display":"block","height":"10px","marginTop":"-20px"},"children":[]},
            {"style":{"display":"block","marginTop":"30px"},"children":[1]},
            {"style":{"display":"block","marginTop":"25px"},"children":[2]},
            {"style":{"display":"block","height":"10px","marginTop":"5px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,3,4]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[5], 300.0, 200.0);
        let abs_g = tree.get_layout(h[3]).y + tree.get_layout(h[2]).y + tree.get_layout(h[1]).y;
        assert_eq!(abs_g, 20.0, "{{10,25,30,-20}} = 30 - 20");
        assert_eq!(tree.get_layout(h[4]).y, 35.0);
        assert_eq!(tree.get_layout(h[5]).height, 45.0);

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"10px"},"children":[]},
            {"style":{"display":"block","marginTop":"30px","marginBottom":"-20px"},"children":[]},
            {"style":{"display":"block","marginTop":"25px"},"children":[1]},
            {"style":{"display":"block","height":"10px","marginTop":"5px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,2,3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[3]).y, 20.0, "{{10,25,30,-20,5}} = 10");
        assert_eq!(tree.get_layout(h[4]).height, 30.0);
    }

    /// r10m3 — auto height 0 하한 (Chrome negative-top-margin-padded root.h 2 ·
    /// negative-bottom-margin-contained 1) + in-flow bottom ≤ 0 이어도 내용 있는 자식이
    /// 있으면 self-collapsing 아님 (negative-flow-bottom-not-self-collapsing b.y 60).
    #[test]
    fn adr923_p3_r10_negative_margin_auto_height_floor() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"20px","marginTop":"-30px"},"children":[]},
            {"style":{"display":"block","width":"300px","paddingTop":"1px","paddingBottom":"1px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[0]).y, -29.0);
        assert_eq!(tree.get_layout(h[1]).height, 2.0, "content 0 하한 + padding 2");

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"20px","marginBottom":"-30px"},"children":[]},
            {"style":{"display":"block","width":"300px","paddingBottom":"1px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).height, 1.0);

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"10px"},"children":[]},
            {"style":{"display":"block","height":"20px","marginBottom":"-30px"},"children":[]},
            {"style":{"display":"block","height":"5px"},"children":[]},
            {"style":{"display":"block","marginTop":"20px","marginBottom":"30px"},"children":[1,2]},
            {"style":{"display":"block","height":"10px","marginTop":"5px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,3,4]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[5], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[3]).height, 0.0, "wrap used height 0 하한");
        assert_eq!(tree.get_layout(h[4]).y, 60.0, "wrap 은 self-collapsing 아님 (자식 내용 있음)");
        assert_eq!(tree.get_layout(h[5]).height, 70.0);
    }

    /// r11m1 — 부모 bottom 과 마지막 자식 bottom margin 의 adjoining 은 §8.3.1 "parent has
    /// auto computed height" (padding/border 0 · BFC 아님 은 종전 조건) + Blink: min/max-height
    /// 가 바인딩되면 strut 미전파. Chrome 실측: height:50px 부모 b.y 50 (종전 70) · height:0
    /// 부모는 auto 가 아니라 used height 0 + margin 미탈출 b.y 0 (종전 20) · height:0+min-height:
    /// 10 → 10 (종전 30) · min-height:30 부분 바인딩 p.h 30 · b.y 45 · min-height:100 b.y 115 ·
    /// max-height:10 b.y 25. 대조군: 미바인딩 min-height:10 / min-height:0 / max-height:100 은
    /// 접힘 유지 (b.y 40), height 명시는 top collapse 에 무관 (p.y 30 · b.y 80).
    #[test]
    fn adr923_p3_r11_parent_bottom_collapse_auto_height_and_unbound_min_max() {
        let run = |p_style: &str| -> (f32, f32, f32) {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"display":"block","height":"20px","marginBottom":"20px"}},"children":[]}},
                {{"style":{{"display":"block",{p_style}}},"children":[0]}},
                {{"style":{{"display":"block","height":"10px"}},"children":[]}},
                {{"style":{{"display":"block","width":"300px"}},"children":[1,2]}}
            ]"#
            );
            let h = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(h[3], 300.0, 200.0);
            (tree.get_layout(h[1]).height, tree.get_layout(h[2]).y, tree.get_layout(h[3]).height)
        };
        assert_eq!(run(r#""height":"50px""#), (50.0, 50.0, 60.0), "height 명시 → 자식 margin 미탈출");
        assert_eq!(
            run(r#""minHeight":"10px","marginBottom":"15px""#),
            (20.0, 40.0, 50.0),
            "미바인딩 min-height → 접힘 유지 (max(20,15)=20)"
        );
        assert_eq!(
            run(r#""minHeight":"30px","marginBottom":"15px""#),
            (30.0, 45.0, 55.0),
            "부분 바인딩 min-height → strut 미전파, used 30 (자식 margin edge 40 은 overflow)"
        );
        assert_eq!(
            run(r#""minHeight":"100px","marginBottom":"15px""#),
            (100.0, 115.0, 125.0),
            "바인딩 min-height → strut 미전파, 부모 자기 margin 15 만"
        );
        assert_eq!(
            run(r#""maxHeight":"10px","marginBottom":"15px""#),
            (10.0, 25.0, 35.0),
            "바인딩 max-height → strut 미전파"
        );
        assert_eq!(run(r#""height":"0px""#), (0.0, 0.0, 10.0), "height:0 은 auto 가 아니다 — used 0");
        assert_eq!(run(r#""height":"0px","minHeight":"10px""#), (10.0, 10.0, 20.0), "height:0 + min-height:10 → used 10");
        assert_eq!(run(r#""minHeight":"0px","marginBottom":"15px""#), (20.0, 40.0, 50.0), "min-height:0 명시 → 접힘 유지");
        assert_eq!(run(r#""maxHeight":"100px","marginBottom":"15px""#), (20.0, 40.0, 50.0), "max-height 는 bottom 조건 아님");

        // top collapse 는 height 와 무관 (§8.3.1 top 조건 = border/padding 만).
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px"},"children":[]},
            {"style":{"display":"block","height":"20px","marginTop":"20px"},"children":[]},
            {"style":{"display":"block","height":"50px"},"children":[1]},
            {"style":{"display":"block","height":"10px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,2,3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[2]).y, 30.0, "c 의 margin-top 이 p top 을 관통");
        assert_eq!(tree.get_layout(h[1]).y, 0.0);
        assert_eq!(tree.get_layout(h[3]).y, 80.0);
    }

    /// r12m1/r12m2 — percentage min-height 는 세로 ctx (auto 부모 = indefinite → 0, §10.7:
    /// Chrome b.y 40 / 수평 ctx 150 오판 35) · min > max 는 min 우선 (§10.7 max-then-min:
    /// Chrome p.h 30 · b.y 45 / min-then-max 10 · 25) · sweep: root fixup (root.h 30 / 10) ·
    /// grid 트랙 기여값 (c.h 30 / 10).
    #[test]
    fn adr923_p3_r12_percent_min_height_ctx_and_clamp_order() {
        let run = |p_style: &str| -> (f32, f32, f32) {
            let mut tree = LayoutTree::new();
            let json = format!(
                r#"[
                {{"style":{{"display":"block","height":"20px","marginBottom":"20px"}},"children":[]}},
                {{"style":{{"display":"block",{p_style}}},"children":[0]}},
                {{"style":{{"display":"block","height":"10px"}},"children":[]}},
                {{"style":{{"display":"block","width":"300px"}},"children":[1,2]}}
            ]"#
            );
            let h = tree.build_tree_batch(&json).unwrap();
            tree.compute_layout(h[3], 300.0, 200.0);
            (tree.get_layout(h[1]).height, tree.get_layout(h[2]).y, tree.get_layout(h[3]).height)
        };
        assert_eq!(run(r#""minHeight":"50%","marginBottom":"15px""#), (20.0, 40.0, 50.0), "indefinite CB 의 % min-height = 0 → 접힘");
        assert_eq!(run(r#""minHeight":"30px","maxHeight":"10px","marginBottom":"15px""#), (30.0, 45.0, 55.0), "min > max → min 우선");

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"20px"},"children":[]},
            {"style":{"display":"block","width":"300px","minHeight":"30px","maxHeight":"10px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).height, 30.0, "root fixup 도 max-then-min");

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"20px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"0px","minHeight":"10px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).height, 10.0, "root 명시 height:0 에도 min-height clamp (§10.7)");

        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"minHeight":"30px","maxHeight":"10px"},"children":[]},
            {"style":{"display":"grid","gridTemplateColumns":["1fr"],"width":"300px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[0]).height, 30.0, "grid item min > max → 30");
        assert_eq!(tree.get_layout(h[1]).height, 30.0, "auto 트랙 기여값도 30");
    }

    /// r13l4 (ADR-923 P3) — root 의 auto 폭 min/max clamp 는 자식 배치 **전** 에 적용 (Chrome root
    /// min-width:250 + max-width:100 → root.w 250 · c.w 250; 종전 fixup 만 → root 250 / c 300).
    #[test]
    fn adr923_p3_r13_root_auto_width_clamp_before_dispatch() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"20px"},"children":[]},
            {"style":{"display":"block","minWidth":"250px","maxWidth":"100px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).width, 250.0, "root used 폭 = clamp(300) max-then-min");
        assert_eq!(tree.get_layout(h[0]).width, 250.0, "자식은 clamp 된 used 폭 안에 배치");

        // 대조군: 명시 폭 root 는 종전 경로 (solve_node 가 dispatch 전 clamp — ADR-170 §1) 로 이미
        // used 250 → 자식 250 (§10.4 는 명시 폭에도 건다).
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"20px"},"children":[]},
            {"style":{"display":"block","width":"300px","minWidth":"250px","maxWidth":"100px"},"children":[0]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[1], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).width, 250.0, "명시 폭 root 도 §10.4 clamp");
        assert_eq!(tree.get_layout(h[0]).width, 250.0, "명시 폭 root 는 종전 경로 (solve_node clamp) 로 이미 자식 250");
    }

    /// r9 인접 — line box 는 margin 을 collapse 하지 않는다 (block h10+mb10 뒤 inline-block
    /// y 20 — Chrome block-margin-then-line-box).
    #[test]
    fn adr923_p3_r9_block_margin_then_line_box() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"block","height":"10px","marginBottom":"10px"},"children":[]},
            {"style":{"display":"inline-block","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"block","width":"300px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[1]).y, 20.0);
        assert_eq!(tree.get_layout(h[2]).height, 40.0);
    }

    /// vertical-align: bottom 초과분은 line 을 위로 늘려 baseline 을 아래로 민다
    /// (§10.8.1 — Chrome 실측 valign-bottom: a.y 20).
    #[test]
    fn adr923_p3_valign_bottom_pushes_baseline() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"inline-block","width":"60px","height":"40px","verticalAlign":"bottom"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[0]).y, 20.0, "baseline = max(20, 40-0) = 40 → a.y 20");
        assert_eq!(tree.get_layout(h[1]).y, 0.0, "bottom 정렬 — line bottom 에 맞음");
    }

    /// 폴백 baseline = bottom **margin** edge (§10.8.1 — Chrome 실측
    /// ib-baseline-margin-bottom: h20+mb8 → baseline 28, a.y 12).
    #[test]
    fn adr923_p3_baseline_fallback_margin_edge() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","width":"60px","height":"20px","marginBottom":"8px"},"children":[]},
            {"style":{"display":"inline-block","width":"60px","height":"40px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 200.0);
        assert_eq!(tree.get_layout(h[0]).y, 12.0, "40(line) − 28(margin-edge baseline)");
    }

    /// overflow ≠ visible 인 atomic inline 은 내부 line box 대신 bottom margin edge 가
    /// baseline (§10.8.1 두 번째 조항 — Chrome 실측 ib-overflow-hidden-baseline: a.y 10).
    #[test]
    fn adr923_p3_overflow_hidden_forces_margin_edge_baseline() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","width":"60px","height":"20px"},"children":[]},
            {"style":{"display":"inline-block","width":"60px","paddingBottom":"10px","overflowX":"hidden","overflowY":"hidden"},"children":[0]},
            {"style":{"display":"inline-block","width":"60px","height":"40px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"200px"},"children":[1,2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, 200.0);
        assert_eq!(
            tree.get_layout(h[1]).y,
            10.0,
            "내부 line baseline 20 무시 — margin edge 30 으로 정렬 (40-30)"
        );
    }

    /// atomic inline + 폭 auto 는 shrink-to-fit (§10.3.9) — Chrome 실측 3종:
    /// wrap fit-content 100 (one-pass 80 아님) · available < min-content 는 floor 80 ·
    /// percentage 자식은 fit(60) 기준 재해소 30.
    #[test]
    fn adr923_p3_inline_shrink_to_fit() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"80px","height":"20px"},"children":[]},
            {"style":{"width":"80px","height":"20px"},"children":[]},
            {"style":{"display":"inline-flex","flexWrap":"wrap"},"children":[0,1]},
            {"style":{"display":"block","width":"100px","height":"200px"},"children":[2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, 200.0);
        let f = tree.get_layout(h[2]);
        assert_eq!(f.width, 100.0, "fit-content = min(160, max(80, 100)) = 100");
        assert_eq!(f.height, 40.0, "fit 100 에서 wrap → 2 line");

        let mut tree2 = LayoutTree::new();
        let json2 = r#"[
            {"style":{"width":"80px","height":"20px"},"children":[]},
            {"style":{"display":"inline-flex"},"children":[0]},
            {"style":{"display":"block","width":"60px","height":"200px"},"children":[1]}
        ]"#;
        let h2 = tree2.build_tree_batch(json2).unwrap();
        tree2.compute_layout(h2[2], 300.0, 200.0);
        assert_eq!(tree2.get_layout(h2[1]).width, 80.0, "min-content floor — overflow");

        let mut tree3 = LayoutTree::new();
        let json3 = r#"[
            {"style":{"width":"60px","height":"20px","flexShrink":0},"children":[]},
            {"style":{"width":"50%","height":"20px","flexShrink":0},"children":[]},
            {"style":{"display":"inline-flex"},"children":[0,1]},
            {"style":{"display":"block","width":"100px","height":"200px"},"children":[2]}
        ]"#;
        let h3 = tree3.build_tree_batch(json3).unwrap();
        tree3.compute_layout(h3[3], 300.0, 200.0);
        assert_eq!(tree3.get_layout(h3[2]).width, 60.0, "fit = maxc(pct→auto) = 60");
        assert_eq!(tree3.get_layout(h3[1]).width, 30.0, "50% 는 fit 60 기준 재해소");
    }

    // ── ADR-923 Phase 1: display.rs 배선 — outer → line item, inner → solver ──
    //
    // 계약: 엔진 경계의 display 는 CSS 값 1개. 부모 block 은 자식의 **outer** 로 line item
    // 여부를, 자식 자신은 **inner** 로 solver 를 고른다 (CSS Display 3 §2). TS 는 오늘
    // inline-flex/inline-grid 를 엔진에 보내지 않으므로 (S9 정규화) 프로덕션 동작 무변경 —
    // Phase 5 cutover 가 이 경로를 켠다.

    /// block 부모 아래 inline-flex 자식 2 = 같은 line box (outer=inline 이 line item).
    #[test]
    fn adr923_block_parent_inline_flex_children_share_line_box() {
        let mut tree = LayoutTree::new();
        // post-order: leaf0, A(inline-flex>[0]), leaf2, B(inline-flex>[2]), root(block>[1,3])
        let json = r#"[
            {"style":{"width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row"},"children":[0]},
            {"style":{"width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row"},"children":[2]},
            {"style":{"display":"block","width":"300px","height":"100px"},"children":[1,3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, 100.0);
        let a = tree.get_layout(h[1]);
        let b = tree.get_layout(h[3]);
        assert_eq!((a.x, a.y), (0.0, 0.0), "A 는 줄 머리");
        assert_eq!((a.width, a.height), (60.0, 30.0), "inline-flex 폭은 shrink-to-fit (content)");
        assert_eq!((b.x, b.y), (60.0, 0.0), "B 는 A 오른쪽 같은 줄 — line item");
    }

    /// inline-flex 자식의 inner=flex: 자기 자식 2개가 가로로 놓인다 (block 이면 세로).
    #[test]
    fn adr923_inline_flex_child_inner_solver_is_flex() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"40px","height":"20px"},"children":[]},
            {"style":{"width":"40px","height":"20px"},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row"},"children":[0,1]},
            {"style":{"display":"block","width":"300px","height":"100px"},"children":[2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, 100.0);
        let l0 = tree.get_layout(h[0]);
        let l1 = tree.get_layout(h[1]);
        assert_eq!((l0.x, l0.y), (0.0, 0.0));
        assert_eq!((l1.x, l1.y), (40.0, 0.0), "inner=flex row → 가로 배치");
        let c = tree.get_layout(h[2]);
        assert_eq!((c.width, c.height), (80.0, 20.0), "컨테이너는 item 합 (shrink-to-fit)");
    }

    /// inline-grid 동형: line item (outer=inline) + inner=grid (자식이 열 track 을 따른다).
    #[test]
    fn adr923_block_parent_inline_grid_child_is_line_item_with_grid_inner() {
        let mut tree = LayoutTree::new();
        // post-order: leaf0, leaf1, A(inline-grid 2col>[0,1]), B(inline-block 60×30), root(block>[2,3])
        let json = r#"[
            {"style":{"height":"20px"},"children":[]},
            {"style":{"height":"20px"},"children":[]},
            {"style":{"display":"inline-grid","gridTemplateColumns":["50px","50px"]},"children":[0,1]},
            {"style":{"display":"inline-block","width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"100px"},"children":[2,3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, 100.0);
        let l0 = tree.get_layout(h[0]);
        let l1 = tree.get_layout(h[1]);
        assert_eq!((l0.x, l0.width), (0.0, 50.0), "grid col 1");
        assert_eq!((l1.x, l1.width), (50.0, 50.0), "grid col 2 — inner=grid");
        let a = tree.get_layout(h[2]);
        let b = tree.get_layout(h[3]);
        assert_eq!(a.width, 100.0, "inline-grid 폭 = track 합");
        assert_eq!((b.x, b.y), (100.0, 0.0), "inline-block B 가 inline-grid A 와 같은 줄");
    }

    /// 순수 inline(outer=inline, inner=flow) 은 S4(B 갈래) 까지 현행대로 block 격상 (code 0).
    /// 본 ADR 밖 — 동작 무변경 확인용 고정.
    #[test]
    fn adr923_pure_inline_child_stays_block_level_until_s4() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"inline"},"children":[0]},
            {"style":{"width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"inline"},"children":[2]},
            {"style":{"display":"block","width":"300px","height":"100px"},"children":[1,3]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[4], 300.0, 100.0);
        let a = tree.get_layout(h[1]);
        let b = tree.get_layout(h[3]);
        assert_eq!(a.width, 300.0, "block 격상 → auto 폭 stretch");
        assert_eq!((b.x, b.y), (0.0, 30.0), "세로 적층 (현행 유지)");
    }

    /// inline-block 은 종전대로 line item — 회귀 고정 (tree intake 경유).
    #[test]
    fn adr923_inline_block_children_still_line_items() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"display":"inline-block","width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"inline-block","width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"block","width":"300px","height":"100px"},"children":[0,1]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[2], 300.0, 100.0);
        let a = tree.get_layout(h[0]);
        let b = tree.get_layout(h[1]);
        assert_eq!((a.x, a.y), (0.0, 0.0));
        assert_eq!((b.x, b.y), (60.0, 0.0));
    }

    /// 컨테이너 solver 선택은 inner 만 본다 — outer 는 부모의 line item 판정 몫.
    #[test]
    fn adr923_classify_container_display_uses_inner_only() {
        assert!(matches!(classify_container_display(Some("inline-flex")), ContainerDisplay::Flex));
        assert!(matches!(classify_container_display(Some("inline-grid")), ContainerDisplay::Grid));
        assert!(matches!(classify_container_display(Some("inline-block")), ContainerDisplay::Block));
        assert!(matches!(classify_container_display(Some("inline")), ContainerDisplay::Block));
        assert!(matches!(classify_container_display(Some("flow-root")), ContainerDisplay::Block));
        assert!(matches!(classify_container_display(Some("none")), ContainerDisplay::Block));
        assert!(matches!(classify_container_display(Some("list-item")), ContainerDisplay::Block));
        assert!(matches!(classify_container_display(None), ContainerDisplay::Block));
    }

    /// flex 부모 아래 inline-flex/inline-block 자식은 blockify (outer=block) — flex item 이고
    /// inner 는 유지. `effective_display` 가 그 계약을 낸다.
    #[test]
    fn adr923_flex_parent_blockifies_inline_child_outer_keeps_inner() {
        let mut tree = LayoutTree::new();
        let json = r#"[
            {"style":{"width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"inline-flex","flexDirection":"row"},"children":[0]},
            {"style":{"display":"inline-block","width":"60px","height":"30px"},"children":[]},
            {"style":{"display":"flex","flexDirection":"row","width":"300px","height":"100px"},"children":[1,2]}
        ]"#;
        let h = tree.build_tree_batch(json).unwrap();
        tree.compute_layout(h[3], 300.0, 100.0);
        let a = tree.effective_display(h[1]);
        assert_eq!(a, Display { outer: display::OuterDisplay::Block, inner: InnerDisplay::Flex });
        let b = tree.effective_display(h[2]);
        assert_eq!(b, Display { outer: display::OuterDisplay::Block, inner: InnerDisplay::FlowRoot });
        // block 부모 아래서는 outer 가 보존된다 (root 는 부모 없음 → 자기 값).
        assert_eq!(tree.effective_display(h[3]).outer, display::OuterDisplay::Block);
        let la = tree.get_layout(h[1]);
        let lb = tree.get_layout(h[2]);
        assert_eq!((la.x, lb.x), (0.0, 60.0), "둘 다 flex item");
    }

    // ── display: contents (CSS-DISPLAY-3 §2.5 — ADR-256 Phase 6g) ──

    #[test]
    fn contents_fixed_overlay_does_not_pollute_reporting_box() {
        let mut tree = LayoutTree::new();
        let h = tree.build_tree_batch(r#"[
            {"style":{"width":"100px","height":"32px"},"children":[]},
            {"style":{"position":"fixed","insetLeft":"40px","insetTop":"350px","width":"310px","height":"144px"},"children":[]},
            {"style":{"display":"contents"},"children":[1]},
            {"style":{"display":"contents"},"children":[0,2]},
            {"style":{"display":"flex","flexDirection":"column","paddingLeft":"24px","paddingTop":"56px","width":"390px","height":"844px"},"children":[3]},
            {"style":{"display":"block"},"children":[4]}
        ]"#).unwrap();
        tree.set_viewport(390.0, 844.0);
        for top in [350, 400, 350] {
            tree.update_style(h[1], serde_json::from_str(&format!(r#"{{"position":"fixed","insetLeft":"40px","insetTop":"{top}px","width":"310px","height":"144px"}}"#)).unwrap());
            tree.compute_layout(h[5], 390.0, 844.0);
            assert_eq!(abs_rect(&tree, h[3]), (24.0, 56.0, 100.0, 32.0));
            assert_eq!(abs_rect(&tree, h[0]), (24.0, 56.0, 100.0, 32.0));
            assert_eq!(abs_rect(&tree, h[1]), (40.0, top as f32, 310.0, 144.0));
        }
    }

    /// `h` 의 페이지 좌표 — 소비자처럼 노드 트리를 따라 부모 좌표를 더한다.
    fn abs_rect(tree: &LayoutTree, h: usize) -> (f32, f32, f32, f32) {
        let l = tree.get_layout(h);
        let (mut x, mut y) = (l.x, l.y);
        let mut p = tree.get(h).and_then(|n| n.parent);
        while let Some(ph) = p {
            let pl = tree.get_layout(ph);
            x += pl.x;
            y += pl.y;
            p = tree.get(ph).and_then(|n| n.parent);
        }
        (x, y, l.width, l.height)
    }

    /// 부모 flex column (gap 10) 의 `[a, contents{b, c}, d]` 는 펼친 `[a, b, c, d]` 와 같은 자리에
    /// 서고 (부모의 gap 이 b · c 사이에도), contents 상자는 b · c 의 합집합이다.
    #[test]
    fn contents_children_lay_out_in_parent_flow() {
        let col = r#"{"display":"flex","flexDirection":"column","rowGap":"10px","paddingTop":"5px","paddingLeft":"7px","width":"200px"}"#;
        let mut flat = LayoutTree::new();
        let fh = flat
            .build_tree_batch(&format!(
                r#"[
                {{"style":{{"height":"20px"}},"children":[]}},
                {{"style":{{"height":"30px"}},"children":[]}},
                {{"style":{{"width":"50px","height":"40px"}},"children":[]}},
                {{"style":{{"height":"15px"}},"children":[]}},
                {{"style":{col},"children":[0,1,2,3]}}
            ]"#
            ))
            .unwrap();
        flat.compute_layout(fh[4], 200.0, 400.0);

        let mut tree = LayoutTree::new();
        let h = tree
            .build_tree_batch(&format!(
                r#"[
                {{"style":{{"height":"20px"}},"children":[]}},
                {{"style":{{"height":"30px"}},"children":[]}},
                {{"style":{{"width":"50px","height":"40px"}},"children":[]}},
                {{"style":{{"display":"contents"}},"children":[1,2]}},
                {{"style":{{"height":"15px"}},"children":[]}},
                {{"style":{col},"children":[0,3,4]}}
            ]"#
            ))
            .unwrap();
        tree.compute_layout(h[5], 200.0, 400.0);

        for (t, f) in [(0, 0), (1, 1), (2, 2), (4, 3)] {
            assert_eq!(abs_rect(&tree, h[t]), abs_rect(&flat, fh[f]), "node {t}");
        }
        assert_eq!(tree.get_layout(h[5]).height, flat.get_layout(fh[4]).height);
        // contents 상자 = b ∪ c (부모 좌표), 자식은 그 상자 기준.
        let c = tree.get_layout(h[3]);
        let (bx, by, bw, _) = abs_rect(&flat, fh[1]);
        let (_, cy, _, ch) = abs_rect(&flat, fh[2]);
        assert_eq!((c.x, c.y, c.width, c.height), (bx, by, bw, cy + ch - by));
        assert_eq!((tree.get_layout(h[1]).x, tree.get_layout(h[1]).y), (0.0, 0.0));
        assert_eq!(tree.get_layout(h[2]).y, 40.0, "30 + gap 10");
    }

    /// 펼친 자식의 부모 판정은 상자가 있는 조상 — flex 부모 아래 contents 안의 inline-block 은
    /// flex item 으로 blockify 되고, 중첩 contents 도 같은 줄에 선다.
    #[test]
    fn contents_nested_children_are_items_of_the_box_parent() {
        let mut tree = LayoutTree::new();
        let h = tree
            .build_tree_batch(
                r#"[
                {"style":{"display":"inline-block","width":"60px","height":"30px"},"children":[]},
                {"style":{"width":"40px","height":"20px"},"children":[]},
                {"style":{"display":"contents"},"children":[1]},
                {"style":{"display":"contents"},"children":[0,2]},
                {"style":{"display":"flex","flexDirection":"row","columnGap":"4px","width":"300px","height":"100px","alignItems":"flex-start"},"children":[3]}
            ]"#,
            )
            .unwrap();
        tree.compute_layout(h[4], 300.0, 100.0);
        assert_eq!(tree.effective_display(h[0]).outer, display::OuterDisplay::Block);
        assert_eq!(abs_rect(&tree, h[0]), (0.0, 0.0, 60.0, 30.0));
        assert_eq!(abs_rect(&tree, h[1]), (64.0, 0.0, 40.0, 20.0));
        let outer = tree.get_layout(h[3]);
        assert_eq!((outer.x, outer.y, outer.width, outer.height), (0.0, 0.0, 104.0, 30.0));
    }

    /// ADR-326 Phase 0 P5 — Cascader drill 의 막 연 화면: 목록 상자 (세로 flex) 아래 항목 계층에서 지금 단계의
    /// 조상은 상자 없이 통과 (`display: contents` — 두 단), 다른 가지는 `display: none`, 지금 단계의 항목은 자기
    /// 줄 (padding-top 의 줄 높이 — 자식은 숨김). 그 줄들이 목록 상자의 직계 자식처럼 놓인다 (평평한 대조군과 같다).
    #[test]
    fn contents_two_pass_levels_place_rows_as_list_children() {
        // (A row gap tells the rows apart from a block that holds them — the gap sits between list children only.)
        let list = r#"{"display":"flex","flexDirection":"column","rowGap":"2px","paddingTop":"4px","paddingBottom":"4px","paddingLeft":"6px","width":"220px"}"#;
        let row = r#"{"display":"flex","flexDirection":"column","paddingTop":"32px"}"#;
        let none = r#"{"display":"none","paddingTop":"32px"}"#;
        let mut flat = LayoutTree::new();
        let fh = flat
            .build_tree_batch(&format!(
                r#"[
                {{"style":{row},"children":[]}},
                {{"style":{row},"children":[]}},
                {{"style":{row},"children":[]}},
                {{"style":{list},"children":[0,1,2]}}
            ]"#
            ))
            .unwrap();
        flat.compute_layout(fh[3], 220.0, 400.0);

        let mut tree = LayoutTree::new();
        let h = tree
            .build_tree_batch(&format!(
                r#"[
                {{"style":{none},"children":[]}},
                {{"style":{row},"children":[]}},
                {{"style":{row},"children":[0]}},
                {{"style":{row},"children":[]}},
                {{"style":{none},"children":[]}},
                {{"style":{{"display":"contents"}},"children":[1,2,3,4]}},
                {{"style":{none},"children":[]}},
                {{"style":{{"display":"contents"}},"children":[6,5]}},
                {{"style":{none},"children":[]}},
                {{"style":{none},"children":[]}},
                {{"style":{list},"children":[8,7,9]}}
            ]"#
            ))
            .unwrap();
        tree.compute_layout(h[10], 220.0, 400.0);

        for (t, f) in [(1, 0), (2, 1), (3, 2)] {
            assert_eq!(abs_rect(&tree, h[t]), abs_rect(&flat, fh[f]), "row {t}");
        }
        assert_eq!(abs_rect(&tree, h[1]), (6.0, 4.0, 214.0, 32.0));
        assert_eq!(abs_rect(&tree, h[3]).1, 4.0 + 64.0 + 4.0);
        assert_eq!(tree.get_layout(h[10]).height, flat.get_layout(fh[3]).height);
        assert_eq!(tree.get_layout(h[10]).height, 8.0 + 96.0 + 4.0);
    }

    /// 증분: contents 안 자식의 style 이 바뀌면 다시 배치되고, 형제만 바뀌는 재계산은 contents
    /// 상자 · 자식 좌표를 바꾸지 않는다 (상대 좌표 이동이 누적되지 않는다).
    #[test]
    fn contents_incremental_relayout_is_stable() {
        let mut tree = LayoutTree::new();
        let h = tree
            .build_tree_batch(
                r#"[
                {"style":{"height":"20px"},"children":[]},
                {"style":{"height":"30px"},"children":[]},
                {"style":{"display":"contents"},"children":[0,1]},
                {"style":{"height":"10px"},"children":[]},
                {"style":{"display":"flex","flexDirection":"column","rowGap":"8px","width":"100px"},"children":[3,2]}
            ]"#,
            )
            .unwrap();
        tree.compute_layout(h[4], 100.0, 400.0);
        assert_eq!(abs_rect(&tree, h[1]), (0.0, 46.0, 100.0, 30.0));
        for round in 0..3 {
            tree.update_style(
                h[3],
                serde_json::from_str(&format!(r#"{{"height":"{}px"}}"#, 10 + round)).unwrap(),
            );
            tree.compute_layout(h[4], 100.0, 400.0);
            assert_eq!(abs_rect(&tree, h[1]).1, 46.0 + round as f32, "round {round}");
            assert_eq!(tree.get_layout(h[1]).y, 28.0, "contents 기준 좌표가 누적되지 않음");
        }
        tree.update_style(h[0], serde_json::from_str(r#"{"height":"50px"}"#).unwrap());
        tree.compute_layout(h[4], 100.0, 400.0);
        assert_eq!(abs_rect(&tree, h[1]), (0.0, 12.0 + 8.0 + 50.0 + 8.0, 100.0, 30.0));
        assert_eq!(tree.get_layout(h[2]).height, 50.0 + 8.0 + 30.0);
    }

    /// ADR-257 Phase 0 — a Table whose header row and body rows are each a grid with the same
    /// explicit tracks (대안 C2): the columns line up whatever the cells' padding, and a span covers
    /// exactly the columns it crosses. `rows` = tracks per row; `cells[r]` = (padding-x, span).
    fn adr257_table(tracks: &[&str], cells: &[Vec<(f32, u8)>]) -> (LayoutTree, Vec<Vec<usize>>, Vec<usize>) {
        let mut tree = LayoutTree::new();
        let track_json = serde_json::to_string(tracks).unwrap();
        let mut nodes: Vec<String> = Vec::new();
        let mut cell_ids: Vec<Vec<usize>> = Vec::new();
        let mut row_ids: Vec<usize> = Vec::new();
        for row in cells {
            let mut ids = Vec::new();
            for &(pad, span) in row {
                let start = if span > 1 { format!(r#","gridColumnStart":"span {span}""#) } else { String::new() };
                nodes.push(format!(
                    r#"{{"style":{{"height":"20px","paddingLeft":"{pad}px","paddingRight":"{pad}px"{start}}},"children":[]}}"#
                ));
                ids.push(nodes.len() - 1);
            }
            let children = serde_json::to_string(&ids).unwrap();
            nodes.push(format!(
                r#"{{"style":{{"display":"grid","gridTemplateColumns":{track_json}}},"children":{children}}}"#
            ));
            row_ids.push(nodes.len() - 1);
            cell_ids.push(ids);
        }
        let rows = serde_json::to_string(&row_ids).unwrap();
        nodes.push(format!(
            r#"{{"style":{{"display":"flex","flexDirection":"column","width":"300px"}},"children":{rows}}}"#
        ));
        let handles = tree.build_tree_batch(&format!("[{}]", nodes.join(","))).unwrap();
        let cells = cell_ids
            .iter()
            .map(|row| row.iter().map(|&i| handles[i]).collect())
            .collect();
        let rows = row_ids.iter().map(|&i| handles[i]).collect::<Vec<_>>();
        let root = *handles.last().unwrap();
        let mut out_rows = rows;
        out_rows.push(root);
        (tree, cells, out_rows)
    }

    fn adr257_columns(tree: &LayoutTree, row: &[usize]) -> Vec<(f32, f32)> {
        row.iter()
            .map(|&h| {
                let l = tree.get_layout(h);
                (l.x, l.width)
            })
            .collect()
    }

    #[test]
    fn adr257_row_grids_share_explicit_tracks_whatever_the_padding() {
        // 300 · 1fr:2fr — the second column's cells carry a wider padding than the first's.
        let cells = vec![vec![(8.0, 1), (20.0, 1)]; 3];
        let (mut tree, cells, rows) = adr257_table(&["minmax(0,1fr)", "minmax(0,2fr)"], &cells);
        tree.compute_layout(*rows.last().unwrap(), 300.0, 400.0);
        for row in &cells {
            assert_eq!(adr257_columns(&tree, row), vec![(0.0, 100.0), (100.0, 200.0)]);
        }
    }

    #[test]
    fn adr257_span_covers_the_crossed_tracks() {
        let cells = vec![
            vec![(8.0, 1), (8.0, 1), (8.0, 1)],
            vec![(8.0, 2), (8.0, 1)],
        ];
        let (mut tree, cells, rows) = adr257_table(
            &["minmax(0,1fr)", "minmax(0,1fr)", "minmax(0,1fr)"],
            &cells,
        );
        tree.compute_layout(*rows.last().unwrap(), 300.0, 400.0);
        assert_eq!(
            adr257_columns(&tree, &cells[0]),
            vec![(0.0, 100.0), (100.0, 100.0), (200.0, 100.0)]
        );
        assert_eq!(adr257_columns(&tree, &cells[1]), vec![(0.0, 200.0), (200.0, 100.0)]);
    }

    #[test]
    fn adr257_percent_floor_and_px_tracks() {
        // RAC calculateColumnSizes: 1fr (minWidth 75%) + 1fr at 300 → 225 · 75.
        let cells = vec![vec![(8.0, 1), (8.0, 1)]; 2];
        let (mut tree, cells, rows) = adr257_table(&["minmax(75%,1fr)", "minmax(0,1fr)"], &cells);
        tree.compute_layout(*rows.last().unwrap(), 300.0, 400.0);
        assert_eq!(adr257_columns(&tree, &cells[1]), vec![(0.0, 225.0), (225.0, 75.0)]);
        // A px column and the default 75px floor (RAC/S2 default min width).
        let cells = vec![vec![(8.0, 1), (8.0, 1), (8.0, 1)]; 2];
        let (mut tree, cells, rows) =
            adr257_table(&["120px", "minmax(75px,1fr)", "minmax(75px,2fr)"], &cells);
        tree.compute_layout(*rows.last().unwrap(), 300.0, 400.0);
        assert_eq!(
            adr257_columns(&tree, &cells[0]),
            vec![(0.0, 120.0), (120.0, 75.0), (195.0, 105.0)]
        );
    }

    /// R1 — 2026-06 「기존 grid 컨테이너의 트랙을 증분으로 바꾸면 한 줄로 무너지던 증상」: the
    /// rows' tracks replaced through `update_style` (the wasm `updateStyleRaw` path) without a
    /// rebuild — every row follows, and a column added through `set_children` + new tracks too.
    #[test]
    fn adr257_incremental_track_change_without_rebuild() {
        let cells = vec![vec![(8.0, 1), (8.0, 1)]; 3];
        let (mut tree, cells, rows) = adr257_table(&["minmax(0,1fr)", "minmax(0,2fr)"], &cells);
        let root = *rows.last().unwrap();
        tree.compute_layout(root, 300.0, 400.0);
        let restyle = |tree: &mut LayoutTree, tracks: &[&str]| {
            let json = format!(
                r#"{{"display":"grid","gridTemplateColumns":{}}}"#,
                serde_json::to_string(tracks).unwrap()
            );
            for &row in &rows[..rows.len() - 1] {
                tree.update_style(row, serde_json::from_str(&json).unwrap());
            }
        };
        restyle(&mut tree, &["minmax(0,2fr)", "minmax(0,1fr)"]);
        tree.compute_layout(root, 300.0, 400.0);
        for row in &cells {
            assert_eq!(adr257_columns(&tree, row), vec![(0.0, 200.0), (200.0, 100.0)]);
        }
        restyle(&mut tree, &["120px", "minmax(0,1fr)"]);
        tree.compute_layout(root, 300.0, 400.0);
        for row in &cells {
            assert_eq!(adr257_columns(&tree, row), vec![(0.0, 120.0), (120.0, 180.0)]);
        }
        // A third column: one new cell per row + three tracks.
        let mut grown = Vec::new();
        for (r, row) in cells.iter().enumerate() {
            let extra = tree.create_node(
                serde_json::from_str(r#"{"height":"20px","paddingLeft":"8px","paddingRight":"8px"}"#)
                    .unwrap(),
            );
            let mut children = row.clone();
            children.push(extra);
            tree.set_children(rows[r], children.clone());
            grown.push(children);
        }
        restyle(&mut tree, &["120px", "minmax(0,1fr)", "minmax(0,1fr)"]);
        tree.compute_layout(root, 300.0, 400.0);
        for row in &grown {
            assert_eq!(
                adr257_columns(&tree, row),
                vec![(0.0, 120.0), (120.0, 90.0), (210.0, 90.0)]
            );
        }
    }
}

#[cfg(test)]
mod inline_flow_tests {
    use super::*;
    fn text(value: &str) -> NodeStyle {
        let mut offset = 0;
        NodeStyle {
            display: Some("inline".into()),
            width: Some("fit-content".into()),
            inline_text: Some(Rc::new(crate::inline::InlineText {
                text: value.into(),
                clusters: value
                    .chars()
                    .map(|c| {
                        let start = offset;
                        offset += c.len_utf16();
                        crate::inline::TextCluster {
                            start,
                            end: offset,
                            width: 7.0,
                            height: 18.0,
                            baseline: 14.0,
                        }
                    })
                    .collect(),
                ..Default::default()
            })),
            ..Default::default()
        }
    }
    #[test]
    fn inline_fragments_survive_grid_measurement_and_visibility_updates() {
        let mut tree = LayoutTree::new();
        let body = tree.create_node(text("Field title"));
        let space = tree.create_node(NodeStyle {
            display: Some("none".into()),
            ..text("\u{a0}")
        });
        let icon_style = NodeStyle {
            display: Some("inline-flex".into()),
            width: Some("8px".into()),
            height: Some("8px".into()),
            ..Default::default()
        };
        let icon = tree.create_node(NodeStyle {
            display: Some("none".into()),
            ..icon_style.clone()
        });
        let label = tree.create_node(NodeStyle {
            display: Some("inline".into()),
            width: Some("fit-content".into()),
            ..Default::default()
        });
        tree.set_children(label, vec![body, space, icon]);
        let root = tree.create_node(NodeStyle {
            display: Some("grid".into()),
            width: Some("208px".into()),
            grid_template_columns: Some(vec!["1fr".into()]),
            ..Default::default()
        });
        tree.set_children(root, vec![label]);
        let page = tree.create_node(NodeStyle {
            display: Some("block".into()),
            width: Some("1000px".into()),
            ..Default::default()
        });
        tree.set_children(page, vec![root]);
        tree.compute_layout(page, 1000.0, 800.0);
        tree.update_style(space, text("\u{a0}"));
        tree.update_style(icon, icon_style);
        tree.compute_layout(page, 1000.0, 800.0);
        assert_eq!(tree.get_layout(icon).width, 8.0);
        assert_eq!(tree.inline_fragments(body).last().unwrap().end, 11);
        assert_eq!(tree.get_layout(label).height, 18.0);
    }

    fn page_with(tree: &mut LayoutTree, label: usize, wrapper: NodeStyle) -> (usize, usize) {
        let wrap = tree.create_node(wrapper);
        tree.set_children(wrap, vec![label]);
        let page = tree.create_node(NodeStyle {
            display: Some("block".into()),
            width: Some("1000px".into()),
            ..Default::default()
        });
        tree.set_children(page, vec![wrap]);
        tree.compute_layout(page, 1000.0, 800.0);
        (page, wrap)
    }

    #[test]
    fn atomic_inline_occupies_its_margin_box_on_the_line() {
        // Chrome: inline-flex with padding 4 around an 8px child is 16×16; margin-left 5 shifts it
        // and the following text starts at 5 + 16.
        let mut tree = LayoutTree::new();
        let dot = tree.create_node(NodeStyle {
            display: Some("block".into()),
            width: Some("8px".into()),
            height: Some("8px".into()),
            ..Default::default()
        });
        let icon = tree.create_node(NodeStyle {
            display: Some("inline-flex".into()),
            padding_left: Some("4px".into()),
            padding_right: Some("4px".into()),
            padding_top: Some("4px".into()),
            padding_bottom: Some("4px".into()),
            margin_left: Some("5px".into()),
            ..Default::default()
        });
        tree.set_children(icon, vec![dot]);
        let body = tree.create_node(text("ab"));
        let label = tree.create_node(NodeStyle {
            display: Some("block".into()),
            ..Default::default()
        });
        tree.set_children(label, vec![icon, body]);
        page_with(&mut tree, label, NodeStyle { display: Some("block".into()), ..Default::default() });
        let icon_box = tree.get_layout(icon);
        assert_eq!((icon_box.x, icon_box.width, icon_box.height), (5.0, 16.0, 16.0));
        assert_eq!(tree.get_layout(body).x, 21.0);
        assert_eq!(tree.get_layout(dot).width, 8.0);
    }

    #[test]
    fn percent_atomic_inline_keeps_the_intrinsic_sentinel() {
        // Chrome: the 50% inline-flex contributes 0 to fit-content, so the label is the text (28)
        // and the icon resolves against it (14). INFINITY as available made both 1000 / 500.
        let mut tree = LayoutTree::new();
        let icon = tree.create_node(NodeStyle {
            display: Some("inline-flex".into()),
            width: Some("50%".into()),
            height: Some("8px".into()),
            ..Default::default()
        });
        let body = tree.create_node(text("abcd"));
        let label = tree.create_node(NodeStyle {
            display: Some("block".into()),
            width: Some("fit-content".into()),
            ..Default::default()
        });
        tree.set_children(label, vec![body, icon]);
        page_with(&mut tree, label, NodeStyle { display: Some("block".into()), ..Default::default() });
        assert_eq!(tree.get_layout(label).width, 28.0);
        assert_eq!(tree.get_layout(icon).width, 14.0);
    }

    // ── Canvas ↔ Preview 배치 점검 (2026-12-30) ──

    fn rects(tree: &LayoutTree, handles: &[usize]) -> Vec<(f32, f32, f32, f32)> {
        handles
            .iter()
            .map(|h| {
                let l = tree.get_layout(*h);
                (l.x, l.y, l.width, l.height)
            })
            .collect()
    }

    #[test]
    fn fit_content_text_in_a_zero_wide_column_wraps_at_min_content() {
        // Chrome: `minmax(0,1fr) 60px` in 60 leaves the text's column 0 wide — a `fit-content` text is its
        // longest word (30), not its one line (90).
        let mut tree = LayoutTree::new();
        let handles = tree
            .build_tree_batch(
                r#"[
                {"style":{"display":"block","width":"fit-content","contentMinWidth":30,"contentMaxWidth":90,"contentHeight":18},"children":[]},
                {"style":{"display":"block","height":"10px"},"children":[]},
                {"style":{"display":"grid","width":"60px","gridTemplateColumns":["minmax(0, 1fr)","60px"]},"children":[0,1]}
            ]"#,
            )
            .unwrap();
        tree.compute_layout(handles[2], 60.0, 400.0);
        assert_eq!(tree.get_layout(handles[0]).width, 30.0);
        assert_eq!(tree.get_layout(handles[1]).x, 0.0);
    }

    #[test]
    fn overflowing_grid_tracks_keep_center_and_end_alignment() {
        // Chrome: 144 wide tracks in 60 — center −42, end −84; `space-between` falls back to start.
        let x = |justify: &str| {
            let mut tree = LayoutTree::new();
            let handles = tree
                .build_tree_batch(&format!(
                    r#"[
                    {{"style":{{"display":"block","height":"20px"}},"children":[]}},
                    {{"style":{{"display":"grid","width":"60px","justifyContent":"{justify}","gridTemplateColumns":["144px"]}},"children":[0]}}
                ]"#
                ))
                .unwrap();
            tree.compute_layout(handles[1], 60.0, 400.0);
            tree.get_layout(handles[0]).x
        };
        assert_eq!(x("center"), -42.0);
        assert_eq!(x("end"), -84.0);
        assert_eq!(x("start"), 0.0);
        assert_eq!(x("space-between"), 0.0);
    }

    #[test]
    fn min_max_clamped_flex_container_counts_the_end_margin() {
        // Chrome: `min-height: 0` changes nothing — 20 + 4 (the last item's margin); an `auto` margin is 0,
        // and a reversed axis keeps the same margin box.
        let size = |style: &str, margin: &str| {
            let mut tree = LayoutTree::new();
            let handles = tree
                .build_tree_batch(&format!(
                    r#"[
                    {{"style":{{"display":"block","width":"30px","height":"20px",{margin}}},"children":[]}},
                    {{"style":{{"display":"flex","width":"fit-content",{style}}},"children":[0]}},
                    {{"style":{{"display":"block","width":"300px"}},"children":[1]}}
                ]"#
                ))
                .unwrap();
            tree.compute_layout(handles[2], 300.0, 400.0);
            let l = tree.get_layout(handles[1]);
            (l.width, l.height)
        };
        let bottom = r#""marginBottom":"4px""#;
        for direction in ["column", "column-reverse", "row", "row-reverse"] {
            assert_eq!(
                size(&format!(r#""flexDirection":"{direction}","minHeight":"0px""#), bottom),
                (30.0, 24.0),
                "{direction}"
            );
            assert_eq!(
                size(
                    &format!(r#""flexDirection":"{direction}","minWidth":"0px""#),
                    r#""marginRight":"5px""#
                ),
                (35.0, 20.0),
                "{direction}"
            );
        }
        assert_eq!(
            size(r#""flexDirection":"column","minHeight":"0px""#, r#""marginBottom":"auto""#),
            (30.0, 20.0)
        );
    }

    #[test]
    fn padded_fit_content_items_keep_their_width_when_the_row_becomes_a_column() {
        // A fit-content group of padded items, edited row → column: the same as laid out as a column.
        let batch = |direction: &str| {
            let item = |child: usize| {
                format!(
                    r#"{{"style":{{"display":"flex","width":"fit-content","paddingLeft":"12px","paddingRight":"12px"}},"children":[{child}]}}"#
                )
            };
            format!(
                r#"[
                {{"style":{{"display":"block","contentMinWidth":22,"contentMaxWidth":22,"contentHeight":18}},"children":[]}},
                {{"style":{{"display":"flex"}},"children":[0]}},
                {},
                {{"style":{{"display":"block","contentMinWidth":26,"contentMaxWidth":26,"contentHeight":18}},"children":[]}},
                {{"style":{{"display":"flex"}},"children":[3]}},
                {},
                {{"style":{{"display":"flex","flexDirection":"{direction}","width":"fit-content"}},"children":[2,5]}},
                {{"style":{{"display":"flex","flexDirection":"column","width":"900px"}},"children":[6]}}
            ]"#,
                item(1),
                item(4),
            )
        };
        let mut edited = LayoutTree::new();
        let handles = edited.build_tree_batch(&batch("row")).unwrap();
        edited.compute_layout(handles[7], 900.0, 800.0);
        edited.update_style(
            handles[6],
            serde_json::from_str::<NodeStyle>(
                r#"{"display":"flex","flexDirection":"column","width":"fit-content"}"#,
            )
            .unwrap(),
        );
        edited.compute_layout(handles[7], 900.0, 800.0);
        let mut fresh = LayoutTree::new();
        let same = fresh.build_tree_batch(&batch("column")).unwrap();
        fresh.compute_layout(same[7], 900.0, 800.0);
        assert_eq!(rects(&edited, &handles), rects(&fresh, &same));
        assert_eq!(edited.get_layout(handles[5]).width, 50.0);
    }

    #[test]
    fn auto_rows_of_a_fixed_height_grid_shrink_to_the_items_min_height() {
        // Chrome: three items of content 53 · min-height 40 (border-box) in 120 → 40 each; with room (300)
        // the rows hold the content; without a minimum they never go below it.
        let heights = |height: &str, item: &str| {
            let mut tree = LayoutTree::new();
            let handles = tree
                .build_tree_batch(&format!(
                    r#"[
                    {{"style":{{"display":"block","height":"53px"}},"children":[]}},
                    {{"style":{{"display":"grid","width":"100%"{item}}},"children":[0]}},
                    {{"style":{{"display":"block","height":"53px"}},"children":[]}},
                    {{"style":{{"display":"grid","width":"100%"{item}}},"children":[2]}},
                    {{"style":{{"display":"block","height":"53px"}},"children":[]}},
                    {{"style":{{"display":"grid","width":"100%"{item}}},"children":[4]}},
                    {{"style":{{"display":"grid","width":"200px","height":"{height}","alignContent":"start","gridTemplateColumns":["minmax(0, 1fr)"]}},"children":[1,3,5]}}
                ]"#
                ))
                .unwrap();
            tree.compute_layout(handles[6], 200.0, 800.0);
            [tree.get_layout(handles[3]).y, tree.get_layout(handles[5]).y]
        };
        let min = r#","minHeight":"40px""#;
        assert_eq!(heights("120px", min), [40.0, 80.0]);
        assert_eq!(heights("300px", min), [53.0, 106.0]);
        assert_eq!(heights("120px", ""), [53.0, 106.0]);
        // (The minimum is a border-box: a padding inside it does not add to the row.)
        assert_eq!(
            heights("120px", r#","minHeight":"40px","paddingTop":"5px","paddingBottom":"5px""#),
            [40.0, 80.0]
        );
    }
}
