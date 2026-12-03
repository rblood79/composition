//! 고친 버그를 속성으로 — 레이아웃 엔진 (proptest).
//!
//! - 5603d00df · fa3a894bc: auto 크기 컨테이너가 자식의 end margin 을 빼먹었다 (flex 는 border-box
//!   bbox, grid 행 기여는 margin 없이). → auto 높이 flex · grid 컨테이너의 높이는 자식 margin-box
//!   아래 끝의 최댓값이다 (방향 · 줄바꿈 · 반전 · 열 수와 무관).
//! - 8282d9efb: auto 폭 상자가 자기 좌우 margin 을 자식 배치 폭에서 빼지 않아, `margin: 0 4px`
//!   상자 안 `width: 100%` 자식이 상자보다 8 넓었다. → auto 폭 상자의 폭 + 좌우 margin = 부모
//!   content 폭이고, 그 안 `width: 100%` 자식은 상자 폭과 같다 (block · flex · grid).
//!
//! - 94c9a0d52: viewport 만 바뀌면 intrinsic content 캐시가 낡은 vw · vh 크기를 돌려줬다.
//!   → 증분 계산 (style 편집 · viewport 변경을 어떤 순서로 섞어도) 의 결과는 같은 style · viewport 로
//!   새로 만든 트리의 결과와 같다.
//!
//! - 463ccc83c: 양쪽 inset 으로 늘어난 absolute 상자가 absolute 자식만 다시 놓고 in-flow 자식은
//!   늘이기 전 크기로 둔 채였다 (`left · right` 10 안 `width: 100%` 자식 200 / Chrome 180). → 양쪽
//!   inset 의 auto 크기 absolute 상자는 containing block 에서 inset 을 뺀 크기이고, 그 안 `100%`
//!   자식은 상자와 같은 크기다 (block · flex · grid, 다시 계산해도 같다).
//!
//! 한 입력씩의 정답 (Chrome 실측) 은 `tree_golden.rs` 와 `tree.rs` 의 단위 테스트.

use engine::tree::{LayoutTree, NodeStyle};
use proptest::prelude::*;

const TOL: f32 = 0.5;

#[derive(Debug, Clone)]
struct Child {
    w: u32,
    h: u32,
    mt: u32,
    mr: u32,
    mb: u32,
    ml: u32,
}

fn child() -> impl Strategy<Value = Child> {
    (10u32..120, 5u32..60, 0u32..20, 0u32..20, 0u32..20, 0u32..20).prop_map(
        |(w, h, mt, mr, mb, ml)| Child {
            w,
            h,
            mt,
            mr,
            mb,
            ml,
        },
    )
}

fn container_style() -> impl Strategy<Value = String> {
    prop_oneof![
        (
            prop::sample::select(vec!["row", "column", "row-reverse", "column-reverse"]),
            prop::sample::select(vec!["nowrap", "wrap"]),
        )
            .prop_map(|(dir, wrap)| format!(
                r#""display":"flex","flexDirection":"{dir}","flexWrap":"{wrap}","alignItems":"flex-start""#
            )),
        prop::sample::select(vec![
            r#"["1fr","1fr"]"#,
            r#"["auto","auto","auto"]"#,
            r#"["100px","1fr"]"#,
        ])
        .prop_map(|cols| format!(
            r#""display":"grid","gridTemplateColumns":{cols},"alignItems":"start""#
        )),
    ]
}

