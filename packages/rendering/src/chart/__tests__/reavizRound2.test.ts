/**
 * reaviz 프로퍼티 2번 묶음 (2026-12-01, 사용자 「추천 순서대로」) — treemap `paddingTop` · `paddingOuter`, sankey 흐름
 * 불투명도 · `nodeSort`, pie `displayAllLabels`, bar `minHeight` (Recharts `minPointSize`). DOM (Recharts) 대조는
 * `reavizSeriesProps.browser.test.tsx`.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { networkFamily } from "../families/network";
import { sankeyGraph, sankeyPlace } from "../families/network/flow";
import { loadChartFamily } from "../families/registry";
import { applyBarMinLength, chartBarStyle } from "../marks/bar";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  FamilyChartType,
  Mark,
} from "../types";

const SIZE = { width: 480, height: 300 };
const scene = (patch: Partial<ChartProps>, rows: ChartRow[]): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, ...patch } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const family = (type: FamilyChartType, patch: Partial<ChartProps> = {}) =>
  scene(
    {
      ...getChartDescriptor(type).defaults,
      chartType: type,
      ...networkFamily.sampleProps(type),
      ...patch,
    },
    networkFamily.sample(type),
  );
type RectMark = Extract<Mark, { kind: "rect" }>;
type PathMark = Extract<Mark, { kind: "path" }>;
type TextMark = Extract<Mark, { kind: "text" }>;

beforeAll(async () => {
  await loadChartFamily("network");
});

describe("bar barMinHeight — reaviz Bar minHeight = Recharts minPointSize", () => {
  it("짧은 막대만 늘린다 — 양수 · 0 은 값 쪽, 음수는 반대쪽, 바닥선 쪽 끝은 그대로", () => {
    const up = { x: 0, y: 98, w: 10, h: 2 };
    applyBarMinLength(up, 3, "vertical", 8);
    expect(up).toEqual({ x: 0, y: 92, w: 10, h: 8 });
    const zero = { x: 0, y: 100, w: 10, h: 0 };
    applyBarMinLength(zero, 0, "vertical", 8);
    expect(zero).toEqual({ x: 0, y: 92, w: 10, h: 8 });
    const down = { x: 0, y: 100, w: 10, h: 2 };
    applyBarMinLength(down, -3, "vertical", 8);
    expect(down).toEqual({ x: 0, y: 100, w: 10, h: 8 });
    const right = { x: 50, y: 0, w: 2, h: 10 };
    applyBarMinLength(right, 3, "horizontal", 8);
    expect(right).toEqual({ x: 50, y: 0, w: 8, h: 10 });
    const left = { x: 48, y: 0, w: 2, h: 10 };
    applyBarMinLength(left, -3, "horizontal", 8);
    expect(left).toEqual({ x: 42, y: 0, w: 8, h: 10 });
    const long = { x: 0, y: 0, w: 10, h: 40 };
    applyBarMinLength(long, 3, "vertical", 8);
    expect(long).toEqual({ x: 0, y: 0, w: 10, h: 40 });
    expect(
      chartBarStyle({ barMinHeight: 999 }, { barRadius: 0 }).minHeight,
    ).toBe(100);
  });
  it("scene — 작은 값 막대가 최소 길이", () => {
    const rows: ChartRow[] = [
      { category: "A", value: 100 },
      { category: "B", value: 0.5 },
    ];
    const bars = (s: ChartScene) =>
      s.marks.filter((m) => m.kind === "rect") as RectMark[];
    const base = bars(scene({ chartType: "bar" }, rows));
    const min = bars(scene({ chartType: "bar", barMinHeight: 12 }, rows));
    expect(base[1].h).toBeLessThan(12);
    expect(min[1].h).toBe(12);
    expect(min[1].y + min[1].h).toBeCloseTo(base[1].y + base[1].h, 1);
    expect(min[0]).toEqual(base[0]);
  });
});

describe("pie displayAllLabels — reaviz PieArcSeries", () => {
  const rows: ChartRow[] = [
    { category: "Big", value: 97 },
    { category: "Mid", value: 30 },
    { category: "Tiny", value: 1 },
  ];
  it("6° 미만 조각도 바깥 이름표", () => {
    const names = (s: ChartScene) =>
      (s.marks as TextMark[])
        .filter((m) => m.kind === "text" && m.role === "value")
        .map((m) => m.text);
    const base = names(
      scene(
        { chartType: "pie", showValueLabels: true, labelKey: "category" },
        rows,
      ),
    );
    const all = names(
      scene(
        {
          chartType: "pie",
          showValueLabels: true,
          labelKey: "category",
          displayAllLabels: true,
        },
        rows,
      ),
    );
    expect(base).not.toContain("Tiny");
    expect(all).toContain("Tiny");
  });
});

describe("sankey — reaviz SankeyLink opacity · Sankey nodeSort", () => {
  const linkStops = (s: ChartScene) =>
    (s.marks as PathMark[])
      .filter((m) => m.kind === "path" && m.fillGradient?.stops.length === 2)
      .map((m) => m.fillGradient!.stops[0].opacity);
  it("linkOpacity — 흐름 칠 (기본 32 % · 고른 노드에 닿는 흐름 +23)", () => {
    const base = linkStops(family("sankey"));
    expect(new Set(base)).toEqual(new Set([0.32]));
    const half = linkStops(
      family("sankey", { linkOpacity: 50, highlight: "max" }),
    );
    expect(new Set(half)).toEqual(new Set([0.5, 0.73]));
  });
  it("nodeSort — input 은 입력 순서 고정 · value 는 큰 값부터 · auto 는 위치 순 (d3-sankey)", () => {
    const links = [
      { source: "A", target: "Small", value: 1, row: 0 },
      { source: "A", target: "Big", value: 9, row: 1 },
      { source: "B", target: "Big", value: 5, row: 2 },
    ];
    const order = (o: "auto" | "input" | "value") => {
      const g = sankeyGraph(links);
      sankeyPlace(g, {
        x0: 0,
        y0: 0,
        width: 300,
        height: 200,
        nodeWidth: 10,
        nodePadding: 10,
        order: o,
      });
      return g.nodes
        .filter((n) => n.layer === 1)
        .sort((a, b) => a.y0 - b.y0)
        .map((n) => n.id);
    };
    expect(order("input")).toEqual(["Small", "Big"]);
    expect(order("value")).toEqual(["Big", "Small"]);
    // 위치 순 — 이완이 B · A 흐름에 따라 다시 놓는다 (input 과 같을 필요 없음, 결정적).
    expect(order("auto")).toEqual(order("auto"));
    // scene 도 prop 을 읽는다 — 표본 행은 세 순서가 같아 (입력 순서 = 큰 값 순서) 이 행으로 잰다.
    const rows: ChartRow[] = links.map((l) => ({
      source: l.source,
      target: l.target,
      value: l.value,
    }));
    const marksOf = (o: "auto" | "input" | "value") =>
      JSON.stringify(
        scene(
          {
            ...getChartDescriptor("sankey").defaults,
            chartType: "sankey",
            ...networkFamily.sampleProps("sankey"),
            nodeSort: o,
          },
          rows,
        ).marks,
      );
    expect(marksOf("input")).not.toBe(marksOf("value"));
  });
});

describe("treemap — reaviz TreeMap paddingTop · paddingOuter", () => {
  const leaves = (s: ChartScene) =>
    (s.marks as PathMark[]).filter((m) => m.brighten).map((m) => m.bbox);
  it("tilePaddingOuter — 묶음 안 칸이 네 변에서 여백만큼 안쪽", () => {
    // 기본 5 (reaviz `TreeMap` `paddingOuter`, 2026-12-01) — 0 과 비교한다.
    const base = leaves(family("treemap", { tilePaddingOuter: 0 }));
    expect(leaves(family("treemap"))[0].x).toBeCloseTo(base[0].x + 5, 1);
    const padded = leaves(family("treemap", { tilePaddingOuter: 6 }));
    expect(padded).toHaveLength(base.length);
    // 첫 칸 (첫 묶음 왼쪽 위) 이 오른쪽 · 아래로 6 밀린다.
    expect(padded[0].x).toBeCloseTo(base[0].x + 6, 1);
    expect(padded[0].y).toBeCloseTo(base[0].y + 6, 1);
  });
  it("tilePaddingTop — 머리글 높이 · 글자보다 낮으면 머리글 이름 없음", () => {
    const heads = (s: ChartScene) =>
      (s.marks as TextMark[]).filter(
        (m) => m.kind === "text" && m.role === "tick",
      );
    // 기본 30 (reaviz `TreeMap` `paddingTop`, 2026-12-01).
    const base = family("treemap");
    const tall = family("treemap", { tilePaddingTop: 50 });
    expect(leaves(tall)[0].y).toBeGreaterThan(leaves(base)[0].y);
    expect(heads(base).length).toBeGreaterThan(0);
    const none = family("treemap", { tilePaddingTop: 0 });
    expect(heads(none)).toHaveLength(0);
    expect(leaves(none)[0].y).toBeLessThan(leaves(base)[0].y);
  });
});
