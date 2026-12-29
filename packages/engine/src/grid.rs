//! ADR-916 Phase 1-B — CSS Grid 레이아웃 (CSS-GRID-1 §7 track sizing / §8 placement)
//!
//! Taffy 를 대체하는 자체 grid solver. 두 개의 검증된 자산을 Rust 로 통합 승계한다:
//!
//! 1. `apps/builder/.../wasm/src/grid_layout.rs` (279줄, unit test 11) — px/fr/%/auto
//!    4단위 track 산술 커널 + row-major cell positions. runtime 미가동(layoutWorker 전용)
//!    이었으나 track/gap 산술이 검증된 커널.
//! 2. `apps/builder/.../layout/GridLayout.utils.ts` — 더 완전한 JS 구현.
//!    `repeat(auto-fill/auto-fit, ...)` 동적 track 수, `minmax(min, max)` (fr sentinel),
//!    named grid-template-areas, `gridColumn/Row` span 배치를 담당. 실동작 SSOT.
//!
//! grid_layout.rs 는 auto=1fr 근사 + repeat/minmax/named-areas 미지원이었다. 본 모듈은
//! GridLayout.utils.ts 의 알고리즘을 정본으로 이관하여 그 갭을 메우고, grid_layout.rs 의
//! 산술 test 11 을 회귀로 승계한다 (재작성 아닌 이식 — WPT-파생 검증 자산 상실 회피).
//!
//! ## implicit auto row intrinsic (2026-07-04, seam C-1 후속)
//!
//! `gridTemplateRows` 미명시(implicit auto row) 시 grid.rs 단독은 셀 높이를 하드코딩
//! fallback(100)으로 채운다(자식 flat 을 안 받아 intrinsic 을 모름). CSS implicit auto
//! row 는 그 행 자식들의 max content height 여야 하므로, **tree.rs `solve_grid`** 가
//! 자식을 먼저 solve 해 intrinsic height 를 얻고 row 별 max 를 px 트랙 문자열로 주입한 뒤
//! grid.rs 를 호출한다(자식 intrinsic → row 크기 도출은 트리 레벨 책임, grid.rs 는 확정된
//! 트랙만 배치). 이로써 grid height:auto 가 dual-run(Taffy self-diff) diff 0 통과.
//!
//! ## 미구현 (다음 세션 — dual-run FAIL 이 fixture)
//!
//! subgrid, 명시 track 의 `min-content`/`max-content` intrinsic(→ 0 폴백, 명시 row 안의
//! auto 는 여전히 미측정), dense packing 의 빈칸 역채움, baseline 정렬, `fit-content()`
//! 함수. 현행 catalog grid 컨테이너 사용 범위로 한정.

use std::collections::HashSet;
use wasm_bindgen::prelude::*;

/// Sentinel: fr track 의 size 미결정 상태. resolve 후 실제 px 로 대체된다.
const UNRESOLVED: f32 = 0.0;

/// Track unit 분류 (GridLayout.utils.ts GridTrack.unit 대응).
#[derive(Clone, Copy, Debug, PartialEq)]
enum TrackUnit {
    Px,
    Fr,
    Percent,
    Auto,
    Minmax,
}

/// 파싱된 grid track. resolve 전에는 `size` 가 UNRESOLVED(0) 인 fr/%/auto/minmax 가 존재.
#[derive(Clone, Debug)]
struct GridTrack {
    size: f32,
    unit: TrackUnit,
    /// fr 값 (unit=Fr 일 때) 또는 % 값 / minmax 원본 파싱용.
    fr_value: f32,
    /// minmax min (px). 컨텐츠 기반(auto/min-content/max-content)은 0 폴백.
    min: f32,
    /// minmax max. fr 이면 음수(-fr), px 이면 양수, 1fr 기본은 -1.
    max: f32,
}

impl GridTrack {
    fn new(unit: TrackUnit) -> Self {
        GridTrack {
            size: UNRESOLVED,
            unit,
            fr_value: 0.0,
            min: 0.0,
            max: -1.0,
        }
    }
}

// ─── 토큰화 ────────────────────────────────────────────────────────────

/// CSS grid-template 문자열을 최상위 토큰으로 분리. 괄호 depth 기반이라
/// `repeat(auto-fill, minmax(200px, 1fr))` 같은 중첩을 하나의 토큰으로 유지.
/// (GridLayout.utils.ts tokenizeTemplate / gridStyleAdapter.parseGridTemplate 동일)
///
/// `tree.rs` 도 같은 분해를 써야 한다 — `split_whitespace` 로 자르면
/// `minmax(50px, 80px)` 처럼 **내부에 공백이 있는** 토큰이 두 조각으로 쪼개진다.
pub(crate) fn tokenize_template(template: &str) -> Vec<String> {
    tokenize_template_with_line_names(template).0
}

/// 트랙 토큰 + **라인 이름** (CSS-GRID-1 §7.2.1 `[name …]`) 분리 (upstream 대조 ⑥, Taffy #1138).
///
/// `[a] 1fr [b] 1fr [c]` → 트랙 `["1fr", "1fr"]`, 이름 `[("a",1), ("b",2), ("c",3)]` (1-based 라인).
/// 대괄호 안의 공백은 이름 구분자 (`[a b]` = 같은 라인의 이름 둘) 라 토큰을 자르지 않는다.
/// 종전엔 `[a]` 가 트랙 토큰으로 남아 `auto` 트랙으로 읽혔다 (Chrome G3 a.w 150 / 엔진 60 — 5 트랙).
/// `repeat()` 안의 이름은 반복 전개 (`expand_repeat_tokens` / `expand_repeat`) 가 같은 함수로 뗀다.
pub(crate) fn tokenize_template_with_line_names(template: &str) -> (Vec<String>, Vec<(String, usize)>) {
    let mut tokens: Vec<String> = Vec::new();
    let mut names: Vec<(String, usize)> = Vec::new();
    let mut depth: i32 = 0;
    let mut in_bracket = false;
    let mut current = String::new();

    let flush_track = |current: &mut String, tokens: &mut Vec<String>| {
        let t = current.trim();
        if !t.is_empty() {
            tokens.push(t.to_string());
        }
        current.clear();
    };

    for ch in template.chars() {
        if in_bracket {
            if ch == ']' {
                in_bracket = false;
                // 이름은 다음 트랙의 앞 라인 = tokens.len() + 1.
                for name in current.split_whitespace() {
                    names.push((name.to_string(), tokens.len() + 1));
                }
                current.clear();
            } else {
                current.push(ch);
            }
            continue;
        }
        match ch {
            '[' if depth == 0 => {
                flush_track(&mut current, &mut tokens);
                in_bracket = true;
            }
            '(' => {
                depth += 1;
                current.push(ch);
            }
            ')' => {
                depth -= 1;
                current.push(ch);
            }
            ' ' if depth == 0 => flush_track(&mut current, &mut tokens),
            _ => current.push(ch),
        }
    }
    if !in_bracket {
        flush_track(&mut current, &mut tokens);
    }
    (tokens, names)
}

/// 라인 이름 → 라인 번호 (CSS-GRID-1 §8.3 `<custom-ident> [<integer>]`). `b` = 첫 `b` 라인,
/// `x 2` = 두 번째 `x` 라인. 없는 이름은 `None` (호출부가 auto 로 둔다 — 암묵 이름 생성은 미대상).
pub(crate) fn resolve_line_name(value: &str, names: &[(String, usize)]) -> Option<usize> {
    let mut parts = value.split_whitespace();
    let name = parts.next()?;
    let nth: usize = parts.next().and_then(|n| n.parse().ok()).unwrap_or(1).max(1);
    if parts.next().is_some() || name.parse::<i32>().is_ok() || name.eq_ignore_ascii_case("span") {
        return None;
    }
    names.iter().filter(|(n, _)| n == name).nth(nth - 1).map(|(_, line)| *line)
}

/// 정수 반복 `repeat(N, <track-list>)` 를 **토큰 수준**에서 펼친다 (CSS-GRID-1 §7.2.3.1).
///
/// tree.rs 의 트랙 sizing 은 토큰 하나 = 트랙 하나로 센다 — `repeat(2, 40px)` 이 한 토큰으로
/// 남으면 행 수가 1 로 세어져 auto 축에서 두 행이 하나의 content 행으로 접힌다 (ADR-206 G10:
/// Chrome b.y 40 / 엔진 20). auto-fill / auto-fit 은 컨테이너 크기 없이는 반복 수를 모르므로
/// 그대로 둔다 (`expand_repeat` 이 크기를 알고 푼다 — auto-repeat 는 ADR-206 scope 밖 ⑥).
pub(crate) fn expand_repeat_tokens(tokens: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::with_capacity(tokens.len());
    for tok in tokens {
        let Some(inner) = tok
            .strip_prefix("repeat(")
            .and_then(|rest| rest.strip_suffix(')'))
        else {
            out.push(tok.clone());
            continue;
        };
        let Some(comma) = inner.find(',') else {
            out.push(tok.clone());
            continue;
        };
        let Ok(count) = inner[..comma].trim().parse::<usize>() else {
            // auto-fill / auto-fit / 잘못된 수 → 원문 유지.
            out.push(tok.clone());
            continue;
        };
        let pattern = tokenize_template(inner[comma + 1..].trim());
        if pattern.is_empty() {
            out.push(tok.clone());
            continue;
        }
        for _ in 0..count.max(1) {
            out.extend(pattern.iter().cloned());
        }
    }
    out
}

/// 명시 grid line 정수의 상한 (Firefox `kMaxLine` · Taffy #986 과 같은 10,000). Chrome 실측
/// (2026-09-07) 은 10,000,000 (`kGridMaxTracks` — line 10000001 → y 9999999) 이라 그 사이는
/// **의도된 편차**다: 암묵 트랙은 라인 수만큼 토큰·기여 벡터를 만들므로 백만 단위는 엔진
/// 부담이고 실사용 배치가 아니다. 배치 루프의 종료 상한이기도 하다 — 점유는 유한하고 라인은
/// 이 값을 넘지 못하므로 무한 루프 가드가 따로 필요 없다.
pub(crate) const MAX_GRID_LINE: i32 = 10_000;

// ─── 단일 트랙 파싱 ─────────────────────────────────────────────────────

/// A CSS function length in a track (`min()` · `max()` · `clamp()` · `calc()`) → px against the
/// container (S2 SelectBoxGroup `minmax(188px, min(368px, 100%))`, 2026-12-06). `None` for other values.
fn track_function_px(value: &str, container_size: f32) -> Option<f32> {
    let v = value.trim();
    if !["min(", "max(", "clamp(", "calc("].iter().any(|f| v.starts_with(f)) {
        return None;
    }
    // (Only lengths the container decides — px · % · numbers. The track parser does not know the
    //  viewport or the font: a `vw` · `em` · `rem` function keeps the old fallback rather than a guess.)
    let units_ok = v
        .split(|c: char| !c.is_ascii_alphabetic() && c != '%')
        .filter(|w| !w.is_empty())
        .all(|w| matches!(w, "min" | "max" | "clamp" | "calc" | "px" | "%"));
    if !units_ok {
        return None;
    }
    let ctx = crate::style::CssValueContext {
        container_size: Some(container_size),
        ..Default::default()
    };
    crate::style::resolve_css_size_value(v, &ctx).filter(|n| n.is_finite() && *n >= 0.0)
}

/// Top-level comma split (a function argument's own commas stay — `min(368px, 100%)`).
fn split_track_args(inner: &str) -> Vec<&str> {
    let mut out = Vec::new();
    let mut depth = 0i32;
    let mut start = 0usize;
    for (i, ch) in inner.char_indices() {
        match ch {
            '(' => depth += 1,
            ')' => depth -= 1,
            ',' if depth == 0 => {
                out.push(&inner[start..i]);
                start = i + 1;
            }
            _ => {}
        }
    }
    out.push(&inner[start..]);
    out
}

