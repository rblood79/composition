// ADR-352 G-Visual — 새 funnel: 값 · 이름은 면 밖, 면 위에는 전환율 알약만 (참조 funnel).
import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { getChartDescriptor } from "../authoring";
import { CHART_DEFAULT_METRICS } from "../metrics";
import type { ChartScene, PathMark, TextMark } from "../types";

const draw = async (
  funnelOrientation: "horizontal" | "vertical",
): Promise<ChartScene> => {
  const family = await loadChartFamily("category");
  const row = getChartDescriptor("funnel");
  return computeChartScene(
    {
      ...row.defaults,
      ...row.initial,
      ...family.sampleProps?.("funnel"),
      funnelOrientation,
      chartType: "funnel",
    } as never,
    family.sample("funnel") as never,
    { width: 640, height: 320 },
    CHART_DEFAULT_METRICS,
  );
};

describe("funnel split 글자", () => {
  it.each(["horizontal", "vertical"] as const)(
    "%s — 값 · 이름은 띠 밖, 전환율은 알약 위",
    async (orientation) => {
      const scene = await draw(orientation);
      const vertical = orientation === "vertical";
      const texts = scene.marks.filter((m): m is TextMark => m.kind === "text");
      const paths = scene.marks.filter((m): m is PathMark => m.kind === "path");
      const bands = paths.filter((m) => m.fillSeries !== undefined);
      const pills = scene.marks.filter(
        (m) => m.kind === "line" && m.role === "reference",
      );
      const cross = (t: TextMark) => (vertical ? t.x : t.y);
      const lo = Math.min(
        ...bands.map((m) => (vertical ? m.bbox.x : m.bbox.y)),
      );
      const hi = Math.max(
        ...bands.map((m) =>
          vertical ? m.bbox.x + m.bbox.w : m.bbox.y + m.bbox.h,
        ),
      );
      const values = texts.filter((t) => t.role === "value");
      const names = texts.filter((t) => t.weight === 500);
      expect(values).toHaveLength(4);
      expect(names).toHaveLength(4);
      for (const t of values) expect(cross(t)).toBeLessThan(lo);
      for (const t of names) expect(cross(t)).toBeGreaterThan(hi);
      // 첫 단계는 비교 대상이 없어 알약 셋.
      expect(pills).toHaveLength(3);
      expect(texts.filter((t) => t.paint === "on-fill")).toHaveLength(3);
    },
  );
});
