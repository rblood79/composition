// ADR-352 G-Visual — 320×180 funnel 도 단계 값이 남는다 (2배 글자가 안 들어가면 줄인다).
import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { getChartDescriptor } from "../authoring";
import { CHART_DEFAULT_METRICS } from "../metrics";
import type { TextMark } from "../types";

const values = async (
  extra: Record<string, unknown>,
  width: number,
  height: number,
) => {
  const family = await loadChartFamily("category");
  const row = getChartDescriptor("funnel");
  const scene = computeChartScene(
    {
      ...row.defaults,
      ...row.initial,
      ...family.sampleProps?.("funnel"),
      ...extra,
      chartType: "funnel",
      stageLabelPosition: "middle",
    } as never,
    family.sample("funnel") as never,
    { width, height },
    CHART_DEFAULT_METRICS,
  );
  return scene.marks.filter(
    (m): m is TextMark => m.kind === "text" && m.role === "value",
  );
};

describe("funnel 좁은 크기의 단계 값", () => {
  it.each(["horizontal", "vertical"])(
    "%s — 320×180 에서 네 단계 값이 모두 있다",
    async (orientation) => {
      const marks = await values({ orientation }, 320, 180);
      if (orientation === "horizontal") expect(marks).toHaveLength(4);
      else {
        const family = await loadChartFamily("category");
        void family;
        const scene = computeChartScene(
          {
            ...getChartDescriptor("funnel").initial,
            ...(await loadChartFamily("category")).sampleProps?.("funnel"),
            orientation,
            chartType: "funnel",
            stageLabelPosition: "middle",
          } as never,
          (await loadChartFamily("category")).sample("funnel") as never,
          { width: 320, height: 180 },
          CHART_DEFAULT_METRICS,
        );
        const text = scene.marks
          .flatMap((m) => (m.kind === "text" ? [m.text] : []))
          .join(" | ");
        for (const v of ["10,000", "6,200", "1,900", "760"])
          expect(text).toContain(v);
      }
    },
  );

  it("넓은 상자에서는 값이 그대로 두 배 글자다", async () => {
    const marks = await values({ orientation: "horizontal" }, 640, 360);
    expect(marks.map((m) => m.fontScale)).toEqual([2, 2, 2, 2]);
  });
});