/// px / fr / % / auto 단일 값 파싱 (minmax 제외). fr/%/auto 는 size 미결정.
/// (GridLayout.utils.ts parseSingleTrackValue 동일)
fn parse_single_track_value(value: &str, container_size: f32) -> GridTrack {
    let v = value.trim();
    if let Some(px) = track_function_px(v, container_size) {
        let mut t = GridTrack::new(TrackUnit::Px);
        t.size = px;
        return t;
    }
    if let Some(fr_str) = v.strip_suffix("fr") {
        let mut t = GridTrack::new(TrackUnit::Fr);
        // GridLayout.utils.ts 는 `parseFloat(v) || 1` — 0/파싱실패 모두 1 로 폴백.
        let parsed = fr_str.trim().parse::<f32>().unwrap_or(0.0);
        t.fr_value = if parsed == 0.0 { 1.0 } else { parsed };
        t
    } else if let Some(px_str) = v.strip_suffix("px") {
        let mut t = GridTrack::new(TrackUnit::Px);
        t.size = px_str.trim().parse::<f32>().unwrap_or(0.0);
        t
    } else if let Some(pct_str) = v.strip_suffix('%') {
        let mut t = GridTrack::new(TrackUnit::Percent);
        // % 크기는 resolve 단계에서 containerSize 기반 계산. fr_value 에 퍼센트 보관.
        t.fr_value = pct_str.trim().parse::<f32>().unwrap_or(0.0);
        t
    } else if v == "auto" {
        GridTrack::new(TrackUnit::Auto)
    } else {
        // 알 수 없는 값 → auto (GridLayout.utils.ts 폴백 동일)
        GridTrack::new(TrackUnit::Auto)
    }
}

/// `minmax(min, max)` 파싱. max 가 fr 이면 음수(-fr) 로 저장하여 resolve 에서 fr 풀 참여.
/// (GridLayout.utils.ts parseMinmax 동일)
///
/// `%` 는 **파싱 시점에** container 기준으로 풀어 px 로 저장한다 — `resolve_grid_tracks` 가
/// 쓰는 것과 같은 container 값이라 결과가 같고, minmax 는 min/max 두 슬롯이 하나의
/// `GridTrack` 에 들어가 `%` 를 미해결로 들고 갈 자리가 없다. 종전엔 `%` max 가
/// `-1`(=1fr) 로 떨어져 `minmax(auto,10%)` 가 여유를 전부 먹었다 (실측 DOM 30 / 엔진 200).
///
/// content 키워드(`auto`/`min-content`/`max-content`)는 여기 오기 전에 `tree.rs` 가
/// 측정값으로 해소한다. 여기 남는 것은 그 해소가 없는 경로(`parse_tracks` 직접 호출)뿐이라
/// 종전 폴백(min→0 / max→1fr)을 유지한다.
fn parse_minmax(expr: &str, container_size: f32) -> GridTrack {
    let open = expr.find('(').map(|i| i + 1).unwrap_or(0);
    let close = expr.rfind(')').unwrap_or(expr.len());
    let inner = if open <= close { &expr[open..close] } else { "" };
    let mut parts = split_track_args(inner).into_iter();
    let min_str = parts.next().unwrap_or("0px").trim();
    let max_str = parts.next().unwrap_or("1fr").trim();

    // min: px/% 만 실값, 컨텐츠 기반(auto/min-content/max-content)은 0 폴백. (A CSS function —
    //  `min()` · `calc()` … — resolves against the container, as `%` does.)
    let min_val = if let Some(px) = track_function_px(min_str, container_size) {
        px
    } else if let Some(px) = min_str.strip_suffix("px") {
        px.trim().parse::<f32>().unwrap_or(0.0)
    } else if let Some(pct) = min_str.strip_suffix('%') {
        pct.trim().parse::<f32>().unwrap_or(0.0) / 100.0 * container_size
    } else {
        0.0
    };

    // max: fr → 음수(-fr), px/% → 양수, auto/max-content → -1 (1fr 동작).
    let max_val = if let Some(px) = track_function_px(max_str, container_size) {
        px
    } else if let Some(fr) = max_str.strip_suffix("fr") {
        -(fr.trim().parse::<f32>().unwrap_or(1.0))
    } else if let Some(px) = max_str.strip_suffix("px") {
        px.trim().parse::<f32>().unwrap_or(0.0)
    } else if let Some(pct) = max_str.strip_suffix('%') {
        pct.trim().parse::<f32>().unwrap_or(0.0) / 100.0 * container_size
    } else {
        -1.0
    };

    let mut t = GridTrack::new(TrackUnit::Minmax);
    t.min = min_val;
    t.max = max_val;
    t
}

// ─── repeat() 전개 ─────────────────────────────────────────────────────

/// auto-fill / auto-fit 반복 수 (CSS-GRID-1 §7.2.3.2, upstream 대조 ⑥ — Taffy #946).
///
/// 각 트랙은 **max 가 definite 면 max, 아니면 min** 으로 센다 (`minmax(100px, 1fr)` → 100 ·
/// `minmax(auto, 200px)` → 200 · `25%` → 컨테이너 기준 px). 반복 수 = floor((컨테이너 + gap) /
/// (패턴 합 + 패턴 길이 × gap)), 하한 1. 패턴에 definite 크기가 없거나 컨테이너가 미결정이면 1
/// (auto-repeat 문법상 definite 트랙이 하나는 있어야 한다). 종전엔 min px 만 합산해
/// `minmax(auto, 200px)` · `25%` 가 1 반복이었다 (Chrome G1b b.x 200 / 엔진 0,20).
fn auto_repeat_count(
    pattern_tracks: &[GridTrack],
    container_size: f32,
    gap: f32,
    outside_tracks: &[GridTrack],
) -> usize {
    if container_size <= 0.0 || pattern_tracks.is_empty() {
        return 1;
    }
    let pattern_size: f32 = pattern_tracks.iter().map(|t| repeat_count_size(t, container_size)).sum();
    if pattern_size <= 0.0 {
        return 1;
    }
    // 반복 밖의 명시 트랙 (+ 그 gutter) 은 먼저 공간을 차지한다 — `50px repeat(auto-fill, 100px) 50px`
    // w400 → (400 − 100 − gap·2) 에서 센다 (Chrome e.w 50 = 3 반복 / 컨테이너 전체로 세면 4).
    let outside: f32 = outside_tracks.iter().map(|t| repeat_count_size(t, container_size)).sum::<f32>()
        + gap * outside_tracks.len() as f32;
    let effective_gap = gap * pattern_tracks.len() as f32;
    let n = ((container_size - outside + gap) / (pattern_size + effective_gap)).floor();
    (n.max(1.0)) as usize
}

/// §7.2.3.2 반복 수 계산에서 트랙 하나가 차지하는 크기 — max 가 definite 면 max (min 으로 floor),
/// 아니면 min, 둘 다 아니면 0.
fn repeat_count_size(track: &GridTrack, container_size: f32) -> f32 {
    match track.unit {
        TrackUnit::Px => track.size.max(0.0),
        TrackUnit::Percent => (track.fr_value / 100.0 * container_size).max(0.0),
        // max ≥ 0 = px/% 로 확정된 max, 음수 = fr / auto → min 으로.
        TrackUnit::Minmax => {
            if track.max >= 0.0 {
                track.max.max(track.min)
            } else {
                track.min
            }
        }
        _ => 0.0,
    }
}

/// auto-repeat 범위 — 펼친 토큰 목록에서 `[start, start + len)` 이 auto-fill/auto-fit 트랙.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct AutoRepeatRange {
    pub start: usize,
    pub len: usize,
    pub is_auto_fit: bool,
}

/// 토큰 목록의 auto-fill / auto-fit `repeat()` 을 **컨테이너 크기로** 토큰 수준에서 펼친다
/// (`expand_repeat_tokens` 는 정수 반복만 펼치고 이것들은 남긴다). tree.rs 의 트랙 sizing 은
/// 토큰 하나 = 트랙 하나라 펼쳐야 명시 트랙 수·기여·stretch 가 자리를 찾는다. 반환 범위는
/// auto-fit collapse (빈 트랙 제거) 의 후보 구간 — 하나의 auto-repeat 만 허용된다 (CSS 문법).
pub(crate) fn expand_auto_repeat_tokens(
    tokens: &[String],
    container_size: f32,
    gap: f32,
) -> (Vec<String>, Option<AutoRepeatRange>) {
    let mut out: Vec<String> = Vec::with_capacity(tokens.len());
    let mut range: Option<AutoRepeatRange> = None;
    let parse_track = |token: &str| {
        if token.starts_with("minmax(") {
            parse_minmax(token, container_size)
        } else {
            parse_single_track_value(token, container_size)
        }
    };
    let outside_tracks: Vec<GridTrack> = tokens
        .iter()
        .filter(|t| !t.starts_with("repeat("))
        .map(|t| parse_track(t))
        .collect();
    for tok in tokens {
        let Some(inner) = tok.strip_prefix("repeat(").and_then(|rest| rest.strip_suffix(')')) else {
            out.push(tok.clone());
            continue;
        };
        let Some(comma) = inner.find(',') else {
            out.push(tok.clone());
            continue;
        };
        let count_str = inner[..comma].trim();
        if count_str != "auto-fill" && count_str != "auto-fit" {
            out.push(tok.clone());
            continue;
        }
        let pattern = tokenize_template(inner[comma + 1..].trim());
        if pattern.is_empty() || range.is_some() {
            out.push(tok.clone());
            continue;
        }
        let pattern_tracks: Vec<GridTrack> = pattern.iter().map(|t| parse_track(t)).collect();
        let count = auto_repeat_count(&pattern_tracks, container_size, gap, &outside_tracks);
        let start = out.len();
        for _ in 0..count {
            out.extend(pattern.iter().cloned());
        }
        range = Some(AutoRepeatRange { start, len: count * pattern.len(), is_auto_fit: count_str == "auto-fit" });
    }
    (out, range)
}

/// `repeat(count | auto-fill | auto-fit, track-list)` 를 트랙 배열로 전개.
/// auto-fill/auto-fit 은 컨테이너 크기 기반으로 반복 횟수를 산출한다.
/// 반환: (전개된 트랙, is_auto_fit)
/// (GridLayout.utils.ts expandRepeat 동일)
fn expand_repeat(
    expr: &str,
    container_size: f32,
    gap: f32,
    outside_tracks: &[GridTrack],
) -> (Vec<GridTrack>, bool) {
    let open = expr.find('(').map(|i| i + 1).unwrap_or(0);
    let close = expr.rfind(')').unwrap_or(expr.len());
    let inner = if open <= close { &expr[open..close] } else { "" };

    // 최상위 첫 콤마로 count 와 track-list 분리 (괄호 depth 고려).
    let mut depth: i32 = 0;
    let mut first_comma: isize = -1;
    for (i, ch) in inner.char_indices() {
        match ch {
            '(' => depth += 1,
            ')' => depth -= 1,
            ',' if depth == 0 => {
                first_comma = i as isize;
                break;
            }
            _ => {}
        }
    }
    if first_comma < 0 {
        return (Vec::new(), false);
    }

    let fc = first_comma as usize;
    let count_str = inner[..fc].trim();
    let track_list_str = inner[fc + 1..].trim();

    // 반복 패턴 트랙 파싱.
    let pattern_tokens = tokenize_template(track_list_str);
    let pattern_tracks: Vec<GridTrack> = pattern_tokens
        .iter()
        .map(|token| {
            if token.starts_with("minmax(") {
                parse_minmax(token, container_size)
            } else {
                parse_single_track_value(token, container_size)
            }
        })
        .collect();

    let mut is_auto_fit = false;
    let repeat_count: usize;

    if count_str == "auto-fill" || count_str == "auto-fit" {
        is_auto_fit = count_str == "auto-fit";
        repeat_count = auto_repeat_count(&pattern_tracks, container_size, gap, outside_tracks);
    } else {
        repeat_count = count_str.parse::<usize>().unwrap_or(1).max(1);
    }

    let mut tracks: Vec<GridTrack> = Vec::with_capacity(repeat_count * pattern_tracks.len());
    for _ in 0..repeat_count {
        for track in &pattern_tracks {
            tracks.push(track.clone());
        }
    }

    (tracks, is_auto_fit)
}

