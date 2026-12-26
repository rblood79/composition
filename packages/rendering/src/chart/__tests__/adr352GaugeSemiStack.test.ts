// ADR-352 G-Visual — 반원 게이지의 가운데 숫자와 그 아래 설명은 겹치지 않는다 (모든 크기).
import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { CHART_DEFAULT_METRICS } from "../metrics";
import type { TextMark } from "../types";

const fontSize = CHART_DEFAULT_METRICS.fontSize;

describe("gauge semi 가운데 글자", () => {
  it.each([
    [320, 180],
    [640, 360],
    [1920, 1080],
  ])("%i×%i — 숫자 아래 끝이 설명 위 끝보다 위다", async (width, height) => {
    await loadChartFamily("kpi");
    const scene = computeChartScene(
      {
        chartType: "gauge",
        shape: "semi",
        centerLabel: "Goal reached",
        metric: "value",
      },
      [{ category: "a", series: "A", value: 73 }],
      { width, height },
      CHART_DEFAULT_METRICS,
    );
    const texts = scene.marks.filter((m): m is TextMark => m.kind === "text");
    const value = texts.find((t) => t.role === "value" && t.text === "73")!;
    const label = texts.find((t) => t.text === "Goal reached")!;
    const big = value.fontScale! * fontSize;
    expect(value.y + big / 2).toBeLessThanOrEqual(label.y - fontSize / 2);
  });
});