fn build(batch: &str, width: f32) -> (LayoutTree, Vec<usize>) {
    let mut tree = LayoutTree::new();
    let handles = tree.build_tree_batch(batch).expect("batch build");
    let root = *handles.last().unwrap();
    tree.compute_layout(root, width, -1.0);
    (tree, handles)
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(400))]

    /// 5603d00df · fa3a894bc
    #[test]
    fn auto_height_container_ends_at_the_lowest_child_margin_box(
        style in container_style(),
        children in prop::collection::vec(child(), 1..7),
    ) {
        let mut nodes: Vec<String> = children
            .iter()
            .map(|c| format!(
                r#"{{"style":{{"width":"{}px","height":"{}px","flexShrink":0,"marginTop":"{}px","marginRight":"{}px","marginBottom":"{}px","marginLeft":"{}px"}},"children":[]}}"#,
                c.w, c.h, c.mt, c.mr, c.mb, c.ml
            ))
            .collect();
        let ids: Vec<String> = (0..children.len()).map(|i| i.to_string()).collect();
        nodes.push(format!(
            r#"{{"style":{{{style},"width":"300px","height":"auto"}},"children":[{}]}}"#,
            ids.join(",")
        ));
        let batch = format!("[{}]", nodes.join(","));
        let (tree, handles) = build(&batch, 300.0);
        let container = tree.get_layout(*handles.last().unwrap());
        let mut lowest: f32 = 0.0;
        for (i, c) in children.iter().enumerate() {
            let l = tree.get_layout(handles[i]);
            lowest = lowest.max(l.y + l.height + c.mb as f32);
        }
        prop_assert!(
            (container.height - lowest).abs() <= TOL,
            "{batch}\ncontainer height {} ≠ lowest margin-box bottom {lowest}",
            container.height
        );
    }

    /// 8282d9efb
    #[test]
    fn auto_width_box_and_its_margins_fill_the_parent_content_box(
        parent in prop::sample::select(vec![
            r#""display":"block""#,
            r#""display":"flex","flexDirection":"column""#,
            r#""display":"flex","flexDirection":"column","alignItems":"stretch""#,
        ]),
        boxed in prop::sample::select(vec!["block", "flex", "grid"]),
        parent_w in 100u32..400,
        ml in 0u32..40,
        mr in 0u32..40,
        inner_h in 5u32..40,
    ) {
        let batch = format!(
            r#"[
              {{"style":{{"width":"100%","height":"{inner_h}px"}},"children":[]}},
              {{"style":{{"display":"{boxed}","marginLeft":"{ml}px","marginRight":"{mr}px"}},"children":[0]}},
              {{"style":{{{parent},"width":"{parent_w}px"}},"children":[1]}}
            ]"#
        );
        let (tree, handles) = build(&batch, parent_w as f32);
        let inner = tree.get_layout(handles[0]);
        let middle = tree.get_layout(handles[1]);
        prop_assert!(
            (middle.width + (ml + mr) as f32 - parent_w as f32).abs() <= TOL,
            "{batch}\nbox {} + margins {} ≠ parent {parent_w}",
            middle.width, ml + mr
        );
        prop_assert!(
            (inner.width - middle.width).abs() <= TOL,
            "{batch}\n100% child {} ≠ box {}",
            inner.width, middle.width
        );
    }

    /// 463ccc83c
    #[test]
    fn stretched_absolute_box_lays_out_its_children_in_the_stretched_size(
        boxed in prop::sample::select(vec![
            r#""display":"block""#,
            r#""display":"flex","flexDirection":"column""#,
            r#""display":"flex","flexDirection":"row""#,
            r#""display":"grid","gridTemplateColumns":["1fr"]"#,
        ]),
        parent_w in 120u32..400,
        parent_h in 80u32..300,
        insets in (0u32..50, 0u32..50, 0u32..30, 0u32..30),
    ) {
        let (l, r, t, b) = insets;
        let batch = format!(
            r#"[
              {{"style":{{"display":"block","width":"100%","height":"100%"}},"children":[]}},
              {{"style":{{{boxed},"position":"absolute","insetLeft":"{l}px","insetRight":"{r}px","insetTop":"{t}px","insetBottom":"{b}px"}},"children":[0]}},
              {{"style":{{"display":"block","position":"relative","width":"{parent_w}px","height":"{parent_h}px"}},"children":[1]}}
            ]"#
        );
        let mut tree = LayoutTree::new();
        let handles = tree.build_tree_batch(&batch).expect("batch build");
        for pass in 0..2 {
            tree.compute_layout(handles[2], parent_w as f32, parent_h as f32);
            let inner = tree.get_layout(handles[0]);
            let boxed = tree.get_layout(handles[1]);
            prop_assert!(
                (boxed.width - (parent_w - l - r) as f32).abs() <= TOL
                    && (boxed.height - (parent_h - t - b) as f32).abs() <= TOL,
                "pass {pass}\n{batch}\nbox {boxed:?}"
            );
            prop_assert!(
                (inner.width - boxed.width).abs() <= TOL && (inner.height - boxed.height).abs() <= TOL,
                "pass {pass}\n{batch}\n100% child {inner:?} ≠ box {boxed:?}"
            );
        }
    }

    /// 94c9a0d52 — 증분 = 처음부터
    #[test]
    fn incremental_layout_equals_a_fresh_tree(
        init in prop::collection::vec(0usize..100, NODES),
        ops in prop::collection::vec(op(), 1..12),
    ) {
        let mut styles: Vec<String> = (0..NODES).map(|i| pick(i, init[i])).collect();
        let mut viewport = (800.0f32, 600.0f32);
        let mut tree = LayoutTree::new();
        tree.set_viewport(viewport.0, viewport.1);
        let handles = tree.build_tree_batch(&batch_of(&styles)).expect("build");
        tree.compute_layout(handles[NODES - 1], 500.0, -1.0);
        for op in &ops {
            match *op {
                Op::Viewport(w, h) => {
                    viewport = (w as f32, h as f32);
                    tree.set_viewport(viewport.0, viewport.1);
                }
                Op::Style(node, choice) => {
                    let node = node % NODES;
                    styles[node] = pick(node, choice);
                    let style: NodeStyle = serde_json::from_str(&styles[node]).expect("style");
                    tree.update_style(handles[node], style);
                }
            }
            tree.compute_layout(handles[NODES - 1], 500.0, -1.0);
            let mut fresh = LayoutTree::new();
            fresh.set_viewport(viewport.0, viewport.1);
            let fh = fresh.build_tree_batch(&batch_of(&styles)).expect("fresh build");
            fresh.compute_layout(fh[NODES - 1], 500.0, -1.0);
            for i in 0..NODES {
                let (a, b) = (tree.get_layout(handles[i]), fresh.get_layout(fh[i]));
                prop_assert!(
                    (a.x - b.x).abs() <= TOL && (a.y - b.y).abs() <= TOL
                        && (a.width - b.width).abs() <= TOL && (a.height - b.height).abs() <= TOL,
                    "after {op:?} node {i}: incremental {a:?} ≠ fresh {b:?}\nviewport {viewport:?}\n{}",
                    batch_of(&styles)
                );
            }
        }
    }
}