// ─── 트랙 크기 해결 (§7 track sizing 근사) ──────────────────────────────

/// 파싱된 트랙 배열의 size 를 확정. fixed(px/%) 합산 → 남은 공간을 fr/auto/minmax(fr) 분배.
/// (GridLayout.utils.ts resolveGridTracks 동일 — auto=1fr 근사, intrinsic 미측정)
fn resolve_grid_tracks(tracks: &mut [GridTrack], container_size: f32, gap: f32) {
    if tracks.is_empty() {
        return;
    }

    let total_gap = gap * (tracks.len() as f32 - 1.0);
    let mut fr_total = 0.0f32;

    // 1단계: base size 확정 (% 해결 포함) + fr 총량 집계.
    for track in tracks.iter_mut() {
        match track.unit {
            TrackUnit::Px => {} // size 이미 확정
            TrackUnit::Percent => {
                track.size = (track.fr_value / 100.0) * container_size;
            }
            TrackUnit::Fr => {
                fr_total += track.fr_value; // fr_value 는 파싱 시 ≥1 보장
                track.size = UNRESOLVED;
            }
            TrackUnit::Auto => {
                fr_total += 1.0; // auto = 1fr 근사
                track.size = UNRESOLVED;
            }
            TrackUnit::Minmax => {
                track.size = track.min; // base size = min
                if track.max < 0.0 {
                    fr_total += track.max.abs();
                }
            }
        }
    }

    // 1.5단계: §12.6 Maximize Tracks — base 를 growth limit 까지 키운다.
    maximize_tracks(tracks, container_size, total_gap);

    // 2단계: §12.7.1 "Find the Size of an fr" — freeze-restart.
    //
    // flexible 풀 = fr / auto(1fr 근사) / minmax(_, fr). hf = leftover ÷ Σ(unfrozen
    // factor, 하한 1 — §12.7.1 "Σ < 1 이면 1 로 본다"), candidate = hf × factor.
    // candidate 가 base 를 밑도는 트랙은 **base 로 freeze 하고 재시작** — 그 base 는
    // leftover 에서 빠진다. 종전 "min 보장 + share 가산"(min + fr_size·fr) 근사는
    // base 를 남은 공간 계산에 이중 반영해 트랙 합이 컨테이너를 넘거나(§12.6 fixture
    // 의 합-초과 회귀와 동형), base 가 없는 fr 을 균등 분배로만 풀어 §12.7.1 의
    // freeze 결과(`1fr 1fr`/120 · 기여 90/30 → 90/30, 균등이면 60/60)와 어긋났다
    // (ADR-170 군집 D). 단독 fr 의 base 는 tree.rs 가 `minmax({기여}px, fr)` 로
    // 공급한다 (§7.2.4 — fr = minmax(auto, fr)).
    let _ = fr_total;
    let is_flex = |t: &GridTrack| -> Option<(f32, f32)> {
        // (factor, base)
        match t.unit {
            TrackUnit::Fr => Some((t.fr_value, 0.0)),
            TrackUnit::Auto => Some((1.0, 0.0)),
            TrackUnit::Minmax if t.max < 0.0 => Some((t.max.abs(), t.min)),
            _ => None,
        }
    };
    let non_flex_used: f32 = tracks
        .iter()
        .filter(|t| is_flex(t).is_none())
        .map(|t| t.size)
        .sum();
    let flex_info: Vec<Option<(f32, f32)>> = tracks.iter().map(&is_flex).collect();
    if flex_info.iter().all(|f| f.is_none()) {
        return;
    }
    let mut frozen: Vec<Option<f32>> = vec![None; tracks.len()];
    loop {
        let frozen_sum: f32 = frozen.iter().flatten().sum();
        let leftover =
            (container_size - total_gap - non_flex_used - frozen_sum).max(0.0);
        let factors: f32 = flex_info
            .iter()
            .enumerate()
            .filter_map(|(i, f)| {
                if frozen[i].is_none() {
                    f.map(|(factor, _)| factor)
                } else {
                    None
                }
            })
            .sum();
        if factors <= 0.0 {
            // 전부 freeze — base 를 그대로 확정.
            for (i, f) in flex_info.iter().enumerate() {
                if f.is_some() {
                    if let Some(b) = frozen[i] {
                        tracks[i].size = b;
                    }
                }
            }
            break;
        }
        let hf = leftover / factors.max(1.0);
        let mut violated = false;
        for (i, f) in flex_info.iter().enumerate() {
            let Some((factor, base)) = *f else { continue };
            if frozen[i].is_some() {
                continue;
            }
            if hf * factor < base - 0.01 {
                frozen[i] = Some(base);
                violated = true;
            }
        }
        if violated {
            continue;
        }
        for (i, f) in flex_info.iter().enumerate() {
            let Some((factor, base)) = *f else { continue };
            tracks[i].size = match frozen[i] {
                Some(b) => b,
                None => base.max(hf * factor),
            };
        }
        break;
    }
}

/// CSS-GRID-1 §12.6 "Maximize Tracks" — 남는 공간으로 base size 를 growth limit 까지 키운다.
///
/// 대상은 **definite growth limit** 를 가진 트랙, 즉 `minmax(_, px)` 뿐이다. `fr`/`auto` 는
/// growth limit 가 유한하지 않아 §12.7 소관이며, 여기서 함께 키우면 fr 분배와 이중 적용된다.
/// px/% 트랙은 base == limit 이라 성장 여지가 없다.
///
/// 분배는 **균등**이고, 상한에 닿은 트랙은 freeze 한 뒤 남은 여유를 나머지에 재분배한다
/// (실측: `minmax(0,200) minmax(0,50)` / 300 → 200·50 — 두 번째가 50 에서 멈추고 남은 몫이
/// 첫 번째로, 거기서도 상한 200 에 걸려 50 은 미분배로 남는다).
///
/// **content-distribution 과 무관하게 항상 돈다** — `justify-content:start` 여도 트랙은
/// 상한까지 자란다(실측 `minmax(50,80) 100px` → 80·100 후 좌측 정렬). auto 트랙 stretch
/// (§12.8, tree.rs `stretch_auto_tracks`)가 `normal`/`stretch` 에서만 도는 것과 다르다.
fn maximize_tracks(tracks: &mut [GridTrack], container_size: f32, total_gap: f32) {
    /// f32 누산 오차로 무한 루프가 되지 않게 하는 하한.
    const FREE_EPS: f32 = 0.01;

    let base_sum: f32 = tracks.iter().map(|t| t.size).sum();
    let mut free = container_size - base_sum - total_gap;
    if free <= FREE_EPS {
        return;
    }

    let mut unfrozen: Vec<usize> = tracks
        .iter()
        .enumerate()
        .filter(|(_, t)| t.unit == TrackUnit::Minmax && t.max >= 0.0 && t.max > t.size)
        .map(|(i, _)| i)
        .collect();

    while free > FREE_EPS && !unfrozen.is_empty() {
        let share = free / unfrozen.len() as f32;
        let mut froze_any = false;
        let mut next = Vec::with_capacity(unfrozen.len());
        for &i in &unfrozen {
            let room = tracks[i].max - tracks[i].size;
            if room <= share {
                tracks[i].size = tracks[i].max; // 상한 도달 → freeze
                free -= room;
                froze_any = true;
            } else {
                tracks[i].size += share;
                free -= share;
                next.push(i);
            }
        }
        unfrozen = next;
        if !froze_any {
            break; // 전원이 share 를 흡수 → free 소진
        }
    }
}

// ─── 공개 API: track 파싱 ───────────────────────────────────────────────

/// CSS grid-template 문자열을 해결된 트랙 크기(px) 배열로 파싱.
/// repeat()/minmax()/px/fr/%/auto 지원. (grid_layout.rs parse_tracks 승계 + 확장)
///
/// # Arguments
/// * `template` — CSS grid template (예: "repeat(auto-fill, minmax(200px, 1fr))")
/// * `available` — 축 가용 공간 (px)
/// * `gap` — 트랙 간 gap (px)
#[wasm_bindgen]
pub fn parse_tracks(template: &str, available: f32, gap: f32) -> Box<[f32]> {
    let trimmed = template.trim();
    if trimmed.is_empty() {
        return Vec::new().into_boxed_slice();
    }

    let mut tracks = parse_template_to_tracks(trimmed, available, gap);
    resolve_grid_tracks(&mut tracks, available, gap);

    tracks
        .iter()
        .map(|t| t.size)
        .collect::<Vec<f32>>()
        .into_boxed_slice()
}

/// 내부: 문자열 → 미해결 GridTrack 배열 (repeat 전개 포함, resolve 전).
fn parse_template_to_tracks(template: &str, container_size: f32, gap: f32) -> Vec<GridTrack> {
    let tokens = tokenize_template(template.trim());
    let mut tracks: Vec<GridTrack> = Vec::new();
    // auto-repeat 반복 수는 반복 밖 트랙이 먼저 차지한 공간을 뺀다 (§7.2.3.2).
    let outside_tracks: Vec<GridTrack> = tokens
        .iter()
        .filter(|t| !t.starts_with("repeat("))
        .map(|token| {
            if token.starts_with("minmax(") {
                parse_minmax(token, container_size)
            } else {
                parse_single_track_value(token, container_size)
            }
        })
        .collect();

    for token in &tokens {
        if token.starts_with("repeat(") {
            let (expanded, _is_auto_fit) = expand_repeat(token, container_size, gap, &outside_tracks);
            tracks.extend(expanded);
        } else if token.starts_with("minmax(") {
            tracks.push(parse_minmax(token, container_size));
        } else {
            tracks.push(parse_single_track_value(token, container_size));
        }
    }

    tracks
}

// ─── named grid-template-areas ──────────────────────────────────────────

/// 이름 영역 → grid line 범위. (rowStart, rowEnd, colStart, colEnd) 1-based.
#[derive(Clone, Copy, Debug)]
struct AreaRect {
    row_start: i32,
    row_end: i32,
    col_start: i32,
    col_end: i32,
}

/// grid-template-areas 문자열을 이름→영역 맵으로 파싱.
/// 입력: `"header header" "sidebar main" "footer footer"`
/// (GridLayout.utils.ts parseGridTemplateAreas 동일 — 인접 셀 병합)
fn parse_template_areas(template: &str) -> Vec<(String, AreaRect)> {
    let mut areas: Vec<(String, AreaRect)> = Vec::new();
    // `"..."` 로 감싼 각 행 추출.
    let mut row_index = 0i32;
    let mut in_quote = false;
    let mut row_buf = String::new();

    let mut rows: Vec<String> = Vec::new();
    for ch in template.chars() {
        if ch == '"' {
            if in_quote {
                rows.push(std::mem::take(&mut row_buf));
                in_quote = false;
            } else {
                in_quote = true;
            }
        } else if in_quote {
            row_buf.push(ch);
        }
    }

    for row in &rows {
        let cells: Vec<&str> = row.split_whitespace().collect();
        for (col_index, cell_name) in cells.iter().enumerate() {
            if *cell_name == "." {
                continue;
            }
            let ci = col_index as i32;
            // 기존 영역이면 end 확장 (병합), 아니면 신규.
            if let Some(entry) = areas.iter_mut().find(|(n, _)| n == cell_name) {
                entry.1.row_end = entry.1.row_end.max(row_index + 2);
                entry.1.col_end = entry.1.col_end.max(ci + 2);
            } else {
                areas.push((
                    cell_name.to_string(),
                    AreaRect {
                        row_start: row_index + 1,
                        row_end: row_index + 2,
                        col_start: ci + 1,
                        col_end: ci + 2,
                    },
                ));
            }
        }
        row_index += 1;
    }

    areas
}

// ─── gridColumn / gridRow line 파싱 → parse_axis_placement (place_children 앞에 정의) ───
// (구 parse_grid_line 은 E13/ADR-156 Phase 3 에서 제거 — 위치 명시 여부와 span 을 분리하는
//  parse_axis_placement 로 대체해 occupancy 커서가 span 점유를 반영한다.)

// ─── cell 배치 ─────────────────────────────────────────────────────────

