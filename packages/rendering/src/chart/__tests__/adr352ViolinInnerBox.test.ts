// ADR-352 G-Visual — violin 안의 사분위 상자는 분포 칠 위에서 구분돼야 한다. 분포와 같은 계열의 색이면 안 보인다.
import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { CHART_DEFAULT_METRICS } from "../metrics";
import type { LineMark, PathMark } from "../types";

const rows = ["a", "b"].flatMap((category, g) =>
  Array.from({ length: 30 }, (_, i) => ({
    category,
    value: ((i * 7) % 31) + g * 40,
  })),
);

describe("violin 안쪽 사분위 상자", () => {
  it("violin — 가는 범위 선 · 둥근 안쪽 상자 · 중앙값 점 (both 의 중앙값은 선)", async () => {
    await loadChartFamily("distribution");
    const scene = computeChartScene(
      {
        chartType: "box",
        shape: "violin",
        dimension: "category",
        metric: "value",
      },
      rows,
      { width: 640, height: 360 },
      CHART_DEFAULT_METRICS,
    );
    const own = scene.marks.filter(
      (m): m is PathMark =>
        m.kind === "path" && !!m.brighten?.includes("group-0"),
    );
    expect(
      own.map((m) => m.fillSeries ?? m.fillPaint ?? m.strokePaint),
    ).toEqual([0, "surface", "surface", 0]);
    const [body, , box, dot] = own;
    expect(box!.bbox.w).toBeLessThanOrEqual(body!.bbox.w * 0.2);
    expect(dot!.bbox.w).toBeCloseTo(dot!.bbox.h, 1);
    expect(dot!.bbox.w).toBeLessThan(box!.bbox.w);
    expect(scene.marks.some((m) => m.kind === "line")).toBe(false);
  });
  for (const shape of ["both"] as const)
    it(`${shape} — 상자는 칠 위 대비색`, async () => {
      await loadChartFamily("distribution");
      const scene = computeChartScene(
        { chartType: "box", shape, dimension: "category", metric: "value" },
        rows,
        { width: 640, height: 360 },
        CHART_DEFAULT_METRICS,
      );
      const paths = scene.marks.filter(
        (m): m is PathMark =>
          m.kind === "path" &&
          !!m.brighten &&
          !m.strokePaint &&
          m.strokeSeries === undefined,
      );
      // 묶음마다 분포 하나 + 상자 하나
      expect(paths).toHaveLength(4);
      const boxes = paths.filter((_, i) => i % 2 === 1);
      expect(boxes.map((b) => b.fillPaint)).toEqual(["surface", "surface"]);
      expect(paths[0]!.fillPaint).not.toBe("surface");
    });

  it("violin 안 상자는 분포 폭의 일부다 — 넓으면 분포 모양을 가린다", async () => {
    await loadChartFamily("distribution");
    const scene = computeChartScene(
      {
        chartType: "box",
        shape: "both",
        dimension: "category",
        metric: "value",
      },
      rows,
      { width: 640, height: 360 },
      CHART_DEFAULT_METRICS,
    );
    const [violin, box] = scene.marks.filter(
      (m): m is PathMark => m.kind === "path" && !!m.brighten && !m.strokePaint,
    );
    expect(box!.bbox.w).toBeLessThanOrEqual(violin!.bbox.w * 0.2);
  });

  it("box — 중앙값 선은 강조 상자까지 칠 위 대비색", async () => {
    await loadChartFamily("distribution");
    const scene = computeChartScene(
      {
        chartType: "box",
        dimension: "category",
        metric: "value",
        highlight: ["max"],
      },
      rows,
      { width: 640, height: 360 },
      CHART_DEFAULT_METRICS,
    );
    const medians = scene.marks.filter(
      (m): m is LineMark => m.kind === "line" && m.width === 2,
    );
    // (묶음마다 끝 선 둘 뒤에 중앙값 선.)
    expect(medians.map((m) => m.paint)).toEqual([
      "neutral",
      "neutral",
      "surface",
      "accent",
      "accent",
      "surface",
    ]);
  });
});