/// leaf 0 · 1 → 상자 2, leaf 3 · 4 → 상자 5, 상자 2 · 5 → root 6 (post-order).
const NODES: usize = 7;
const LEAVES: [&str; 6] = [
    r#"{"width":"30px","height":"20px"}"#,
    r#"{"width":"20vw","height":"15px"}"#,
    r#"{"width":"50%","height":"10vh"}"#,
    r#"{"width":"10vh","height":"5vw","flexShrink":0}"#,
    r#"{"width":"60px","height":"30px","marginTop":"4px","marginBottom":"6px"}"#,
    r#"{"minWidth":"40px","height":"12px","flexGrow":1}"#,
];
const BOXES: [&str; 6] = [
    r#"{"display":"flex","flexDirection":"row"}"#,
    r#"{"display":"flex","flexDirection":"column","width":"30vw"}"#,
    r#"{"display":"grid","gridTemplateColumns":["1fr","auto"]}"#,
    r#"{"display":"block","paddingLeft":"8px","width":"50%"}"#,
    r#"{"display":"flex","flexWrap":"wrap","width":"fit-content"}"#,
    r#"{"display":"grid","gridTemplateColumns":["10vw","1fr"],"rowGap":"4px"}"#,
];
const ROOTS: [&str; 3] = [
    r#"{"display":"flex","flexDirection":"column","width":"500px"}"#,
    r#"{"display":"flex","flexDirection":"row","width":"500px","alignItems":"flex-start"}"#,
    r#"{"display":"grid","gridTemplateColumns":["1fr","1fr"],"width":"500px"}"#,
];

fn pick(node: usize, choice: usize) -> String {
    match node {
        6 => ROOTS[choice % ROOTS.len()],
        2 | 5 => BOXES[choice % BOXES.len()],
        _ => LEAVES[choice % LEAVES.len()],
    }
    .to_string()
}

fn batch_of(styles: &[String]) -> String {
    let children = ["[]", "[]", "[0,1]", "[]", "[]", "[3,4]", "[2,5]"];
    let nodes: Vec<String> = styles
        .iter()
        .zip(children)
        .map(|(s, c)| format!(r#"{{"style":{s},"children":{c}}}"#))
        .collect();
    format!("[{}]", nodes.join(","))
}

#[derive(Debug, Clone)]
enum Op {
    Viewport(u32, u32),
    Style(usize, usize),
}

fn op() -> impl Strategy<Value = Op> {
    prop_oneof![
        (200u32..1600, 200u32..1200).prop_map(|(w, h)| Op::Viewport(w, h)),
        (0usize..NODES, 0usize..100).prop_map(|(n, c)| Op::Style(n, c)),
    ]
}