/// row-major auto-placement 로 자식 셀 위치/크기 계산.
/// (grid_layout.rs calculate_cell_positions 승계 — gridArea/gridColumn/Row 배치는
///  별도 grid_place_children 로 확장)
///
/// # Returns
/// Float32Array: [x, y, w, h, ...] 자식당 4값
#[wasm_bindgen]
pub fn calculate_cell_positions(
    tracks_x: &[f32],
    tracks_y: &[f32],
    col_gap: f32,
    row_gap: f32,
    child_count: u32,
) -> Box<[f32]> {
    let cols = tracks_x.len().max(1);
    let child_count = child_count as usize;
    if child_count == 0 {
        return Vec::new().into_boxed_slice();
    }

    // 열 x 위치 누적.
    let mut col_x = Vec::with_capacity(cols);
    let mut x_acc = 0.0f32;
    for (i, &w) in tracks_x.iter().enumerate() {
        col_x.push(x_acc);
        x_acc += w;
        if i < cols - 1 {
            x_acc += col_gap;
        }
    }

    // 행 y 위치 누적.
    let rows = tracks_y.len().max(1);
    let mut row_y = Vec::with_capacity(rows);
    let mut y_acc = 0.0f32;
    for (i, &h) in tracks_y.iter().enumerate() {
        row_y.push(y_acc);
        y_acc += h;
        if i < rows - 1 {
            y_acc += row_gap;
        }
    }

    let mut result = Vec::with_capacity(child_count * 4);
    for i in 0..child_count {
        let col = i % cols;
        let row = i / cols;
        let x = if col < col_x.len() { col_x[col] } else { 0.0 };
        let y = if row < row_y.len() { row_y[row] } else { 0.0 };
        let w = if col < tracks_x.len() {
            tracks_x[col]
        } else if !tracks_x.is_empty() {
            tracks_x[0]
        } else {
            100.0
        };
        let h = if row < tracks_y.len() {
            tracks_y[row]
        } else if !tracks_y.is_empty() {
            tracks_y[0]
        } else {
            100.0
        };
        result.push(x);
        result.push(y);
        result.push(w);
        result.push(h);
    }

    result.into_boxed_slice()
}

/// span/gridArea 를 반영한 단일 자식 셀 bounds 계산 (내부).
/// (GridLayout.utils.ts calculateGridCellBounds 동일)
#[allow(clippy::too_many_arguments)]
fn cell_bounds_for_child(
    col_start: i32,
    col_end: i32,
    row_start: i32,
    row_end: i32,
    tracks_x: &[f32],
    tracks_y: &[f32],
    col_gap: f32,
    row_gap: f32,
) -> (f32, f32, f32, f32) {
    // x: colStart 이전 트랙 + gap 누적.
    let mut x = 0.0f32;
    for i in 0..(col_start - 1).max(0) {
        let idx = i as usize;
        x += tracks_x.get(idx).copied().unwrap_or(0.0);
        if i < col_start - 1 {
            x += col_gap;
        }
    }

    let mut y = 0.0f32;
    for i in 0..(row_start - 1).max(0) {
        let idx = i as usize;
        y += tracks_y.get(idx).copied().unwrap_or(0.0);
        if i < row_start - 1 {
            y += row_gap;
        }
    }

    // width: colStart..colEnd 트랙 + 내부 gap 누적.
    let mut width = 0.0f32;
    for i in (col_start - 1).max(0)..(col_end - 1).max(0) {
        let idx = i as usize;
        width += tracks_x.get(idx).copied().unwrap_or(0.0);
        if i < col_end - 2 {
            width += col_gap;
        }
    }

    let mut height = 0.0f32;
    for i in (row_start - 1).max(0)..(row_end - 1).max(0) {
        let idx = i as usize;
        height += tracks_y.get(idx).copied().unwrap_or(0.0);
        if i < row_end - 2 {
            height += row_gap;
        }
    }

    // 트랙 부재 폴백 (종전 100 / 첫 트랙) 없음 — 셀이 가리키는 트랙은 `grid_layout` 의 암묵
    // 트랙 생성이 항상 먼저 만든다 (ADR-206 ④). 0 폭 트랙은 그대로 0 이다.
    (x, y, width, height)
}

/// 자식 배치 명세 (내부 계산용 입력).
#[derive(Clone, Debug, Default)]
struct ChildPlacement {
    /// gridArea 이름 (있으면 named area 조회). 빈 문자열이면 미사용.
    area_name: String,
    /// 숫자 gridArea "r/c/r/c" 또는 gridColumn/gridRow. 빈 문자열이면 auto-placement.
    grid_column: String,
    grid_row: String,
}

/// gridColumn/gridRow 한 축 문자열 → `(명시 start line, span)`. `None` = auto 위치.
///
/// E13(ADR-156 Phase 3): 기존 `parse_grid_line` 은 `(start, end)` 를 주되 auto 위치를
/// child_index 로 강제해 **span 을 점유로 반영하지 못했다** (span 2 뒤 자식이 옆에 겹침).
/// 본 헬퍼는 위치 명시 여부와 span 을 분리해, occupancy 커서가 점유 셀을 스킵하게 한다.
/// - `""` / `"auto"` → `(None, 1)`
/// - `"2"` → `(Some(2), 1)`
/// - `"1 / 3"` → `(Some(1), 2)`  (end-start=span)
/// - `"span 2"` → `(None, 2)`
/// - `"1 / span 2"` → `(Some(1), 2)`
/// - `"span 2 / 4"` → `(Some(2), 2)`  (end 고정 → start=end-span)
///
/// **라인 정규화 (ADR-206 Phase 2)**: 음수 라인은 명시 grid 끝에서 센다 (`-1` = 마지막 명시
/// 라인 = `explicit + 1`, CSS-GRID-1 §8.3), `0` 은 무효 → auto. 정수는 ±[`MAX_GRID_LINE`] 으로
/// clamp 한다 (Chrome 파싱 규칙). 결과 start 가 1 앞이면 1 로 당기고 span 을 그만큼 줄인다 —
/// 명시 grid 앞쪽 암묵 트랙(음수 방향 확장) 은 scope 밖이다.
fn parse_axis_placement(value: &str, explicit_count: i32) -> (Option<i32>, i32) {
    let v = value.trim();
    if v.is_empty() || v.eq_ignore_ascii_case("auto") {
        return (None, 1);
    }
    let span_of = |s: &str| {
        s.trim_start_matches("span")
            .trim()
            .parse::<i32>()
            .unwrap_or(1)
            .clamp(1, MAX_GRID_LINE)
    };
    // 정수 라인 → 정규화된 1-based 라인. 0 / 파싱 실패 → None (auto).
    let line_of = |s: &str| -> Option<i32> {
        let n = s.parse::<i32>().ok()?.clamp(-MAX_GRID_LINE, MAX_GRID_LINE);
        if n == 0 {
            None
        } else if n < 0 {
            Some((explicit_count.max(0) + 2 + n).max(1))
        } else {
            Some(n)
        }
    };
    let (start, span) = if let Some(slash) = v.find('/') {
        let a = v[..slash].trim();
        let b = v[slash + 1..].trim();
        let a_span = a.starts_with("span");
        let b_span = b.starts_with("span");
        match (a_span, b_span) {
            // "span N / end" → end 고정, start=end-N
            (true, false) => {
                let span = span_of(a);
                (line_of(b).map(|e| e - span), span)
            }
            // "start / span N"
            (false, true) => (line_of(a), span_of(b)),
            // "span N / span M" → 위치 auto, span=첫째
            (true, true) => (None, span_of(a)),
            // "start / end" 숫자
            (false, false) => match (line_of(a), line_of(b)) {
                (Some(s), Some(e)) => (Some(s), (e - s).max(1)),
                (Some(s), None) => (Some(s), 1),
                // end 만 명시 → span 1 이 end 에서 끝난다 (`auto / 3` = 라인 2..3).
                (None, Some(e)) => (Some(e - 1), 1),
                _ => (None, 1),
            },
        }
    } else if v.starts_with("span") {
        (None, span_of(v))
    } else {
        (line_of(v), 1)
    };
    match start {
        // start 가 1 앞이면 1 로 당기고 그만큼 span 을 줄인다 (end 라인 보존).
        Some(s) if s < 1 => (Some(1), (span + s - 1).max(1)),
        Some(s) => (Some(s), span.min(MAX_GRID_LINE + 1 - s).max(1)),
        None => (None, span),
    }
}

/// span 블록이 (row0,col0) 에서 점유 없이 `cols` 한계 안에 들어가는가.
///
/// `cols` 는 **자동 배치 축의 암묵 트랙 수**다 (`implicit_minor_count`). 명시 배치 축에는
/// 한계가 없다 — 호출부가 `i32::MAX` 를 넘긴다 (ADR-206 ②: 종전엔 명시 `span 3` 이 2열
/// 한계에 걸려 10,000 반복 뒤 실패 위치 (행 10,001) 에 배치됐다 — Taffy #1036 · #1037).
fn block_fits(occ: &HashSet<(i32, i32)>, r0: i32, c0: i32, rs: i32, cs: i32, cols: i32) -> bool {
    if c0 < 1 || c0.saturating_add(cs - 1) > cols {
        return false;
    }
    for r in r0..r0 + rs {
        for c in c0..c0 + cs {
            if occ.contains(&(r, c)) {
                return false;
            }
        }
    }
    true
}

fn mark_block(occ: &mut HashSet<(i32, i32)>, r0: i32, c0: i32, rs: i32, cs: i32) {
    for r in r0..r0 + rs {
        for c in c0..c0 + cs {
            occ.insert((r, c));
        }
    }
}

/// 고정 행 r 에서 span 이 들어가는 첫 free 열 (row-flow definite-row 아이템용, §8.5 step 2).
/// 열 한계 없음 — 자리가 없으면 암묵 열이 생긴다.
fn first_free_col(occ: &HashSet<(i32, i32)>, r: i32, rs: i32, cs: i32) -> i32 {
    let mut c = 1;
    while !block_fits(occ, r, c, rs, cs, i32::MAX) && c < MAX_GRID_LINE {
        c += 1;
    }
    c
}

/// 고정 열 c 에서 span 이 들어가는 첫 free 행 (col-flow definite-column 아이템용).
fn first_free_row(occ: &HashSet<(i32, i32)>, c: i32, rs: i32, cs: i32) -> i32 {
    let mut r = 1;
    while !block_fits(occ, r, c, rs, cs, i32::MAX) && r < MAX_GRID_LINE {
        r += 1;
    }
    r
}

/// 자식 placement 의도 — (열 명시 start, 열 span, 행 명시 start, 행 span). None=해당 축 auto.
struct PlacementIntent {
    col_start: Option<i32>,
    col_span: i32,
    row_start: Option<i32>,
    row_span: i32,
}

/// ChildPlacement 문자열 → PlacementIntent (area 이름 / 숫자 gridArea / gridColumn·Row).
/// `explicit_cols` / `explicit_rows` 는 음수 라인 정규화 기준 (명시 트랙 수).
fn resolve_placement_intent(
    p: &ChildPlacement,
    areas: &[(String, AreaRect)],
    explicit_cols: i32,
    explicit_rows: i32,
) -> PlacementIntent {
    if !p.area_name.is_empty() {
        if let Some((_, rect)) = areas.iter().find(|(n, _)| n == &p.area_name) {
            return PlacementIntent {
                col_start: Some(rect.col_start),
                col_span: (rect.col_end - rect.col_start).max(1),
                row_start: Some(rect.row_start),
                row_span: (rect.row_end - rect.row_start).max(1),
            };
        }
    } else if p.grid_column.matches('/').count() == 3 {
        // 숫자 gridArea shorthand "r / c / r / c".
        let parts: Vec<&str> = p.grid_column.split('/').map(|s| s.trim()).collect();
        let rs: i32 = parts[0].parse().unwrap_or(1);
        let cs: i32 = parts[1].parse().unwrap_or(1);
        let re: i32 = parts[2].parse().unwrap_or(rs + 1);
        let ce: i32 = parts[3].parse().unwrap_or(cs + 1);
        return PlacementIntent {
            col_start: Some(cs),
            col_span: (ce - cs).max(1),
            row_start: Some(rs),
            row_span: (re - rs).max(1),
        };
    }
    let (col_start, col_span) = parse_axis_placement(&p.grid_column, explicit_cols);
    let (row_start, row_span) = parse_axis_placement(&p.grid_row, explicit_rows);
    PlacementIntent { col_start, col_span, row_start, row_span }
}

