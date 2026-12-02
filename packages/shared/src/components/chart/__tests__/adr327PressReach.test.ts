/**
 * ADR-327 Phase 3 (Codex 종료 판독) — 누르기는 그린 점 둘레만: 점 부분의 판정 거리 = 그 점의 그린 반지름 (`part.r` —
 * scene 이 `ChartMetrics.pointRadius` 로 싣는다) + 여유 12px. 가리키기 (여유 없음) 는 띠 안 가장 가까운 점.
 * Oracle (하드코딩): 점 (100, 100) · 반지름 20 → 30px 떨어진 누르기는 맞음 (≤ 32), 40px 는 아님.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  computeChartScene,
  type ChartTarget,
} from "@composition/rendering";
import { hitChartPart } from "../chartTargets";

const target = (r?: number): ChartTarget =>
  ({
    id: "band-0",
    x: 100,
    y: 100,
    title: "Mon",
    entries: [],
    rows: [0],
    parts: [{ selectKey: "k", series: 0, x: 100, y: 100, ...(r ? { r } : {}) }],
  }) as unknown as ChartTarget;

describe("ADR-327 Phase 3 — 누르기의 점 판정 거리", () => {
  it("그린 반지름 + 12px 안만 — 가리키기는 거리 무관", () => {
    expect(hitChartPart(target(20), 100, 130, 12)).toBe(0);
    expect(hitChartPart(target(20), 100, 140, 12)).toBe(-1);
    expect(hitChartPart(target(), 100, 130, 12)).toBe(-1);
    expect(hitChartPart(target(), 100, 300)).toBe(0);
  });

  it("선 · 면 · radar scene 의 점 부분은 그린 반지름을 싣는다", () => {
    const rows = [
      { category: "Mon", value: 4 },
      { category: "Tue", value: 6 },
      { category: "Wed", value: 3 },
    ];
    const metrics = { ...CHART_DEFAULT_METRICS, pointRadius: 9 };
    for (const chartType of ["line", "area", "radar"] as const) {
      const scene = computeChartScene(
        {
          chartType,
          dimension: "category",
          metric: "value",
          selectionMode: "single",
        } as never,
        rows,
        { width: 480, height: 320 },
        metrics,
      );
      const parts = (scene.targets ?? []).flatMap((t) => t.parts ?? []);
      expect(parts.length, chartType).toBeGreaterThan(0);
      expect(
        parts.every((p) => p.r === 9),
        chartType,
      ).toBe(true);
    }
  });
});
