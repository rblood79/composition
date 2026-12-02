/**
 * ADR-328 Phase 1 — `layers` 의 검증 (breakdown §3 진단 7 종) · 필드 참조 (§3.1 `chartFieldRefs`).
 */
import { describe, expect, it } from "vitest";
import {
  CHART_LAYERS_MAX,
  resolveChartLayers,
  type ChartLayer,
} from "../layers";
import { chartLayerIdentity } from "../presentation";
import { chartFieldRefs, reconcileChartRoles } from "../roles";
import type { ChartProps, ChartRow } from "../types";

const ROWS: ChartRow[] = [
  { month: "M1", value: 1, target: 5, low: 0 },
  { month: "M2", value: 2, target: 6, low: 1 },
];

const resolve = (
  layers: unknown,
  chartType: ChartProps["chartType"] = "radialArea",
) => resolveChartLayers({ chartType, layers } as never, ROWS);
const codes = (layers: unknown, chartType?: ChartProps["chartType"]) =>
  resolve(layers, chartType).diagnostics.map((d) => [d.code, d.value]);

describe("ADR-328 — resolveChartLayers", () => {
  it("layers 없음 · 빈 배열 = 레이어 0 · 진단 0 (HC1)", () => {
    for (const layers of [undefined, null, []])
      expect(resolve(layers)).toEqual({
        group: null,
        layers: [],
        diagnostics: [],
      });
  });

  it("검증을 지난 레이어 — 풀린 값 열 · 이름 · identity · 띠 · 그 종류의 옵션만", () => {
    const layer: ChartLayer = {
      id: "L1",
      type: "radialScatter",
      value: "target",
      colorToken: "--chart-series-3",
      radius: [20, 60],
      dotRadius: 5,
    };
    const out = resolve([
      layer,
      { id: "L2", type: "radialArea", value: "low", label: "Low" },
    ]);
    expect(out.diagnostics).toEqual([]);
    expect(out.group).toBe("polar");
    expect(out.layers).toEqual([
      {
        layer,
        id: "L1",
        type: "radialScatter",
        value: "target",
        name: "target",
        index: 0,
        identity: '["layer","L1"]',
        radius: [20, 60],
        options: { dotRadius: 5 },
      },
      {
        layer: { id: "L2", type: "radialArea", value: "low", label: "Low" },
        id: "L2",
        type: "radialArea",
        value: "low",
        name: "Low",
        index: 1,
        identity: chartLayerIdentity("L2"),
        options: {},
      },
    ]);
  });

  it("layers.invalid — 배열이 아님 · 객체가 아님 · 모르는 키 · 잘못된 값", () => {
    expect(codes("x")).toEqual([["layers.invalid", undefined]]);
    expect(
      codes([
        7,
        { id: "a", type: "radialArea", value: "target", stackType: "stacked" },
        { id: "b", type: "radialArea", value: "target", colorToken: "red" },
        { id: "c", type: "radialArea", value: "target", radius: [60, 20] },
        { id: "d", type: "radialArea", value: "target", radius: [0, 120] },
        { id: "", type: "radialArea", value: "target" },
        // (극좌표 레이어는 값 축 · 범위 띠 · 계산 선 키를 받지 않는다.)
        { id: "e", type: "radialArea", value: "target", axis: "secondary" },
        { id: "f", type: "radialScatter", value: "target", curve: "linear" },
      ]),
    ).toEqual([
      ["layers.invalid", "0"],
      ["layers.invalid", "a"],
      ["layers.invalid", "b"],
      ["layers.invalid", "c"],
      ["layers.invalid", "d"],
      ["layers.invalid", "5"],
      ["layers.invalid", "e"],
      ["layers.invalid", "f"],
    ]);
  });

  it("layers.unsupportedBase — 레이어를 받지 않는 종류", () => {
    expect(codes([{ id: "a", type: "line", value: "target" }], "pie")).toEqual([
      ["layers.unsupportedBase", "pie"],
    ]);
  });

  it("layers.typeMismatch — 묶음이 다른 종류 · 모르는 종류", () => {
    const out = resolve([
      { id: "a", type: "line", value: "target" },
      { id: "b", type: "donut", value: "target" },
      { id: "ok", type: "radialColumn", value: "target" },
    ]);
    expect(out.diagnostics.map((d) => [d.code, d.value])).toEqual([
      ["layers.typeMismatch", "a"],
      ["layers.typeMismatch", "b"],
    ]);
    expect(out.layers.map((l) => l.id)).toEqual(["ok"]);
  });

  it("layers.duplicateId — 뒤의 것을 뺀다", () => {
    const out = resolve([
      { id: "a", type: "radialArea", value: "target" },
      { id: "a", type: "radialScatter", value: "low" },
    ]);
    expect(out.diagnostics.map((d) => [d.code, d.value])).toEqual([
      ["layers.duplicateId", "a"],
    ]);
    expect(out.layers.map((l) => l.type)).toEqual(["radialArea"]);
  });

  it("layers.valueMissing — 빈 참조 · 풀리지 않는 참조 · 행에 없는 열", () => {
    expect(
      codes([
        { id: "a", type: "radialArea", value: "" },
        { id: "b", type: "radialArea", value: "#gone" },
        { id: "c", type: "radialArea", value: "nope" },
      ]),
    ).toEqual([
      ["layers.valueMissing", "a:value"],
      ["layers.valueMissing", "b:value"],
      ["layers.valueMissing", "c:value"],
    ]);
  });

  it(`layers.tooMany — ${CHART_LAYERS_MAX + 1} 번째부터`, () => {
    const many = Array.from({ length: CHART_LAYERS_MAX + 2 }, (_, i) => ({
      id: `L${i}`,
      type: "radialScatter",
      value: "target",
    }));
    const out = resolve(many);
    expect(out.layers).toHaveLength(CHART_LAYERS_MAX);
    expect(out.diagnostics.map((d) => [d.code, d.value])).toEqual([
      ["layers.tooMany", "L8"],
      ["layers.tooMany", "L9"],
    ]);
  });
});