/// 자동 배치 축(minor)의 **암묵 트랙 수** (CSS-GRID-1 §7.6 · §8.5 step 1).
///
/// 명시 트랙 수 · 그 축에 명시 배치된 아이템의 end 라인 · 그 축이 auto 인 아이템의 span 중
/// 최댓값이다 — 커서 스캔은 이 폭 안에서 돌고, 이보다 큰 span 은 없으므로 스캔이 항상 끝난다.
/// (Chrome `GridPlacement` 의 minor-axis end-line 계산과 같은 규칙.)
fn implicit_minor_count(items: &[PlacementIntent], explicit: i32, minor_is_col: bool) -> i32 {
    let mut n = explicit.max(1);
    for it in items {
        let (start, span) = if minor_is_col {
            (it.col_start, it.col_span)
        } else {
            (it.row_start, it.row_span)
        };
        n = n.max(match start {
            Some(s) => s + span - 1,
            None => span,
        });
    }
    n.min(MAX_GRID_LINE)
}

/// intents + 해소된 셀 → 자식 bounds (child 순서).
fn bounds_for_cells(
    items: &[PlacementIntent],
    resolved: &[(i32, i32)],
    tracks_x: &[f32],
    tracks_y: &[f32],
    col_gap: f32,
    row_gap: f32,
) -> Vec<(f32, f32, f32, f32)> {
    items
        .iter()
        .zip(resolved)
        .map(|(it, &(r, c))| {
            cell_bounds_for_child(
                c,
                c + it.col_span,
                r,
                r + it.row_span,
                tracks_x,
                tracks_y,
                col_gap,
                row_gap,
            )
        })
        .collect()
}

/// 테스트 전용 — placements + 트랙으로 bounds 까지 한 번에 (구 `place_children` 계약 유지).
#[cfg(test)]
fn place_children(
    placements: &[ChildPlacement],
    tracks_x: &[f32],
    tracks_y: &[f32],
    col_gap: f32,
    row_gap: f32,
    areas: &[(String, AreaRect)],
    flow_column: bool,
) -> Vec<(f32, f32, f32, f32)> {
    let (ec, er) = (tracks_x.len() as i32, tracks_y.len() as i32);
    let items: Vec<PlacementIntent> = placements
        .iter()
        .map(|p| resolve_placement_intent(p, areas, ec, er))
        .collect();
    let resolved = resolve_cells_from_intents(&items, ec, er, flow_column);
    bounds_for_cells(&items, &resolved, tracks_x, tracks_y, col_gap, row_gap)
}

/// 자식 → 셀 `(row, col, row_span, col_span)` (0-based 트랙 인덱스). 트랙 sizing 진입점.
///
/// `grid_layout` 이 내부에서 하는 배치와 **같은 함수**를 쓴다 — 측정한 트랙과 배치된 트랙이
/// 갈리면 컨테이너 크기가 어긋난다. `cols` / `rows` 는 **명시** 트랙 수 (0 가능) — 암묵
/// 트랙은 결과의 `row + row_span` / `col + col_span` 최댓값으로 호출부가 만든다.
pub(crate) fn resolve_child_cells(
    placement_spec: &str,
    child_count: usize,
    template_areas: &str,
    cols: usize,
    rows: usize,
    flow_column: bool,
) -> Vec<(usize, usize, usize, usize)> {
    let areas = if template_areas.trim().is_empty() {
        Vec::new()
    } else {
        parse_template_areas(template_areas)
    };
    let placements = if placement_spec.trim().is_empty() {
        vec![ChildPlacement::default(); child_count]
    } else {
        parse_placements(placement_spec)
    };
    let items: Vec<PlacementIntent> = placements
        .iter()
        .map(|p| resolve_placement_intent(p, &areas, cols as i32, rows as i32))
        .collect();
    let resolved = resolve_cells_from_intents(&items, cols as i32, rows as i32, flow_column);
    items
        .iter()
        .zip(resolved)
        .map(|(it, (r, c))| {
            (
                (r - 1).max(0) as usize,
                (c - 1).max(0) as usize,
                it.row_span.max(1) as usize,
                it.col_span.max(1) as usize,
            )
        })
        .collect()
}

/// 자식 → 셀 (row, col) 해소 (CSS-GRID-1 §8.5). 1-based line 좌표.
///
/// **트랙 sizing 도 이 결과를 써야 한다** — 어느 자식이 어느 트랙에 있는지는 커서 규칙
/// (definite column 이 커서보다 왼쪽이면 다음 행으로 내려감)까지 포함해야 정해지고, 그
/// 판정은 여기에만 있다. tree.rs 가 `i / col_count` 로 근사하면 grid.rs 의 실제 배치와
/// 어긋나 **측정한 행과 배치된 행이 달라진다** (실측: definite-column 자식 2개가 CSS 는
/// 2행인데 근사는 1행 → 컨테이너 높이 400 vs 200).
///
/// `explicit_cols` / `explicit_rows` 는 명시 트랙 수. 자동 배치 축의 폭은
/// [`implicit_minor_count`] 로 넓힌다 — 명시 배치가 명시 grid 를 넘으면 그만큼 암묵 트랙이
/// 생기고 (ADR-206 ②), 그 자리는 이후 자동 배치도 쓴다.
fn resolve_cells_from_intents(
    items: &[PlacementIntent],
    explicit_cols: i32,
    explicit_rows: i32,
    flow_column: bool,
) -> Vec<(i32, i32)> {
    let cols = implicit_minor_count(items, explicit_cols, true);
    let rows = implicit_minor_count(items, explicit_rows, false);

    let mut occ: HashSet<(i32, i32)> = HashSet::new();
    let mut resolved: Vec<Option<(i32, i32)>> = vec![None; items.len()];

    // ── Phase 0: flow 고정축이 명시된 아이템 (CSS §8.5 step 1+2) ──
    //   row-flow: 명시 row → row band 첫 free 열 / col-flow: 명시 col → col band 첫 free 행.
    for (i, it) in items.iter().enumerate() {
        let pos = if !flow_column {
            it.row_start.map(|r| {
                let c = it
                    .col_start
                    .unwrap_or_else(|| first_free_col(&occ, r, it.row_span, it.col_span));
                (r, c)
            })
        } else {
            it.col_start.map(|c| {
                let r = it
                    .row_start
                    .unwrap_or_else(|| first_free_row(&occ, c, it.row_span, it.col_span));
                (r, c)
            })
        };
        if let Some((r, c)) = pos {
            mark_block(&mut occ, r, c, it.row_span, it.col_span);
            resolved[i] = Some((r, c));
        }
    }

    // ── Phase 1: 나머지 — 커서 sparse (CSS §8.5 step 4). flow 방향으로 major/minor 순회 ──
    let mut cur_row = 1i32;
    let mut cur_col = 1i32;
    for (i, it) in items.iter().enumerate() {
        if resolved[i].is_some() {
            continue;
        }
        let (r, c) = if !flow_column {
            place_auto_row_flow(&occ, it, cols, cur_row, cur_col)
        } else {
            place_auto_col_flow(&occ, it, rows, cur_row, cur_col)
        };
        mark_block(&mut occ, r, c, it.row_span, it.col_span);
        resolved[i] = Some((r, c));
        if !flow_column {
            cur_row = r;
            cur_col = c + it.col_span;
            if cur_col > cols {
                cur_row += 1;
                cur_col = 1;
            }
        } else {
            cur_col = c;
            cur_row = r + it.row_span;
            if cur_row > rows {
                cur_col += 1;
                cur_row = 1;
            }
        }
    }

    resolved.into_iter().map(|r| r.unwrap_or((1, 1))).collect()
}

/// row-flow(기본) fully-auto 아이템 배치 — 커서에서 row-major 스캔.
///
/// `cols` 는 암묵 열 수 (≥ 모든 auto 아이템의 span) 라 각 행에 후보가 있고, 점유는 유한하므로
/// 스캔은 [`MAX_GRID_LINE`] 안에서 끝난다 — 종전의 `+ 10_000` 실패-위치 반환은 없다.
fn place_auto_row_flow(
    occ: &HashSet<(i32, i32)>,
    it: &PlacementIntent,
    cols: i32,
    cur_row: i32,
    cur_col: i32,
) -> (i32, i32) {
    // definite-col-auto-row: 커서 row 부터 그 열에서 첫 free. 열 한계 없음 (명시 축).
    if let Some(c) = it.col_start {
        let mut r = cur_row;
        while !block_fits(occ, r, c, it.row_span, it.col_span, i32::MAX) && r < MAX_GRID_LINE {
            r += 1;
        }
        return (r, c);
    }
    let mut r = cur_row;
    while r <= MAX_GRID_LINE {
        let mut c = if r == cur_row { cur_col } else { 1 };
        while c + it.col_span - 1 <= cols {
            if block_fits(occ, r, c, it.row_span, it.col_span, cols) {
                return (r, c);
            }
            c += 1;
        }
        r += 1;
    }
    (MAX_GRID_LINE, 1)
}

/// col-flow(grid-auto-flow:column) fully-auto 아이템 배치 — 커서에서 column-major 스캔.
fn place_auto_col_flow(
    occ: &HashSet<(i32, i32)>,
    it: &PlacementIntent,
    rows: i32,
    cur_row: i32,
    cur_col: i32,
) -> (i32, i32) {
    // definite-row-auto-col: 커서 col 부터 그 행에서 첫 free. 열 한계 없음 (명시 축).
    if let Some(r) = it.row_start {
        let mut c = cur_col;
        while !block_fits(occ, r, c, it.row_span, it.col_span, i32::MAX) && c < MAX_GRID_LINE {
            c += 1;
        }
        return (r, c);
    }
    let mut c = cur_col;
    while c <= MAX_GRID_LINE {
        let mut r = if c == cur_col { cur_row } else { 1 };
        while r + it.row_span - 1 <= rows {
            if block_fits(occ, r, c, it.row_span, it.col_span, i32::MAX) {
                return (r, c);
            }
            r += 1;
        }
        c += 1;
    }
    (1, MAX_GRID_LINE)
}
// ─── 컨테이너 트랙 정렬 (E12) ───────────────────────────────────────────

/// justify-content / align-content 로 트랙셋을 컨테이너 안에서 정렬 (CSS-GRID-1 §10.4/§10.5).
///
/// 트랙 총합이 컨테이너보다 작을 때(전부 고정 트랙)만 free space 가 생긴다 — fr/auto 트랙은
/// 컨테이너를 채우므로 free≈0 → 오프셋 없음. `(start_offset, extra_gap)` 반환: start_offset 은
/// 트랙셋 전체 이동, extra_gap 은 트랙 사이 추가 간격(space-*). flex `align_content_offsets` 대칭.
///
/// 확정 축에서 트랙이 넘치면 (free < 0) `center` · `end` 는 그대로 음수로 옮긴다 — CSS 의 기본은
/// unsafe 정렬이라 양쪽 (또는 시작 쪽) 으로 넘친다 (폭 60 안 144 트랙 center → −42). `space-*` 의
/// 넘침 폴백은 safe 라 시작에 붙는다.
fn track_distribution(mode: &str, free: f32, n: usize, definite: bool) -> (f32, f32) {
    if n == 0 {
        return (0.0, 0.0);
    }
    if free < -0.5 && definite {
        return match mode.trim() {
            "center" => (free / 2.0, 0.0),
            "end" | "flex-end" => (free, 0.0),
            _ => (0.0, 0.0),
        };
    }
    if free <= 0.5 {
        return (0.0, 0.0);
    }
    match mode.trim() {
        "center" => (free / 2.0, 0.0),
        "end" | "flex-end" => (free, 0.0),
        "space-between" => {
            if n > 1 {
                (0.0, free / (n as f32 - 1.0))
            } else {
                (free / 2.0, 0.0) // 단일 트랙 space-between → center (CSS)
            }
        }
        "space-around" => {
            let unit = free / n as f32;
            (unit / 2.0, unit)
        }
        "space-evenly" => {
            let unit = free / (n as f32 + 1.0);
            (unit, unit)
        }
        // start / flex-start / stretch / normal / 기타 → 오프셋 없음
        _ => (0.0, 0.0),
    }
}

