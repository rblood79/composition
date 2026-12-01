/**
 * Venn 고정 모양 틀 (reaviz `VennDiagram` `type: "starEuler"` — `starEuler/venn1 ~ 5.json`, 원본은 upsetjs
 * `chartjs-chart-venn` (MIT) 의 모양). 집합 1 ~ 5 개의 원 · 타원과 영역마다 글자 자리 — 크기와 무관하게 모든 영역이 보인다
 * (4단계 D4b). 영역 조각 path (`arcs`) 는 옮기지 않았다 — 우리 venn 은 원을 반투명으로 겹쳐 그린다 (`venn.ts` 머리말).
 * `large` = 그 영역에 큰 호가 있다 (reaviz `VennLabel` — `showAll` 이 아니면 이런 영역에만 글자).
 */

export interface VennShapeSet {
  cx: number;
  cy: number;
  /** 원 반지름 — 없으면 타원 (`rx` · `ry` · `rotation` 도). */
  r?: number;
  rx?: number;
  ry?: number;
  rotation?: number;
  /** 집합 이름 자리 · 가로 정렬 · 세로 정렬 (reaviz `VennOuterLabel`). */
  text: readonly [number, number];
  align: "start" | "middle" | "end";
  verticalAlign?: "top" | "bottom";
}

export interface VennShapeArea {
  /** 틀 집합 번호 (크기 큰 집합부터 0). */
  sets: readonly number[];
  text: readonly [number, number];
  large: boolean;
}

export interface VennShape {
  sets: readonly VennShapeSet[];
  intersections: readonly VennShapeArea[];
  /** 틀 상자 [x, y, 폭, 높이]. */
  bb: readonly [number, number, number, number];
}

