/**
 * ADR-306 G3 (Canvas 층, Phase 5 network 4 종) — `chart_scene` 이 family scene 을 「복사만」 한다: Shape 좌표 = scene 마크 좌표,
 * paint 역할 = rule `chart.paint` 토큰 (없으면 `CHART_PAINT_FALLBACK_TOKENS`). family prop 은 Skia
 * allowlist (`pickChartFamilyProps`) 를 지나 scene 에 닿는다 — 빠지면 dumbbell 이 설정 오류가 된다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { SKIA_PRIMITIVES } from "../../../renderers/skiaPrimitives";
import {
  computeChartScene,
  CHART_DEFAULT_PROPS,
  resolveChartMetrics,
} from "../../computeChartScene";
import { CHART_PAINT_FALLBACK_TOKENS } from "../../paint";
import type { ChartProps } from "../../types";
import { loadChartFamily } from "../registry";
import { getChartDescriptor } from "../../authoring";
import { networkFamily, NETWORK_TYPES } from "../network";

beforeAll(async () => {
  await loadChartFamily("network");
  await loadChartFamily("look");
});
const TYPES = [...NETWORK_TYPES];
const familyOf = (_type: (typeof TYPES)[number]) => networkFamily;

const channel = {
  series: ["{color.a}"],
  axis: "{color.axis}",
  grid: "{color.grid}",
  reference: "{color.ref}",
  metrics: { padding: 12, fontSize: 11 },
  paint: { accent: "{color.accent-test}" },
};
const draw = (props: Record<string, unknown>, w = 480, h = 270) =>
  SKIA_PRIMITIVES.chart_scene!({
    props: {
      ...props,
      _containerWidth: w,
      _containerHeight: h,
      _chartRule: channel,
    },
    size: { height: h } as never,
    visual: undefined,
    paint: {
      backgroundColor: "{color.layer-1}",
      color: "{color.neutral}",
    } as never,
    style: undefined,
  }) as Array<Record<string, unknown>>;

describe("ADR-306 G3 — network Canvas = scene", () => {
  for (const type of TYPES)
    it(`${type} — rect · line · path 좌표와 paint 토큰`, () => {
      const props = {
        ...CHART_DEFAULT_PROPS,
        ...getChartDescriptor(type).defaults,
        chartType: type,
        ...familyOf(type).sampleProps(type),
        data: familyOf(type).sample(type),
      } as ChartProps & { data: unknown };
      const shapes = draw(props as never);
      const scene = computeChartScene(
        { ...(props as ChartProps), showTooltip: false },
        familyOf(type).sample(type),
        { width: 480, height: 270 },
        resolveChartMetrics(channel),
      );
      expect(scene.pending).toBeUndefined();
      expect(scene.diagnostics ?? []).toEqual([]);
      const rects = shapes.filter((s) => s.type === "rect");
      // (모서리가 둥근 상자는 Skia 가 path 로 그린다 — sankey 노드.)
      const sceneRects = scene.marks.filter(
        (m) => m.kind === "rect" && !m.radius,
      );
      expect(rects).toHaveLength(
        sceneRects.length + (scene.legend?.items.length ?? 0),
      );
      sceneRects.forEach((m, i) => {
        if (m.kind !== "rect") return;
        expect([
          rects[i].x,
          rects[i].y,
          rects[i].width,
          rects[i].height,
        ]).toEqual([m.x, m.y, m.w, m.h]);
        if (m.fillPaint)
          expect(rects[i].fill).toBe(
            m.fillPaint === "accent"
              ? "{color.accent-test}"
              : CHART_PAINT_FALLBACK_TOKENS[m.fillPaint],
          );
        if (m.fillOpacity !== undefined)
          expect(rects[i].fillAlpha).toBe(m.fillOpacity);
      });
      const paths = shapes.filter((s) => s.type === "path");
      const scenePaths = scene.marks.filter((m) => m.kind === "path");
      expect(paths.map((p) => p.d).slice(0, scenePaths.length)).toEqual(
        scenePaths.map((m) => m.kind === "path" && m.d),
      );
      expect(paths).toHaveLength(
        scenePaths.length +
          scene.marks.filter((m) => m.kind === "rect" && m.radius).length,
      );
      // paint 역할 칠의 불투명도 = scene 의 fillOpacity (미지정 1 — DOM 과 같은 기본값).
      scenePaths.forEach((m, i) => {
        const p = paths[i];
        if (m.kind === "path" && m.fillPaint)
          expect(p.fillAlpha).toBe(m.fillOpacity ?? 1);
      });
      const lines = shapes.filter((s) => s.type === "line");
      const sceneLines = [
        ...scene.axes.flatMap((a) => a.grid),
        ...scene.marks,
      ].filter((m) => m.kind === "line");
      expect(lines.map((l) => [l.x1, l.y1, l.x2, l.y2, l.strokeWidth])).toEqual(
        sceneLines.map(
          (m) => m.kind === "line" && [m.x1, m.y1, m.x2, m.y2, m.width ?? 1],
        ),
      );
      // Phase 5 — 칸 안 글자 (`on-fill`) 는 paint 역할 토큰으로 (DOM `--chart-paint-on-fill`).
      const sceneTexts = scene.marks.filter((m) => m.kind === "text");
      const texts = shapes.filter((s) => s.type === "text");
      for (const m of sceneTexts) {
        // 팔레트 색 글자 (word cloud — 2026-12-01) 는 시리즈 토큰 (이 channel 의 팔레트는 하나).
        if (m.kind === "text" && m.fillSeries !== undefined) {
          const shape = texts.find((t) => t.text === m.text);
          expect(shape?.fill, m.text).toBe("{color.a}");
          continue;
        }
        if (m.kind !== "text" || !m.paint) continue;
        const shape = texts.find((t) => t.text === m.text);
        expect(shape?.fill, m.text).toBe(CHART_PAINT_FALLBACK_TOKENS[m.paint]);
      }
    });
});

describe("ADR-306 Phase 5 — 기존 종류 보강 prop 이 Skia allowlist 를 지나 scene 에 닿는다", () => {
  const rows = [
    { category: "Mon", value: 12, series: "A" },
    { category: "Tue", value: 30, series: "A" },
    { category: "Mon", value: 20, series: "B" },
    { category: "Tue", value: 8, series: "B" },
  ];
  it("line endLabels · valueMax — 끝 이름표 글자 · 값 축 끝 100", () => {
    const shapes = draw({
      ...CHART_DEFAULT_PROPS,
      chartType: "line",
      color: "series",
      endLabels: true,
      valueMax: 100,
      data: rows,
    });
    const texts = shapes.filter((s) => s.type === "text").map((s) => s.text);
    expect(texts).toEqual(expect.arrayContaining(["A", "B", "100"]));
  });
  it("bar sort descending — 범주 눈금 순서 Tue (38) · Mon (32)", () => {
    const shapes = draw({
      ...CHART_DEFAULT_PROPS,
      chartType: "bar",
      color: "series",
      sort: "descending",
      data: rows,
    });
    const ticks = shapes
      .filter(
        (s) => s.type === "text" && (s.text === "Mon" || s.text === "Tue"),
      )
      .map((s) => s.text);
    expect(ticks).toEqual(["Tue", "Mon"]);
  });
});

// 2026-11-30 판독 — 칸 안 이름표는 그 칸 칠 토큰을 `inkOn` 으로 싣고, 변환기가 해석한 색에서 검정 · 흰색을
//   고른다 (테마가 칠 토큰을 덮어써도 같은 해석을 거친다).
describe("treemap 칸 안 이름표 — 칸 칠 토큰을 inkOn 으로", () => {
  it("칸 안 글자 shape 의 inkOn = 그 칸 rect 의 칠 토큰", () => {
    const props = {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("treemap").defaults,
      chartType: "treemap",
      ...networkFamily.sampleProps("treemap"),
      data: networkFamily.sample("treemap"),
    };
    const shapes = draw(props);
    // (묶음 상자가 칸 아래라 뒤에서 찾는다 — 상자는 둥근 칸을 감싸는 테두리의 `d` 로.)
    const cells = shapes.flatMap((s) => {
      const at =
        s.type === "path" &&
        /^M ([\d.]+),([\d.]+) h ([\d.]+) a ([\d.]+).* v ([\d.]+) a/.exec(
          String(s.d),
        );
      if (!at) return [];
      const [x, y, w, r, h] = at.slice(1).map(Number) as number[];
      return [{ x: x! - r!, y: y!, w: w! + r! * 2, h: h! + r! * 2, s }];
    });
    const inCell = shapes.filter((s) => s.type === "text" && s.inkOn);
    expect(inCell.length).toBeGreaterThan(0);
    for (const t of inCell) {
      const cell = [...cells]
        .reverse()
        .find(
          (r) =>
            (t.x as number) >= r.x &&
            (t.x as number) <= r.x + r.w &&
            (t.y as number) >= r.y &&
            (t.y as number) <= r.y + r.h,
        )!;
      expect(t.inkOn).toBe(cell.s.fill);
      expect(t.inkAlpha).toBe(cell.s.fillAlpha);
    }
  });

  it("칸 아래 화면 색 (`_inkBase` — composition root 파생) 이 있으면 그것이 inkBase, 없으면 Chart 상자 바탕", () => {
    const props = {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("treemap").defaults,
      chartType: "treemap",
      ...networkFamily.sampleProps("treemap"),
      data: networkFamily.sample("treemap"),
    };
    const inkBases = (extra: Record<string, unknown>) => [
      ...new Set(
        draw({ ...props, ...extra })
          .filter((s) => s.type === "text" && s.inkOn)
          .map((s) => s.inkBase),
      ),
    ];
    expect(inkBases({ _inkBase: "#000000" })).toEqual(["#000000"]);
    expect(inkBases({})).toEqual(["{color.layer-1}"]);
  });
});