// ─── 공개 API: 완결 grid 레이아웃 ──────────────────────────────────────

/// 자식 placement 문자열 파싱. 자식당 `area_name|grid_column|grid_row` (파이프 구분),
/// 자식 간 개행 구분. 빈 필드는 auto 로 해석. (upstream JS 가 style 을 이 형태로 직렬화)
fn parse_placements(spec: &str) -> Vec<ChildPlacement> {
    if spec.is_empty() {
        return Vec::new();
    }
    spec.split('\n')
        .map(|line| {
            let mut parts = line.split('|');
            ChildPlacement {
                area_name: parts.next().unwrap_or("").trim().to_string(),
                grid_column: parts.next().unwrap_or("").trim().to_string(),
                grid_row: parts.next().unwrap_or("").trim().to_string(),
            }
        })
        .collect()
}

/// 명시 트랙 목록 뒤에 **암묵 트랙**을 `grid-auto-*` 토큰 순환으로 붙인 template 문자열
/// (CSS-GRID-1 §7.6 — 목록이 여러 개면 첫 암묵 트랙부터 순환, 없으면 `auto`).
///
/// 반환은 명시 토큰 ++ 암묵 토큰의 space-join — `parse_template_to_tracks` 가 전체를 한 번에
/// 풀어 `fr` 분배가 명시·암묵 트랙을 같이 본다 (G11: `grid-auto-columns: 1fr 2fr` → 133/267).
/// tree.rs 는 이 함수를 거치지 않고 자식 기여로 세운 전체 목록을 넘기므로 (auto 트랙 측정),
/// 여기 경로는 직접 호출자 (`grid_layout` 단독 사용) 의 폴백이다.
///
/// `explicit_count` 는 **해소된** 명시 트랙 수다 (auto-fill 반복이 펼쳐진 뒤) — 토큰 수로 세면
/// `repeat(auto-fill, …)` 하나가 트랙 하나로 보여 가짜 암묵 트랙이 붙는다.
fn with_implicit_tracks(
    explicit: &str,
    explicit_count: usize,
    auto_spec: &str,
    needed: usize,
) -> String {
    if explicit_count >= needed {
        return explicit.trim().to_string();
    }
    let mut toks = tokenize_template(explicit);
    let auto_toks = tokenize_template(auto_spec);
    for i in 0..(needed - explicit_count) {
        toks.push(
            auto_toks
                .get(i % auto_toks.len().max(1))
                .cloned()
                .unwrap_or_else(|| "auto".to_string()),
        );
    }
    toks.join(" ")
}

/// flex_layout / block_layout 과 대칭인 grid 의 완결 공개 엔트리.
/// 문자열 template(cols/rows/areas) + 자식 placement 를 받아 최종 자식 bounds flat 배열
/// (`[x, y, w, h, ...]`, 자식당 4값) 을 반환한다.
///
/// # Arguments
/// * `template_cols` — grid-template-columns (repeat/minmax/px/fr/%/auto)
/// * `template_rows` — grid-template-rows
/// * `template_areas` — grid-template-areas (`"a b" "c d"`), 빈 문자열이면 미사용
/// * `placement_spec` — 자식 placement (`parse_placements` 형식), 빈 문자열이면 전부 auto
/// * `child_count` — 자식 수 (placement_spec 이 비면 이 수만큼 auto-placement)
/// * `available_w` / `available_h` — 컨테이너 가용 폭/높이
/// * `col_gap` / `row_gap` — 트랙 간 gap
/// * `auto_columns` / `auto_rows` — 암묵 트랙 크기 목록 (`grid-auto-columns/rows`, 순환)
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn grid_layout(
    template_cols: &str,
    template_rows: &str,
    template_areas: &str,
    placement_spec: &str,
    child_count: u32,
    available_w: f32,
    available_h: f32,
    col_gap: f32,
    row_gap: f32,
    justify_content: &str,
    align_content: &str,
    auto_flow: &str,
    auto_columns: &str,
    auto_rows: &str,
) -> Box<[f32]> {
    // named areas.
    let areas = if template_areas.trim().is_empty() {
        Vec::new()
    } else {
        parse_template_areas(template_areas)
    };

    // placement (없으면 child_count 만큼 auto-placement).
    let placements = if placement_spec.trim().is_empty() {
        vec![ChildPlacement::default(); child_count as usize]
    } else {
        parse_placements(placement_spec)
    };

    // ── 배치 먼저, 트랙은 그 다음 (ADR-206 ② · ④) ──
    // 명시 grid 를 넘는 배치 (`span 3` in 2열 · `grid-row-start: 3` in 1행 · template 없음) 는
    // 암묵 트랙을 만든다 — 셀이 가리키는 트랙 수는 배치 결과에서만 알 수 있다. 종전엔
    // column-flow 의 열만 늘리고 (`child_count / rows`) 나머지는 폴백 100 셀로 떨어졌다.
    let flow_column = auto_flow.contains("column");
    let explicit_cols = parse_template_to_tracks(template_cols.trim(), available_w, col_gap).len();
    let explicit_rows = parse_template_to_tracks(template_rows.trim(), available_h, row_gap).len();
    let items: Vec<PlacementIntent> = placements
        .iter()
        .map(|p| resolve_placement_intent(p, &areas, explicit_cols as i32, explicit_rows as i32))
        .collect();
    let resolved =
        resolve_cells_from_intents(&items, explicit_cols as i32, explicit_rows as i32, flow_column);
    let (mut need_cols, mut need_rows) = (explicit_cols, explicit_rows);
    for (it, &(r, c)) in items.iter().zip(&resolved) {
        need_cols = need_cols.max((c + it.col_span - 1).max(0) as usize);
        need_rows = need_rows.max((r + it.row_span - 1).max(0) as usize);
    }
    let template_cols =
        with_implicit_tracks(template_cols, explicit_cols, auto_columns, need_cols.max(1));
    let template_rows =
        with_implicit_tracks(template_rows, explicit_rows, auto_rows, need_rows.max(1));

    // 트랙 해결 — 명시 ++ 암묵을 한 목록으로.
    let mut col_tracks = parse_template_to_tracks(&template_cols, available_w, col_gap);
    resolve_grid_tracks(&mut col_tracks, available_w, col_gap);
    let mut row_tracks = parse_template_to_tracks(&template_rows, available_h, row_gap);
    resolve_grid_tracks(&mut row_tracks, available_h, row_gap);

    let tracks_x: Vec<f32> = col_tracks.iter().map(|t| t.size).collect();
    let tracks_y: Vec<f32> = row_tracks.iter().map(|t| t.size).collect();

    // ── E12: 컨테이너 트랙 정렬 (justify-content / align-content) ──
    // 트랙 총합 < 컨테이너(고정 트랙)일 때만 free space → 오프셋/추가 gap. fr/auto 는 free≈0.
    // available 이 음수(indefinite)면 분배 없음(auto 축은 정렬 대상 아님).
    let n_cols = tracks_x.len();
    let n_rows = tracks_y.len();
    let total_x: f32 =
        tracks_x.iter().sum::<f32>() + col_gap * n_cols.saturating_sub(1) as f32;
    let total_y: f32 =
        tracks_y.iter().sum::<f32>() + row_gap * n_rows.saturating_sub(1) as f32;
    let (off_x, extra_col_gap) =
        track_distribution(justify_content, available_w - total_x, n_cols, available_w >= 0.0);
    let (off_y, extra_row_gap) =
        track_distribution(align_content, available_h - total_y, n_rows, available_h >= 0.0);

    let bounds = bounds_for_cells(
        &items,
        &resolved,
        &tracks_x,
        &tracks_y,
        col_gap + extra_col_gap,
        row_gap + extra_row_gap,
    );

    let mut out = Vec::with_capacity(bounds.len() * 4);
    for (x, y, w, h) in bounds {
        out.push(x + off_x);
        out.push(y + off_y);
        out.push(w);
        out.push(h);
    }
    out.into_boxed_slice()
}
#[cfg(test)]
mod tests {
    use super::*;

    fn approx_eq(a: f32, b: f32) -> bool {
        (a - b).abs() < 0.01
    }

    // ── 승계 (grid_layout.rs) — track 산술 11 ──────────────────────────

    #[test]
    fn test_parse_tracks_fr() {
        let result = parse_tracks("1fr 2fr", 300.0, 0.0);
        assert_eq!(result.len(), 2);
        assert!(approx_eq(result[0], 100.0));
        assert!(approx_eq(result[1], 200.0));
    }

    #[test]
    fn test_parse_tracks_px() {
        let result = parse_tracks("100px 200px", 400.0, 0.0);
        assert_eq!(result.len(), 2);
        assert!(approx_eq(result[0], 100.0));
        assert!(approx_eq(result[1], 200.0));
    }

    #[test]
    fn test_parse_tracks_mixed() {
        let result = parse_tracks("100px 1fr 2fr", 400.0, 0.0);
        assert_eq!(result.len(), 3);
        assert!(approx_eq(result[0], 100.0));
        assert!(approx_eq(result[1], 100.0)); // 300 remaining / 3fr * 1fr
        assert!(approx_eq(result[2], 200.0)); // 300 remaining / 3fr * 2fr
    }

    #[test]
    fn test_parse_tracks_percent() {
        let result = parse_tracks("50% 1fr", 400.0, 0.0);
        assert_eq!(result.len(), 2);
        assert!(approx_eq(result[0], 200.0));
        assert!(approx_eq(result[1], 200.0));
    }

    #[test]
    fn test_parse_tracks_auto() {
        let result = parse_tracks("auto auto", 400.0, 0.0);
        assert_eq!(result.len(), 2);
        assert!(approx_eq(result[0], 200.0));
        assert!(approx_eq(result[1], 200.0));
    }

    #[test]
    fn test_parse_tracks_with_gap() {
        let result = parse_tracks("1fr 1fr", 400.0, 20.0);
        assert_eq!(result.len(), 2);
        // available - gap = 380, / 2 = 190
        assert!(approx_eq(result[0], 190.0));
        assert!(approx_eq(result[1], 190.0));
    }

    #[test]
    fn test_parse_tracks_empty() {
        let result = parse_tracks("", 400.0, 0.0);
        assert_eq!(result.len(), 0);
    }

    #[test]
    fn test_cell_positions_basic() {
        let tracks_x = [100.0, 200.0];
        let tracks_y = [50.0, 60.0];
        let result = calculate_cell_positions(&tracks_x, &tracks_y, 0.0, 0.0, 4);
        assert_eq!(result.len(), 16);
        assert!(approx_eq(result[0], 0.0)); // child0 x
        assert!(approx_eq(result[1], 0.0)); // child0 y
        assert!(approx_eq(result[2], 100.0)); // child0 w
        assert!(approx_eq(result[3], 50.0)); // child0 h
        assert!(approx_eq(result[4], 100.0)); // child1 x
        assert!(approx_eq(result[6], 200.0)); // child1 w
        assert!(approx_eq(result[8], 0.0)); // child2 x
        assert!(approx_eq(result[9], 50.0)); // child2 y
        assert!(approx_eq(result[12], 100.0)); // child3 x
        assert!(approx_eq(result[13], 50.0)); // child3 y
    }

    #[test]
    fn test_cell_positions_with_gap() {
        let tracks_x = [100.0, 200.0];
        let tracks_y = [50.0, 60.0];
        let result = calculate_cell_positions(&tracks_x, &tracks_y, 10.0, 20.0, 4);
        assert!(approx_eq(result[4], 110.0)); // child1 x = 100 + 10 gap
        assert!(approx_eq(result[9], 70.0)); // child2 y = 50 + 20 gap
    }

    #[test]
    fn test_cell_positions_empty() {
        let tracks_x = [100.0];
        let tracks_y = [50.0];
        let result = calculate_cell_positions(&tracks_x, &tracks_y, 0.0, 0.0, 0);
        assert_eq!(result.len(), 0);
    }

