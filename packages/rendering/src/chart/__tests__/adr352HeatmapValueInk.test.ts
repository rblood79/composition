// ADR-352 G-Visual — heatmap 칸 안 숫자는 그 칸 칠 위의 글자다. 전경색 그대로면 진한 칸에서 안 보인다.
import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { CHART_DEFAULT_METRICS } from "../metrics";
import type { PathMark, TextMark } from "../types";

const rows = [1, 9, 20, 46].map((value, i) => ({
  category: `c${i}`,
  series: "Mon",
  value,
}));

describe("heatmap 값 글자", () => {
  it("값마다 자기 칸의 칠을 가리켜 검정 · 흰색을 고르게 한다", async () => {
    await loadChartFamily("matrix");
    const scene = computeChartScene(
      {
        chartType: "heatmap",
        showValueLabels: true,
        dimension: "category",
        rowField: "series",
        metric: "value",
      },
      rows,
      { width: 640, height: 360 },
      CHART_DEFAULT_METRICS,
    );
    const cells = scene.marks.filter(
      (m): m is PathMark => m.kind === "path" && !!m.brighten,
    );
    const values = scene.marks.filter(
      (m): m is TextMark => m.kind === "text" && m.role === "value",
    );
    expect(values).toHaveLength(rows.length);
    expect(values.map((t) => t.inkOnPaint)).toEqual(
      cells.map((c) => c.fillPaint),
    );
    expect(new Set(values.map((t) => t.inkOnPaint)).size).toBeGreaterThan(1);
  });
});
