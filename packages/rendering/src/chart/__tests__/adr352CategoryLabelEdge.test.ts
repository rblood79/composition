import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { getChartDescriptor } from "../authoring";
import { CHART_DEFAULT_METRICS } from "../metrics";
import { approxTextWidth } from "../scales";

describe("범주 라벨 — 상자 끝", () => {
  it("skyline 320×180 의 첫 · 끝 기간 라벨이 상자 안에 든다", async () => {
    const family = await loadChartFamily("category");
    const row = getChartDescriptor("skyline");
    const scene = computeChartScene(
      {
        ...row.defaults,
        ...row.initial,
        ...family.sampleProps?.("skyline"),
        chartType: "skyline",
      } as never,
      family.sample("skyline") as never,
      { width: 320, height: 180 },
      CHART_DEFAULT_METRICS,
    );
    const ticks = scene.axes.find((a) => a.axis === "x")!.ticks;
    expect(ticks.length).toBeGreaterThan(1);
    for (const t of ticks) {
      const half = approxTextWidth(t.text, CHART_DEFAULT_METRICS.fontSize) / 2;
      expect(t.x - half).toBeGreaterThanOrEqual(0);
      expect(t.x + half).toBeLessThanOrEqual(320);
    }
  });
});

describe("skyline 벽 눈금", () => {
  it.each(["strip", "default"])(
    "%s 320×180 — 눈금 글자끼리 겹치지 않는다",
    async (preset) => {
      const family = await loadChartFamily("category");
      const row = getChartDescriptor("skyline");
      const scene = computeChartScene(
        {
          ...row.defaults,
          ...row.initial,
          ...family.sampleProps?.("skyline"),
          ...(preset === "strip" ? { frontRate: "strip" } : {}),
          chartType: "skyline",
        } as never,
        family.sample("skyline") as never,
        { width: 320, height: 180 },
        CHART_DEFAULT_METRICS,
      );
      const y = scene.axes
        .find((a) => a.axis === "y")!
        .ticks.map((t) => t.y)
        .sort((a, b) => a - b);
      expect(y.length).toBeGreaterThan(0);
      for (let i = 1; i < y.length; i++)
        expect(y[i] - y[i - 1]).toBeGreaterThanOrEqual(
          CHART_DEFAULT_METRICS.fontSize * 1.2,
        );
    },
  );
});

describe("sparkline 막대", () => {
  it.each([
    [320, 180],
    [1920, 1080],
  ])("%i×%i — 첫 · 끝 막대가 상자 안이다", async (width, height) => {
    const family = await loadChartFamily("category");
    const row = getChartDescriptor("sparkline");
    const scene = computeChartScene(
      {
        ...row.defaults,
        ...row.initial,
        ...family.sampleProps?.("sparkline"),
        shape: "bar",
        chartType: "sparkline",
      } as never,
      family.sample("sparkline") as never,
      { width, height },
      CHART_DEFAULT_METRICS,
    );
    const bars = scene.marks.flatMap((m) =>
      m.kind === "path" && m.brighten ? [m.bbox] : [],
    );
    expect(bars.length).toBeGreaterThan(2);
    for (const b of bars) {
      expect(b.x).toBeGreaterThanOrEqual(CHART_DEFAULT_METRICS.padding);
      expect(b.x + b.w).toBeLessThanOrEqual(
        width - CHART_DEFAULT_METRICS.padding,
      );
    }
  });
});
