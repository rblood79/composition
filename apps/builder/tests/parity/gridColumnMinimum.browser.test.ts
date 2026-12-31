import { beforeAll, describe, expect, it } from "vitest";

import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";

import {
  domLeg,
  engineLeg,
  type CaseNode,
  type ParityCase,
  type StyleRecord,
} from "./harness";

/**
 * 열의 `auto` 최소 크기 — CSS-GRID-1 §12.5 minimum contribution · §6.6 자동 최소 크기.
 *
 * `auto` · `fr` 열은 아이템의 내용이 아니라 **최소 기여**까지 줄어든다: 명시 `min-width` 가 있으면
 * 그 값, scroll container 면 padding · border 만. 엔진은 늘 min-content 를 써서 휴대폰 폭의 앱 헤더
 * (`1fr auto 1fr` · 양 끝 `min-width: 0`) 가 126 / 200 이었다 (Chrome 163 / 163).
 */
const row: StyleRecord = { display: "flex" };
const kid = (width: number): StyleRecord => ({
  width: `${width}px`,
  height: "20px",
  flexShrink: 0,
});

/** 양 끝 아이템 (내용 80 · 200) 과 빈 가운데. */
function gridCase(
  name: string,
  cols: string[],
  item: StyleRecord,
  grid: StyleRecord = {},
  kids: [number, number] = [40, 100],
): ParityCase {
  const nodes = [
    { label: "a1", style: kid(kids[0]) },
    { label: "a2", style: kid(kids[0]) },
    { label: "a", style: { ...row, ...item }, children: [0, 1] },
    { label: "b1", style: kid(kids[1]) },
    { label: "b2", style: kid(kids[1]) },
    { label: "b", style: { ...row, ...item }, children: [3, 4] },
    {
      label: "grid",
      style: {
        display: "grid",
        width: "358px",
        gridTemplateColumns: cols,
        columnGap: "16px",
        ...grid,
      },
      children: [2, 5],
    },
    {
      label: "root",
      style: { display: "block", width: "400px" },
      children: [6],
    },
  ] as unknown as CaseNode[];
  return { name, availW: 400, availH: 600, nodes };
}

const COLUMNS = [
  ["1fr", "1fr"],
  ["auto", "1fr"],
  ["1fr", "auto"],
  ["auto", "auto"],
  ["minmax(auto, 1fr)", "2fr"],
  ["min-content", "1fr"],
  ["1fr", "max-content"],
  ["fit-content(60px)", "1fr"],
  ["minmax(auto, 60px)", "1fr"],
  ["minmax(min-content, 1fr)", "1fr"],
];
const ITEMS: [string, StyleRecord][] = [
  ["그대로", {}],
  ["min-width 0", { minWidth: "0px" }],
  ["min-width 50", { minWidth: "50px" }],
  ["min-width 0 · padding", { minWidth: "0px", paddingLeft: "10px" }],
  ["min-width 0 · margin", { minWidth: "0px", marginLeft: "10px" }],
  ["overflow hidden", { overflowX: "hidden", overflowY: "hidden" }],
  [
    "overflow hidden · padding",
    { overflowX: "hidden", overflowY: "hidden", paddingLeft: "10px" },
  ],
  ["width 90 · min-width 0", { width: "90px", minWidth: "0px" }],
  ["width 50% · min-width 0", { width: "50%", minWidth: "0px" }],
];
const CASES = COLUMNS.flatMap((cols) =>
  ITEMS.flatMap(([name, item]) => [
    gridCase(`${cols.join(" ")} — ${name}`, cols, item),
    gridCase(`${cols.join(" ")} — ${name} · 좁은 grid`, cols, item, {
      width: "150px",
    }),
  ]),
).concat([
  gridCase(
    "fit-content grid — min-width 0",
    ["1fr", "1fr"],
    { minWidth: "0px" },
    {
      width: "fit-content",
    },
  ),
  gridCase(
    "fit-content grid — auto",
    ["auto", "auto"],
    { minWidth: "0px" },
    {
      width: "fit-content",
    },
  ),
  gridCase(
    "justify-content start",
    ["auto", "auto"],
    { minWidth: "0px" },
    {
      justifyContent: "start",
      width: "150px",
    },
  ),
]);

/**
 * 다른 grid 의 `1fr` 칸에 든 grid — 바깥 열은 안쪽 grid 의 min-content 폭까지만 줄어든다. 그 폭도 최소
 * 기여의 합이다 (메뉴 240 + 앱 헤더, 태블릿 대시보드).
 */
function nestedCase(
  name: string,
  cols: string[],
  item: StyleRecord,
  outer: string[],
): ParityCase {
  const inner = gridCase(name, cols, item, { width: "auto" });
  const nodes = [
    ...(
      inner.nodes as unknown as {
        label: string;
        style: StyleRecord;
        children?: number[];
      }[]
    ).slice(0, 7),
    { label: "navKid", style: { width: "140px", height: "20px" } },
    {
      label: "nav",
      style: { display: "block", width: "100%", maxWidth: "140px" },
      children: [7],
    },
    {
      label: "outer",
      style: {
        display: "grid",
        width: "400px",
        gridTemplateColumns: outer,
      },
      children: [8, 6],
    },
    {
      label: "root",
      style: { display: "block", width: "400px" },
      children: [9],
    },
  ] as unknown as CaseNode[];
  return { name, availW: 400, availH: 600, nodes };
}
const NESTED = COLUMNS.flatMap((cols) =>
  ITEMS.flatMap(([name, item]) => [
    nestedCase(`${cols.join(" ")} — ${name} · 1fr 칸 안`, cols, item, [
      "auto",
      "1fr",
    ]),
    nestedCase(`${cols.join(" ")} — ${name} · min-content 칸 안`, cols, item, [
      "1fr",
      "min-content",
    ]),
  ]),
);

describe("grid 열의 자동 최소 크기 — CSS 대조", () => {
  beforeAll(async () => {
    await initEngineWasm();
  });
  it.each(CASES)("$name", ({ nodes, availW, availH }) => {
    const dom = domLeg(nodes, availW);
    const engine = engineLeg(nodes, availW, availH);
    for (const at of [2, 5, 6]) {
      expect
        .soft(engine[at].x, `${nodes[at].label}.x`)
        .toBeCloseTo(dom[at].x, 0);
      expect
        .soft(engine[at].w, `${nodes[at].label}.w`)
        .toBeCloseTo(dom[at].w, 0);
    }
  });
  it.each(NESTED)("$name", ({ nodes, availW, availH }) => {
    const dom = domLeg(nodes, availW);
    const engine = engineLeg(nodes, availW, availH);
    for (const at of [2, 5, 6, 8, 9]) {
      expect
        .soft(engine[at].x, `${nodes[at].label}.x`)
        .toBeCloseTo(dom[at].x, 0);
      expect
        .soft(engine[at].w, `${nodes[at].label}.w`)
        .toBeCloseTo(dom[at].w, 0);
    }
  });
  it("앱 헤더의 좌우 칸은 같은 폭이다", () => {
    const { nodes } = gridCase("header", ["1fr", "1fr"], { minWidth: "0px" });
    expect(domLeg(nodes, 400)[2].w).toBe(171);
    expect(engineLeg(nodes, 400, 600)[2].w).toBe(171);
  });
});