    // ── 확장 (GridLayout.utils.ts) — repeat/minmax/areas/span ────────────

    #[test]
    fn test_repeat_fixed_count() {
        // repeat(3, 1fr) at 300 → [100, 100, 100]
        let result = parse_tracks("repeat(3, 1fr)", 300.0, 0.0);
        assert_eq!(result.len(), 3);
        assert!(approx_eq(result[0], 100.0));
        assert!(approx_eq(result[1], 100.0));
        assert!(approx_eq(result[2], 100.0));
    }

    #[test]
    fn test_repeat_pattern() {
        // repeat(2, 100px 1fr) at 400 → [100, fr, 100, fr]. fixed=200, remaining=200, 2fr → 100 each
        let result = parse_tracks("repeat(2, 100px 1fr)", 400.0, 0.0);
        assert_eq!(result.len(), 4);
        assert!(approx_eq(result[0], 100.0));
        assert!(approx_eq(result[1], 100.0));
        assert!(approx_eq(result[2], 100.0));
        assert!(approx_eq(result[3], 100.0));
    }

    #[test]
    fn test_repeat_auto_fill_minmax() {
        // repeat(auto-fill, minmax(200px, 1fr)) at 640, gap 0
        // patternMin=200 → N = floor(640/200) = 3
        let result = parse_tracks("repeat(auto-fill, minmax(200px, 1fr))", 640.0, 0.0);
        assert_eq!(result.len(), 3);
        // 3 tracks, each min 200 + fr 분배. fixed=600, remaining=40, 3fr → +13.3 each ≈ 213.3
        assert!(approx_eq(result[0], 213.333));
    }

    #[test]
    fn test_minmax_css_function_arguments() {
        // S2 SelectBoxGroup horizontal track (`minmax(188px, min(368px, 100%))`, 2026-12-06): a CSS
        // function inside minmax — top-level comma split, the function resolved against the
        // container. Narrower than 368 the track is the container; wider it stops at 368.
        let narrow = parse_tracks("minmax(188px, min(368px, 100%))", 300.0, 0.0);
        assert_eq!(narrow.len(), 1);
        assert!(approx_eq(narrow[0], 300.0), "{:?}", narrow);
        let wide = parse_tracks("minmax(188px, min(368px, 100%))", 500.0, 0.0);
        assert!(approx_eq(wide[0], 368.0), "{:?}", wide);
        // auto-fit counts the resolved max (min(170, 300) = 170 → 1 track at 300 / gap 0 … 300/170 = 1).
        let fit = parse_tracks("repeat(auto-fit, minmax(144px, min(170px, 100%)))", 400.0, 0.0);
        assert_eq!(fit.len(), 2, "{:?}", fit);
        // A single function track is a definite length.
        let single = parse_tracks("min(368px, 100%) 1fr", 300.0, 0.0);
        assert!(approx_eq(single[0], 300.0), "{:?}", single);
    }

    #[test]
    fn test_track_function_needs_only_container_units() {
        // (Codex 종료 리뷰 2026-12-06: the track parser knows the container, not the viewport or the
        //  font — a `vw` · `em` function must not resolve against the default 1920 viewport.)
        assert_eq!(track_function_px("min(50vw, 300px)", 500.0), None);
        assert_eq!(track_function_px("calc(2em + 10px)", 500.0), None);
        assert_eq!(track_function_px("min(368px, 100%)", 300.0), Some(300.0));
        assert_eq!(track_function_px("calc(100% - 20px)", 300.0), Some(280.0));
    }

    #[test]
    fn test_minmax_fr_max() {
        // minmax(100px, 1fr) 200px at 500. minmax min=100 + fr, fixed=100+200=300, remaining=200, 1fr → 100
        // → minmax = max(100, 100+200) = 300; 200px = 200
        let result = parse_tracks("minmax(100px, 1fr) 200px", 500.0, 0.0);
        assert_eq!(result.len(), 2);
        assert!(approx_eq(result[0], 300.0));
        assert!(approx_eq(result[1], 200.0));
    }

    #[test]
    fn test_minmax_px_max_clamp() {
        // minmax(100px, 150px) 1fr at 400.
        // §12.6: base=100, free=300 → growth limit 150 까지 성장(50 소비) → 150 확정.
        // §12.7: 남은 400-150 = 250 이 1fr 로.
        // (구 기대값은 [150, 300] 이었는데 합이 450 으로 컨테이너 400 을 넘었다 —
        //  fr 분배가 minmax 의 성장분을 빼지 않은 탓. Chrome 실측 트랙0 = 150.)
        let result = parse_tracks("minmax(100px, 150px) 1fr", 400.0, 0.0);
        assert_eq!(result.len(), 2);
        assert!(approx_eq(result[0], 150.0));
        assert!(approx_eq(result[1], 250.0));
        assert!(approx_eq(result[0] + result[1], 400.0), "트랙 합 = 컨테이너");
    }

    #[test]
    fn test_template_areas_parse() {
        let areas = parse_template_areas("\"header header\" \"sidebar main\" \"footer footer\"");
        // header: row 1, cols 1-3 (병합)
        let header = areas.iter().find(|(n, _)| n == "header").unwrap();
        assert_eq!(header.1.row_start, 1);
        assert_eq!(header.1.row_end, 2);
        assert_eq!(header.1.col_start, 1);
        assert_eq!(header.1.col_end, 3);
        // main: row 2, col 2
        let main = areas.iter().find(|(n, _)| n == "main").unwrap();
        assert_eq!(main.1.row_start, 2);
        assert_eq!(main.1.col_start, 2);
    }

    #[test]
    fn test_axis_placement_span() {
        // (명시 start, span) 분리 — E13 occupancy 커서 입력.
        assert_eq!(parse_axis_placement("span 2", 2), (None, 2)); // 위치 auto, span 2
        assert_eq!(parse_axis_placement("1 / 3", 2), (Some(1), 2)); // start 1, span 2
        assert_eq!(parse_axis_placement("1 / span 3", 2), (Some(1), 3));
        assert_eq!(parse_axis_placement("span 2 / 5", 2), (Some(3), 2)); // end 5 고정 → start 3
        assert_eq!(parse_axis_placement("2", 2), (Some(2), 1));
        assert_eq!(parse_axis_placement("", 2), (None, 1));
        assert_eq!(parse_axis_placement("auto", 2), (None, 1));
    }

    /// ADR-206 Phase 2 — 라인 정규화: 음수는 명시 grid 끝에서, 0 은 auto, ±10,000 clamp,
    /// start 가 1 앞이면 1 로 당기고 span 축소, end 만 명시하면 그 앞 한 칸.
    #[test]
    /// ⑥ (Taffy #1138) — 대괄호 라인 이름은 트랙이 아니다. 이름 → 1-based 라인, 공백 이름 둘.
    fn test_tokenize_line_names() {
        let (toks, names) = tokenize_template_with_line_names("[a] 1fr [b] 1fr [c]");
        assert_eq!(toks, vec!["1fr", "1fr"]);
        assert_eq!(names, vec![("a".to_string(), 1), ("b".to_string(), 2), ("c".to_string(), 3)]);
        let (toks, names) = tokenize_template_with_line_names("[a b] 100px [c] minmax(10px, 1fr) [d e]");
        assert_eq!(toks, vec!["100px", "minmax(10px, 1fr)"]);
        assert_eq!(names.len(), 5);
        assert_eq!(names[1], ("b".to_string(), 1));
        assert_eq!(names[4], ("e".to_string(), 3));
        assert_eq!(tokenize_template("[a] 1fr [b]"), vec!["1fr"]);
        // 이름 해석: 첫 번째 · n 번째 · 미지 이름 · 숫자/span 은 이름 아님.
        let names = vec![("x".to_string(), 1), ("x".to_string(), 2), ("y".to_string(), 3)];
        assert_eq!(resolve_line_name("x", &names), Some(1));
        assert_eq!(resolve_line_name("x 2", &names), Some(2));
        assert_eq!(resolve_line_name("y", &names), Some(3));
        assert_eq!(resolve_line_name("z", &names), None);
        assert_eq!(resolve_line_name("2", &names), None);
        assert_eq!(resolve_line_name("span 2", &names), None);
    }

    /// ⑥ (Taffy #946) — auto-repeat 반복 수는 "max 가 definite 면 max, 아니면 min" (§7.2.3.2).
    #[test]
    fn test_auto_repeat_count_rule() {
        let pat = |t: &str| parse_template_to_tracks(t, 600.0, 0.0);
        let none: [GridTrack; 0] = [];
        assert_eq!(auto_repeat_count(&pat("minmax(100px, 1fr)"), 600.0, 0.0, &none), 6);
        assert_eq!(auto_repeat_count(&pat("minmax(auto, 200px)"), 600.0, 0.0, &none), 3, "max 200 definite");
        assert_eq!(auto_repeat_count(&pat("25%"), 400.0, 0.0, &none), 4, "% 는 컨테이너 기준");
        assert_eq!(auto_repeat_count(&pat("minmax(100px, 1fr)"), 600.0, 20.0, &none), 5, "(600+20)/(100+20)");
        assert_eq!(auto_repeat_count(&pat("150px"), 600.0, 0.0, &none), 4);
        assert_eq!(auto_repeat_count(&pat("1fr"), 600.0, 0.0, &none), 1, "definite 없음 → 1");
        assert_eq!(auto_repeat_count(&pat("100px"), -1.0, 0.0, &none), 1, "컨테이너 미결정 → 1");
        assert_eq!(auto_repeat_count(&pat("100px"), 400.0, 0.0, &pat("50px 50px")), 3, "밖 트랙 100 을 뺀다");
        let toks: Vec<String> = ["50px", "repeat(auto-fit, minmax(100px, 1fr))", "50px"]
            .iter()
            .map(|s| s.to_string())
            .collect();
        let (out, range) = expand_auto_repeat_tokens(&toks, 600.0, 0.0);
        assert_eq!(out.len(), 2 + 5, "(600 − 100)/100 = 5 — 앞뒤 50 이 먼저 차지");
        let r = range.unwrap();
        assert_eq!((r.start, r.len, r.is_auto_fit), (1, 5, true));
        let (out, range) = expand_auto_repeat_tokens(&toks[..1], 600.0, 0.0);
        assert_eq!(out, vec!["50px"]);
        assert!(range.is_none());
    }

    #[test]
    fn test_axis_placement_line_normalization() {
        assert_eq!(parse_axis_placement("-1", 3), (Some(4), 1)); // 마지막 명시 라인 = 4
        assert_eq!(parse_axis_placement("1 / -1", 3), (Some(1), 3)); // 전폭
        assert_eq!(parse_axis_placement("0", 3), (None, 1)); // 무효 → auto
        assert_eq!(parse_axis_placement("20000", 3), (Some(MAX_GRID_LINE), 1));
        assert_eq!(parse_axis_placement("span 3 / 2", 3), (Some(1), 1)); // start -1 → 1, end 2 보존
        assert_eq!(parse_axis_placement("auto / 3", 3), (Some(2), 1)); // end 만 → 2..3
        assert_eq!(parse_axis_placement("9999 / span 5", 3), (Some(9999), 2)); // end ≤ 10,001
    }

