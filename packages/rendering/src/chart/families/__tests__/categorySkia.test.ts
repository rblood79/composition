/**
 * ADR-306 G3 (Canvas 층, Phase 3 category 12 종) — `chart_scene` 이 family scene 을 「복사만」 한다: Shape 좌표 = scene 마크 좌표,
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
import { barRectPath } from "../../marks/bar";
import type { ChartProps } from "../../types";
import { loadChartFamily } from "../registry";
import { getChartDescriptor } from "../../authoring";
import { categoryFamily, CATEGORY_TYPES } from "../category";

beforeAll(async () => {
  await loadChartFamily("category");
});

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

describe("ADR-306 G3 — category Canvas = scene", () => {
  for (const type of CATEGORY_TYPES)
    it(`${type} — rect · line · path 좌표와 paint 토큰`, () => {
      const props = {
        ...CHART_DEFAULT_PROPS,
        ...getChartDescriptor(type).defaults,
        chartType: type,
        ...categoryFamily.sampleProps(type),
        data: categoryFamily.sample(type),
      } as ChartProps & { data: unknown };
      const shapes = draw(props as never);
      const scene = computeChartScene(
        { ...(props as ChartProps), showTooltip: false },
        categoryFamily.sample(type),
        { width: 480, height: 270 },
        resolveChartMetrics(channel),
      );
      expect(scene.pending).toBeUndefined();
      expect(scene.diagnostics ?? []).toEqual([]);
      const rects = shapes.filter((s) => s.type === "rect");
      // gradient 칸 (marimekko — 2026-12-01) 은 Skia 가 같은 상자의 path 로 그린다 (`barRectPath`).
      const sceneRects = scene.marks.filter(
        (m) => m.kind === "rect" && !m.fillGradient && !m.radius,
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
      const scenePaths = scene.marks.filter(
        (m) =>
          m.kind === "path" ||
          (m.kind === "rect" && (m.fillGradient || m.radius)),
      );
      expect(paths.map((p) => p.d)).toEqual(
        scenePaths.map((m) =>
          m.kind === "path"
            ? m.d
            : m.kind === "rect" && barRectPath(m.x, m.y, m.w, m.h, m.radius),
        ),
      );
      // paint 역할 칠의 불투명도 = scene 의 fillOpacity (미지정 1 — DOM 과 같은 기본값).
      paths.forEach((p, i) => {
        const m = scenePaths[i];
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
    });

  it("pending (로드 전) 은 상자만 — Canvas 도 바탕 하나", async () => {
    const { __setChartFamilyLoaderForTest } = await import("../registry");
    const restore = __setChartFamilyLoaderForTest(
      "category",
      () => new Promise(() => undefined),
    );
    try {
      const shapes = draw({
        ...CHART_DEFAULT_PROPS,
        chartType: "funnel",
        dimension: "stage",
        metric: "users",
        data: [{ stage: "a", users: 1 }],
      });
      expect(shapes.map((s) => s.type)).toEqual(["roundRect"]);
    } finally {
      restore();
    }
  });
});