/** 집합 수 1 ~ 5 의 틀 (번호 = 집합 수 − 1). */
export const VENN_SHAPES: readonly VennShape[] = [
  {
    sets: [
      {
        cx: 0,
        cy: 0,
        r: 5,
        text: [3.5, -4],
        align: "start",
        verticalAlign: "bottom",
      },
    ],
    intersections: [{ sets: [0], text: [0, 0], large: false }],
    bb: [-5, -5, 10, 10],
  },
  {
    sets: [
      {
        cx: -4,
        cy: 0,
        r: 5,
        text: [-7.5, 4],
        align: "end",
        verticalAlign: "top",
      },
      {
        cx: 4,
        cy: 0,
        r: 5,
        text: [7.5, -4],
        align: "start",
        verticalAlign: "bottom",
      },
    ],
    intersections: [
      { sets: [0], text: [-4, 0], large: true },
      { sets: [1], text: [4, 0], large: true },
      { sets: [0, 1], text: [0, 0], large: false },
    ],
    bb: [-9, -5, 18, 10],
  },
  {
    sets: [
      { cx: -3.464, cy: -2, r: 5, text: [-7, -6], align: "end" },
      { cx: 3.464, cy: -2, r: 5, text: [7, -6], align: "start" },
      {
        cx: 0,
        cy: 4,
        r: 5,
        text: [4, 7.5],
        align: "start",
        verticalAlign: "top",
      },
    ],
    intersections: [
      { sets: [0], text: [-4.216, -2.434], large: true },
      { sets: [1], text: [4.216, -2.434], large: true },
      { sets: [2], text: [0, 4.869], large: true },
      { sets: [0, 1], text: [0, -2.404], large: false },
      { sets: [0, 2], text: [-2.082, 1.202], large: false },
      { sets: [1, 2], text: [2.082, 1.202], large: false },
      { sets: [0, 1, 2], text: [0, 0], large: false },
    ],
    bb: [-8.464, -7, 16.928, 16],
  },
  {
    sets: [
      {
        cx: 0.439,
        cy: -1.061,
        rx: 2.5,
        ry: 5,
        rotation: 45,
        text: [4.5, -4.5],
        align: "start",
        verticalAlign: "bottom",
      },
      {
        cx: 2.561,
        cy: 1.061,
        rx: 2.5,
        ry: 5,
        rotation: 45,
        text: [4, 3.75],
        align: "start",
        verticalAlign: "top",
      },
      {
        cx: -2.561,
        cy: 1.061,
        rx: 2.5,
        ry: 5,
        rotation: -45,
        text: [-4, 3.7],
        align: "end",
        verticalAlign: "top",
      },
      {
        cx: -0.439,
        cy: -1.061,
        rx: 2.5,
        ry: 5,
        rotation: -45,
        text: [-4.5, -4.5],
        align: "end",
        verticalAlign: "bottom",
      },
    ],
    intersections: [
      { sets: [0], text: [2.914, -3.536], large: false },
      { sets: [1], text: [5.036, -1.414], large: true },
      { sets: [2], text: [-5.036, -1.414], large: true },
      { sets: [3], text: [-2.914, -3.536], large: false },
      { sets: [0, 1], text: [3.205, -1.672], large: false },
      { sets: [0, 2], text: [-2.212, 1.591], large: false },
      { sets: [0, 3], text: [0, -1.87], large: false },
      { sets: [1, 2], text: [0, 3.393], large: false },
      { sets: [1, 3], text: [2.212, 1.591], large: false },
      { sets: [2, 3], text: [-3.205, -1.672], large: false },
      { sets: [0, 1, 2], text: [-0.766, 2.31], large: false },
      { sets: [0, 1, 3], text: [1.558, -0.056], large: false },
      { sets: [0, 2, 3], text: [-1.558, -0.056], large: false },
      { sets: [1, 2, 3], text: [0.766, 2.31], large: false },
      { sets: [0, 1, 2, 3], text: [0, 1.43], large: false },
    ],
    bb: [-6.5, -5, 13, 10],
  },
  {
    sets: [
      {
        cx: 0.5,
        cy: -1,
        rx: 2.5,
        ry: 5,
        rotation: 0,
        text: [2.25, -5],
        align: "start",
        verticalAlign: "bottom",
      },
      {
        cx: 1.106,
        cy: 0.167,
        rx: 2.5,
        ry: 5,
        rotation: 72,
        text: [4.5, 1.5],
        align: "start",
        verticalAlign: "top",
      },
      {
        cx: 0.183,
        cy: 1.103,
        rx: 2.5,
        ry: 5,
        rotation: 144,
        text: [4, 4],
        align: "start",
        verticalAlign: "bottom",
      },
      {
        cx: -0.992,
        cy: 0.515,
        rx: 2.5,
        ry: 5,
        rotation: 216,
        text: [-4.7, 2],
        align: "end",
        verticalAlign: "bottom",
      },
      {
        cx: -0.797,
        cy: -0.785,
        rx: 2.5,
        ry: 5,
        rotation: 288,
        text: [-4, -3.6],
        align: "end",
        verticalAlign: "bottom",
      },
    ],
    intersections: [
      { sets: [0], text: [0.5, -5], large: false },
      { sets: [1], text: [4.91, -1.07], large: false },
      { sets: [2], text: [2.534, 4.339], large: false },
      { sets: [3], text: [-3.343, 3.751], large: false },
      { sets: [4], text: [-4.601, -2.021], large: false },
      { sets: [0, 1], text: [2.741, -2.152], large: false },
      { sets: [0, 2], text: [0.5, 3.5], large: false },
      { sets: [0, 3], text: [1.653, -3.125], large: false },
      { sets: [0, 4], text: [-1.199, -3.272], large: false },
      { sets: [1, 2], text: [2.894, 1.942], large: false },
      { sets: [1, 3], text: [-3.174, 1.557], large: false },
      { sets: [1, 4], text: [3.483, 0.606], large: false },
      { sets: [2, 3], text: [-0.953, 3.352], large: false },
      { sets: [2, 4], text: [-2.462, -2.538], large: false },
      { sets: [3, 4], text: [-3.483, 0.13], large: false },
      { sets: [0, 1, 2], text: [1.457, 2.331], large: false },
      { sets: [0, 1, 3], text: [2.194, -2.334], large: false },
      { sets: [0, 1, 4], text: [2.667, -0.665], large: false },
      { sets: [0, 2, 3], text: [-0.403, 3.178], large: false },
      { sets: [0, 2, 4], text: [-1.542, -2.808], large: false },
      { sets: [0, 3, 4], text: [0.192, -2.742], large: false },
      { sets: [1, 2, 3], text: [-1.767, 2.106], large: false },
      { sets: [1, 2, 4], text: [2.898, 1.365], large: false },
      { sets: [1, 3, 4], text: [-3.147, 0.599], large: false },
      { sets: [2, 3, 4], text: [-2.548, -1.029], large: false },
      { sets: [0, 1, 2, 3], text: [-0.407, 2.31], large: false },
      { sets: [0, 1, 2, 4], text: [2.071, 1.101], large: false },
      { sets: [0, 1, 3, 4], text: [1.687, -1.63], large: false },
      { sets: [0, 2, 3, 4], text: [-1.028, -2.108], large: false },
      { sets: [1, 2, 3, 4], text: [-2.323, 0.327], large: false },
      { sets: [0, 1, 2, 3, 4], text: [0, 0], large: false },
    ],
    bb: [-5.5, -6, 11.6, 11.8],
  },
];