    /// ADR-206 ② — 명시 배치가 명시 grid 를 넘으면 암묵 트랙 (텔레포트 없음), 이후 자동 배치는
    /// 넓어진 암묵 grid 를 쓰고, 자동 배치 자체는 명시 열 한계를 지킨다 (대조군).
    #[test]
    fn test_resolve_cells_implicit_grid() {
        let intent = |c: Option<i32>, cs: i32, r: Option<i32>, rs: i32| PlacementIntent {
            col_start: c,
            col_span: cs,
            row_start: r,
            row_span: rs,
        };
        // 2열 · `1 / span 3` → (1,1) 그대로, 다음 auto 는 행 2 열 1.
        let items = vec![intent(Some(1), 3, None, 1), intent(None, 1, None, 1)];
        assert_eq!(resolve_cells_from_intents(&items, 2, 0, false), vec![(1, 1), (2, 1)]);
        // 2열 · col-start 4 → (1,4) (열 한계 없음). 뒤 auto 는 커서가 열 4 에 있고 암묵 4열
        // 끝이라 §8.5 step 4 대로 다음 행 (2,1) — 커서는 되돌아가지 않는다 (sparse).
        let items = vec![intent(Some(4), 1, None, 1), intent(None, 1, None, 1)];
        assert_eq!(resolve_cells_from_intents(&items, 2, 0, false), vec![(1, 4), (2, 1)]);
        // auto `span 3` in 2열 → 암묵 3열로 넓혀 (1,1).
        let items = vec![intent(None, 3, None, 1)];
        assert_eq!(resolve_cells_from_intents(&items, 2, 0, false), vec![(1, 1)]);
        // 대조군 — 자동 3개 / 2열 → 3번째는 행 2.
        let items: Vec<PlacementIntent> = (0..3).map(|_| intent(None, 1, None, 1)).collect();
        assert_eq!(
            resolve_cells_from_intents(&items, 2, 0, false),
            vec![(1, 1), (1, 2), (2, 1)]
        );
        // 명시 row 3 · auto col in 1행 grid → (3,1) (암묵 행).
        let items = vec![intent(None, 1, Some(3), 1)];
        assert_eq!(resolve_cells_from_intents(&items, 2, 1, false), vec![(3, 1)]);
    }

    /// ADR-206 ④ — template 없는 grid_layout 은 암묵 열 `auto` (available 채움), 폴백 100 없음;
    /// `grid-auto-columns: 1fr 2fr` 순환 (column flow); `repeat(2, 40px)` 토큰 펼침.
    #[test]
    fn test_grid_layout_implicit_tracks() {
        // template 없음, 1 자식 → 폭 400 (암묵 auto = 1fr 근사).
        let out = grid_layout("", "20px", "", "", 1, 400.0, 20.0, 0.0, 0.0, "", "", "", "", "");
        assert!(approx_eq(out[2], 400.0), "w={}", out[2]);
        // column flow · auto-columns 1fr 2fr → 133.3 / 266.7.
        let out = grid_layout(
            "", "20px", "", "", 2, 400.0, 20.0, 0.0, 0.0, "", "", "column", "1fr 2fr", "",
        );
        assert!(approx_eq(out[2], 400.0 / 3.0), "a.w={}", out[2]);
        assert!(approx_eq(out[4], 400.0 / 3.0), "b.x={}", out[4]);
        assert!(approx_eq(out[6], 800.0 / 3.0), "b.w={}", out[6]);
        // 2열 · `1 / span 3` (placement 형식 `|col|row`) → 암묵 3열, y 0, w = 100+100+200.
        let out = grid_layout(
            "100px 100px", "", "", "|1 / span 3|", 1, 400.0, -1.0, 0.0, 10.0, "", "", "", "", "",
        );
        assert!(approx_eq(out[1], 0.0), "y={}", out[1]);
        assert!(approx_eq(out[2], 400.0), "w={}", out[2]);
        // repeat 토큰 펼침.
        assert_eq!(
            expand_repeat_tokens(&["repeat(2, 40px)".to_string(), "1fr".to_string()]),
            vec!["40px", "40px", "1fr"]
        );
        assert_eq!(
            expand_repeat_tokens(&["repeat(auto-fill, 40px)".to_string()]),
            vec!["repeat(auto-fill, 40px)"]
        );
    }

    #[test]
    fn test_place_children_auto() {
        // 2열, 4 자식 auto-placement. tracks_x=[100,100] tracks_y=[50,50]
        let placements = vec![ChildPlacement::default(); 4];
        let areas: Vec<(String, AreaRect)> = Vec::new();
        let result = place_children(&placements, &[100.0, 100.0], &[50.0, 50.0], 0.0, 0.0, &areas, false);
        assert_eq!(result.len(), 4);
        assert_eq!(result[0], (0.0, 0.0, 100.0, 50.0)); // child0 (0,0)
        assert_eq!(result[1], (100.0, 0.0, 100.0, 50.0)); // child1 (1,0)
        assert_eq!(result[2], (0.0, 50.0, 100.0, 50.0)); // child2 (0,1)
        assert_eq!(result[3], (100.0, 50.0, 100.0, 50.0)); // child3 (1,1)
    }

    #[test]
    fn test_place_children_span() {
        // child0 gridColumn "1 / 3" (2칸 span). tracks_x=[100,100] gap 0
        let mut placements = vec![ChildPlacement::default(); 1];
        placements[0].grid_column = "1 / 3".to_string();
        let areas: Vec<(String, AreaRect)> = Vec::new();
        let result = place_children(&placements, &[100.0, 100.0], &[50.0], 0.0, 0.0, &areas, false);
        // colStart 1, colEnd 3 → width = track0 + track1 = 200
        assert!(approx_eq(result[0].2, 200.0));
    }

    #[test]
    fn test_place_children_named_area() {
        let areas = parse_template_areas("\"header header\" \"sidebar main\"");
        let mut placements = vec![ChildPlacement::default(); 1];
        placements[0].area_name = "header".to_string();
        let result = place_children(&placements, &[100.0, 100.0], &[50.0, 50.0], 0.0, 0.0, &areas, false);
        // header: col 1-3, row 1-2 → x=0 y=0 w=200 h=50
        assert!(approx_eq(result[0].0, 0.0));
        assert!(approx_eq(result[0].1, 0.0));
        assert!(approx_eq(result[0].2, 200.0));
        assert!(approx_eq(result[0].3, 50.0));
    }

    // ── 완결 엔트리 grid_layout (flex_layout/block_layout 대칭) ─────────

    #[test]
    fn test_grid_layout_auto_placement() {
        // 2열 grid, 4 자식 auto. cols "1fr 1fr" at 200 → [100,100], rows "50px 50px"
        let out = grid_layout("1fr 1fr", "50px 50px", "", "", 4, 200.0, 100.0, 0.0, 0.0, "", "", "", "", "");
        assert_eq!(out.len(), 16);
        // child0 (0,0)
        assert!(approx_eq(out[0], 0.0));
        assert!(approx_eq(out[1], 0.0));
        assert!(approx_eq(out[2], 100.0));
        assert!(approx_eq(out[3], 50.0));
        // child3 (1,1) → x=100 y=50
        assert!(approx_eq(out[12], 100.0));
        assert!(approx_eq(out[13], 50.0));
    }

    #[test]
    fn test_grid_layout_span_occupancy() {
        // E13: 2열 grid. child0 = column span 2 (1행 전체 점유). child1/child2 auto 는
        //   점유를 스킵해 2행에 배치돼야 한다 (구현 전엔 child_index%cols 로 child1 이
        //   (1행,2열)에 겹쳤다).
        let out = grid_layout("1fr 1fr", "50px 50px", "", "|span 2|\n||\n||", 3, 200.0, 100.0, 0.0, 0.0, "", "", "", "", "");
        assert_eq!(out.len(), 12);
        // child0: col span 2 → x=0 w=200, row1 → y=0
        assert!(approx_eq(out[0], 0.0));
        assert!(approx_eq(out[1], 0.0));
        assert!(approx_eq(out[2], 200.0));
        // child1: span 점유 회피 → 2행 1열 (x=0 y=50)
        assert!(approx_eq(out[4], 0.0));
        assert!(approx_eq(out[5], 50.0));
        // child2: 2행 2열 (x=100 y=50)
        assert!(approx_eq(out[8], 100.0));
        assert!(approx_eq(out[9], 50.0));
    }

    #[test]
    fn test_grid_layout_named_areas() {
        // header 가 첫 행 전체 span. cols "1fr 1fr" at 200, rows "40px 60px", areas 2행
        let out = grid_layout(
            "1fr 1fr",
            "40px 60px",
            "\"header header\" \"side main\"",
            "header", // 자식0 = header area
            1,
            200.0,
            100.0,
            0.0,
            0.0,
            "",
            "", "", "", "");
        assert_eq!(out.len(), 4);
        // header: col 1-3 → w=200, row 1-2 → h=40
        assert!(approx_eq(out[0], 0.0));
        assert!(approx_eq(out[1], 0.0));
        assert!(approx_eq(out[2], 200.0));
        assert!(approx_eq(out[3], 40.0));
    }

    #[test]
    fn test_grid_layout_repeat_autofill() {
        // repeat(auto-fill, minmax(200px, 1fr)) at 640 → 3 트랙. 3 자식 auto row-major.
        let out = grid_layout(
            "repeat(auto-fill, minmax(200px, 1fr))",
            "100px",
            "",
            "",
            3,
            640.0,
            100.0,
            0.0,
            0.0,
            "",
            "", "", "", "");
        assert_eq!(out.len(), 12);
        // 3 트랙 각 ≈213.33. child0 x=0, child1 x≈213.33, child2 x≈426.67
        assert!(approx_eq(out[0], 0.0));
        assert!(approx_eq(out[4], 213.333));
        assert!(approx_eq(out[8], 426.667));
    }

    #[test]
    fn test_grid_layout_placement_spec_span() {
        // 자식0 gridColumn "1 / 3" span 2. cols "100px 100px", 개행 placement.
        let out = grid_layout("100px 100px", "50px", "", "|1 / 3|", 1, 200.0, 50.0, 0.0, 0.0, "", "", "", "", "");
        assert_eq!(out.len(), 4);
        // colStart 1 colEnd 3 → width 200
        assert!(approx_eq(out[2], 200.0));
    }

    #[test]
    fn test_grid_layout_justify_content_center() {
        // E12: 고정 트랙 100+100=200, 컨테이너 300 → free 100. justify-content:center → offset 50.
        let out = grid_layout("100px 100px", "50px", "", "", 2, 300.0, 50.0, 0.0, 0.0, "center", "", "", "", "");
        assert_eq!(out.len(), 8);
        assert!(approx_eq(out[0], 50.0)); // child0 x = free/2
        assert!(approx_eq(out[4], 150.0)); // child1 x = 50 + 100
    }

    #[test]
    fn test_grid_layout_justify_content_space_between() {
        // E12: 고정 트랙 100+100, 컨테이너 300 → free 100. space-between(n=2) → gap += 100.
        let out = grid_layout(
            "100px 100px", "50px", "", "", 2, 300.0, 50.0, 0.0, 0.0, "space-between", "", "", "", "");
        assert!(approx_eq(out[0], 0.0)); // child0 x=0
        assert!(approx_eq(out[4], 200.0)); // child1 x = track0(100) + extra gap(100)
    }

    #[test]
    fn test_grid_layout_auto_flow_column() {
        // E14: flow:column, 2 명시 행, gridAutoColumns 60px, 4 자식 → column-major 배치.
        //   명시 열 없음 → 암시 열 2개(60px). 자식이 열을 세로로 채운 뒤 다음 열로 넘어간다.
        let out = grid_layout(
            "", "50px 50px", "", "", 4, 200.0, 100.0, 0.0, 0.0, "", "", "column", "60px", "",
        );
        assert_eq!(out.len(), 16);
        assert!(approx_eq(out[0], 0.0) && approx_eq(out[1], 0.0)); // c0 (r1,c1)
        assert!(approx_eq(out[2], 60.0)); // 암시 열 폭
        assert!(approx_eq(out[4], 0.0) && approx_eq(out[5], 50.0)); // c1 (r2,c1)
        assert!(approx_eq(out[8], 60.0) && approx_eq(out[9], 0.0)); // c2 (r1,c2)
        assert!(approx_eq(out[12], 60.0) && approx_eq(out[13], 50.0)); // c3 (r2,c2)
    }

    #[test]
    fn test_grid_layout_fr_no_justify_offset() {
        // fr 트랙은 컨테이너를 채워 free≈0 → justify-content 무효(오프셋 0).
        let out = grid_layout("1fr 1fr", "50px", "", "", 2, 300.0, 50.0, 0.0, 0.0, "center", "", "", "", "");
        assert!(approx_eq(out[0], 0.0)); // 오프셋 없음
        assert!(approx_eq(out[4], 150.0)); // 각 트랙 150
    }
}