describe("ADR-328 §3.1 — chartFieldRefs", () => {
  it("역할 prop + 레이어의 value · valueLow (빈 글자 제외)", () => {
    expect(
      chartFieldRefs({
        chartType: "bar",
        dimension: "#f1",
        metric: "value",
        color: "",
        valueFields: ["#f2", "b"],
        layers: [
          { id: "L1", type: "line", value: "#f3" },
          { id: "L2", type: "area", value: "hi", valueLow: "#f4" },
          { id: "L3", type: "line", value: "" },
          null,
        ],
      }).sort(),
    ).toEqual(["#f1", "#f2", "#f3", "#f4", "b", "hi", "value"]);
  });

  it("props 가 객체가 아니면 빈 목록", () => {
    expect(chartFieldRefs(null)).toEqual([]);
    expect(chartFieldRefs("x")).toEqual([]);
  });
});

describe("ADR-328 §3.1 — 원천이 바뀔 때의 레이어 값 필드 (`reconcileChartRoles`)", () => {
  const columns = [
    { key: "month", id: "f-month", type: "string" as const },
    { key: "actual", id: "f-actual", type: "number" as const },
    { key: "floor", type: "number" as const },
    { key: "note", id: "f-note", type: "string" as const },
  ];
  const base = {
    chartType: "bar" as const,
    dimension: "#f-month",
    metric: "#f-actual",
  };
  const layersOf = (layers: unknown[]) =>
    reconcileChartRoles({ props: { ...base, layers }, columns }).layers;

  it("숫자 열로 남은 참조는 그대로 (patch 없음) — id 참조는 id 로, key 참조는 key 로", () => {
    expect(
      reconcileChartRoles({
        props: {
          ...base,
          layers: [
            { id: "L1", type: "line", value: "#f-actual" },
            { id: "L2", type: "area", value: "#f-actual", valueLow: "floor" },
          ],
        },
        columns,
      }),
    ).toEqual({});
  });

  it('사라졌거나 형이 달라진 슬롯만 `""` — 나머지 키 · 다른 슬롯은 그대로', () => {
    expect(
      layersOf([
        {
          id: "L1",
          type: "line",
          value: "#f-gone",
          label: "Goal",
          axis: "secondary",
        },
        { id: "L2", type: "line", value: "#f-note" },
        { id: "L3", type: "area", value: "#f-actual", valueLow: "gone" },
        { id: "L4", type: "area", value: "gone", valueLow: "floor" },
        { id: "L5", type: "area", value: "#f-actual" },
      ]),
    ).toEqual([
      { id: "L1", type: "line", value: "", label: "Goal", axis: "secondary" },
      { id: "L2", type: "line", value: "" },
      { id: "L3", type: "area", value: "#f-actual", valueLow: "" },
      { id: "L4", type: "area", value: "", valueLow: "floor" },
      // 처음부터 아래 필드가 없는 일반 면 — 생략 상태 그대로.
      { id: "L5", type: "area", value: "#f-actual" },
    ]);
  });

  it("비운 슬롯의 레이어는 그리지 않는다 (`layers.valueMissing`)", () => {
    const out = resolve([
      { id: "a", type: "radialArea", value: "" },
      { id: "b", type: "radialArea", value: "target" },
    ]);
    expect(out.diagnostics.map((d) => [d.code, d.value])).toEqual([
      ["layers.valueMissing", "a:value"],
    ]);
    expect(out.layers.map((l) => l.id)).toEqual(["b"]);
  });
});

describe("ADR-328 HC4 — 레이어 모듈은 첫 화면 번들 밖이다", () => {
  // `layers.ts` (검증) · `layerGroups.ts` (묶음 표) 를 값으로 import 하는 곳은 family chunk 뿐이다 — 첫 화면 모듈
  //   (`roles.ts` · `authoring.ts` · `types.ts` · `selection.ts` …) 이 값으로 읽으면 Builder initial 이 그만큼 커진다.
  it("chart 최상위 모듈은 값으로 import 하지 않고 barrel 은 타입만 내보낸다", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const dir = resolve(__dirname, "..");
    const read = (name: string) => readFileSync(resolve(dir, name), "utf8");
    const offenders = readdirSync(dir)
      .filter((name) => /\.tsx?$/.test(name))
      .filter((name) => !["layers.ts", "layerGroups.ts"].includes(name))
      .filter((name) =>
        /^(import|export) (?!type\b)[^;]*from "\.\/(layers|layerGroups)";/m.test(
          read(name),
        ),
      );
    expect(offenders).toEqual([]);
    expect(read("index.ts")).toContain('export type * from "./layers";');
  });
});
